'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  QrCode,
  RefreshCw,
} from 'lucide-react';
import { applyOptimisticMutation } from '@/lib/delivery-progress/optimistic';
import type {
  DriverProgressMutationPayload,
  OrderTrackingTimeline,
  StopIssueCategory,
  TripTrackingDetailResponse,
} from '@/lib/delivery-progress/types';
import { captureCurrentPosition } from '@/lib/geo/geolocation';
import { blobToDataUrl } from '@/lib/media/pod-photo';
import { getCachedTrip, listQueueMutations, saveCachedTrip } from '@/lib/offline/idb';
import {
  isShipmentConfirmed,
  markShipmentConfirmed,
  setLastActiveShipmentCode,
} from '@/lib/offline/session';
import {
  createClientEventId,
  enqueueOfflineMutation,
  flushOfflineQueue,
} from '@/lib/offline/sync-engine';
import { useNetworkSync } from '@/lib/offline/use-network-sync';
import { getDriverProtocolAdapter, ProtocolError } from '@/lib/protocol';
import { parseShipmentQrInput } from '@/lib/qr/parse-shipment-code';
import { ActiveStopTab } from './active-stop-tab';
import { BottomNav, type DriverTripTab } from './bottom-nav';
import { HistorySyncTab } from './history-sync-tab';
import { IssueReportSheet } from './sheets/issue-report-sheet';
import { ItemDetailSheet } from './sheets/item-detail-sheet';
import { PhotoLightbox } from './sheets/photo-lightbox';
import { PicContactSheet } from './sheets/pic-contact-sheet';
import { ReturnWarehouseSheet } from './sheets/return-warehouse-sheet';
import { StopsListTab } from './stops-list-tab';
import { TripConfirmationGate } from './trip-confirmation-gate';
import { TripHeader } from './trip-header';

interface TripWorkspaceProps {
  rawCode: string;
}

interface ToastState {
  message: string;
  tone: 'success' | 'warning' | 'info' | 'error';
}

function pickInitialSelectedStopId(stops: OrderTrackingTimeline[]): string {
  const inProgress = stops.find(
    (s) =>
      s.completedAt === null &&
      s.stopDisplayStatus !== 'COMPLETED' &&
      (s.arrivedAt !== null ||
        s.unloadingStartedAt !== null ||
        s.stopDisplayStatus === 'IN_TRANSIT' ||
        s.stopDisplayStatus === 'DISPATCHED' ||
        s.stopDisplayStatus === 'IN_TRANSIT_ON_TIME' ||
        s.stopDisplayStatus === 'IN_TRANSIT_LATE' ||
        s.stopDisplayStatus === 'UNLOADING'),
  );
  if (inProgress) return inProgress.deliveryOrderId;

  const firstPending = stops.find(
    (s) => s.completedAt === null && s.stopDisplayStatus !== 'COMPLETED',
  );
  if (firstPending) return firstPending.deliveryOrderId;

  return stops[0]?.deliveryOrderId ?? '';
}

const emptySubscribe = () => () => {};

export function TripWorkspace({ rawCode }: TripWorkspaceProps) {
  const router = useRouter();
  const adapter = getDriverProtocolAdapter();

  const parsedQr = useMemo(() => parseShipmentQrInput(rawCode), [rawCode]);
  const shipmentCode = parsedQr?.code ?? rawCode.trim().toUpperCase();

  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [detail, setDetail] = useState<TripTrackingDetailResponse | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [activeTab, setActiveTab] = useState<DriverTripTab>('stops');
  const [selectedStopId, setSelectedStopId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  // Sheet states
  const [issueSheetStop, setIssueSheetStop] = useState<OrderTrackingTimeline | null>(null);
  const [itemSheetStop, setItemSheetStop] = useState<OrderTrackingTimeline | null>(null);
  const [picSheetStop, setPicSheetStop] = useState<OrderTrackingTimeline | null>(null);
  const [returnSheetOpen, setReturnSheetOpen] = useState(false);
  const [lightboxState, setLightboxState] = useState<{
    url: string;
    caption: string;
  } | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'success') => {
    setToast({ message, tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3400);
  }, []);

  const handleTripSynced = useCallback(
    (syncedTrips: Record<string, TripTrackingDetailResponse>) => {
      const updated = syncedTrips[shipmentCode];
      if (updated) {
        setDetail(updated);
      }
    },
    [shipmentCode],
  );

  const network = useNetworkSync(shipmentCode, handleTripSynced);

  const loadTripData = useCallback(async () => {
    await Promise.resolve();
    if (!shipmentCode) {
      setLoading(false);
      setLoadError('Kode shipping tidak valid.');
      return;
    }

    try {
      const cached = await getCachedTrip(shipmentCode);
      const pendingForTrip = await listQueueMutations(shipmentCode);
      const alreadyConfirmed = isShipmentConfirmed(shipmentCode);
      setConfirmed(alreadyConfirmed || Boolean(cached?.confirmedAt));
      setLoadError(null);

      if (cached?.data) {
        setDetail(cached.data);
        setSelectedStopId((prev) => prev || pickInitialSelectedStopId(cached.data.orderTimelines));
      }

      // If offline, rely on cached trip snapshot
      const isOnlineNow =
        (typeof navigator === 'undefined' || navigator.onLine !== false) &&
        !(adapter.mode === 'mock' && network.isSimulatingOffline);

      if (!isOnlineNow) {
        if (!cached?.data) {
          setLoadError(
            'Perangkat sedang offline dan data trip ini belum tersimpan di perangkat.',
          );
        }
        return;
      }

      // If pending offline updates exist, flush FIFO first before fetching fresh snapshot
      if (pendingForTrip.length > 0) {
        const flushRes = await flushOfflineQueue(adapter, { shipmentCode });
        await network.refreshQueue();
        if (flushRes.latestTrips[shipmentCode]) {
          const synced = flushRes.latestTrips[shipmentCode]!;
          setDetail(synced);
          setSelectedStopId((prev) => prev || pickInitialSelectedStopId(synced.orderTimelines));
          return;
        }
        if (flushRes.remainingCount > 0 && cached?.data) {
          // Keep optimistic local snapshot while items remain queued
          return;
        }
      }

      const fresh = await adapter.fetchTripByCode(shipmentCode);
      setDetail(fresh);
      setSelectedStopId((prev) => prev || pickInitialSelectedStopId(fresh.orderTimelines));
      await saveCachedTrip({
        code: shipmentCode,
        data: fresh,
        cachedAt: new Date().toISOString(),
        confirmedAt: cached?.confirmedAt ?? (alreadyConfirmed ? new Date().toISOString() : null),
      });
    } catch (err) {
      const cached = await getCachedTrip(shipmentCode);
      if (cached?.data) {
        setDetail(cached.data);
        setSelectedStopId((prev) => prev || pickInitialSelectedStopId(cached.data.orderTimelines));
      } else {
        setLoadError(
          err instanceof ProtocolError || err instanceof Error
            ? err.message
            : 'Gagal memuat detail trip.',
        );
      }
    } finally {
      setLoading(false);
    }
  }, [adapter, network, shipmentCode]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadTripData();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shipmentCode]);

  const handleConfirmTrip = async () => {
    markShipmentConfirmed(shipmentCode);
    setConfirmed(true);
    if (detail) {
      await saveCachedTrip({
        code: shipmentCode,
        data: detail,
        cachedAt: new Date().toISOString(),
        confirmedAt: new Date().toISOString(),
      });
    }
    showToast(`Trip ${shipmentCode} dimulai. Selamat bertugas!`, 'success');
  };

  const executeDriverAction = async (
    payload: Omit<DriverProgressMutationPayload, 'clientEventId'>,
    options: {
      deliveryNo?: string | null;
      stopSequence?: number | null;
      photoBlob?: Blob | null;
      successMessage: string;
      offlineMessage: string;
    },
  ) => {
    if (!detail) return;
    setSubmitting(true);
    try {
      const fullPayload: DriverProgressMutationPayload = {
        ...payload,
        clientEventId: createClientEventId(),
      };

      const optimisticDetail = applyOptimisticMutation(
        detail,
        fullPayload,
        detail.trip.driverName ?? 'Driver App',
      );

      setDetail(optimisticDetail);
      await saveCachedTrip({
        code: shipmentCode,
        data: optimisticDetail,
        cachedAt: new Date().toISOString(),
        confirmedAt: new Date().toISOString(),
      });

      await enqueueOfflineMutation({
        shipmentCode,
        shipmentId: detail.trip.shipmentId,
        deliveryNo: options.deliveryNo ?? null,
        stopSequence: options.stopSequence ?? null,
        payload: fullPayload,
        photoBlob: options.photoBlob ?? null,
      });

      if (network.isOnline) {
        const syncRes = await network.triggerSync(false);
        if (syncRes && syncRes.syncedCount > 0 && !syncRes.stoppedOffline) {
          showToast(options.successMessage, 'success');
        } else if (syncRes && syncRes.failedCount > 0) {
          showToast(syncRes.lastError ?? 'Sinkronisasi gagal — cek tab Riwayat & Sync.', 'error');
        } else {
          showToast(options.offlineMessage, 'warning');
        }
      } else {
        showToast(options.offlineMessage, 'warning');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdvanceStopAction = async (
    action: 'MARK_ARRIVED' | 'START_UNLOADING' | 'FINISH_UNLOADING',
    stop: OrderTrackingTimeline,
  ) => {
    const geo = await captureCurrentPosition(3500);
    const occurredAt = new Date().toISOString();

    const labels = {
      MARK_ARRIVED: {
        ok: `Tiba di ${stop.customerName} tercatat.`,
        offline: 'Tiba tercatat (antrean offline).',
      },
      START_UNLOADING: {
        ok: `Timer bongkar ${stop.deliveryNo} dimulai.`,
        offline: 'Mulai bongkar tercatat (antrean offline).',
      },
      FINISH_UNLOADING: {
        ok: `Bongkar selesai. Lengkapi Form POD ${stop.deliveryNo}.`,
        offline: 'Selesai bongkar tercatat (antrean offline).',
      },
    }[action];

    await executeDriverAction(
      {
        action,
        deliveryOrderId: stop.deliveryOrderId,
        occurredAt,
        ...(action === 'START_UNLOADING' ? { unloadingStartedAt: occurredAt } : {}),
        ...(action === 'FINISH_UNLOADING' ? { unloadingCompletedAt: occurredAt } : {}),
        latitude: geo.ok ? geo.latitude : null,
        longitude: geo.ok ? geo.longitude : null,
      },
      {
        deliveryNo: stop.deliveryNo,
        stopSequence: stop.stopSequence,
        successMessage: labels.ok,
        offlineMessage: labels.offline,
      },
    );
  };

  const handleSubmitPod = async (
    stop: OrderTrackingTimeline,
    data: {
      receivedByName: string;
      notes: string | null;
      photoBlob: Blob;
      photoPreviewUrl: string;
      latitude: number | null;
      longitude: number | null;
    },
  ) => {
    const durableLocalPhotoUrl = await blobToDataUrl(data.photoBlob);

    await executeDriverAction(
      {
        action: 'MARK_COMPLETED',
        deliveryOrderId: stop.deliveryOrderId,
        occurredAt: new Date().toISOString(),
        receivedByName: data.receivedByName,
        notes: data.notes,
        photoUrl: durableLocalPhotoUrl,
        latitude: data.latitude,
        longitude: data.longitude,
      },
      {
        deliveryNo: stop.deliveryNo,
        stopSequence: stop.stopSequence,
        photoBlob: data.photoBlob,
        successMessage: `POD ${stop.deliveryNo} berhasil dikirim!`,
        offlineMessage: `POD ${stop.deliveryNo} & foto tersimpan di antrean offline.`,
      },
    );

    setActiveTab('stops');
  };

  const handleSubmitIssue = async (payload: {
    issueCategory: StopIssueCategory;
    notes: string | null;
  }) => {
    if (!issueSheetStop) return;
    const target = issueSheetStop;
    const geo = await captureCurrentPosition(3500);

    await executeDriverAction(
      {
        action: 'LOG_REMARK',
        deliveryOrderId: target.deliveryOrderId,
        occurredAt: new Date().toISOString(),
        issueCategory: payload.issueCategory,
        notes: payload.notes,
        latitude: geo.ok ? geo.latitude : null,
        longitude: geo.ok ? geo.longitude : null,
      },
      {
        deliveryNo: target.deliveryNo,
        stopSequence: target.stopSequence,
        successMessage: `Laporan kendala Stop #${target.stopSequence} terkirim.`,
        offlineMessage: `Laporan kendala Stop #${target.stopSequence} tersimpan di antrean offline.`,
      },
    );

    setIssueSheetStop(null);
  };

  const handleConfirmReturn = async (notes: string | null) => {
    const geo = await captureCurrentPosition(3500);

    await executeDriverAction(
      {
        action: 'MARK_RETURNED',
        deliveryOrderId: null,
        occurredAt: new Date().toISOString(),
        notes,
        latitude: geo.ok ? geo.latitude : null,
        longitude: geo.ok ? geo.longitude : null,
      },
      {
        successMessage: 'Trip selesai & armada tercatat tiba kembali di gudang!',
        offlineMessage: 'Kepulangan ke gudang tersimpan di antrean offline.',
      },
    );

    setLastActiveShipmentCode(null);
    setReturnSheetOpen(false);
  };

  // Loading state
  if (!hydrated || (loading && !detail)) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-700" />
        <p className="text-xs font-bold text-slate-600">
          Memuat data pengiriman <span className="font-mono">{shipmentCode}</span>...
        </p>
      </div>
    );
  }

  // Error state without cached data
  if (!detail) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <div>
          <h1 className="text-base font-extrabold text-slate-900">
            Trip Tidak Dapat Dibuka
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {loadError ?? `Kode shipping "${shipmentCode}" tidak ditemukan.`}
          </p>
        </div>
        <div className="flex w-full max-w-xs flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setLoadError(null);
              void loadTripData();
            }}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-xs font-extrabold text-white hover:bg-blue-800"
          >
            <RefreshCw className="h-4 w-4" />
            Coba Muat Ulang
          </button>
          <Link
            href="/"
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <QrCode className="h-4 w-4" />
            Kembali ke Scan QR
          </Link>
        </div>
      </div>
    );
  }

  // Confirmation gate before entering newly scanned trip
  if (!confirmed) {
    return (
      <TripConfirmationGate
        detail={detail}
        onConfirm={() => void handleConfirmTrip()}
        onScanAnother={() => router.push('/')}
      />
    );
  }

  const stops = detail.orderTimelines;
  const selectedStop =
    stops.find((s) => s.deliveryOrderId === selectedStopId) ??
    stops[0];
  const hasActivePendingStop = stops.some(
    (s) => s.completedAt === null && s.stopDisplayStatus !== 'COMPLETED',
  );

  return (
    <div className="flex flex-1 flex-col">
      <TripHeader
        trip={detail.trip}
        isOnline={network.isOnline}
        pendingCount={network.pendingCount}
        failedCount={network.failedCount}
        isSyncing={network.isSyncing}
        onTriggerSync={() => void network.triggerSync(network.failedCount > 0)}
      />

      {/* In-app Toast */}
      {toast && (
        <div
          role="status"
          className="fixed left-1/2 top-24 z-40 flex w-[calc(100%-2rem)] max-w-[448px] -translate-x-1/2 items-center gap-2.5 rounded-2xl border border-slate-700 bg-slate-900 px-3.5 py-3 text-xs text-white shadow-xl"
        >
          {toast.tone === 'warning' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          ) : toast.tone === 'error' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
          ) : toast.tone === 'info' ? (
            <Info className="h-4 w-4 shrink-0 text-sky-400" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          )}
          <span className="flex-1 font-semibold">{toast.message}</span>
        </div>
      )}

      {/* Main Scrollable Tab Content */}
      <main className="flex-1 p-3.5 pb-24">
        {activeTab === 'stops' && (
          <StopsListTab
            trip={detail.trip}
            stops={stops}
            selectedStopId={selectedStop?.deliveryOrderId ?? ''}
            onSelectStop={(doId) => {
              setSelectedStopId(doId);
              setActiveTab('active');
            }}
            onOpenReturnSheet={() => setReturnSheetOpen(true)}
          />
        )}

        {activeTab === 'active' && selectedStop && (
          <ActiveStopTab
            trip={detail.trip}
            stops={stops}
            selectedStop={selectedStop}
            submitting={submitting}
            onSelectStopId={(doId) => setSelectedStopId(doId)}
            onAdvanceAction={handleAdvanceStopAction}
            onSubmitPod={handleSubmitPod}
            onOpenIssueSheet={(stop) => setIssueSheetStop(stop)}
            onOpenItems={(stop) => setItemSheetStop(stop)}
            onOpenPic={(stop) => setPicSheetStop(stop)}
            onOpenReturnSheet={() => setReturnSheetOpen(true)}
            onPreviewPhoto={(url, caption) => setLightboxState({ url, caption })}
          />
        )}

        {activeTab === 'history' && (
          <HistorySyncTab
            isOnline={network.isOnline}
            isMockMode={network.isMockMode}
            isSimulatingOffline={network.isSimulatingOffline}
            queueItems={network.queueItems}
            isSyncing={network.isSyncing}
            lastSyncedAt={network.lastSyncedAt}
            lastSyncError={network.lastSyncError}
            events={detail.activityEvents}
            onToggleMockOffline={network.toggleMockOffline}
            onTriggerSync={(retry) => void network.triggerSync(retry)}
            onDiscardQueueItem={(item) => void network.discardQueueItem(item)}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        hasActivePendingStop={hasActivePendingStop}
        queuedCount={network.pendingCount}
        failedCount={network.failedCount}
        onSelectTab={setActiveTab}
      />

      {/* Sheets & Lightbox */}
      <IssueReportSheet
        stop={issueSheetStop}
        submitting={submitting}
        onClose={() => setIssueSheetStop(null)}
        onSubmit={handleSubmitIssue}
      />

      <ItemDetailSheet
        stop={itemSheetStop}
        onClose={() => setItemSheetStop(null)}
      />

      <PicContactSheet
        stop={picSheetStop}
        onClose={() => setPicSheetStop(null)}
      />

      <ReturnWarehouseSheet
        open={returnSheetOpen}
        trip={detail.trip}
        submitting={submitting}
        onClose={() => setReturnSheetOpen(false)}
        onConfirm={handleConfirmReturn}
      />

      <PhotoLightbox
        imageUrl={lightboxState?.url ?? null}
        caption={lightboxState?.caption ?? null}
        onClose={() => setLightboxState(null)}
      />
    </div>
  );
}
