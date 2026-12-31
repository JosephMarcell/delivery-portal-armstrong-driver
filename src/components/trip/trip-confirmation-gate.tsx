'use client';

import { Boxes, CheckCircle2, MapPin, QrCode, Truck, User, Warehouse } from 'lucide-react';
import {
  formatShortDateTimeWib,
  formatTripScheduleDateLabel,
} from '@/lib/delivery-progress/format';
import { isStopCompleted, isStopFailed } from '@/lib/delivery-progress/stop-state';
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
  const scheduleDateLabel = formatTripScheduleDateLabel(orderTimelines, trip.departureAt);

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-slate-200 bg-white px-4 py-5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
          Konfirmasi Pengiriman
        </span>
        <h1 className="mt-1 font-mono text-xl font-extrabold text-slate-900">
          {trip.shipmentNo}
        </h1>
        <p className="mt-0.5 text-xs text-slate-500">
          PT Armstrong Industri Indonesia • Plant {trip.plantCode} • Jadwal {scheduleDateLabel}
        </p>
      </header>

      <main className="flex-1 space-y-3.5 p-4 pb-8">
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-slate-50 p-2.5">
              <span className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
                <User className="h-3 w-3" /> Supir
              </span>
              <p className="mt-0.5 font-bold text-slate-900">
                {trip.driverName ?? 'Belum ditetapkan'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <span className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
                <Truck className="h-3 w-3" /> Armada
              </span>
              <p className="mt-0.5 font-bold text-slate-900">
                {trip.assignedFleetType} {trip.vehicleNo ? `(${trip.vehicleNo})` : ''}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <span className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
                <MapPin className="h-3 w-3" /> Zona
              </span>
              <p className="mt-0.5 font-bold text-slate-900">{trip.routeZoneName}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <span className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
                <Warehouse className="h-3 w-3" /> Berangkat
              </span>
              <p className="mt-0.5 font-bold text-slate-900">
                {formatShortDateTimeWib(trip.departureAt)} WIB
              </p>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
              <Boxes className="h-4 w-4 text-slate-500" />
              {orderTimelines.length} Tujuan (DO)
            </span>
            <span className="font-bold text-slate-900">
              {trip.totalBoxes} Box • {trip.totalVolumeCbm} m³
            </span>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Urutan Tujuan
          </h2>
          <div className="mt-2.5 space-y-2">
            {orderTimelines.map((stop) => {
              const done = isStopCompleted(stop);
              const failed = isStopFailed(stop);
              return (
                <div
                  key={stop.deliveryOrderId}
                  className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-xs"
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold text-white ${
                      failed ? 'bg-rose-600' : done ? 'bg-emerald-600' : 'bg-blue-700'
                    }`}
                  >
                    {stop.stopSequence}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-slate-900">{stop.customerName}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      <span className="font-mono font-semibold text-slate-700">
                        {stop.deliveryNo}
                      </span>
                      {stop.isMultiBatch && stop.batchNo ? ` • Batch #${stop.batchNo}` : ''}
                      {' • ETA '}
                      {formatShortDateTimeWib(stop.eta)}
                    </p>
                  </div>
                  {done && (
                    <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      Selesai
                    </span>
                  )}
                  {failed && (
                    <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                      Gagal
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={onConfirm}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-extrabold text-white transition hover:bg-blue-800 active:scale-[0.99]"
          >
            <CheckCircle2 className="h-5 w-5" />
            <span>Konfirmasi &amp; Mulai</span>
          </button>

          <button
            type="button"
            onClick={onScanAnother}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <QrCode className="h-4 w-4 text-slate-500" />
            <span>Scan QR Lain</span>
          </button>
        </div>
      </main>
    </div>
  );
}
