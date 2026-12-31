'use client';

import { Boxes, Package, X } from 'lucide-react';
import type { OrderTrackingTimeline } from '@/lib/delivery-progress/types';

interface ItemDetailSheetProps {
  stop: OrderTrackingTimeline | null;
  onClose: () => void;
}

export function ItemDetailSheet({ stop, onClose }: ItemDetailSheetProps) {
  if (!stop) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-sheet-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[448px] rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Package className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3 id="item-sheet-title" className="text-sm font-extrabold text-slate-900">
                Rincian Barang DO {stop.deliveryNo}
                {stop.isMultiBatch && stop.batchNo ? ` (Batch #${stop.batchNo})` : ''}
              </h3>
              <p className="truncate text-[11px] text-slate-500">
                Stop #{stop.stopSequence} • {stop.customerName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail barang"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
          <span className="font-semibold text-slate-600">
            Total {stop.items.length} Item
          </span>
          <span className="inline-flex items-center gap-1.5 font-extrabold text-slate-900">
            <Boxes className="h-3.5 w-3.5 text-blue-600" />
            {stop.totalBoxes} Box • {stop.volumeCbm !== null ? `${stop.volumeCbm} m³` : '—'}
          </span>
        </div>

        <div className="mt-3 max-h-[48vh] space-y-2 overflow-y-auto pr-0.5">
          {stop.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
              Detail item tidak tersedia pada surat jalan ini.
            </div>
          ) : (
            stop.items.map((item, idx) => (
              <div
                key={`${item.erpItemCode}-${item.soNo}-${idx}`}
                className="rounded-xl border border-slate-200 bg-white p-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] font-bold text-blue-700">
                      {item.erpItemCode}
                    </span>
                    <p className="mt-0.5 font-bold text-slate-900">{item.itemName}</p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-1 font-mono text-[11px] font-extrabold text-slate-800">
                    {stop.isMultiBatch
                      ? `${item.qtyPrep} / ${item.qtyOrder} ${item.unitCode}`
                      : `${item.qtyPrep || item.qtyOrder} ${item.unitCode}`}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-1.5 text-[11px] text-slate-500">
                  <span>
                    SO: <strong className="font-mono text-slate-700">{item.soNo}</strong>
                  </span>
                  <span>
                    Jumlah Box: <strong className="text-slate-800">{item.boxCount}</strong>
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 min-h-[46px] w-full rounded-2xl border border-slate-200 bg-slate-100 px-4 py-3 text-xs font-extrabold text-slate-800 transition hover:bg-slate-200"
        >
          Tutup
        </button>
      </div>
    </div>
  );
}
