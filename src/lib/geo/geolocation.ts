export type GeoCaptureResult =
  | {
      ok: true;
      latitude: number;
      longitude: number;
      accuracyMeters: number;
    }
  | {
      ok: false;
      error: string;
    };

export async function captureCurrentPosition(timeoutMs = 8000): Promise<GeoCaptureResult> {
  if (typeof window === 'undefined' || !('geolocation' in navigator)) {
    return { ok: false, error: 'GPS tidak tersedia di perangkat ini.' };
  }

  return new Promise((resolve) => {
    let settled = false;

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({ ok: false, error: 'Waktu deteksi GPS habis.' });
    }, timeoutMs + 500);

    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          resolve({
            ok: true,
            latitude: Math.round(pos.coords.latitude * 10_000_000) / 10_000_000,
            longitude: Math.round(pos.coords.longitude * 10_000_000) / 10_000_000,
            accuracyMeters: Math.round(pos.coords.accuracy),
          });
        },
        (err) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          const message =
            err.code === err.PERMISSION_DENIED
              ? 'Izin lokasi ditolak — POD tetap dapat dikirim.'
              : err.code === err.TIMEOUT
                ? 'Sinyal GPS lemah / timeout.'
                : 'Lokasi GPS tidak dapat dideteksi.';
          resolve({ ok: false, error: message });
        },
        {
          enableHighAccuracy: true,
          timeout: timeoutMs,
          maximumAge: 30_000,
        },
      );
    } catch {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve({ ok: false, error: 'Gagal mengakses layanan lokasi.' });
    }
  });
}
