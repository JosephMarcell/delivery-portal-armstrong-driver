'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Loader2, X } from 'lucide-react';

interface PodCameraCaptureProps {
  onCapture: (file: File) => void;
  onClose: () => void;
}

export function PodCameraCapture({ onCapture, onClose }: PodCameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [status, setStatus] = useState<'starting' | 'ready' | 'error'>('starting');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);

  const stopStream = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore stop errors
        }
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('error');
        setErrorMessage('Browser ini tidak mendukung akses kamera langsung.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });

        if (cancelled) {
          for (const t of stream.getTracks()) t.stop();
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
        }
        setStatus('ready');
      } catch {
        if (!cancelled) {
          setStatus('error');
          setErrorMessage('Izin kamera ditolak atau kamera sedang dipakai aplikasi lain.');
        }
      }
    }

    void startCamera();
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [stopStream]);

  const handleShutter = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) return;

    setCapturing(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9),
      );
      if (!blob) return;

      stopStream();
      const file = new File([blob], `pod-live-${Date.now()}.jpg`, {
        type: 'image/jpeg',
      });
      onCapture(file);
    } finally {
      setCapturing(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 bg-white px-3.5 py-2.5 text-xs">
        <span className="font-extrabold text-slate-900">Kamera Live POD</span>
        <button
          type="button"
          onClick={() => {
            stopStream();
            onClose();
          }}
          aria-label="Tutup kamera"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="relative flex aspect-[4/3] w-full items-center justify-center bg-slate-100">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`h-full w-full object-cover ${status === 'ready' ? 'opacity-100' : 'opacity-0'}`}
        />

        {status === 'starting' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-50 text-xs text-slate-600">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
            <span>Membuka kamera...</span>
          </div>
        )}

        {status === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-50 px-5 text-center text-xs text-slate-600">
            <CameraOff className="h-6 w-6 text-rose-500" />
            <p>{errorMessage}</p>
          </div>
        )}
      </div>

      {status === 'ready' && (
        <div className="border-t border-slate-100 bg-white p-3">
          <button
            type="button"
            disabled={capturing}
            onClick={() => void handleShutter()}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-xs font-extrabold text-white transition hover:bg-blue-800 disabled:opacity-60"
          >
            <Camera className="h-4 w-4" />
            <span>{capturing ? 'Mengambil Foto...' : 'Jepret Foto'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
