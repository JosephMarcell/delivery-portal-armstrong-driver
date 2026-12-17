'use client';

import { MessageCircle, Phone, UserCheck, X } from 'lucide-react';
import {
  normalizeTelPhone,
  normalizeWhatsappPhone,
} from '@/lib/delivery-progress/format';
import type { OrderTrackingTimeline } from '@/lib/delivery-progress/types';

interface PicContactSheetProps {
  stop: OrderTrackingTimeline | null;
  onClose: () => void;
}

export function PicContactSheet({ stop, onClose }: PicContactSheetProps) {
  if (!stop) return null;

  const telNumber = normalizeTelPhone(stop.customerPhone);
  const waNumber = normalizeWhatsappPhone(stop.customerPhone);
  const waText = encodeURIComponent(
    `Halo ${stop.customerContactPerson ?? 'Bapak/Ibu'}, saya driver pengantar dari PT Armstrong Industri Indonesia untuk DO ${stop.deliveryNo} (${stop.customerName}).`,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/70 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pic-sheet-title"
    >
      <div className="w-full max-w-[480px] rounded-t-3xl bg-white p-4 pb-safe shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <UserCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3 id="pic-sheet-title" className="text-sm font-extrabold text-slate-900">
                Kontak PIC Customer
              </h3>
              <p className="truncate text-[11px] text-slate-500">{stop.customerName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kontak PIC"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500">Nama PIC</span>
            <span className="font-extrabold text-slate-900">
              {stop.customerContactPerson ?? 'PIC Gudang Customer'}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-200/80 pt-2">
            <span className="text-[11px] font-semibold text-slate-500">Nomor Telepon</span>
            <span className="font-mono font-extrabold text-slate-900">
              {stop.customerPhone ?? 'Belum tercatat'}
            </span>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          {telNumber ? (
            <a
              href={`tel:${telNumber}`}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-blue-700 px-3 py-3 text-xs font-extrabold text-white shadow-sm hover:bg-blue-800"
            >
              <Phone className="h-4 w-4" />
              <span>Telepon</span>
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-200 px-3 py-3 text-xs font-bold text-slate-400"
            >
              <Phone className="h-4 w-4" />
              <span>Tidak Ada No.</span>
            </button>
          )}

          {waNumber ? (
            <a
              href={`https://wa.me/${waNumber}?text=${waText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-3 py-3 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" />
              <span>WhatsApp</span>
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-200 px-3 py-3 text-xs font-bold text-slate-400"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Tidak Ada WA</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
