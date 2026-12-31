'use client';

import Link from 'next/link';
import { QrCode, RefreshCw, Truck, User } from 'lucide-react';
import { formatTripScheduleDateLabel } from '@/lib/delivery-progress/format';
import type { ProgressTripRow } from '@/lib/delivery-progress/types';

interface TripHeaderProps {
  trip: ProgressTripRow;
  refreshing: boolean;
  onRefresh: () => void;
}

export function TripHeader({ trip, refreshing, onRefresh }: TripHeaderProps) {
  const isDelayed = trip.tripHealth === 'DELAYED';
  const isCompleted = trip.tripHealth === 'COMPLETED';
  const isFailed = trip.tripHealth === 'FAILED';
  const progressPercent = Math.max(0, Math.min(100, Math.round(trip.progressPercent)));
  const scheduleDateLabel = formatTripScheduleDateLabel(trip.stops, trip.departureAt);

  const fleetLabel = [trip.assignedFleetType, trip.vehicleNo ? `(${trip.vehicleNo})` : '']
    .filter(Boolean)
    .join(' ');

  const progressBarClass = isFailed
    ? 'bg-rose-500'
    : isDelayed
      ? 'bg-amber-500'
      : 'bg-emerald-500';
  const healthTextClass = isFailed
    ? 'text-rose-700'
    : isDelayed
      ? 'text-amber-700'
      : 'text-emerald-700';
  const healthLabel = isFailed
    ? 'Gagal / Reschedule'
    : isCompleted
      ? 'Selesai'
      : isDelayed
        ? 'Terlambat'
        : 'On-Schedule';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white px-3.5 py-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            PT Armstrong • {trip.plantCode} • {scheduleDateLabel}
          </span>
          <h1 className="truncate font-mono text-sm font-extrabold text-slate-900">
            {trip.shipmentNo}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            disabled={refreshing}
            onClick={onRefresh}
            aria-label="Muat ulang status"
            title="Muat ulang"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <Link
            href="/"
            aria-label="Scan QR lain"
            title="Scan QR lain"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
          >
            <QrCode className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
        <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-slate-800">
          <Truck className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="truncate">{fleetLabel}</span>
        </span>
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="truncate">{trip.driverName ?? 'Driver'}</span>
        </span>
        <span className="font-semibold text-slate-700">{trip.routeZoneName}</span>
      </div>

      <div className="mt-2.5">
        <div className="mb-1 flex items-center justify-between text-[11px]">
          <span className="font-medium text-slate-500">Progress</span>
          <span className={`font-bold ${healthTextClass}`}>
            {progressPercent}% • {healthLabel}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Progress pengiriman"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200"
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${progressBarClass}`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>
    </header>
  );
}
