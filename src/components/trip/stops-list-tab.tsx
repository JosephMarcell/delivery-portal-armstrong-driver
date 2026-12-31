'use client';

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  Lock,
  MapPin,
  Navigation,
  Warehouse,
  XCircle,
} from 'lucide-react';
import { formatShortDateTimeWib, formatTimeWib } from '@/lib/delivery-progress/format';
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

interface StopsListTabProps {
  trip: ProgressTripRow;
  stops: OrderTrackingTimeline[];
  selectedStopId: string;
  onSelectStop: (deliveryOrderId: string) => void;
  onOpenReturnSheet: () => void;
}

function getStopBadgeMeta(
  stop: OrderTrackingTimeline,
  locked: boolean,
): { label: string; className: string; borderClass: string } {
  if (isStopFailed(stop)) {
    return {
      label: 'Gagal / Reschedule',
      className: 'border-rose-200 bg-rose-50 text-rose-700',
      borderClass: 'border-rose-200',
    };
  }
  if (isStopCompleted(stop)) {
    return {
      label: `Selesai • ${formatTimeWib(stop.completedAt)}`,
      className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      borderClass: 'border-slate-200',
    };
  }
  if (locked) {
    return {
      label: 'Terkunci',
      className: 'border-slate-200 bg-slate-100 text-slate-500',
      borderClass: 'border-slate-200',
    };
  }
  if (stop.delayMinutes > 0 || stop.stopDisplayStatus === 'IN_TRANSIT_LATE') {
    return {
      label: `Telat +${stop.delayMinutes} mnt`,
      className: 'border-amber-200 bg-amber-50 text-amber-800',
      borderClass: 'border-amber-300',
    };
  }
  if (stop.unloadingStartedAt && stop.unloadingCompletedAt) {
    return {
      label: 'Siap POD',
      className: 'border-blue-200 bg-blue-50 text-blue-700',
      borderClass: 'border-blue-500',
    };
  }
  if (stop.unloadingStartedAt) {
    return {
      label: 'Sedang Bongkar',
      className: 'border-blue-200 bg-blue-50 text-blue-700',
      borderClass: 'border-blue-500',
    };
  }
  if (stop.arrivedAt) {
    return {
      label: `Tiba • ${formatTimeWib(stop.arrivedAt)}`,
      className: 'border-blue-200 bg-blue-50 text-blue-700',
      borderClass: 'border-blue-500',
    };
  }
  return {
    label: stop.stopDisplayStatus === 'DISPATCHED' ? 'Siap Jalan' : 'Menuju Lokasi',
    className: 'border-blue-200 bg-blue-50 text-blue-700',
    borderClass: 'border-blue-500',
  };
}

function buildGoogleMapsUrl(stop: OrderTrackingTimeline): string {
  const queryParts = [stop.customerName, stop.customerAddress].filter(Boolean);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    queryParts.join(', '),
  )}`;
}

export function StopsListTab({
  trip,
  stops,
  selectedStopId,
  onSelectStop,
  onOpenReturnSheet,
}: StopsListTabProps) {
  const allResolved = allStopsResolved(stops);
  const returned = isTripLocked(trip);

  return (
    <div className="space-y-3">
      {/* Origin */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <Warehouse className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Berangkat • {formatShortDateTimeWib(trip.departureAt)} WIB
            </span>
            <h2 className="truncate text-xs font-extrabold text-slate-900">
              {trip.plantCode} — Gudang Armstrong
            </h2>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
          Asal
        </span>
      </div>

      {/* Drop Points */}
      {stops.map((stop) => {
        const done = isStopCompleted(stop);
        const failed = isStopFailed(stop);
        const blockingStop = getBlockingPreviousStop(stops, stop);
        const locked = blockingStop !== null;
        const isSelected = stop.deliveryOrderId === selectedStopId;
        const badge = getStopBadgeMeta(stop, locked);
        const hasIssue = !failed && Boolean(stop.latestIssueCategory || stop.latestNote);

        return (
          <article
            key={stop.deliveryOrderId}
            className={`rounded-2xl border bg-white p-3.5 transition ${
              isSelected && !done && !failed && !locked
                ? 'border-blue-600 ring-2 ring-blue-600/10'
                : badge.borderClass
            } ${locked ? 'opacity-80' : ''}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Stop #{stop.stopSequence}
                </span>
                {stop.isMultiBatch && stop.batchNo && (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                    Batch #{stop.batchNo}
                  </span>
                )}
              </div>
              <span
                className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${badge.className}`}
              >
                {badge.label}
              </span>
            </div>

            <h3 className="mt-1.5 text-sm font-extrabold leading-snug text-slate-900">
              {stop.customerName}
            </h3>

            {stop.customerAddress && (
              <p className="mt-1 flex items-start gap-1.5 text-[11px] leading-snug text-slate-500">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>{stop.customerAddress}</span>
              </p>
            )}

            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
              <span>No. DO:</span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                {stop.deliveryNo}
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-50 p-2 text-[11px]">
              <div>
                <span className="block text-[9px] font-semibold uppercase text-slate-400">
                  {stop.arrivedAt ? 'Tiba' : stop.estimatedEta ? 'Est. ETA' : 'ETA'}
                </span>
                <span className="font-bold text-slate-800">
                  {formatShortDateTimeWib(stop.arrivedAt ?? stop.estimatedEta ?? stop.eta)}
                </span>
              </div>
              <div>
                <span className="flex items-center gap-1 text-[9px] font-semibold uppercase text-slate-400">
                  Window
                  {stop.isStrictWindow && (
                    <span className="rounded bg-rose-100 px-1 text-[8px] font-bold text-rose-700">
                      Strict
                    </span>
                  )}
                </span>
                <span className="font-bold text-slate-800">
                  {[stop.customerWindowTime1, stop.customerWindowTime2]
                    .filter((w): w is string => Boolean(w?.trim()))
                    .join(' · ') || 'Fleksibel'}
                </span>
              </div>
              <div>
                <span className="block text-[9px] font-semibold uppercase text-slate-400">
                  Muatan
                </span>
                <span className="font-bold text-slate-800">
                  {stop.totalBoxes} Box{stop.volumeCbm !== null ? ` • ${stop.volumeCbm} m³` : ''}
                </span>
              </div>
            </div>

            {hasIssue && (
              <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <div className="min-w-0">
                  {stop.latestIssueCategory && (
                    <span className="font-bold">
                      {STOP_ISSUE_CATEGORY_LABELS[stop.latestIssueCategory]}
                      {stop.latestNote ? ': ' : ''}
                    </span>
                  )}
                  {stop.latestNote && <span>{stop.latestNote}</span>}
                </div>
              </div>
            )}

            <div className="mt-3 flex items-center gap-2">
              <a
                href={buildGoogleMapsUrl(stop)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
              >
                <Navigation className="h-3.5 w-3.5 text-slate-600" />
                <span>Maps</span>
              </a>

              {failed ? (
                <button
                  type="button"
                  onClick={() => onSelectStop(stop.deliveryOrderId)}
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700"
                >
                  <XCircle className="h-4 w-4 shrink-0" />
                  <span className="truncate">Detail Stop Gagal</span>
                </button>
              ) : done ? (
                <button
                  type="button"
                  onClick={() => onSelectStop(stop.deliveryOrderId)}
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span className="truncate">Detail POD Stop #{stop.stopSequence}</span>
                </button>
              ) : locked ? (
                <button
                  type="button"
                  onClick={() => onSelectStop(stop.deliveryOrderId)}
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-bold text-slate-500"
                >
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Tunggu Stop #{blockingStop.stopSequence}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectStop(stop.deliveryOrderId)}
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3 text-xs font-extrabold text-white transition hover:bg-blue-800 active:scale-[0.99]"
                >
                  <span className="truncate">Update Stop #{stop.stopSequence}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              )}
            </div>
          </article>
        );
      })}

      {/* Return to Warehouse */}
      <section
        className={`rounded-2xl border bg-white p-3.5 ${
          allResolved && !returned ? 'border-emerald-500' : 'border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                returned
                  ? 'bg-emerald-600 text-white'
                  : allResolved
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-100 text-slate-500'
              }`}
            >
              <Flag className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Kembali ke Gudang
              </span>
              <h3 className="truncate text-xs font-extrabold text-slate-900">
                {trip.plantCode} — Gudang Armstrong
              </h3>
            </div>
          </div>

          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
            {trip.returnedAt
              ? formatShortDateTimeWib(trip.returnedAt)
              : `Est ${formatShortDateTimeWib(trip.estimatedReturnAt)}`}
          </span>
        </div>

        <div className="mt-3">
          {returned ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-center text-xs font-bold text-emerald-800">
              <CheckCircle2 className="mr-1 inline h-4 w-4" />
              {trip.tripHealth === 'FAILED'
                ? 'Trip Ditutup (Gagal / Reschedule)'
                : `Trip Selesai • Kembali di ${trip.plantCode}`}
            </div>
          ) : allResolved ? (
            <button
              type="button"
              onClick={onOpenReturnSheet}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 text-xs font-extrabold text-white transition hover:bg-emerald-700"
            >
              <Warehouse className="h-4 w-4" />
              <span>Konfirmasi Kembali ke Gudang ({trip.plantCode})</span>
            </button>
          ) : (
            <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>Aktif setelah semua tujuan selesai.</span>
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
