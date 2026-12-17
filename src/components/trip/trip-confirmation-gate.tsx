'use client';

import {
  Boxes,
  CheckCircle2,
  MapPin,
  QrCode,
  Truck,
  User,
  Warehouse,
} from 'lucide-react';
import { formatTimeWib } from '@/lib/delivery-progress/format';
import type { TripTrackingDetailResponse } from '@/lib/delivery-progress/types';

interface TripConfirmationGateProps {
  detail: TripTrackingDetailResponse;
  onConfirm: () => void;
  onScanAnother: () => void;
}

export function TripConfirmationGate({
  detail,
  onConfirm,
  onScanAnother,
}: TripConfirmationGateProps) {
  const { trip, orderTimelines } = detail;

  return (
    <div className="flex flex-1 flex-col">
      {/* Header */}
      <header className="border-b border-slate-200/90 bg-gradient-to-b from-[#eff6ff] via-[#f8fafc] to-white px-4 pb-5 pt-5 text-slate-900 shadow-xs">
        <span className="inline-block rounded-md border border-blue-200 bg-blue-100/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-800">
          KONFIRMASI PENGIRIMAN
        </span>
        <h1 className="mt-2 font-mono text-xl font-extrabold tracking-wide text-slate-900">
          {trip.shipmentNo}
        </h1>
        <p className="mt-0.5 text-xs font-medium text-slate-600">
          PT Armstrong Industri Indonesia • Plant {trip.plantCode}
        </p>
      </header>

      <main className="flex-1 space-y-3.5 p-4 pb-8">
        {/* Vehicle & Driver Summary Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Detail Armada &amp; Pengemudi
          </h2>

          <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-slate-50 p-2.5">
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-400">
                <User className="h-3 w-3" /> Driver
              </span>
              <p className="mt-0.5 font-extrabold text-slate-900">
                {trip.driverName ?? 'Belum ditetapkan'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-400">
                <Truck className="h-3 w-3" /> Armada
              </span>
              <p className="mt-0.5 font-extrabold text-slate-900">
                {trip.assignedFleetType} {trip.vehicleNo ? `(${trip.vehicleNo})` : ''}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-400">
                <MapPin className="h-3 w-3" /> Zona Rute
              </span>
              <p className="mt-0.5 font-extrabold text-slate-900">{trip.routeZoneName}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-400">
                <Warehouse className="h-3 w-3" /> Berangkat
              </span>
              <p className="mt-0.5 font-extrabold text-slate-900">
                {formatTimeWib(trip.departureAt)}
              </p>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50/70 px-3 py-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-blue-900">
              <Boxes className="h-4 w-4 text-blue-700" />
              {orderTimelines.length} Drop Point (DO)
            </span>
            <span className="font-extrabold text-blue-800">
              {trip.totalBoxes} Box • {trip.totalVolumeCbm} m³
            </span>
          </div>
        </section>

        {/* Stops Preview List */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Urutan Tujuan Pengiriman
          </h2>
          <div className="mt-3 space-y-2.5">
            {orderTimelines.map((stop) => {
              const isDone =
                stop.completedAt !== null || stop.stopDisplayStatus === 'COMPLETED';
              return (
                <div
                  key={stop.deliveryOrderId}
                  className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-xs"
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold text-white ${
                      isDone ? 'bg-emerald-600' : 'bg-blue-700'
                    }`}
                  >
                    {stop.stopSequence}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-extrabold text-slate-900">
                      {stop.customerName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      DO <span className="font-mono font-bold">{stop.deliveryNo}</span> • ETA{' '}
                      {formatTimeWib(stop.eta)}
                    </p>
                  </div>
                  {isDone && (
                    <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      Selesai
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Confirmation Buttons */}
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={onConfirm}
            className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-blue-700 px-4 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-blue-700/25 transition hover:bg-blue-800 active:scale-[0.99]"
          >
            <CheckCircle2 className="h-5 w-5" />
            <span>Konfirmasi &amp; Mulai Pengiriman</span>
          </button>

          <button
            type="button"
            onClick={onScanAnother}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 py-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <QrCode className="h-4 w-4 text-slate-500" />
            <span>Bukan Trip Saya — Scan QR Lain</span>
          </button>
        </div>
      </main>
    </div>
  );
}
