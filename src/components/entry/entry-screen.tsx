'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Keyboard,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Truck,
  WifiOff,
} from 'lucide-react';
import { clearAllOfflineData, getCachedTrip } from '@/lib/offline/idb';
import {
  clearConfirmedShipments,
  getLastActiveShipmentCode,
} from '@/lib/offline/session';
import { useNetworkSync } from '@/lib/offline/use-network-sync';
import {
  getDriverProtocolAdapter,
  type SampleShipmentSummary,
} from '@/lib/protocol';
import { parseShipmentQrInput } from '@/lib/qr/parse-shipment-code';
import type { TripTrackingDetailResponse } from '@/lib/delivery-progress/types';
import { QrCameraScanner } from './qr-camera-scanner';

export function EntryScreen() {
  const router = useRouter();
  const adapter = getDriverProtocolAdapter();
  const network = useNetworkSync();

  const [scannerOpen, setScannerOpen] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [scanSuccessCode, setScanSuccessCode] = useState<string | null>(null);
  const [resumeTrip, setResumeTrip] = useState<TripTrackingDetailResponse | null>(null);
  const [resumeCode, setResumeCode] = useState<string | null>(null);
  const [demoResetDone, setDemoResetDone] = useState(false);

  const samples: SampleShipmentSummary[] =
    adapter.mode === 'mock' && adapter.listSampleShipments
      ? adapter.listSampleShipments()
      : [];

  useEffect(() => {
    let mounted = true;
    const code = getLastActiveShipmentCode();
    if (!code) return;

    void getCachedTrip(code).then((cached) => {
      if (!mounted) return;
      setResumeCode(code);
      if (cached?.data) {
        setResumeTrip(cached.data);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const navigateToTrip = useCallback(
    (code: string) => {
      setInputError(null);
      setScanSuccessCode(code);
      setScannerOpen(false);
      router.push(`/trip/${encodeURIComponent(code)}`);
    },
    [router],
  );

  const handleQrScanResult = useCallback(
    (raw: string) => {
      const parsed = parseShipmentQrInput(raw);
      if (!parsed) {
        setInputError(
          'QR Code tidak dikenali sebagai kode Shipping PT Armstrong. Coba pindai ulang atau masukkan kode manual.',
        );
        return;
      }
      navigateToTrip(parsed.code);
    },
    [navigateToTrip],
  );

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseShipmentQrInput(manualCode);
    if (!parsed) {
      setInputError(
        'Format kode tidak valid. Contoh: SI-NKB-260802001 (minimal 4 karakter huruf/angka/-/_).',
      );
      return;
    }
    navigateToTrip(parsed.code);
  };

  const handleResetDemo = async () => {
    adapter.resetDemoData?.();
    await clearAllOfflineData();
    clearConfirmedShipments();
    setResumeCode(null);
    setResumeTrip(null);
    setDemoResetDone(true);
    window.setTimeout(() => setDemoResetDone(false), 2500);
  };

  return (
    <div className="flex flex-1 flex-col">
      {/* Top Brand Header */}
      <header className="border-b border-slate-200/90 bg-gradient-to-b from-[#eff6ff] via-[#f8fafc] to-white px-4 pb-5 pt-5 text-slate-900 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-100/80 ring-1 ring-blue-200">
            <Truck className="h-5 w-5 text-blue-700" />
          </div>
          <div>
            <span className="inline-block rounded-md border border-blue-200 bg-blue-100/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-800">
              DRIVER DELIVERY APP
            </span>
            <h1 className="mt-1 text-base font-extrabold tracking-tight text-slate-900">
              PT Armstrong Industri Indonesia
            </h1>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          Scan QR Code pada surat jalan / jadwal pengiriman untuk mulai memperbarui status tiba,
          bongkar, hingga bukti serah terima (POD).
        </p>
      </header>

      <main className="flex-1 space-y-4 p-4 pb-8">
        {/* Offline queue notice if pending items exist */}
        {!network.isOnline && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-bold">Perangkat sedang Offline</p>
              <p className="mt-0.5 text-[11px] text-amber-800">
                Anda masih dapat membuka trip yang pernah dibuka sebelumnya dan menyimpan update ke
                antrean lokal.
              </p>
            </div>
          </div>
        )}

        {/* Resume Last Active Trip Card */}
        {resumeCode && (
          <section className="rounded-2xl border-2 border-blue-600/30 bg-white p-3.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-700">
                Trip Aktif Terakhir
              </span>
              {resumeTrip && (
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
                  {resumeTrip.trip.progressPercent}% Selesai
                </span>
              )}
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-mono text-sm font-extrabold text-slate-900">
                  {resumeCode}
                </p>
                {resumeTrip ? (
                  <p className="mt-0.5 truncate text-xs text-slate-600">
                    {resumeTrip.trip.routeZoneName} • {resumeTrip.trip.driverName ?? 'Driver'} •{' '}
                    {resumeTrip.trip.vehicleNo ?? resumeTrip.trip.assignedFleetType}
                  </p>
                ) : (
                  <p className="mt-0.5 text-xs text-slate-500">
                    Ketuk untuk melanjutkan pengiriman
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => navigateToTrip(resumeCode)}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-blue-800 active:scale-[0.98]"
              >
                <span>Lanjutkan</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}

        {/* Primary QR Scanner Card */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">Scan QR Shipping</h2>
              <p className="text-[11px] text-slate-500">
                Bisa juga langsung scan via kamera bawaan HP Anda
              </p>
            </div>
          </div>

          {scannerOpen ? (
            <QrCameraScanner
              active={scannerOpen}
              onScan={handleQrScanResult}
              onClose={() => setScannerOpen(false)}
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setInputError(null);
                setScannerOpen(true);
              }}
              className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-blue-700 px-4 py-3.5 text-sm font-extrabold text-white shadow-md shadow-blue-700/20 transition hover:bg-blue-800 active:scale-[0.99]"
            >
              <QrCode className="h-5 w-5" />
              <span>Buka Kamera Scan QR</span>
            </button>
          )}

          {scanSuccessCode && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
              Membuka trip <span className="font-mono">{scanSuccessCode}</span>...
            </div>
          )}
        </section>

        {/* Manual Input Fallback */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-3 flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-slate-500" />
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Atau Masukkan Kode Shipping Manual
            </h2>
          </div>

          <form onSubmit={handleManualSubmit} className="space-y-2.5">
            <div className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => {
                  setManualCode(e.target.value);
                  if (inputError) setInputError(null);
                }}
                placeholder="Contoh: SI-NKB-260802001"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                className="min-h-[46px] min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 font-mono text-sm font-bold uppercase text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
              <button
                type="submit"
                className="min-h-[46px] shrink-0 rounded-xl bg-slate-900 px-4 text-xs font-extrabold text-white transition hover:bg-slate-800 active:scale-[0.98]"
              >
                Buka Trip
              </button>
            </div>

            {inputError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {inputError}
              </p>
            )}
          </form>
        </section>

        {/* Mock Mode Sample Shipments (Only shown when mock adapter is active) */}
        {adapter.mode === 'mock' && samples.length > 0 && (
          <section className="space-y-3 rounded-2xl border border-sky-200 bg-sky-50/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-sky-700" />
                <div>
                  <h2 className="text-xs font-extrabold text-slate-900">
                    Data Contoh Uji Coba (Mode Lokal)
                  </h2>
                  <p className="text-[11px] text-slate-600">
                    Ketuk salah satu trip di bawah sebagai simulasi hasil scan QR
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>

            {demoResetDone && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-800">
                Data contoh berhasil dikembalikan ke kondisi awal.
              </div>
            )}

            <div className="space-y-2">
              {samples.map((s) => (
                <button
                  key={s.shipmentNo}
                  type="button"
                  onClick={() => navigateToTrip(s.shipmentNo)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-blue-400 active:scale-[0.99]"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-extrabold text-slate-900">
                        {s.shipmentNo}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                        {s.plantCode}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[11px] font-medium text-slate-600">
                      {s.routeZoneName} • {s.assignedFleetType} ({s.vehicleNo}) • {s.driverName}
                    </p>
                    <p className="mt-0.5 text-[10px] font-bold text-blue-700">{s.statusLabel}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          </section>
        )}

        <footer className="flex items-center justify-center gap-1.5 pt-2 text-[11px] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
          <span>Data tersimpan aman &amp; otomatis sinkron saat online</span>
        </footer>
      </main>
    </div>
  );
}
