'use client';

import { useState, type FormEvent } from 'react';
import { AlertTriangle, Check, Loader2, X } from 'lucide-react';
import {
  STOP_ISSUE_CATEGORIES,
  type OrderTrackingTimeline,
  type StopIssueCategory,
} from '@/lib/delivery-progress/types';

interface IssueReportSheetProps {
  stop: OrderTrackingTimeline | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    issueCategory: StopIssueCategory;
    notes: string | null;
  }) => Promise<void>;
}

export function IssueReportSheet({
  stop,
  submitting,
  onClose,
  onSubmit,
}: IssueReportSheetProps) {
  const [selectedCategory, setSelectedCategory] = useState<StopIssueCategory>(
    stop?.latestIssueCategory ?? 'QUEUE_UNLOADING',
  );
  const [notes, setNotes] = useState(stop?.latestNote ?? '');
  const [error, setError] = useState<string | null>(null);

  if (!stop) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!selectedCategory && !notes.trim()) {
      setError('Pilih kategori kendala atau isi catatan terlebih dahulu.');
      return;
    }
    try {
      await onSubmit({
        issueCategory: selectedCategory,
        notes: notes.trim() || null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim laporan kendala.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="issue-sheet-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[448px] rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h3 id="issue-sheet-title" className="text-sm font-extrabold text-slate-900">
                Laporkan Kendala / Delay
              </h3>
              <p className="text-[11px] text-slate-500">
                Stop #{stop.stopSequence} • {stop.deliveryNo} — {stop.customerName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form kendala"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-3.5 space-y-3.5">
          <div>
            <p className="mb-2 text-xs font-extrabold text-slate-800">Pilih Kategori Kendala</p>
            <div className="grid max-h-[38vh] grid-cols-1 gap-2 overflow-y-auto pr-0.5">
              {STOP_ISSUE_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.code;
                return (
                  <button
                    key={cat.code}
                    type="button"
                    onClick={() => setSelectedCategory(cat.code)}
                    className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                      active
                        ? 'border-2 border-amber-500 bg-amber-50 font-bold text-slate-900'
                        : 'border-slate-200 bg-white font-semibold text-slate-700 hover:border-amber-300'
                    }`}
                  >
                    <span>{cat.label}</span>
                    {active && (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="issue-notes-input"
              className="mb-1.5 block text-xs font-extrabold text-slate-800"
            >
              Catatan Tambahan (Opsional)
            </label>
            <textarea
              id="issue-notes-input"
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Antri 4 armada di loading dock gate B, estimasi +25 menit"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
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
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 py-3 text-xs font-extrabold text-white shadow-md shadow-rose-600/20 transition hover:bg-rose-700 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Mengirim Laporan...</span>
              </>
            ) : (
              <span>Simpan &amp; Laporkan Kendala</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
