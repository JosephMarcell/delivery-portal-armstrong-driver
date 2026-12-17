import type {
  PodDocumentStatus,
  ProgressStopItemPreview,
  ProgressStopRow,
  ProgressTripRow,
  ProgressUpdateSource,
  StopDisplayStatus,
  StopIssueCategory,
  TripHealthStatus,
} from './types';

export interface TripCalculatorStopInput {
  deliveryOrderId: string;
  deliveryNo: string;
  customerName: string;
  doStatus: string;
  stopSequence: number;
  etd: Date;
  eta: Date | null;
  arrivedAt: Date | null;
  unloadingStartedAt?: Date | null;
  unloadingCompletedAt?: Date | null;
  completedAt: Date | null;
  stopStatus: string;
  volumeCbm?: number | null;
  itemCount?: number;
  totalBoxes?: number;
  podStatus?: PodDocumentStatus;
  podReceivedDate?: string | null;
  receivedByName?: string | null;
  latestIssueCategory?: StopIssueCategory | null;
  latestNote?: string | null;
  lastUpdateSource?: ProgressUpdateSource | null;
  photoUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  itemsPreview?: ProgressStopItemPreview[];
}

export interface TripCalculatorInput {
  shipmentId: string;
  shipmentNo: string;
  plantCode: string;
  routeZoneName: string;
  assignedFleetType: string;
  shippingMethod: string;
  vehicleNo: string | null;
  driverName: string | null;
  driverPhone: string | null;
  capacityCbm?: number | null;
  departureAt: Date;
  estimatedReturnAt: Date | null;
  returnedAt: Date | null;
  returnNotes?: string | null;
  tripStatus: string;
  stops: readonly TripCalculatorStopInput[];
}

function getStopConfirmationState(stop: TripCalculatorStopInput): {
  isPodDone: boolean;
  isCompleted: boolean;
  isUnloading: boolean;
  isArrived: boolean;
} {
  const upperStatus = stop.stopStatus.toUpperCase();
  const isPodDone = stop.doStatus.toUpperCase() === 'RECEIVED';
  const isCompleted =
    upperStatus === 'COMPLETED' || stop.completedAt !== null || isPodDone;
  const isUnloading =
    !isCompleted &&
    (upperStatus === 'UNLOADING' ||
      upperStatus === 'UNLOADED' ||
      (stop.unloadingStartedAt ?? null) !== null);
  const isArrived =
    !isCompleted &&
    !isUnloading &&
    (upperStatus === 'ARRIVED' || stop.arrivedAt !== null);

  return { isPodDone, isCompleted, isUnloading, isArrived };
}

function diffMinutesOrNull(
  start: Date | null | undefined,
  end: Date | null | undefined,
): number | null {
  if (!start || !end) return null;
  const diff = Math.round((end.getTime() - start.getTime()) / 60_000);
  return Math.max(0, diff);
}

export function computeTripProgress(
  input: TripCalculatorInput,
  now = new Date(),
): ProgressTripRow {
  const sortedStops = [...input.stops].sort(
    (a, b) => a.stopSequence - b.stopSequence || a.etd.getTime() - b.etd.getTime(),
  );

  const states = sortedStops.map((stop) => getStopConfirmationState(stop));
  const hasAnyConfirmedStop = states.some(
    (st) => st.isCompleted || st.isUnloading || st.isArrived,
  );
  const hasInProgressAtStop = states.some((st) => st.isArrived || st.isUnloading);

  let cumulativeDelayMs = 0;
  let hasActiveAssigned = false;
  let completedCount = 0;

  let latestConfirmedEventMs = -Infinity;
  let latestConfirmedDelayed: boolean | null = null;
  let latestInProgressIdx: number | null = null;
  let latestInProgressMs = -Infinity;
  let firstUncompletedIdx: number | null = null;

  const computedStops: ProgressStopRow[] = sortedStops.map((stop, idx) => {
    const { isPodDone, isCompleted, isUnloading, isArrived } = states[idx]!;
    const unloadingStartedAt = stop.unloadingStartedAt ?? null;
    const unloadingCompletedAt = stop.unloadingCompletedAt ?? null;

    const baseEta = stop.eta ?? new Date(stop.etd.getTime() + 60 * 60_000);
    const itemsPreview = stop.itemsPreview ?? [];
    const itemCount = stop.itemCount ?? itemsPreview.length;
    const totalBoxes =
      stop.totalBoxes ?? itemsPreview.reduce((sum, i) => sum + i.boxCount, 0);
    const podStatus: PodDocumentStatus =
      stop.podStatus ?? (isPodDone ? 'ORIGINAL' : 'PENDING');
    const latestIssueCategory = stop.latestIssueCategory ?? null;
    const latestNote = stop.latestNote ?? null;
    const hasIssue = Boolean(latestIssueCategory || latestNote);

    if (isCompleted || isUnloading || isArrived) {
      if (isCompleted) completedCount += 1;
      const actualArrival =
        stop.arrivedAt ?? unloadingStartedAt ?? stop.completedAt ?? now;
      const diffMs = actualArrival.getTime() - baseEta.getTime();
      const delayMinutes = diffMs > 60_000 ? Math.round(diffMs / 60_000) : 0;
      const earlyMinutes = diffMs < -60_000 ? Math.round(-diffMs / 60_000) : 0;
      const isLateArrival = delayMinutes > 0;

      const latestTimestampForStop = Math.max(
        actualArrival.getTime(),
        unloadingStartedAt?.getTime() ?? -Infinity,
        unloadingCompletedAt?.getTime() ?? -Infinity,
        stop.completedAt?.getTime() ?? -Infinity,
      );
      if (latestTimestampForStop >= latestConfirmedEventMs) {
        latestConfirmedEventMs = latestTimestampForStop;
        latestConfirmedDelayed = isLateArrival;
      }

      cumulativeDelayMs = diffMs > 0 ? diffMs : 0;

      const displayStatus: StopDisplayStatus = isCompleted
        ? 'COMPLETED'
        : isUnloading
          ? 'UNLOADING'
          : isLateArrival
            ? 'IN_TRANSIT_LATE'
            : 'IN_TRANSIT_ON_TIME';

      if (!isCompleted && latestTimestampForStop >= latestInProgressMs) {
        latestInProgressMs = latestTimestampForStop;
        latestInProgressIdx = idx;
      }

      const waitingMinutes = diffMinutesOrNull(
        stop.arrivedAt ?? actualArrival,
        unloadingStartedAt,
      );
      const unloadingMinutes = diffMinutesOrNull(
        unloadingStartedAt,
        unloadingCompletedAt ?? stop.completedAt,
      );
      const totalDwellMinutes = diffMinutesOrNull(
        stop.arrivedAt ?? actualArrival,
        stop.completedAt,
      );

      return {
        deliveryOrderId: stop.deliveryOrderId,
        deliveryNo: stop.deliveryNo,
        customerName: stop.customerName,
        doStatus: stop.doStatus,
        stopSequence: stop.stopSequence || idx + 1,
        etd: stop.etd.toISOString(),
        eta: baseEta.toISOString(),
        estimatedEta: null,
        arrivedAt: actualArrival.toISOString(),
        unloadingStartedAt: unloadingStartedAt ? unloadingStartedAt.toISOString() : null,
        unloadingCompletedAt: unloadingCompletedAt
          ? unloadingCompletedAt.toISOString()
          : null,
        completedAt: stop.completedAt ? stop.completedAt.toISOString() : null,
        lateAsOf: null,
        delayMinutes,
        earlyMinutes,
        waitingMinutes,
        unloadingMinutes,
        totalDwellMinutes,
        displayStatus,
        volumeCbm: stop.volumeCbm ?? null,
        itemCount,
        totalBoxes,
        podStatus,
        podReceivedDate: stop.podReceivedDate ?? null,
        receivedByName: stop.receivedByName ?? null,
        latestIssueCategory,
        latestNote,
        lastUpdateSource: stop.lastUpdateSource ?? null,
        photoUrl: stop.photoUrl ?? null,
        latitude: stop.latitude ?? null,
        longitude: stop.longitude ?? null,
        hasIssue,
        itemsPreview,
      };
    }

    if (firstUncompletedIdx === null) {
      firstUncompletedIdx = idx;
    }

    let displayStatus: StopDisplayStatus;
    let estimatedEta: string | null = null;

    if (!hasAnyConfirmedStop) {
      const isFirstStop = !hasActiveAssigned;
      if (isFirstStop) {
        hasActiveAssigned = true;
      }
      displayStatus = isFirstStop ? 'DISPATCHED' : 'PENDING';
    } else if (hasInProgressAtStop) {
      const shiftedEta =
        cumulativeDelayMs > 0 ? new Date(baseEta.getTime() + cumulativeDelayMs) : null;
      estimatedEta = shiftedEta ? shiftedEta.toISOString() : null;
      displayStatus = 'PENDING';
    } else {
      const isActiveStop = !hasActiveAssigned;
      if (isActiveStop) {
        hasActiveAssigned = true;
      }
      const shiftedEta =
        cumulativeDelayMs > 0 ? new Date(baseEta.getTime() + cumulativeDelayMs) : null;
      estimatedEta = shiftedEta ? shiftedEta.toISOString() : null;
      displayStatus = isActiveStop ? 'IN_TRANSIT' : 'PENDING';
    }

    return {
      deliveryOrderId: stop.deliveryOrderId,
      deliveryNo: stop.deliveryNo,
      customerName: stop.customerName,
      doStatus: stop.doStatus,
      stopSequence: stop.stopSequence || idx + 1,
      etd: stop.etd.toISOString(),
      eta: baseEta.toISOString(),
      estimatedEta,
      arrivedAt: null,
      unloadingStartedAt: null,
      unloadingCompletedAt: null,
      completedAt: null,
      lateAsOf: null,
      delayMinutes: 0,
      earlyMinutes: 0,
      waitingMinutes: null,
      unloadingMinutes: null,
      totalDwellMinutes: null,
      displayStatus,
      volumeCbm: stop.volumeCbm ?? null,
      itemCount,
      totalBoxes,
      podStatus,
      podReceivedDate: stop.podReceivedDate ?? null,
      receivedByName: stop.receivedByName ?? null,
      latestIssueCategory,
      latestNote,
      lastUpdateSource: stop.lastUpdateSource ?? null,
      photoUrl: stop.photoUrl ?? null,
      latitude: stop.latitude ?? null,
      longitude: stop.longitude ?? null,
      hasIssue,
      itemsPreview,
    };
  });

  const isReturned =
    input.returnedAt !== null || input.tripStatus.toUpperCase() === 'COMPLETED';

  let activeSegmentIndex = 0;
  if (isReturned || (computedStops.length > 0 && completedCount >= computedStops.length)) {
    activeSegmentIndex = computedStops.length;
  } else if (latestInProgressIdx !== null) {
    activeSegmentIndex = latestInProgressIdx;
  } else if (firstUncompletedIdx !== null) {
    activeSegmentIndex = firstUncompletedIdx;
  }

  let progressPercent = 0;
  if (isReturned) {
    progressPercent = 100;
  } else if (computedStops.length > 0) {
    if (completedCount >= computedStops.length) {
      progressPercent = 90;
    } else {
      progressPercent = Math.round((completedCount / computedStops.length) * 100);
    }
  }

  let tripHealth: TripHealthStatus;
  if (isReturned) {
    tripHealth = 'COMPLETED';
  } else if (latestConfirmedDelayed === true) {
    tripHealth = 'DELAYED';
  } else {
    tripHealth = 'ON_SCHEDULE';
  }

  const lastStopEtaMs =
    computedStops.length > 0
      ? new Date(
          computedStops[computedStops.length - 1]!.estimatedEta ??
            computedStops[computedStops.length - 1]!.eta,
        ).getTime()
      : input.departureAt.getTime();
  const baseReturn =
    input.estimatedReturnAt ?? new Date(lastStopEtaMs + 60 * 60_000);
  const adjustedReturn =
    !isReturned && cumulativeDelayMs > 0
      ? new Date(Math.max(baseReturn.getTime(), lastStopEtaMs + 60 * 60_000))
      : baseReturn;

  const totalBoxes = computedStops.reduce((sum, s) => sum + s.totalBoxes, 0);
  const totalVolumeCbm =
    Math.round(
      computedStops.reduce((sum, s) => sum + (s.volumeCbm ?? 0), 0) * 100,
    ) / 100;

  return {
    shipmentId: input.shipmentId,
    shipmentNo: input.shipmentNo,
    plantCode: input.plantCode,
    routeZoneName: input.routeZoneName,
    assignedFleetType: input.assignedFleetType,
    shippingMethod: input.shippingMethod,
    vehicleNo: input.vehicleNo,
    driverName: input.driverName,
    driverPhone: input.driverPhone,
    capacityCbm: input.capacityCbm ?? null,
    departureAt: input.departureAt.toISOString(),
    estimatedReturnAt: adjustedReturn.toISOString(),
    returnedAt: input.returnedAt ? input.returnedAt.toISOString() : null,
    returnNotes: input.returnNotes ?? null,
    tripHealth,
    progressPercent,
    activeSegmentIndex,
    totalBoxes,
    totalVolumeCbm,
    stops: computedStops,
  };
}
