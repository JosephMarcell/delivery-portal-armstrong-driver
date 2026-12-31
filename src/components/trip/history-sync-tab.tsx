'use client';

import { CheckCircle2, Clock, RefreshCw, Smartphone } from 'lucide-react';
import { formatShortDateTimeWib } from '@/lib/delivery-progress/format';
import {
  STOP_ISSUE_CATEGORY_LABELS,
  type TripActivityEvent,
  type TripProgressAction,
} from '@/lib/delivery-progress/types';

interface HistorySyncTabProps {
  events: TripActivityEvent[];
  refreshing: boolean;
  onRefresh: () => void;
}

const ACTION_META: Record<
  TripProgressAction,
  { label: string; className: string }
> = {
  MARK_ARRIVED: {
    label: 'Tiba',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  START_UNLOADING: {
    label: 'Mulai Bongkar',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  FINISH_UNLOADING: {
    label: 'Selesai Bongkar',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  MARK_COMPLETED: {
    label: 'POD Selesai',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  LOG_REMARK: {
    label: 'Kendala',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  MARK_RETURNED: {
    label: 'Kembali ke Gudang',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  UPDATE_STOP_DETAILS: {
    label: 'Koreksi Admin',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  UPDATE_RETURN_DETAILS: {
    label: 'Koreksi Kembali',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  FAIL_STOPS: {
    label: 'Gagal / Reschedule',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  CONFIRM_MILKRUN_PICKUP: {
    label: 'Pickup Selesai',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
};

export function HistorySyncTab({ events, refreshing, onRefresh }: HistorySyncTabProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-slate-500" />
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
            Riwayat Aktivitas ({events.length})
          </h2>
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={onRefresh}
          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {events.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
          Belum ada aktivitas tercatat.
        </div>
      ) : (
        <div className="space-y-2.5">
          {events.map((ev) => {
            const meta = ACTION_META[ev.progressAction] ?? {
              label: ev.progressAction,
              className: 'bg-slate-100 text-slate-700 border-slate-200',
            };
            return (
              <div
                key={ev.id}
                className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.className}`}
                    >
                      {meta.label}
                    </span>
                    {ev.stopSequence !== null && (
                      <span className="text-[11px] font-bold text-slate-700">
                        Stop #{ev.stopSequence}
                      </span>
                    )}
                    {ev.deliveryNo && (
                      <span className="font-mono text-[10px] text-slate-500">
                        {ev.deliveryNo}
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[10px] font-semibold text-slate-500">
                    {formatShortDateTimeWib(ev.occurredAt ?? ev.recordedAt)}
                  </span>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                    <Smartphone className="h-3 w-3 text-slate-400" />
                    {ev.source === 'DRIVER_APP' ? 'Driver App' : 'Portal'}
                  </span>
                  <span>•</span>
                  <span>{ev.actorName}</span>
                  {ev.receivedByName && (
                    <>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        {ev.receivedByName}
                      </span>
                    </>
                  )}
                </div>

                {(ev.issueCategory || ev.notes) && (
                  <div className="mt-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-700">
                    {ev.issueCategory && (
                      <span className="font-semibold text-amber-800">
                        {STOP_ISSUE_CATEGORY_LABELS[ev.issueCategory]}
                        {ev.notes ? ' — ' : ''}
                      </span>
                    )}
                    {ev.notes && <span>{ev.notes}</span>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
