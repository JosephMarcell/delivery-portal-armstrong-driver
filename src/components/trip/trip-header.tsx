'use client';

import Link from 'next/link';
import {
  CloudUpload,
  ContactRound,
  Loader2,
  QrCode,
  Truck,
} from 'lucide-react';
import type { ProgressTripRow } from '@/lib/delivery-progress/types';

interface TripHeaderProps {
  trip: ProgressTripRow;
  isOnline: boolean;
  pendingCount: number;
  failedCount: number;
  isSyncing: boolean;
  onTriggerSync: () => void;
}

export function TripHeader({
  trip,
  isOnline,
  pendingCount,
  failedCount,
  isSyncing,
  onTriggerSync,
}: TripHeaderProps) {
  const isDelayed = trip.tripHealth === 'DELAYED';
  const isCompleted = trip.tripHealth === 'COMPLETED';
  const totalQueued = pendingCount + failedCount;
  const progressPercent = Math.max(
    0,
    Math.min(100, Math.round(trip.progressPercent)),
  );
  const plantCode = trip.plantCode?.trim() || '';
  const fleetLabel = [
    trip.assignedFleetType,
    trip.vehicleNo ? `(${trip.vehicleNo})` : '',
  ]
    .filter(Boolean)
    .join(' ');
  const driverLabel = trip.driverName?.trim() || 'Driver';

  const progressBarClass = isDelayed ? 'bg-amber-500' : 'bg-emerald-500';
  const progressLabelClass = isDelayed ? 'text-amber-700' : 'text-emerald-700';
  const healthLabel = isCompleted
    ? 'Trip Selesai'
    : isDelayed
      ? 'Delay Warning'
      : 'On-Schedule';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-gradient-to-b from-[#eff6ff] via-[#f8fafc] to-white px-3.5 pb-3 pt-3 text-slate-900 shadow-xs">
      {/* Row 1: App badge & QR back */}
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="inline-flex items-center rounded-lg border border-blue-200 bg-blue-100/80 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-blue-800">
          DRIVER DELIVERY APP
        </span>

        <Link
          href="/"
          aria-label="Kembali ke pemindai QR"
          title="Scan QR / Ganti Trip"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-2xs transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 active:scale-95"
        >
          <QrCode className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Row 2: Company & plant */}
      <p className="mb-2.5 truncate text-[13px] font-semibold leading-snug text-slate-700">
        PT Armstrong Industri Indonesia
        {plantCode ? (
          <>
            <span className="mx-1.5 text-slate-400">•</span>
            <span className="font-bold text-slate-800">{plantCode}</span>
          </>
        ) : null}
      </p>

      {/* Row 3: Summary card */}
      <div className="space-y-2 rounded-2xl border border-blue-200/70 bg-blue-50/45 p-2.5">
        <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/90 bg-white px-3 py-2 shadow-2xs">
          <div className="min-w-0 flex-1">
            <span className="block text-[10px] font-semibold leading-tight text-slate-500">
              Shipping No
            </span>
            <p className="mt-0.5 truncate text-[15px] font-extrabold leading-snug tracking-tight text-slate-900 tabular-nums">
              {trip.shipmentNo}
            </p>
          </div>
          <div className="min-w-0 max-w-[46%] shrink-0 text-right">
            <span className="block text-[10px] font-semibold leading-tight text-slate-500">
              Zona Tujuan
            </span>
            <p className="mt-0.5 truncate text-[15px] font-extrabold leading-snug text-amber-700">
              {trip.routeZoneName}
            </p>
          </div>
        </div>

        <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/90 bg-white px-3 py-2 shadow-2xs">
          <div className="min-w-0 flex-1">
            <span className="block text-[10px] font-semibold leading-tight text-slate-500">
              Class Kendaraan
            </span>
            <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs font-semibold leading-snug text-slate-800">
              <Truck className="h-3.5 w-3.5 shrink-0 text-blue-600" />
              <span className="truncate">{fleetLabel}</span>
            </p>
          </div>
          <div className="min-w-0 max-w-[44%] shrink-0 text-right">
            <span className="block text-[10px] font-semibold leading-tight text-slate-500">
              Supir
            </span>
            <p className="mt-0.5 inline-flex max-w-full items-center justify-end gap-1.5 text-xs font-semibold leading-snug text-slate-800">
              <ContactRound className="h-3.5 w-3.5 shrink-0 text-blue-600" />
              <span className="truncate">{driverLabel}</span>
            </p>
          </div>
        </div>

        <div className="px-0.5 pt-0.5">
          <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-600">Progress Pengiriman</span>
            <span className={`font-extrabold ${progressLabelClass}`}>
              {progressPercent}% • {healthLabel}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Progress pengiriman"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 w-full overflow-hidden rounded-full bg-slate-200/90"
          >
            <div
              className={`h-full rounded-full transition-all duration-500 ${progressBarClass}`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Row 4: Offline queue banner */}
      {totalQueued > 0 && (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-900">
          <span className="flex items-center gap-1.5 font-semibold">
            {isSyncing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-700" />
            ) : (
              <CloudUpload className="h-3.5 w-3.5 text-amber-700" />
            )}
            {isSyncing
              ? 'Menyinkronkan antrean lokal...'
              : `${totalQueued} update menunggu sinkronisasi`}
          </span>
          {isOnline && !isSyncing && (
            <button
              type="button"
              onClick={onTriggerSync}
              className="shrink-0 font-extrabold text-amber-950 underline underline-offset-2"
            >
              Sync Sekarang
            </button>
          )}
        </div>
      )}
    </header>
  );
}
