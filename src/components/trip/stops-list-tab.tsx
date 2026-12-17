'use client';

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  MapPin,
  Navigation,
  Warehouse,
} from 'lucide-react';
import { formatTimeWib } from '@/lib/delivery-progress/format';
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

function getStopBadgeMeta(stop: OrderTrackingTimeline): {
  label: string;
  className: string;
  borderClass: string;
  stopLabelClass: string;
} {
  const isCompleted =
    stop.completedAt !== null || stop.stopDisplayStatus === 'COMPLETED';
  const isUnloadingFinished =
    !isCompleted &&
    stop.unloadingStartedAt !== null &&
    stop.unloadingCompletedAt !== null;
  const isUnloadingRunning =
    !isCompleted &&
    stop.unloadingStartedAt !== null &&
    stop.unloadingCompletedAt === null;
  const isArrived = !isCompleted && !isUnloadingRunning && !isUnloadingFinished && stop.arrivedAt !== null;

  if (isCompleted) {
    return {
      label: `Selesai • ${formatTimeWib(stop.completedAt)}`,
      className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      borderClass: 'border-slate-200',
      stopLabelClass: 'text-emerald-700',
    };
  }
  if (stop.delayMinutes > 0 || stop.stopDisplayStatus === 'IN_TRANSIT_LATE') {
    return {
      label: `Telat +${stop.delayMinutes} mnt`,
      className: 'border-rose-200 bg-rose-50 text-rose-800',
      borderClass: 'border-rose-300 ring-2 ring-rose-500/10',
      stopLabelClass: 'text-rose-700',
    };
  }
  if (isUnloadingFinished) {
    return {
      label: 'Siap POD',
      className: 'border-blue-200 bg-blue-50 text-blue-800',
      borderClass: 'border-blue-500 ring-2 ring-blue-500/15',
      stopLabelClass: 'text-blue-700',
    };
  }
  if (isUnloadingRunning) {
    return {
      label: 'Sedang Bongkar',
      className: 'border-sky-200 bg-sky-50 text-sky-800',
      borderClass: 'border-sky-500 ring-2 ring-sky-500/15',
      stopLabelClass: 'text-blue-700',
    };
  }
  if (isArrived) {
    return {
      label: `Tiba • ${formatTimeWib(stop.arrivedAt)}`,
      className: 'border-indigo-200 bg-indigo-50 text-indigo-800',
      borderClass: 'border-indigo-500 ring-2 ring-indigo-500/15',
      stopLabelClass: 'text-blue-700',
    };
  }
  if (stop.stopDisplayStatus === 'IN_TRANSIT' || stop.stopDisplayStatus === 'DISPATCHED') {
    return {
      label: stop.stopDisplayStatus === 'DISPATCHED' ? 'Siap Jalan' : 'Menuju Lokasi',
      className: 'border-blue-200 bg-blue-50 text-blue-800',
      borderClass: 'border-blue-500 ring-2 ring-blue-500/15',
      stopLabelClass: 'text-blue-700',
    };
  }
  return {
    label: 'Menunggu Giliran',
    className: 'border-slate-200 bg-slate-100 text-slate-600',
    borderClass: 'border-slate-200',
    stopLabelClass: 'text-slate-500',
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
  const allStopsCompleted =
    stops.length > 0 &&
    stops.every(
      (s) =>
        s.completedAt !== null ||
        s.stopDisplayStatus === 'COMPLETED' ||
        s.doStatus.toUpperCase() === 'RECEIVED',
    );
  const isReturned = trip.returnedAt !== null || trip.tripHealth === 'COMPLETED';

  return (
    <div className="space-y-3">
      {/* Origin Warehouse Card */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <Warehouse className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Origin • Berangkat {formatTimeWib(trip.departureAt)}
            </span>
            <h2 className="truncate text-xs font-extrabold text-slate-900">
              {trip.plantCode} — Gudang Armstrong
            </h2>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[10px] font-extrabold text-blue-700">
          Berangkat
        </span>
      </div>

      {/* Drop Point Cards (1 Stop = 1 DO) */}
      {stops.map((stop) => {
        const isDone =
          stop.completedAt !== null || stop.stopDisplayStatus === 'COMPLETED';
        const isSelected = stop.deliveryOrderId === selectedStopId;
        const badge = getStopBadgeMeta(stop);
        const hasIssue = Boolean(stop.latestIssueCategory || stop.latestNote);

        return (
          <article
            key={stop.deliveryOrderId}
            className={`rounded-2xl border bg-white p-3.5 shadow-xs transition ${
              isSelected && !isDone
                ? 'border-blue-600 ring-2 ring-blue-600/15'
                : badge.borderClass
            }`}
          >
            {/* 1. STOP # & Status Pill */}
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-[11px] font-extrabold uppercase tracking-wider ${badge.stopLabelClass}`}
              >
                STOP #{stop.stopSequence}
              </span>
              <span
                className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${badge.className}`}
              >
                {badge.label}
              </span>
            </div>

            {/* 2. Customer Name */}
            <h3 className="mt-1.5 text-sm font-extrabold leading-snug text-slate-900">
              {stop.customerName}
            </h3>

            {/* 3. Lokasi */}
            {stop.customerAddress && (
              <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-snug text-slate-600">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>{stop.customerAddress}</span>
              </p>
            )}

            {/* 4. Nomor DO */}
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
              <span className="font-semibold">No. DO:</span>
              <span className="rounded-md border border-slate-200/80 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                {stop.deliveryNo}
              </span>
            </div>

            {/* 5. ETA - Window Time - Muatan */}
            <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-xl border border-slate-100 bg-slate-50 p-2 text-[11px]">
              <div>
                <span className="block text-[9px] font-bold uppercase text-slate-400">
                  {stop.arrivedAt ? 'Tiba Aktual' : 'ETA'}
                </span>
                <span className="font-bold text-slate-800">
                  {formatTimeWib(stop.arrivedAt ?? stop.estimatedEta ?? stop.eta)}
                </span>
              </div>
              <div>
                <span className="flex items-center gap-1 text-[9px] font-bold uppercase text-slate-400">
                  Window Time
                  {stop.isStrictWindow && (
                    <span className="rounded bg-rose-100 px-1 text-[8px] font-extrabold text-rose-700">
                      Strict
                    </span>
                  )}
                </span>
                <span className="font-bold text-slate-800">
                  {stop.customerWindowTime1 ?? 'Fleksibel'}
                </span>
              </div>
              <div>
                <span className="block text-[9px] font-bold uppercase text-slate-400">
                  Muatan
                </span>
                <span className="font-bold text-slate-800">
                  {stop.volumeCbm !== null ? `${stop.volumeCbm} m³` : '—'} • {stop.totalBoxes}{' '}
                  Box
                </span>
              </div>
            </div>

            {/* Latest Issue / Delay Alert */}
            {hasIssue && (
              <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <div className="min-w-0">
                  {stop.latestIssueCategory && (
                    <span className="font-extrabold">
                      {STOP_ISSUE_CATEGORY_LABELS[stop.latestIssueCategory]}
                      {stop.latestNote ? ': ' : ''}
                    </span>
                  )}
                  {stop.latestNote && <span>{stop.latestNote}</span>}
                </div>
              </div>
            )}

            {/* 6. Maps - Update Status Stop # */}
            <div className="mt-3 flex items-center gap-2">
              <a
                href={buildGoogleMapsUrl(stop)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
              >
                <Navigation className="h-3.5 w-3.5 text-blue-600" />
                <span>Maps</span>
              </a>

              {isDone ? (
                <button
                  type="button"
                  onClick={() => onSelectStop(stop.deliveryOrderId)}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-extrabold text-emerald-800 transition hover:bg-emerald-100"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span className="truncate">Detail POD Stop #{stop.stopSequence}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectStop(stop.deliveryOrderId)}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3 text-xs font-extrabold text-white shadow-sm shadow-blue-700/20 transition hover:bg-blue-800 active:scale-[0.99]"
                >
                  <span className="truncate">Update Status Stop #{stop.stopSequence}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              )}
            </div>
          </article>
        );
      })}

      {/* Final Stage: Return to Warehouse Card */}
      <section
        className={`rounded-2xl border bg-white p-3.5 shadow-xs ${
          allStopsCompleted && !isReturned
            ? 'border-emerald-500 ring-2 ring-emerald-500/20'
            : 'border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                isReturned
                  ? 'bg-emerald-600 text-white'
                  : allStopsCompleted
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-200 text-slate-500'
              }`}
            >
              <Flag className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Tahap Akhir • Kembali ke Gudang
              </span>
              <h3 className="truncate text-xs font-extrabold text-slate-900">
                {trip.plantCode} — Gudang Armstrong
              </h3>
            </div>
          </div>

          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
              isReturned
                ? 'bg-emerald-100 text-emerald-800'
                : allStopsCompleted
                  ? 'bg-blue-100 text-blue-800'
                  : 'bg-slate-100 text-slate-500'
            }`}
          >
            {isReturned
              ? `Tiba ${formatTimeWib(trip.returnedAt)}`
              : allStopsCompleted
                ? 'Siap Kembali'
                : `Est ${formatTimeWib(trip.estimatedReturnAt)}`}
          </span>
        </div>

        <div className="mt-3">
          {isReturned ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-center text-xs font-bold text-emerald-800">
              <CheckCircle2 className="mr-1 inline h-4 w-4" />
              Trip Selesai &amp; Armada Kembali di {trip.plantCode}
              {trip.returnNotes ? (
                <p className="mt-1 text-[11px] font-medium text-emerald-700">
                  Catatan: {trip.returnNotes}
                </p>
              ) : null}
            </div>
          ) : allStopsCompleted ? (
            <button
              type="button"
              onClick={onOpenReturnSheet}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-3 text-xs font-extrabold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700"
            >
              <Warehouse className="h-4 w-4" />
              <span>Konfirmasi Tiba Kembali di Gudang ({trip.plantCode})</span>
            </button>
          ) : (
            <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>
                Tombol konfirmasi kembali aktif otomatis setelah seluruh drop point selesai.
              </span>
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
