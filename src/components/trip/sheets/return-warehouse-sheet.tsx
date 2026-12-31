'use client';

import { useState, type FormEvent } from 'react';
import { Flag, Loader2, Warehouse, X } from 'lucide-react';
import type { ProgressTripRow } from '@/lib/delivery-progress/types';

interface ReturnWarehouseSheetProps {
  open: boolean;
  trip: ProgressTripRow;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (notes: string | null) => Promise<void>;
}

export function ReturnWarehouseSheet({
  open,
  trip,
  submitting,
  onClose,
  onConfirm,
}: ReturnWarehouseSheetProps) {
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const failedCount = trip.stops.filter(
    (s) => s.displayStatus === 'FAILED' || Boolean(s.failedAt),
  ).length;
  const completedCount = trip.stops.filter(
    (s) =>
      s.displayStatus !== 'FAILED' &&
      !s.failedAt &&
      (s.completedAt !== null || s.displayStatus === 'COMPLETED'),
  ).length;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await onConfirm(notes.trim() || null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal mengonfirmasi kembali ke gudang.',
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="return-sheet-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[448px] rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Warehouse className="h-5 w-5" />
            </span>
            <div>
              <h3 id="return-sheet-title" className="text-sm font-extrabold text-slate-900">
                Konfirmasi Tiba Kembali di Gudang
              </h3>
              <p className="text-[11px] text-slate-500">
                {trip.plantCode} • {trip.shipmentNo}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form kembali ke gudang"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-3.5 space-y-3.5">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            {failedCount > 0 ? (
              <>
                {completedCount} tujuan selesai, {failedCount} gagal/reschedule. Pastikan dokumen
                Surat Jalan &amp; barang kembali siap diserahkan ke admin gudang {trip.plantCode}.
              </>
            ) : (
              <>
                Seluruh {trip.stops.length} tujuan sudah selesai. Pastikan dokumen Surat Jalan serah
                terima siap diserahkan ke admin gudang {trip.plantCode}.
              </>
            )}
          </div>

          <div>
            <label
              htmlFor="return-notes-input"
              className="mb-1.5 block text-xs font-extrabold text-slate-800"
            >
              Catatan Kepulangan (Opsional)
            </label>
            <textarea
              id="return-notes-input"
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Surat Jalan sudah diserahkan ke admin gudang"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 text-xs font-extrabold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <Flag className="h-4 w-4" />
                <span>Selesaikan Trip &amp; Tiba di {trip.plantCode}</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
