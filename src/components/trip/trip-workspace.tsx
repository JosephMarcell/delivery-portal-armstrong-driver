'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  FilePenLine,
  Loader2,
  MapPin,
  PackageCheck,
  QrCode,
  RefreshCw,
  Warehouse,
} from 'lucide-react';
import { formatDateTimeWib } from '@/lib/delivery-progress/format';
import {
  isStopCompleted,
  isStopResolved,
  pickDefaultActiveStopId,
} from '@/lib/delivery-progress/stop-state';
import type {
  DriverProgressMutationPayload,
  OrderTrackingTimeline,
  StopIssueCategory,
  TripTrackingDetailResponse,
} from '@/lib/delivery-progress/types';
import { captureCurrentPosition } from '@/lib/geo/geolocation';
import {
  DriverApiError,
  fetchDriverTrip,
  submitDriverProgress,
  uploadDriverPodPhoto,
} from '@/lib/protocol/client';
import { parseShipmentQrInput } from '@/lib/qr/parse-shipment-code';
import {
  clearTokenSession,
  isTokenConfirmed,
  markTokenConfirmed,
} from '@/lib/session/trip-session';
import { ActiveStopTab } from './active-stop-tab';
import { BottomNav, type DriverTripTab } from './bottom-nav';
import { HistorySyncTab } from './history-sync-tab';
import { IssueReportSheet } from './sheets/issue-report-sheet';
import { ItemDetailSheet } from './sheets/item-detail-sheet';
import { PhotoLightbox } from './sheets/photo-lightbox';
import { ReturnWarehouseSheet } from './sheets/return-warehouse-sheet';
import { StopsListTab } from './stops-list-tab';
import { TripConfirmationGate } from './trip-confirmation-gate';
import { TripHeader } from './trip-header';

interface TripWorkspaceProps {
  rawCode: string;
}

type ToastKind = 'success' | 'arrived' | 'unloading' | 'unloaded' | 'return' | 'issue' | 'error';

interface ToastState {
  message: string;
  kind: ToastKind;
}

interface CompletedReceipt {
  shipmentNo: string;
  plantCode: string;
  returnedAt: string;
  completedStops: number;
  totalStops: number;
}

export function TripWorkspace({ rawCode }: TripWorkspaceProps) {
  const router = useRouter();
  const parsedQr = useMemo(() => parseShipmentQrInput(rawCode), [rawCode]);
  const tripToken = parsedQr?.code ?? rawCode.trim().toUpperCase();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadErrorStatus, setLoadErrorStatus] = useState<number | null>(null);
  const [detail, setDetail] = useState<TripTrackingDetailResponse | null>(null);
  const [completedReceipt, setCompletedReceipt] = useState<CompletedReceipt | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [activeTab, setActiveTab] = useState<DriverTripTab>('stops');
  const [selectedStopId, setSelectedStopId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const [issueSheetStop, setIssueSheetStop] = useState<OrderTrackingTimeline | null>(null);
  const [itemSheetStop, setItemSheetStop] = useState<OrderTrackingTimeline | null>(null);
  const [returnSheetOpen, setReturnSheetOpen] = useState(false);
  const [lightboxState, setLightboxState] = useState<{
    url: string;
    caption: string;
  } | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastFetchAtRef = useRef<number>(0);

  const showToast = useCallback((message: string, kind: ToastKind = 'success') => {
    setToast({ message, kind });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const fetchTrip = useCallback(
    async (isManualRefresh = false) => {
      if (!tripToken) {
        setLoading(false);
        setLoadError('Kode tiket tidak valid.');
        return;
      }
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      lastFetchAtRef.current = Date.now();
      setLoadError(null);
      setLoadErrorStatus(null);

      try {
        const fresh = await fetchDriverTrip(tripToken);
        setDetail(fresh);
        setConfirmed(isTokenConfirmed(tripToken));
        setSelectedStopId((prev) => {
          if (prev && fresh.orderTimelines.some((s) => s.deliveryOrderId === prev)) {
            return prev;
          }
          return pickDefaultActiveStopId(fresh.orderTimelines);
        });
      } catch (err) {
        const status = err instanceof DriverApiError ? err.status : null;
        const message =
          err instanceof DriverApiError || err instanceof Error
            ? err.message
            : 'Gagal memuat data pengiriman.';
        if (status === 410 || status === 404) {
          clearTokenSession(tripToken);
          setDetail(null);
          setLoadError(message);
          setLoadErrorStatus(status);
        } else if (isManualRefresh) {
          showToast(message, 'error');
        } else {
          setLoadError(message);
          setLoadErrorStatus(status);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showToast, tripToken],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchTrip(false);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [fetchTrip]);

  useEffect(() => {
    if (!detail || completedReceipt) return;
    const syncOnReturn = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastFetchAtRef.current < 5000) return;
      void fetchTrip(true);
    };
    window.addEventListener('focus', syncOnReturn);
    document.addEventListener('visibilitychange', syncOnReturn);
    return () => {
      window.removeEventListener('focus', syncOnReturn);
      document.removeEventListener('visibilitychange', syncOnReturn);
    };
  }, [completedReceipt, detail, fetchTrip]);

  const handleConfirmTrip = () => {
    markTokenConfirmed(tripToken);
    setConfirmed(true);
    showToast('Pengiriman dimulai. Selamat bertugas!', 'success');
  };

  const runMutation = async (
    payload: DriverProgressMutationPayload,
    successMessage: string,
    toastKind: ToastKind = 'success',
  ): Promise<TripTrackingDetailResponse | null> => {
    setSubmitting(true);
    try {
      const res = await submitDriverProgress(tripToken, payload);
      setDetail(res.trip);
      showToast(successMessage, toastKind);
      return res.trip;
    } catch (err) {
      const status = err instanceof DriverApiError ? err.status : null;
      const msg =
        err instanceof DriverApiError || err instanceof Error
          ? err.message
          : 'Gagal mengirim update. Periksa koneksi lalu coba lagi.';
      showToast(msg, 'error');
      if (status === 400 || status === 409 || status === 410) {
        void fetchTrip(true);
      }
      return null;
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdvanceStopAction = async (
    action: 'MARK_ARRIVED' | 'START_UNLOADING' | 'FINISH_UNLOADING',
    stop: OrderTrackingTimeline,
  ) => {
    const geo = await captureCurrentPosition(3500);
    const feedback: Record<
      typeof action,
      { message: string; kind: ToastKind }
    > = {
      MARK_ARRIVED: {
        message: `Tiba di ${stop.customerName} tercatat.`,
        kind: 'arrived',
      },
      START_UNLOADING: {
        message: `Proses bongkar ${stop.deliveryNo} dimulai.`,
        kind: 'unloading',
      },
      FINISH_UNLOADING: {
        message: `Bongkar selesai. Lanjutkan isi Form POD.`,
        kind: 'unloaded',
      },
    };

    await runMutation(
      {
        action,
        deliveryOrderId: stop.deliveryOrderId,
        latitude: geo.ok ? geo.latitude : null,
        longitude: geo.ok ? geo.longitude : null,
      },
      feedback[action].message,
      feedback[action].kind,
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
    setSubmitting(true);
    try {
      const uploaded = await uploadDriverPodPhoto({
        token: tripToken,
        deliveryOrderId: stop.deliveryOrderId,
        blob: data.photoBlob,
        fileName: `pod-${stop.deliveryNo}.jpg`,
      });

      const res = await submitDriverProgress(tripToken, {
        action: 'MARK_COMPLETED',
        deliveryOrderId: stop.deliveryOrderId,
        receivedByName: data.receivedByName,
        notes: data.notes,
        photoUrl: uploaded.photoUrl,
        latitude: data.latitude,
        longitude: data.longitude,
      });

      setDetail(res.trip);
      setSelectedStopId(pickDefaultActiveStopId(res.trip.orderTimelines));
      setActiveTab('stops');
      showToast(`POD ${stop.deliveryNo} berhasil dikirim!`, 'success');
    } catch (err) {
      const msg =
        err instanceof DriverApiError || err instanceof Error
          ? err.message
          : 'Gagal mengirim POD. Silakan coba lagi.';
      showToast(msg, 'error');
      throw err;
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitIssue = async (payload: {
    issueCategory: StopIssueCategory;
    notes: string | null;
  }) => {
    if (!issueSheetStop) return;
    const target = issueSheetStop;
    const geo = await captureCurrentPosition(3500);

    const updated = await runMutation(
      {
        action: 'LOG_REMARK',
        deliveryOrderId: target.deliveryOrderId,
        issueCategory: payload.issueCategory,
        notes: payload.notes,
        latitude: geo.ok ? geo.latitude : null,
        longitude: geo.ok ? geo.longitude : null,
      },
      `Kendala Stop #${target.stopSequence} terkirim.`,
      'issue',
    );
    if (updated) {
      setIssueSheetStop(null);
    }
  };

  const handleConfirmReturn = async (notes: string | null) => {
    const geo = await captureCurrentPosition(3500);
    const updated = await runMutation(
      {
        action: 'MARK_RETURNED',
        deliveryOrderId: null,
        notes,
        latitude: geo.ok ? geo.latitude : null,
        longitude: geo.ok ? geo.longitude : null,
      },
      'Trip selesai & tercatat kembali di gudang!',
      'return',
    );
    if (updated) {
      clearTokenSession(tripToken);
      setReturnSheetOpen(false);
      setCompletedReceipt({
        shipmentNo: updated.trip.shipmentNo,
        plantCode: updated.trip.plantCode,
        returnedAt: updated.trip.returnedAt ?? new Date().toISOString(),
        completedStops: updated.orderTimelines.filter((s) => isStopCompleted(s)).length,
        totalStops: updated.orderTimelines.length,
      });
    }
  };

  if (completedReceipt) {
    return (
      <main className="flex flex-1 flex-col px-5 py-6 pb-safe pt-safe">
        <div className="my-auto w-full pb-12">
          <section className="rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-xs">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h1 className="mt-4 text-base font-extrabold text-slate-900">
              Pengiriman Selesai
            </h1>
            <p className="mt-1 font-mono text-xs font-bold text-slate-600">
              {completedReceipt.shipmentNo} • {completedReceipt.plantCode}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-slate-50 p-3 text-left text-xs">
              <div>
                <span className="block text-[10px] font-semibold uppercase text-slate-400">
                  Tiba di Gudang
                </span>
                <span className="mt-0.5 block font-bold text-slate-800">
                  {formatDateTimeWib(completedReceipt.returnedAt)}
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-semibold uppercase text-slate-400">
                  Tujuan Selesai
                </span>
                <span className="mt-0.5 block font-bold text-slate-800">
                  {completedReceipt.completedStops} / {completedReceipt.totalStops} DO
                </span>
              </div>
            </div>

            <p className="mt-3 text-[11px] text-slate-500">
              Tiket pengiriman ini sudah ditutup dan tidak dapat diakses lagi.
            </p>

            <Link
              href="/"
              className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-xs font-extrabold text-white transition hover:bg-blue-800"
            >
              <QrCode className="h-4 w-4" />
              <span>Kembali ke Halaman Scan QR</span>
            </Link>
          </section>
        </div>
      </main>
    );
  }

  if (loading && !detail) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-blue-700" />
        <p className="text-xs font-semibold text-slate-600">Memuat data pengiriman...</p>
      </div>
    );
  }

  if (!detail) {
    const isTerminalTokenError = loadErrorStatus === 410 || loadErrorStatus === 404;
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 pb-16 text-center">
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
            loadErrorStatus === 410
              ? 'bg-emerald-50 text-emerald-600'
              : 'bg-rose-50 text-rose-600'
          }`}
        >
          {loadErrorStatus === 410 ? (
            <CheckCircle2 className="h-6 w-6" />
          ) : (
            <AlertTriangle className="h-6 w-6" />
          )}
        </div>
        <div>
          <h1 className="text-base font-extrabold text-slate-900">
            {loadErrorStatus === 410 ? 'Tiket Sudah Tidak Aktif' : 'Tiket Tidak Dapat Dibuka'}
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            {loadError ?? 'Tiket pengiriman tidak ditemukan atau sudah tidak aktif.'}
          </p>
        </div>
        <div className="flex w-full max-w-xs flex-col gap-2">
          {!isTerminalTokenError && (
            <button
              type="button"
              onClick={() => void fetchTrip(false)}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-xs font-extrabold text-white hover:bg-blue-800"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Coba Lagi</span>
            </button>
          )}
          <Link
            href="/"
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold ${
              isTerminalTokenError
                ? 'bg-blue-700 font-extrabold text-white hover:bg-blue-800'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <QrCode className="h-4 w-4" />
            <span>Kembali ke Halaman Scan QR</span>
          </Link>
        </div>
      </div>
    );
  }

  if (!confirmed) {
    return (
      <TripConfirmationGate
        detail={detail}
        onConfirm={handleConfirmTrip}
        onScanAnother={() => router.push('/')}
      />
    );
  }

  const stops = detail.orderTimelines;
  const selectedStop =
    stops.find((s) => s.deliveryOrderId === selectedStopId) ?? stops[0];
  const hasActivePendingStop = stops.some((s) => !isStopResolved(s));

  return (
    <div className="flex flex-1 flex-col">
      <TripHeader
        trip={detail.trip}
        refreshing={refreshing}
        onRefresh={() => void fetchTrip(true)}
      />

      {toast && (
        <div
          role="status"
          className="fixed left-1/2 top-24 z-40 flex w-[calc(100%-2rem)] max-w-[448px] -translate-x-1/2 items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 shadow-lg shadow-slate-900/10"
        >
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
              toast.kind === 'error'
                ? 'bg-rose-50 text-rose-600'
                : toast.kind === 'issue'
                  ? 'bg-amber-50 text-amber-600'
                  : toast.kind === 'arrived' ||
                      toast.kind === 'unloading' ||
                      toast.kind === 'unloaded'
                    ? 'bg-blue-50 text-blue-600'
                    : 'bg-emerald-50 text-emerald-600'
            }`}
          >
            {toast.kind === 'error' || toast.kind === 'issue' ? (
              <AlertTriangle className="h-4 w-4" />
            ) : toast.kind === 'arrived' ? (
              <MapPin className="h-4 w-4" />
            ) : toast.kind === 'unloading' ? (
              <PackageCheck className="h-4 w-4" />
            ) : toast.kind === 'unloaded' ? (
              <FilePenLine className="h-4 w-4" />
            ) : toast.kind === 'return' ? (
              <Warehouse className="h-4 w-4" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
          </span>
          <span className="flex-1 font-bold text-slate-900">{toast.message}</span>
        </div>
      )}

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
            onSelectStopId={setSelectedStopId}
            onAdvanceAction={handleAdvanceStopAction}
            onSubmitPod={handleSubmitPod}
            onOpenIssueSheet={setIssueSheetStop}
            onOpenItems={setItemSheetStop}
            onOpenReturnSheet={() => setReturnSheetOpen(true)}
            onPreviewPhoto={(url, caption) => setLightboxState({ url, caption })}
          />
        )}

        {activeTab === 'history' && (
          <HistorySyncTab
            events={detail.activityEvents}
            refreshing={refreshing}
            onRefresh={() => void fetchTrip(true)}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        hasActivePendingStop={hasActivePendingStop}
        onSelectTab={setActiveTab}
      />

      <IssueReportSheet
        key={issueSheetStop?.deliveryOrderId ?? 'none'}
        stop={issueSheetStop}
        submitting={submitting}
        onClose={() => setIssueSheetStop(null)}
        onSubmit={handleSubmitIssue}
      />

      <ItemDetailSheet
        stop={itemSheetStop}
        onClose={() => setItemSheetStop(null)}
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
