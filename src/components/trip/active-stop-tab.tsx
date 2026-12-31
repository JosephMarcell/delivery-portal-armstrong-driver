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
  Lock,
  MapPin,
  Package,
  PackageCheck,
  Timer,
  Truck,
  UserCheck,
  Warehouse,
  XCircle,
} from 'lucide-react';
import {
  formatDateTimeWib,
  formatDurationMinutes,
  formatElapsedHms,
  formatShortDateTimeWib,
  formatTimeWib,
} from '@/lib/delivery-progress/format';
import {
  allStopsResolved,
  getBlockingPreviousStop,
  isStopCompleted,
  isStopFailed,
  isTripLocked,
} from '@/lib/delivery-progress/stop-state';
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
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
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
  onOpenReturnSheet,
  onPreviewPhoto,
}: ActiveStopTabProps) {
  const failed = isStopFailed(selectedStop);
  const completed = isStopCompleted(selectedStop);
  const blockingStop = getBlockingPreviousStop(stops, selectedStop);
  const lockedBySequence = blockingStop !== null;
  const returned = isTripLocked(trip);

  const isUnloadingFinished =
    !failed &&
    (completed ||
      (selectedStop.unloadingStartedAt !== null &&
        selectedStop.unloadingCompletedAt !== null));
  const isUnloadingRunning =
    !failed &&
    !completed &&
    selectedStop.unloadingStartedAt !== null &&
    selectedStop.unloadingCompletedAt === null;
  const isArrived =
    !failed &&
    !completed &&
    !isUnloadingFinished &&
    !isUnloadingRunning &&
    selectedStop.arrivedAt !== null;

  const isLastStop =
    stops.length > 0 &&
    stops[stops.length - 1]!.deliveryOrderId === selectedStop.deliveryOrderId;
  const allResolved = allStopsResolved(stops);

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

  const showReturnNode = isLastStop || allResolved;
  const currentStepKey = returned
    ? 'RETURN'
    : completed
      ? allResolved && showReturnNode
        ? 'RETURN'
        : 'DONE'
      : isUnloadingFinished
        ? 'POD'
        : isArrived || isUnloadingRunning
          ? 'BONGKAR'
          : 'TIBA';

  const stages = [
    { key: 'MENUJU', label: '1. Menuju', done: !lockedBySequence, active: false, icon: <Truck className="h-4 w-4" /> },
    {
      key: 'TIBA',
      label: '2. Tiba',
      done: Boolean(selectedStop.arrivedAt) || isUnloadingRunning || isUnloadingFinished,
      active: !lockedBySequence && !failed && currentStepKey === 'TIBA',
      icon: <MapPin className="h-4 w-4" />,
    },
    {
      key: 'BONGKAR',
      label: '3. Bongkar',
      done: isUnloadingFinished,
      active: !lockedBySequence && !failed && currentStepKey === 'BONGKAR',
      icon: <PackageCheck className="h-4 w-4" />,
    },
    {
      key: 'POD',
      label: '4. POD',
      done: completed,
      active: !lockedBySequence && !failed && currentStepKey === 'POD',
      icon: <FilePenLine className="h-4 w-4" />,
    },
    ...(showReturnNode
      ? [
          {
            key: 'RETURN',
            label: '5. Kembali',
            done: returned,
            active: !failed && currentStepKey === 'RETURN' && !returned,
            icon: <Flag className="h-4 w-4" />,
          },
        ]
      : []),
  ];

  const statusPillLabel = failed
    ? 'Gagal / Reschedule'
    : returned
      ? 'Selesai'
      : completed
        ? 'POD Selesai'
        : lockedBySequence
          ? 'Terkunci'
          : isUnloadingFinished
            ? 'Form POD'
            : isUnloadingRunning
              ? 'Sedang Bongkar'
              : isArrived
                ? 'Sudah Tiba'
                : 'Menuju Lokasi';

  const hasIssue = !failed && Boolean(selectedStop.latestIssueCategory || selectedStop.latestNote);

  return (
    <div className="space-y-3">
      {/* Stop Switcher */}
      {stops.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {stops.map((s) => {
            const active = s.deliveryOrderId === selectedStop.deliveryOrderId;
            const done = isStopCompleted(s);
            const stopFailed = isStopFailed(s);
            const locked = getBlockingPreviousStop(stops, s) !== null;
            return (
              <button
                key={s.deliveryOrderId}
                type="button"
                onClick={() => onSelectStopId(s.deliveryOrderId)}
                className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold transition ${
                  active
                    ? 'border-blue-700 bg-blue-700 text-white'
                    : stopFailed
                      ? 'border-rose-200 bg-rose-50 text-rose-700'
                      : done
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : locked
                          ? 'border-slate-200 bg-slate-100 text-slate-500'
                          : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                {done && <Check className="h-3 w-3 stroke-[3]" />}
                {stopFailed && <XCircle className="h-3 w-3" />}
                {locked && <Lock className="h-3 w-3" />}
                <span>Stop #{s.stopSequence}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Stop Summary Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Stop #{selectedStop.stopSequence} • SLA {slaLimitMinutes} mnt
            </span>
            {selectedStop.isMultiBatch && selectedStop.batchNo && (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                Batch #{selectedStop.batchNo}
              </span>
            )}
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
              failed
                ? 'bg-rose-100 text-rose-700'
                : completed
                  ? 'bg-emerald-100 text-emerald-800'
                  : lockedBySequence
                    ? 'bg-slate-100 text-slate-600'
                    : 'bg-blue-50 text-blue-700'
            }`}
          >
            {statusPillLabel}
          </span>
        </div>

        <h2 className="mt-1 text-sm font-extrabold text-slate-900">
          {selectedStop.customerName}
        </h2>
        {selectedStop.customerAddress && (
          <p className="mt-0.5 text-[11px] text-slate-500">{selectedStop.customerAddress}</p>
        )}

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
          <span className="font-mono font-bold text-slate-800">{selectedStop.deliveryNo}</span>
          <span>
            {selectedStop.estimatedEta && !selectedStop.arrivedAt
              ? `Est. ETA ${formatShortDateTimeWib(selectedStop.estimatedEta)} (Target ${formatTimeWib(selectedStop.eta)})`
              : `ETA ${formatShortDateTimeWib(selectedStop.eta)}`}
            {selectedStop.arrivedAt
              ? ` • Tiba ${formatShortDateTimeWib(selectedStop.arrivedAt)}`
              : ''}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onOpenItems(selectedStop)}
          className="mt-2.5 flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
        >
          <Package className="h-3.5 w-3.5 text-slate-500" />
          <span>Lihat Barang ({selectedStop.items.length} Item • {selectedStop.totalBoxes} Box)</span>
        </button>
      </section>

      {/* Failed Stop Notice */}
      {failed && (
        <section className="space-y-3 rounded-2xl border border-rose-200 bg-white p-4">
          <div className="flex items-start gap-2.5">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div className="text-xs">
              <h3 className="font-extrabold text-slate-900">Stop Dinyatakan Gagal / Reschedule</h3>
              <p className="mt-0.5 text-[11px] text-slate-600">
                {selectedStop.latestNote ?? 'Ditandai gagal kirim oleh admin Portal.'}
              </p>
            </div>
          </div>
          {allResolved && !returned && (
            <button
              type="button"
              onClick={onOpenReturnSheet}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-extrabold text-white transition hover:bg-emerald-700"
            >
              <Warehouse className="h-4 w-4" />
              <span>Konfirmasi Kembali ke Gudang ({trip.plantCode})</span>
            </button>
          )}
        </section>
      )}

      {/* Option A Sequence Lock Notice */}
      {!failed && lockedBySequence && (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Stop #{selectedStop.stopSequence} Masih Terkunci
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Selesaikan Stop #{blockingStop.stopSequence} ({blockingStop.customerName}) terlebih dahulu.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectStopId(blockingStop.deliveryOrderId)}
            className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-blue-700 px-4 text-xs font-extrabold text-white transition hover:bg-blue-800"
          >
            Buka Stop #{blockingStop.stopSequence}
          </button>
        </section>
      )}

      {/* Stepper + Actions (Only when unlocked and not failed) */}
      {!failed && !lockedBySequence && (
        <>
          <section className="rounded-2xl border border-slate-200 bg-white p-3.5">
            <div className={`grid ${stages.length === 5 ? 'grid-cols-5' : 'grid-cols-4'} gap-1`}>
              {stages.map((st, idx) => {
                const hasConnector = idx < stages.length - 1;
                const nextSt = hasConnector ? stages[idx + 1] : undefined;
                const passed = Boolean(st.done && nextSt?.done);
                const flowing = Boolean(st.done && !nextSt?.done);

                return (
                  <div key={st.key} className="relative flex flex-col items-center text-center">
                    <div className="relative flex h-9 w-full items-center justify-center">
                      {hasConnector && (
                        <div className="pointer-events-none absolute left-1/2 top-1/2 z-0 w-full -translate-y-1/2">
                          <svg className="block h-[3px] w-full overflow-visible" aria-hidden="true">
                            <line
                              x1="0"
                              y1="1.5"
                              x2="100%"
                              y2="1.5"
                              stroke={passed ? '#059669' : flowing ? '#1d4ed8' : '#cbd5e1'}
                              strokeWidth="3"
                              strokeDasharray={passed ? undefined : '6 5'}
                              strokeLinecap="round"
                              className={flowing ? 'dop-route-dash-active' : undefined}
                            />
                          </svg>
                        </div>
                      )}
                      <div
                        className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full transition ${
                          st.active
                            ? 'dop-pulse-active bg-blue-700 text-white'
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
                            : 'font-medium text-slate-400'
                      }`}
                    >
                      {st.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {isUnloadingRunning && (
            <section className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Timer Bongkar (SLA {slaLimitMinutes} mnt)
                </span>
                <div className="mt-0.5 font-mono text-2xl font-extrabold tabular-nums text-slate-900">
                  {formatElapsedHms(elapsedSeconds)}
                </div>
              </div>
              <div className="text-right">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    slaStatus === 'over'
                      ? 'border-rose-200 bg-rose-50 text-rose-700'
                      : slaStatus === 'near'
                        ? 'border-amber-200 bg-amber-50 text-amber-800'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  }`}
                >
                  <Timer className="h-3.5 w-3.5" />
                  {slaStatus === 'over' ? 'Lewat SLA' : slaStatus === 'near' ? 'Hampir Batas' : 'Aman'}
                </span>
                <p className="mt-1 text-[10px] text-slate-500">
                  Mulai {formatTimeWib(selectedStop.unloadingStartedAt)}
                </p>
              </div>
            </section>
          )}

          {hasIssue && (
            <section className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="min-w-0 text-[11px]">
                <span className="font-bold">
                  {selectedStop.latestIssueCategory
                    ? STOP_ISSUE_CATEGORY_LABELS[selectedStop.latestIssueCategory]
                    : 'Kendala'}
                </span>
                {selectedStop.latestNote ? ` — ${selectedStop.latestNote}` : ''}
              </div>
            </section>
          )}

          {!completed && !isUnloadingFinished && !returned && (
            <section className="space-y-2.5">
              {!selectedStop.arrivedAt && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void onAdvanceAction('MARK_ARRIVED', selectedStop)}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-extrabold text-white transition hover:bg-blue-800 active:scale-[0.99] disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <MapPin className="h-5 w-5" />}
                  <span>Konfirmasi Tiba di Lokasi</span>
                </button>
              )}

              {isArrived && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void onAdvanceAction('START_UNLOADING', selectedStop)}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-extrabold text-white transition hover:bg-blue-800 active:scale-[0.99] disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <PackageCheck className="h-5 w-5" />}
                  <span>Mulai Proses Bongkar</span>
                </button>
              )}

              {isUnloadingRunning && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void onAdvanceAction('FINISH_UNLOADING', selectedStop)}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-extrabold text-white transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <FilePenLine className="h-5 w-5" />}
                  <span>Selesai Bongkar → Lanjut POD</span>
                </button>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={() => onOpenIssueSheet(selectedStop)}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-xs font-bold text-amber-900 transition hover:bg-amber-100"
              >
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>Laporkan Kendala</span>
              </button>
            </section>
          )}

          {isUnloadingFinished && !completed && !returned && (
            <PodForm
              key={selectedStop.deliveryOrderId}
              shipmentNo={trip.shipmentNo}
              driverName={trip.driverName}
              stop={selectedStop}
              submitting={submitting}
              onPreviewPhoto={onPreviewPhoto}
              onSubmit={(data) => onSubmitPod(selectedStop, data)}
            />
          )}

          {completed && (
            <section className="space-y-3 rounded-2xl border border-emerald-200 bg-white p-4">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-2.5">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">POD Terverifikasi</h3>
                  <p className="text-[11px] text-slate-500">
                    {formatDateTimeWib(selectedStop.completedAt)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <span className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
                    <UserCheck className="h-3 w-3" /> Penerima
                  </span>
                  <p className="mt-0.5 font-bold text-slate-900">
                    {selectedStop.receivedByName ?? '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <span className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
                    <Clock className="h-3 w-3" /> Bongkar
                  </span>
                  <p className="mt-0.5 font-bold text-slate-900">
                    {formatDurationMinutes(selectedStop.unloadingMinutes)}
                  </p>
                </div>
              </div>

              {selectedStop.photoUrl && (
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
              )}

              {selectedStop.latitude !== null && selectedStop.longitude !== null && (
                <p className="font-mono text-[11px] text-slate-500">
                  GPS: {selectedStop.latitude.toFixed(5)}, {selectedStop.longitude.toFixed(5)}
                </p>
              )}

              {allResolved && !returned && (
                <button
                  type="button"
                  onClick={onOpenReturnSheet}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-extrabold text-white transition hover:bg-emerald-700"
                >
                  <Warehouse className="h-4 w-4" />
                  <span>Konfirmasi Kembali ke Gudang ({trip.plantCode})</span>
                </button>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
