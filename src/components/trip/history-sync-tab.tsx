'use client';

import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  CloudUpload,
  Loader2,
  RefreshCw,
  Smartphone,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { formatDateTimeWib, formatTimeWib } from '@/lib/delivery-progress/format';
import {
  STOP_ISSUE_CATEGORY_LABELS,
  type TripActivityEvent,
  type TripProgressAction,
} from '@/lib/delivery-progress/types';
import type { QueuedDriverMutation } from '@/lib/offline/types';

interface HistorySyncTabProps {
  isOnline: boolean;
  isMockMode: boolean;
  isSimulatingOffline: boolean;
  queueItems: QueuedDriverMutation[];
  isSyncing: boolean;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  events: TripActivityEvent[];
  onToggleMockOffline: () => void;
  onTriggerSync: (retryFailed: boolean) => void;
  onDiscardQueueItem: (item: QueuedDriverMutation) => void;
}

const ACTION_META: Record<
  TripProgressAction,
  { label: string; className: string }
> = {
  MARK_ARRIVED: {
    label: 'Tiba di Lokasi',
    className: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  START_UNLOADING: {
    label: 'Mulai Bongkar',
    className: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  FINISH_UNLOADING: {
    label: 'Selesai Bongkar',
    className: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  MARK_COMPLETED: {
    label: 'POD Selesai',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  LOG_REMARK: {
    label: 'Kendala / Delay',
    className: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  MARK_RETURNED: {
    label: 'Kembali ke Gudang',
    className: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  UPDATE_STOP_DETAILS: {
    label: 'Koreksi Admin',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  UPDATE_RETURN_DETAILS: {
    label: 'Koreksi Kembali',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

export function HistorySyncTab({
  isOnline,
  isMockMode,
  isSimulatingOffline,
  queueItems,
  isSyncing,
  lastSyncedAt,
  lastSyncError,
  events,
  onToggleMockOffline,
  onTriggerSync,
  onDiscardQueueItem,
}: HistorySyncTabProps) {
  const failedCount = queueItems.filter((i) => i.status === 'FAILED').length;
  const pendingCount = queueItems.filter((i) => i.status !== 'FAILED').length;

  return (
    <div className="space-y-3.5">
      {/* Network & Sync Control Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isOnline
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-100 text-amber-700'
              }`}
            >
              {isOnline ? <Wifi className="h-5 w-5" /> : <WifiOff className="h-5 w-5" />}
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Status Koneksi &amp; Antrean Offline
              </h2>
              <p className="text-[11px] text-slate-500">
                {isOnline
                  ? 'Terhubung — sinkronisasi otomatis aktif'
                  : 'Sedang offline — update tersimpan di perangkat'}
              </p>
            </div>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
              isOnline
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {isOnline ? 'Online' : 'Offline'}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-xl bg-slate-50 p-2.5">
            <span className="block text-[10px] font-bold uppercase text-slate-400">
              Antrean Lokal
            </span>
            <span className="mt-0.5 block font-extrabold text-slate-900">
              {pendingCount} Menunggu • {failedCount} Gagal
            </span>
          </div>
          <div className="rounded-xl bg-slate-50 p-2.5">
            <span className="block text-[10px] font-bold uppercase text-slate-400">
              Terakhir Sync
            </span>
            <span className="mt-0.5 block font-extrabold text-slate-900">
              {lastSyncedAt ? formatTimeWib(lastSyncedAt) : 'Belum ada'}
            </span>
          </div>
        </div>

        {lastSyncError && (
          <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-800">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
            <span>{lastSyncError}</span>
          </div>
        )}

        <div className="mt-3 flex flex-col gap-2">
          {queueItems.length > 0 && (
            <button
              type="button"
              disabled={!isOnline || isSyncing}
              onClick={() => onTriggerSync(failedCount > 0)}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-3 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-blue-800 disabled:opacity-50"
            >
              {isSyncing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              <span>
                {failedCount > 0
                  ? `Coba Ulang Sync (${queueItems.length} Item)`
                  : `Sync Sekarang (${pendingCount} Item)`}
              </span>
            </button>
          )}

          {isMockMode && (
            <button
              type="button"
              onClick={onToggleMockOffline}
              className={`flex min-h-[42px] w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition ${
                isSimulatingOffline
                  ? 'border-amber-400 bg-amber-50 text-amber-900'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>Simulasikan Mode Offline (Uji Coba Antrean)</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                  isSimulatingOffline
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {isSimulatingOffline ? 'AKTIF' : 'NONAKTIF'}
              </span>
            </button>
          )}
        </div>
      </section>

      {/* Queued Offline Mutations */}
      {queueItems.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-white p-4 shadow-xs">
          <div className="mb-2.5 flex items-center gap-2">
            <CloudUpload className="h-4 w-4 text-amber-600" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Antrean Sinkronisasi ({queueItems.length})
            </h3>
          </div>

          <div className="space-y-2">
            {queueItems.map((item) => {
              const meta = ACTION_META[item.action];
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                      {item.deliveryNo && (
                        <span className="font-mono text-[11px] font-bold text-slate-700">
                          {item.deliveryNo}
                        </span>
                      )}
                      {item.photoBlobKey && (
                        <span className="inline-flex items-center gap-1 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-800">
                          <Camera className="h-3 w-3" /> Foto
                        </span>
                      )}
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        item.status === 'FAILED'
                          ? 'bg-rose-100 text-rose-800'
                          : item.status === 'SYNCING'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {item.status === 'FAILED'
                        ? 'Gagal'
                        : item.status === 'SYNCING'
                          ? 'Mengirim...'
                          : 'Menunggu'}
                    </span>
                  </div>

                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Waktu Aksi: <strong>{formatDateTimeWib(item.createdAt)}</strong>
                  </p>

                  {item.lastError && (
                    <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800">
                      <span>{item.lastError}</span>
                      {item.status === 'FAILED' && (
                        <button
                          type="button"
                          onClick={() => onDiscardQueueItem(item)}
                          title="Buang item gagal dari antrean"
                          className="shrink-0 text-rose-700 hover:text-rose-900"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Trip Activity Events Timeline */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-blue-700" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Riwayat Aktivitas Trip
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-slate-400">
            {events.length} Kejadian
          </span>
        </div>

        {events.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
            Belum ada aktivitas tercatat untuk pengiriman ini.
          </div>
        ) : (
          <div className="space-y-2.5">
            {events.map((ev) => {
              const meta = ACTION_META[ev.progressAction];
              return (
                <div
                  key={ev.id}
                  className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                      {ev.stopSequence !== null && (
                        <span className="text-[11px] font-bold text-slate-700">
                          Stop #{ev.stopSequence}
                        </span>
                      )}
                      {ev.deliveryNo && (
                        <span className="font-mono text-[10px] font-semibold text-slate-500">
                          ({ev.deliveryNo})
                        </span>
                      )}
                    </div>

                    <span className="font-mono text-[10px] font-bold text-slate-500">
                      {formatTimeWib(ev.occurredAt ?? ev.recordedAt)}
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                      <Smartphone className="h-3 w-3 text-slate-400" />
                      {ev.source === 'DRIVER_APP' ? 'Driver App' : 'Portal Admin'}
                    </span>
                    <span>•</span>
                    <span>{ev.actorName}</span>
                    {ev.receivedByName && (
                      <>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          {ev.receivedByName}
                        </span>
                      </>
                    )}
                  </div>

                  {(ev.issueCategory || ev.notes) && (
                    <div className="mt-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-700">
                      {ev.issueCategory && (
                        <span className="font-bold text-amber-800">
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
    </div>
  );
}
