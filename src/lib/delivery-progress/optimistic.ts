import { computeTripProgress, type TripCalculatorStopInput } from './calculator.ts';
import type {
  DriverProgressMutationPayload,
  OrderTrackingTimeline,
  ProgressStopRow,
  TripActivityEvent,
  TripTrackingDetailResponse,
} from './types.ts';

export class OptimisticMutationError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'OptimisticMutationError';
    this.status = status;
  }
}

function deriveStopStatusForCalculator(stop: OrderTrackingTimeline): string {
  if (stop.completedAt || stop.stopDisplayStatus === 'COMPLETED') return 'COMPLETED';
  if (stop.unloadingCompletedAt) return 'UNLOADED';
  if (stop.unloadingStartedAt || stop.stopDisplayStatus === 'UNLOADING') return 'UNLOADING';
  if (
    stop.arrivedAt ||
    stop.stopDisplayStatus === 'IN_TRANSIT_ON_TIME' ||
    stop.stopDisplayStatus === 'IN_TRANSIT_LATE'
  ) {
    return 'ARRIVED';
  }
  if (stop.stopDisplayStatus === 'DISPATCHED') return 'DISPATCHED';
  if (stop.stopDisplayStatus === 'IN_TRANSIT') return 'IN_TRANSIT';
  return 'PENDING';
}

function mapStopToCalculatorInput(
  stop: OrderTrackingTimeline,
  stopStatusOverride?: string,
): TripCalculatorStopInput {
  return {
    deliveryOrderId: stop.deliveryOrderId,
    deliveryNo: stop.deliveryNo,
    customerName: stop.customerName,
    doStatus: stop.doStatus,
    stopSequence: stop.stopSequence,
    etd: new Date(stop.etd),
    eta: stop.eta ? new Date(stop.eta) : null,
    arrivedAt: stop.arrivedAt ? new Date(stop.arrivedAt) : null,
    unloadingStartedAt: stop.unloadingStartedAt
      ? new Date(stop.unloadingStartedAt)
      : null,
    unloadingCompletedAt: stop.unloadingCompletedAt
      ? new Date(stop.unloadingCompletedAt)
      : null,
    completedAt: stop.completedAt ? new Date(stop.completedAt) : null,
    stopStatus: stopStatusOverride ?? deriveStopStatusForCalculator(stop),
    volumeCbm: stop.volumeCbm,
    itemCount: stop.items.length,
    totalBoxes: stop.totalBoxes,
    podStatus: stop.podStatus,
    podReceivedDate: stop.podReceivedDate,
    receivedByName: stop.receivedByName,
    latestIssueCategory: stop.latestIssueCategory,
    latestNote: stop.latestNote,
    lastUpdateSource: stop.lastUpdateSource,
    photoUrl: stop.photoUrl,
    latitude: stop.latitude,
    longitude: stop.longitude,
    itemsPreview: stop.items,
  };
}

function mergeComputedStopWithTimelineMeta(
  computed: ProgressStopRow,
  original: OrderTrackingTimeline,
): OrderTrackingTimeline {
  return {
    deliveryOrderId: computed.deliveryOrderId,
    deliveryNo: computed.deliveryNo,
    customerName: computed.customerName,
    customerAddress: original.customerAddress ?? null,
    stopSequence: computed.stopSequence,
    doStatus: computed.doStatus,
    stopDisplayStatus: computed.displayStatus,
    etd: computed.etd,
    eta: computed.eta,
    estimatedEta: computed.estimatedEta,
    arrivedAt: computed.arrivedAt,
    unloadingStartedAt: computed.unloadingStartedAt,
    unloadingCompletedAt: computed.unloadingCompletedAt,
    completedAt: computed.completedAt,
    delayMinutes: computed.delayMinutes,
    earlyMinutes: computed.earlyMinutes,
    waitingMinutes: computed.waitingMinutes,
    unloadingMinutes: computed.unloadingMinutes,
    totalDwellMinutes: computed.totalDwellMinutes,
    volumeCbm: computed.volumeCbm,
    totalBoxes: computed.totalBoxes,
    podStatus: computed.podStatus,
    podReceivedDate: computed.podReceivedDate,
    receivedByName: computed.receivedByName,
    latestIssueCategory: computed.latestIssueCategory,
    latestNote: computed.latestNote,
    lastUpdateSource: computed.lastUpdateSource,
    photoUrl: computed.photoUrl,
    latitude: computed.latitude,
    longitude: computed.longitude,
    customerWindowTime1: original.customerWindowTime1,
    customerWindowTime2: original.customerWindowTime2,
    isStrictWindow: original.isStrictWindow,
    unloadingSlaMinutes: original.unloadingSlaMinutes,
    customerContactPerson: original.customerContactPerson,
    customerPhone: original.customerPhone,
    items: original.items,
  };
}

export function applyOptimisticMutation(
  detail: TripTrackingDetailResponse,
  mutation: DriverProgressMutationPayload,
  actorName: string,
): TripTrackingDetailResponse {
  // Idempotent guard: skip if this clientEventId was already applied
  if (detail.activityEvents.some((ev) => ev.id === mutation.clientEventId)) {
    return detail;
  }

  const isTripReturned =
    detail.trip.returnedAt !== null || detail.trip.tripHealth === 'COMPLETED';
  if (isTripReturned) {
    throw new OptimisticMutationError(
      'Trip ini sudah berstatus kembali ke gudang dan terkunci.',
      400,
    );
  }

  const occurredDate = new Date(mutation.occurredAt);
  if (Number.isNaN(occurredDate.getTime())) {
    throw new OptimisticMutationError('Timestamp aksi tidak valid.', 400);
  }
  const occurredIso = occurredDate.toISOString();

  const timelines = detail.orderTimelines.map((s) => ({ ...s }));
  let nextReturnedAt = detail.trip.returnedAt;
  let nextReturnNotes = detail.trip.returnNotes;
  let nextTripStatus =
    detail.trip.stops.some((s) => s.arrivedAt !== null || s.completedAt !== null)
      ? 'IN_TRANSIT'
      : 'DISPATCHED';

  const stopOverrides = new Map<string, string>();
  let targetStopForLog: OrderTrackingTimeline | null = null;

  if (mutation.action === 'MARK_RETURNED') {
    const hasIncompleteStop = timelines.some(
      (s) =>
        s.completedAt === null &&
        s.stopDisplayStatus !== 'COMPLETED' &&
        s.doStatus.toUpperCase() !== 'RECEIVED',
    );
    if (hasIncompleteStop) {
      throw new OptimisticMutationError(
        'Selesaikan semua drop point terlebih dahulu sebelum konfirmasi kembali ke gudang.',
        400,
      );
    }
    nextReturnedAt = occurredIso;
    if (mutation.notes?.trim()) {
      nextReturnNotes = mutation.notes.trim();
    }
    nextTripStatus = 'COMPLETED';
  } else {
    const deliveryOrderId = mutation.deliveryOrderId?.trim();
    if (!deliveryOrderId) {
      throw new OptimisticMutationError('Delivery Order ID wajib diisi.', 400);
    }
    const targetIdx = timelines.findIndex((s) => s.deliveryOrderId === deliveryOrderId);
    if (targetIdx === -1) {
      throw new OptimisticMutationError(
        'Drop point Delivery Order tidak ditemukan pada trip ini.',
        404,
      );
    }

    const target = timelines[targetIdx]!;
    const isCompleted =
      target.completedAt !== null ||
      target.stopDisplayStatus === 'COMPLETED' ||
      target.doStatus.toUpperCase() === 'RECEIVED';

    if (mutation.action === 'MARK_ARRIVED') {
      if (
        isCompleted ||
        target.arrivedAt !== null ||
        target.unloadingStartedAt !== null ||
        target.unloadingCompletedAt !== null
      ) {
        throw new OptimisticMutationError(
          'Kedatangan untuk stop ini sudah dikonfirmasi.',
          400,
        );
      }
      target.arrivedAt = occurredIso;
      stopOverrides.set(target.deliveryOrderId, 'ARRIVED');
      nextTripStatus = 'IN_TRANSIT';
    } else if (mutation.action === 'START_UNLOADING') {
      if (isCompleted) {
        throw new OptimisticMutationError('Stop ini sudah selesai.', 400);
      }
      if (!target.arrivedAt) {
        throw new OptimisticMutationError(
          'Konfirmasi tiba terlebih dahulu sebelum memulai bongkar.',
          400,
        );
      }
      if (target.unloadingStartedAt !== null || target.unloadingCompletedAt !== null) {
        throw new OptimisticMutationError(
          'Proses bongkar sudah dimulai untuk stop ini.',
          400,
        );
      }
      target.unloadingStartedAt = mutation.unloadingStartedAt ?? occurredIso;
      if (mutation.unloadingCompletedAt) {
        target.unloadingCompletedAt = mutation.unloadingCompletedAt;
        stopOverrides.set(target.deliveryOrderId, 'UNLOADED');
      } else {
        stopOverrides.set(target.deliveryOrderId, 'UNLOADING');
      }
      nextTripStatus = 'IN_TRANSIT';
    } else if (mutation.action === 'FINISH_UNLOADING') {
      if (isCompleted) {
        throw new OptimisticMutationError('Stop ini sudah selesai.', 400);
      }
      if (!target.unloadingStartedAt) {
        throw new OptimisticMutationError(
          'Mulai bongkar terlebih dahulu sebelum lanjut ke POD.',
          400,
        );
      }
      if (target.unloadingCompletedAt !== null) {
        throw new OptimisticMutationError(
          'Proses bongkar sudah diselesaikan untuk stop ini.',
          400,
        );
      }
      target.unloadingCompletedAt = mutation.unloadingCompletedAt ?? occurredIso;
      stopOverrides.set(target.deliveryOrderId, 'UNLOADED');
    } else if (mutation.action === 'MARK_COMPLETED') {
      if (isCompleted) {
        throw new OptimisticMutationError('Stop ini sudah selesai.', 400);
      }
      if (!target.unloadingStartedAt) {
        throw new OptimisticMutationError(
          'Mulai bongkar terlebih dahulu sebelum konfirmasi POD.',
          400,
        );
      }
      if (!target.unloadingCompletedAt) {
        throw new OptimisticMutationError(
          'Selesaikan proses bongkar sebelum konfirmasi POD.',
          400,
        );
      }
      const receiver = mutation.receivedByName?.trim();
      if (!receiver) {
        throw new OptimisticMutationError('Nama penerima (PIC) wajib diisi.', 400);
      }
      target.completedAt = occurredIso;
      target.receivedByName = receiver;
      if (target.doStatus.toUpperCase() === 'DISPATCHED') {
        target.doStatus = 'DELIVERED';
      }
      stopOverrides.set(target.deliveryOrderId, 'COMPLETED');
      nextTripStatus = 'IN_TRANSIT';

      const nextPending = timelines.find(
        (s) =>
          s.deliveryOrderId !== target.deliveryOrderId &&
          s.stopDisplayStatus === 'PENDING' &&
          s.arrivedAt === null &&
          s.unloadingStartedAt === null &&
          s.completedAt === null,
      );
      if (nextPending) {
        stopOverrides.set(nextPending.deliveryOrderId, 'IN_TRANSIT');
      }
    } else if (mutation.action === 'LOG_REMARK') {
      if (!mutation.issueCategory && !mutation.notes?.trim()) {
        throw new OptimisticMutationError(
          'Pilih kategori kendala atau isi catatan terlebih dahulu.',
          400,
        );
      }
    }

    if (mutation.issueCategory) {
      target.latestIssueCategory = mutation.issueCategory;
    }
    if (mutation.notes?.trim()) {
      target.latestNote = mutation.notes.trim();
    }
    if (mutation.photoUrl) {
      target.photoUrl = mutation.photoUrl;
    }
    if (
      typeof mutation.latitude === 'number' &&
      Number.isFinite(mutation.latitude) &&
      typeof mutation.longitude === 'number' &&
      Number.isFinite(mutation.longitude)
    ) {
      target.latitude = Math.round(mutation.latitude * 10_000_000) / 10_000_000;
      target.longitude = Math.round(mutation.longitude * 10_000_000) / 10_000_000;
    }
    target.lastUpdateSource = 'DRIVER_APP';
    targetStopForLog = target;
  }

  const computedTrip = computeTripProgress(
    {
      shipmentId: detail.trip.shipmentId,
      shipmentNo: detail.trip.shipmentNo,
      plantCode: detail.trip.plantCode,
      routeZoneName: detail.trip.routeZoneName,
      assignedFleetType: detail.trip.assignedFleetType,
      shippingMethod: detail.trip.shippingMethod,
      vehicleNo: detail.trip.vehicleNo,
      driverName: detail.trip.driverName,
      driverPhone: detail.trip.driverPhone,
      capacityCbm: detail.trip.capacityCbm,
      departureAt: new Date(detail.trip.departureAt),
      estimatedReturnAt: detail.trip.estimatedReturnAt
        ? new Date(detail.trip.estimatedReturnAt)
        : null,
      returnedAt: nextReturnedAt ? new Date(nextReturnedAt) : null,
      returnNotes: nextReturnNotes,
      tripStatus: nextTripStatus,
      stops: timelines.map((s) =>
        mapStopToCalculatorInput(s, stopOverrides.get(s.deliveryOrderId)),
      ),
    },
    occurredDate,
  );

  const originalByDoId = new Map(timelines.map((s) => [s.deliveryOrderId, s]));
  const updatedTimelines: OrderTrackingTimeline[] = computedTrip.stops.map((computed) =>
    mergeComputedStopWithTimelineMeta(
      computed,
      originalByDoId.get(computed.deliveryOrderId)!,
    ),
  );

  const newEvent: TripActivityEvent = {
    id: mutation.clientEventId,
    deliveryOrderId: targetStopForLog?.deliveryOrderId ?? null,
    deliveryNo: targetStopForLog?.deliveryNo ?? null,
    stopSequence: targetStopForLog?.stopSequence ?? null,
    progressAction: mutation.action,
    source: 'DRIVER_APP',
    actorName: actorName.trim() || detail.trip.driverName || 'Driver App',
    occurredAt: occurredIso,
    recordedAt: new Date().toISOString(),
    issueCategory: mutation.issueCategory ?? null,
    notes: mutation.notes?.trim() ? mutation.notes.trim() : null,
    receivedByName: mutation.receivedByName?.trim()
      ? mutation.receivedByName.trim()
      : null,
    changedFields: [],
  };

  return {
    trip: computedTrip,
    orderTimelines: updatedTimelines,
    activityEvents: [newEvent, ...detail.activityEvents],
  };
}
