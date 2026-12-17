'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, Flashlight, FlashlightOff, Loader2, RefreshCw } from 'lucide-react';

interface BarcodeDetectorResult {
  rawValue?: string;
}

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<BarcodeDetectorResult[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
}

interface QrCameraScannerProps {
  active: boolean;
  onScan: (rawValue: string) => void;
  onClose: () => void;
}

export function QrCameraScanner({ active, onScan, onClose }: QrCameraScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScanMsRef = useRef<number>(0);
  const scannedOnceRef = useRef<boolean>(false);

  const [status, setStatus] = useState<'starting' | 'scanning' | 'error'>('starting');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);

  const stopMediaStream = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      }
      streamRef.current = null;
    }
    const video = videoRef.current;
    if (video) {
      video.srcObject = null;
    }
  }, []);

  const toggleTorch = useCallback(async () => {
    const stream = streamRef.current;
    if (!stream) return;
    const track = stream.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  }, [torchOn]);

  const handleRetry = () => {
    setStatus('starting');
    setErrorMessage(null);
    setTorchOn(false);
    setTorchSupported(false);
    setRetryNonce((n) => n + 1);
  };

  useEffect(() => {
    if (!active) {
      stopMediaStream();
      return;
    }

    let cancelled = false;
    scannedOnceRef.current = false;

    async function initScanner() {
      // Yield a microtask so any state updates run asynchronously outside synchronous effect body
      await Promise.resolve();
      if (cancelled) return;

      if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) {
          setStatus('error');
          setErrorMessage(
            typeof window !== 'undefined' && window.isSecureContext === false
              ? 'Kamera membutuhkan koneksi HTTPS atau localhost. Gunakan input kode manual atau kamera bawaan HP.'
              : 'Browser ini tidak mendukung akses kamera langsung. Gunakan input kode manual di bawah.',
          );
        }
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        // StrictMode / early unmount guard: always stop tracks if unmounted while resolving
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;

        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
          const caps = videoTrack.getCapabilities() as MediaTrackCapabilities & {
            torch?: boolean;
          };
          setTorchSupported(Boolean(caps?.torch));
        }

        const videoEl = videoRef.current;
        if (!videoEl) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        videoEl.srcObject = stream;
        await videoEl.play().catch(() => undefined);

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        setStatus('scanning');

        const win = window as unknown as {
          BarcodeDetector?: BarcodeDetectorConstructor;
        };
        const detector =
          typeof win.BarcodeDetector === 'function'
            ? new win.BarcodeDetector({ formats: ['qr_code'] })
            : null;

        const scanLoop = async (ts: number) => {
          if (cancelled || scannedOnceRef.current) return;

          if (ts - lastScanMsRef.current >= 120) {
            lastScanMsRef.current = ts;
            const vid = videoRef.current;
            if (vid && vid.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA) {
              try {
                if (detector) {
                  const codes = await detector.detect(vid);
                  const raw = codes.find((c) => c.rawValue)?.rawValue?.trim();
                  if (raw && !cancelled && !scannedOnceRef.current) {
                    scannedOnceRef.current = true;
                    onScan(raw);
                    return;
                  }
                } else {
                  const canvas = canvasRef.current;
                  if (canvas && vid.videoWidth > 0 && vid.videoHeight > 0) {
                    const maxDim = 640;
                    const scale = Math.min(1, maxDim / Math.max(vid.videoWidth, vid.videoHeight));
                    const w = Math.max(1, Math.round(vid.videoWidth * scale));
                    const h = Math.max(1, Math.round(vid.videoHeight * scale));
                    if (canvas.width !== w || canvas.height !== h) {
                      canvas.width = w;
                      canvas.height = h;
                    }
                    const ctx = canvas.getContext('2d', { willReadFrequently: true });
                    if (ctx) {
                      ctx.drawImage(vid, 0, 0, w, h);
                      const imageData = ctx.getImageData(0, 0, w, h);
                      const decoded = jsQR(imageData.data, w, h, {
                        inversionAttempts: 'dontInvert',
                      });
                      if (decoded?.data?.trim() && !cancelled && !scannedOnceRef.current) {
                        scannedOnceRef.current = true;
                        onScan(decoded.data.trim());
                        return;
                      }
                    }
                  }
                }
              } catch {
                // Ignore transient frame decode errors
              }
            }
          }

          if (!cancelled && !scannedOnceRef.current) {
            rafRef.current = requestAnimationFrame(scanLoop);
          }
        };

        rafRef.current = requestAnimationFrame(scanLoop);
      } catch (err) {
        if (cancelled) return;
        setStatus('error');
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setErrorMessage(
            'Izin kamera ditolak. Aktifkan izin kamera di browser atau gunakan input kode shipping manual.',
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setErrorMessage(
            'Kamera tidak ditemukan pada perangkat ini. Gunakan input kode shipping manual di bawah.',
          );
        } else {
          setErrorMessage(
            'Tidak dapat membuka kamera. Pastikan kamera tidak dipakai aplikasi lain atau gunakan input manual.',
          );
        }
      }
    }

    void initScanner();

    return () => {
      cancelled = true;
      stopMediaStream();
    };
  }, [active, onScan, retryNonce, stopMediaStream]);

  if (!active) return null;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-white shadow-lg">
      <div className="relative aspect-[4/3] w-full bg-slate-900">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className="h-full w-full object-cover"
        />
        <canvas ref={canvasRef} className="hidden" />

        {/* Viewfinder overlay */}
        {status === 'scanning' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/25">
            <div className="relative h-48 w-48 rounded-2xl border border-white/25">
              <span className="absolute -left-0.5 -top-0.5 h-6 w-6 rounded-tl-xl border-l-4 border-t-4 border-sky-400" />
              <span className="absolute -right-0.5 -top-0.5 h-6 w-6 rounded-tr-xl border-r-4 border-t-4 border-sky-400" />
              <span className="absolute -bottom-0.5 -left-0.5 h-6 w-6 rounded-bl-xl border-b-4 border-l-4 border-sky-400" />
              <span className="absolute -bottom-0.5 -right-0.5 h-6 w-6 rounded-br-xl border-b-4 border-r-4 border-sky-400" />
            </div>
          </div>
        )}

        {status === 'starting' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/85 p-4 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-sky-400" />
            <p className="text-xs font-semibold text-slate-200">Membuka kamera pemindai QR...</p>
          </div>
        )}

        {status === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/92 p-5 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-500/20 text-rose-400">
              <CameraOff className="h-5 w-5" />
            </div>
            <p className="text-xs leading-relaxed text-slate-200">{errorMessage}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Coba Buka Kamera Lagi
            </button>
          </div>
        )}
      </div>

      {/* Scanner Controls Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-slate-800 bg-slate-900 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-[11px] font-medium text-slate-300">
          <Camera className="h-3.5 w-3.5 text-sky-400" />
          <span>Arahkan kamera ke QR Code Shipping</span>
        </div>
        <div className="flex items-center gap-1.5">
          {status === 'scanning' && torchSupported && (
            <button
              type="button"
              onClick={toggleTorch}
              aria-label={torchOn ? 'Matikan lampu senter' : 'Nyalakan lampu senter'}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border text-xs transition ${
                torchOn
                  ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                  : 'border-slate-700 bg-slate-800 text-slate-300'
              }`}
            >
              {torchOn ? <FlashlightOff className="h-4 w-4" /> : <Flashlight className="h-4 w-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
