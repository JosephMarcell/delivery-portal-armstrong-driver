'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  FilePenLine,
  Flag,
  Loader2,
  MapPin,
  Navigation,
  Package,
  PackageCheck,
  Phone,
  Timer,
  Truck,
  UserCheck,
  Warehouse,
} from 'lucide-react';
import {
  formatDateTimeWib,
  formatDurationMinutes,
  formatElapsedHms,
  formatTimeWib,
} from '@/lib/delivery-progress/format';
import {
  STOP_ISSUE_CATEGORY_LABELS,
  type OrderTrackingTimeline,
  type ProgressTripRow,
} from '@/lib/delivery-progress/types';
import { PodForm } from './pod-form';

interface ActiveStopTabProps {
  trip: ProgressTripRow;
  stops: OrderTrackingTimeline[];
  selectedStop: OrderTrackingTimeline;
  submitting: boolean;
  onSelectStopId: (deliveryOrderId: string) => void;
  onAdvanceAction: (
    action: 'MARK_ARRIVED' | 'START_UNLOADING' | 'FINISH_UNLOADING',
    stop: OrderTrackingTimeline,
  ) => Promise<void>;
  onSubmitPod: (
    stop: OrderTrackingTimeline,
    data: {
      receivedByName: string;
      notes: string | null;
      photoBlob: Blob;
      photoPreviewUrl: string;
      latitude: number | null;
      longitude: number | null;
    },
  ) => Promise<void>;
  onOpenIssueSheet: (stop: OrderTrackingTimeline) => void;
  onOpenItems: (stop: OrderTrackingTimeline) => void;
  onOpenPic: (stop: OrderTrackingTimeline) => void;
  onOpenReturnSheet: () => void;
  onPreviewPhoto: (url: string, caption: string) => void;
}

function useLiveUnloadingSeconds(startedAtIso: string | null, isRunning: boolean): number {
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    if (!startedAtIso || !isRunning) return;
    const startMs = new Date(startedAtIso).getTime();
    if (Number.isNaN(startMs)) return;

    const initId = window.setTimeout(() => setNowMs(Date.now()), 0);
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => {
      window.clearTimeout(initId);
      window.clearInterval(id);
    };
  }, [isRunning, startedAtIso]);

  if (!startedAtIso || !isRunning || nowMs === null) return 0;
  const startMs = new Date(startedAtIso).getTime();
  if (Number.isNaN(startMs)) return 0;
  return Math.max(0, Math.floor((nowMs - startMs) / 1000));
}

function buildGoogleMapsUrl(stop: OrderTrackingTimeline): string {
  const parts = [stop.customerName, stop.customerAddress].filter(Boolean);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    parts.join(', '),
  )}`;
}

export function ActiveStopTab({
  trip,
  stops,
  selectedStop,
  submitting,
  onSelectStopId,
  onAdvanceAction,
  onSubmitPod,
  onOpenIssueSheet,
  onOpenItems,
  onOpenPic,
  onOpenReturnSheet,
  onPreviewPhoto,
}: ActiveStopTabProps) {
  const isCompleted =
    selectedStop.completedAt !== null || selectedStop.stopDisplayStatus === 'COMPLETED';
  const isUnloadingFinished =
    isCompleted ||
    (selectedStop.unloadingStartedAt !== null &&
      selectedStop.unloadingCompletedAt !== null);
  const isUnloadingRunning =
    !isCompleted &&
    selectedStop.unloadingStartedAt !== null &&
    selectedStop.unloadingCompletedAt === null;
  const isArrived =
    !isCompleted &&
    !isUnloadingFinished &&
    !isUnloadingRunning &&
    selectedStop.arrivedAt !== null;

  const isLastStop =
    stops.length > 0 &&
    stops[stops.length - 1]!.deliveryOrderId === selectedStop.deliveryOrderId;
  const allStopsCompleted =
    stops.length > 0 &&
    stops.every(
      (s) =>
        s.completedAt !== null ||
        s.stopDisplayStatus === 'COMPLETED' ||
        s.doStatus.toUpperCase() === 'RECEIVED',
    );
  const isReturned = trip.returnedAt !== null || trip.tripHealth === 'COMPLETED';

  const elapsedSeconds = useLiveUnloadingSeconds(
    selectedStop.unloadingStartedAt,
    isUnloadingRunning,
  );
  const slaLimitMinutes = selectedStop.unloadingSlaMinutes ?? 30;
  const elapsedMinutes = Math.floor(elapsedSeconds / 60);
  const slaStatus =
    elapsedMinutes > slaLimitMinutes
      ? 'over'
      : elapsedMinutes >= Math.floor(slaLimitMinutes * 0.8)
        ? 'near'
        : 'ok';

  // Determine active step for 4/5-step stepper
  const showReturnNode = isLastStop || allStopsCompleted;
  const currentStepKey = isReturned
    ? 'RETURN'
    : isCompleted
      ? allStopsCompleted && showReturnNode
        ? 'RETURN'
        : 'DONE'
      : isUnloadingFinished
        ? 'POD'
        : isArrived || isUnloadingRunning
          ? 'BONGKAR'
          : 'TIBA';

  const stages = [
    {
      key: 'MENUJU',
      label: '1. Menuju',
      done: true,
      active: false,
      icon: <Truck className="h-4 w-4" />,
    },
    {
      key: 'TIBA',
      label: '2. Tiba',
      done: Boolean(selectedStop.arrivedAt) || isUnloadingRunning || isUnloadingFinished,
      active: currentStepKey === 'TIBA',
      icon: <MapPin className="h-4 w-4" />,
    },
    {
      key: 'BONGKAR',
      label: '3. Bongkar',
      done: isUnloadingFinished,
      active: currentStepKey === 'BONGKAR',
      icon: <PackageCheck className="h-4 w-4" />,
    },
    {
      key: 'POD',
      label: '4. POD',
      done: isCompleted,
      active: currentStepKey === 'POD',
      icon: <FilePenLine className="h-4 w-4" />,
    },
    ...(showReturnNode
      ? [
          {
            key: 'RETURN',
            label: '5. Kembali',
            done: isReturned,
            active: currentStepKey === 'RETURN' && !isReturned,
            icon: <Flag className="h-4 w-4" />,
          },
        ]
      : []),
  ];

  const statusPillLabel = isReturned
    ? 'Trip Selesai'
    : isCompleted
      ? 'POD Selesai'
      : isUnloadingFinished
        ? 'Form POD'
        : isUnloadingRunning
          ? 'Sedang Bongkar'
          : isArrived
            ? 'Sudah Tiba'
            : selectedStop.stopDisplayStatus === 'IN_TRANSIT_LATE'
              ? 'Terlambat'
              : 'Menuju Lokasi';

  const hasIssue = Boolean(selectedStop.latestIssueCategory || selectedStop.latestNote);

  return (
    <div className="space-y-3.5">
      {/* Quick Stop Switcher Pills */}
      {stops.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {stops.map((s) => {
            const active = s.deliveryOrderId === selectedStop.deliveryOrderId;
            const done = s.completedAt !== null || s.stopDisplayStatus === 'COMPLETED';
            return (
              <button
                key={s.deliveryOrderId}
                type="button"
                onClick={() => onSelectStopId(s.deliveryOrderId)}
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold transition ${
                  active
                    ? 'border-blue-700 bg-blue-700 text-white shadow-xs'
                    : done
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {done && <Check className="h-3 w-3 stroke-[3]" />}
                <span>Stop #{s.stopSequence}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Stop Header Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-700">
                Stop #{selectedStop.stopSequence} • SLA Bongkar {slaLimitMinutes} mnt
              </span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                {selectedStop.deliveryNo}
              </span>
            </div>
            <h2 className="mt-1 text-sm font-extrabold text-slate-900">
              {selectedStop.customerName}
            </h2>
            {selectedStop.customerAddress && (
              <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                {selectedStop.customerAddress}
              </p>
            )}
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
          <span>
            <strong>ETA:</strong> {formatTimeWib(selectedStop.eta)}
            {selectedStop.arrivedAt
              ? ` (Tiba: ${formatTimeWib(selectedStop.arrivedAt)})`
              : ''}
          </span>
          <span>
            <strong>Window:</strong> {selectedStop.customerWindowTime1 ?? 'Fleksibel'}
          </span>
        </div>

        <div className="mt-2.5 grid grid-cols-3 gap-2">
          <a
            href={buildGoogleMapsUrl(selectedStop)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
          >
            <Navigation className="h-3.5 w-3.5 text-blue-600" />
            <span>Maps</span>
          </a>
          <button
            type="button"
            onClick={() => onOpenPic(selectedStop)}
            className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
          >
            <Phone className="h-3.5 w-3.5 text-emerald-600" />
            <span>PIC</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenItems(selectedStop)}
            className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
          >
            <Package className="h-3.5 w-3.5 text-indigo-600" />
            <span>Item ({selectedStop.items.length})</span>
          </button>
        </div>
      </section>

      {/* 4/5-Stage Stepper Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Tahapan Drop Point
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
              isCompleted
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-blue-100 text-blue-800'
            }`}
          >
            {statusPillLabel}
          </span>
        </div>

        <div
          className={`grid ${stages.length === 5 ? 'grid-cols-5' : 'grid-cols-4'} gap-1`}
        >
          {stages.map((st, idx) => {
            const hasConnector = idx < stages.length - 1;
            const nextSt = hasConnector ? stages[idx + 1] : undefined;
            const passed = Boolean(st.done && nextSt?.done);
            const flowing = Boolean(st.done && !nextSt?.done);

            return (
              <div key={st.key} className="relative flex flex-col items-center text-center">
                <div className="relative flex h-10 w-full items-center justify-center">
                  {hasConnector && (
                    <div className="pointer-events-none absolute left-1/2 top-1/2 z-0 w-full -translate-y-1/2">
                      <svg className="block h-[3px] w-full overflow-visible" aria-hidden="true">
                        <line
                          x1="0"
                          y1="1.5"
                          x2="100%"
                          y2="1.5"
                          stroke={
                            passed ? '#059669' : flowing ? '#1d4ed8' : '#cbd5e1'
                          }
                          strokeWidth="3"
                          strokeDasharray={passed ? undefined : '6 5'}
                          strokeLinecap="round"
                          className={flowing ? 'dop-route-dash-active' : undefined}
                        />
                      </svg>
                    </div>
                  )}

                  <div
                    className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-full transition ${
                      st.active
                        ? 'dop-pulse-active bg-blue-700 text-white shadow-sm'
                        : st.done
                          ? 'bg-emerald-600 text-white'
                          : 'border border-slate-200 bg-slate-100 text-slate-400'
                    }`}
                  >
                    {st.done && !st.active ? (
                      <Check className="h-4 w-4 stroke-[2.5]" />
                    ) : (
                      st.icon
                    )}
                  </div>
                </div>
                <span
                  className={`mt-1 text-[10px] leading-tight ${
                    st.active
                      ? 'font-extrabold text-blue-700'
                      : st.done
                        ? 'font-bold text-emerald-700'
                        : 'font-semibold text-slate-400'
                  }`}
                >
                  {st.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Unloading SLA Timer */}
      {isUnloadingRunning && (
        <section className="rounded-2xl border border-indigo-800 bg-indigo-950 p-3.5 text-white shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                Timer Unloading SLA (Maks {slaLimitMinutes} Mnt)
              </span>
              <div className="mt-0.5 font-mono text-2xl font-extrabold tracking-tight tabular-nums">
                {formatElapsedHms(elapsedSeconds)}
              </div>
            </div>
            <div className="text-right">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                  slaStatus === 'over'
                    ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                    : slaStatus === 'near'
                      ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                      : 'border-emerald-400/40 bg-emerald-500/20 text-emerald-300'
                }`}
              >
                <Timer className="h-3.5 w-3.5" />
                {slaStatus === 'over'
                  ? 'Melewati SLA'
                  : slaStatus === 'near'
                    ? 'Mendekati Batas'
                    : 'Dalam SLA'}
              </span>
              <p className="mt-1 text-[10px] text-indigo-300">
                Mulai {formatTimeWib(selectedStop.unloadingStartedAt)}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Latest Issue Banner */}
      {hasIssue && (
        <section className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div className="min-w-0">
            <h3 className="font-extrabold">Catatan Kendala Tercatat</h3>
            <p className="mt-0.5 text-[11px] text-amber-900">
              {selectedStop.latestIssueCategory
                ? STOP_ISSUE_CATEGORY_LABELS[selectedStop.latestIssueCategory]
                : ''}
              {selectedStop.latestIssueCategory && selectedStop.latestNote ? ' — ' : ''}
              {selectedStop.latestNote ?? ''}
            </p>
          </div>
        </section>
      )}

      {/* Primary Action Area (Steps 1-3) */}
      {!isCompleted && !isUnloadingFinished && (
        <section className="space-y-2.5">
          {!selectedStop.arrivedAt && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void onAdvanceAction('MARK_ARRIVED', selectedStop)}
              className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-blue-700 px-4 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-blue-700/25 transition hover:bg-blue-800 active:scale-[0.99] disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <MapPin className="h-5 w-5" />
              )}
              <span>Konfirmasi Tiba di Lokasi (Arrived)</span>
            </button>
          )}

          {isArrived && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void onAdvanceAction('START_UNLOADING', selectedStop)}
              className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-indigo-700 px-4 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-indigo-700/25 transition hover:bg-indigo-800 active:scale-[0.99] disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <PackageCheck className="h-5 w-5" />
              )}
              <span>Mulai Proses Bongkar</span>
            </button>
          )}

          {isUnloadingRunning && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void onAdvanceAction('FINISH_UNLOADING', selectedStop)}
              className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-emerald-600 px-4 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <FilePenLine className="h-5 w-5" />
              )}
              <span>Selesai Bongkar → Lanjut POD</span>
            </button>
          )}

          <button
            type="button"
            disabled={submitting}
            onClick={() => onOpenIssueSheet(selectedStop)}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-extrabold text-amber-900 transition hover:bg-amber-100 active:scale-[0.99]"
          >
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <span>Laporkan Kendala / Delay</span>
          </button>
        </section>
      )}

      {/* Step 4: POD Form */}
      {isUnloadingFinished && !isCompleted && (
        <PodForm
          key={selectedStop.deliveryOrderId}
          shipmentNo={trip.shipmentNo}
          stop={selectedStop}
          submitting={submitting}
          onPreviewPhoto={onPreviewPhoto}
          onSubmit={(data) => onSubmitPod(selectedStop, data)}
        />
      )}

      {/* Completed POD Summary */}
      {isCompleted && (
        <section className="space-y-3 rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                POD Terverifikasi (Completed)
              </h3>
              <p className="text-[11px] text-slate-500">
                Selesai {formatDateTimeWib(selectedStop.completedAt)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-slate-50 p-2.5">
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-400">
                <UserCheck className="h-3 w-3" /> Penerima
              </span>
              <p className="mt-0.5 font-extrabold text-slate-900">
                {selectedStop.receivedByName ?? '—'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-400">
                <Clock className="h-3 w-3" /> Durasi Bongkar
              </span>
              <p className="mt-0.5 font-extrabold text-slate-900">
                {formatDurationMinutes(selectedStop.unloadingMinutes)} (Antri{' '}
                {formatDurationMinutes(selectedStop.waitingMinutes)})
              </p>
            </div>
          </div>

          {selectedStop.photoUrl && (
            <div>
              <span className="mb-1.5 block text-[11px] font-bold text-slate-500">
                Foto Surat Jalan (Ketuk untuk perbesar)
              </span>
              <button
                type="button"
                onClick={() =>
                  onPreviewPhoto(
                    selectedStop.photoUrl!,
                    `POD ${selectedStop.deliveryNo} — ${selectedStop.customerName}`,
                  )
                }
                className="block w-full overflow-hidden rounded-xl border border-slate-200"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedStop.photoUrl}
                  alt={`POD ${selectedStop.deliveryNo}`}
                  className="max-h-48 w-full object-cover"
                />
              </button>
            </div>
          )}

          {selectedStop.latitude !== null && selectedStop.longitude !== null && (
            <p className="font-mono text-[11px] text-slate-500">
              GPS: {selectedStop.latitude.toFixed(5)}, {selectedStop.longitude.toFixed(5)}
            </p>
          )}

          {selectedStop.latestNote && (
            <div className="rounded-xl bg-slate-50 p-2.5 text-xs text-slate-700">
              <span className="block text-[10px] font-bold uppercase text-slate-400">
                Catatan
              </span>
              <p className="mt-0.5 font-medium">{selectedStop.latestNote}</p>
            </div>
          )}

          {allStopsCompleted && !isReturned && (
            <button
              type="button"
              onClick={onOpenReturnSheet}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 text-xs font-extrabold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700"
            >
              <Warehouse className="h-4 w-4" />
              <span>Konfirmasi Tiba Kembali di Gudang ({trip.plantCode})</span>
            </button>
          )}
        </section>
      )}
    </div>
  );
}
