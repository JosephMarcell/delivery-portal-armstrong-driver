'use client';

import { useCallback, useState, useSyncExternalStore, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Keyboard, QrCode, Truck } from 'lucide-react';
import { parseShipmentQrInput } from '@/lib/qr/parse-shipment-code';
import { getLastActiveToken } from '@/lib/session/trip-session';
import { QrCameraScanner } from './qr-camera-scanner';

const emptySubscribe = () => () => {};

export function EntryScreen() {
  const router = useRouter();
  const resumeToken = useSyncExternalStore(
    emptySubscribe,
    () => getLastActiveToken(),
    () => null,
  );

  const [scannerOpen, setScannerOpen] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  const navigateToTrip = useCallback(
    (code: string) => {
      setInputError(null);
      setScannerOpen(false);
      router.push(`/trip/${encodeURIComponent(code)}`);
    },
    [router],
  );

  const handleQrScanResult = useCallback(
    (raw: string) => {
      const parsed = parseShipmentQrInput(raw);
      if (!parsed) {
        setInputError('QR Code tidak valid. Pindai ulang QR dari layar gudang.');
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
      setInputError('Format kode tiket tidak valid. Contoh: TRK-8K9M2P4X7Q...');
      return;
    }
    navigateToTrip(parsed.code);
  };

  return (
    <main className="flex flex-1 flex-col px-5 py-6 pb-safe pt-safe">
      <div className="my-auto w-full space-y-4 pb-14">
        {/* Centered Brand Header */}
        <header className="flex flex-col items-center pb-1 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 ring-1 ring-blue-100">
            <Truck className="h-6 w-6" />
          </div>
          <span className="mt-3 text-[10px] font-extrabold uppercase tracking-widest text-blue-700">
            Driver Delivery App
          </span>
          <h1 className="mt-1 text-base font-extrabold tracking-tight text-slate-900">
            PT Armstrong Industri Indonesia
          </h1>
        </header>

        {resumeToken && (
          <section className="flex items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-white p-3.5 shadow-2xs">
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                Trip Terakhir
              </span>
              <p className="mt-0.5 truncate font-mono text-xs font-extrabold text-slate-900">
                {resumeToken}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateToTrip(resumeToken)}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 text-xs font-bold text-white transition hover:bg-blue-800"
            >
              <span>Lanjutkan</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </section>
        )}

        <section className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">Scan QR Pengiriman</h2>
              <p className="text-[11px] text-slate-500">Pindai QR dari layar gudang saat dispatch</p>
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
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-extrabold text-white shadow-sm shadow-blue-700/15 transition hover:bg-blue-800 active:scale-[0.99]"
            >
              <QrCode className="h-5 w-5" />
              <span>Buka Kamera Scan QR</span>
            </button>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <div className="mb-2.5 flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-slate-500" />
            <h2 className="text-xs font-bold text-slate-700">Masukkan Kode Tiket Manual</h2>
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
                placeholder="TRK-XXXXXXXXXXXX"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-xs font-bold uppercase text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="min-h-[44px] shrink-0 rounded-xl border border-slate-200 bg-slate-100 px-4 text-xs font-bold text-slate-800 transition hover:bg-slate-200"
              >
                Buka
              </button>
            </div>

            {inputError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {inputError}
              </p>
            )}
          </form>
        </section>
      </div>
    </main>
  );
}
