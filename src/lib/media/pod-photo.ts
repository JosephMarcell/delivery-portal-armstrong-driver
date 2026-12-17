import { formatDateTimeWib } from '@/lib/delivery-progress/format';

export interface PodWatermarkMeta {
  shipmentNo: string;
  doNumber: string;
  customerName: string;
  capturedAtIso: string;
  latitude: number | null;
  longitude: number | null;
}

export interface ProcessedPodPhoto {
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
}

const MAX_EDGE_PX = 1280;
const JPEG_QUALITY = 0.78;

async function loadImageSource(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => bitmap.close(),
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca file foto.'));
      el.src = objectUrl;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export async function processPodPhoto(
  file: File,
  meta: PodWatermarkMeta,
): Promise<ProcessedPodPhoto> {
  const loaded = await loadImageSource(file);
  try {
    const srcW = Math.max(1, loaded.width);
    const srcH = Math.max(1, loaded.height);
    const scale = Math.min(1, MAX_EDGE_PX / Math.max(srcW, srcH));
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung pemrosesan gambar kanvas.');
    }

    ctx.drawImage(loaded.source, 0, 0, width, height);

    // Draw watermark bar at bottom
    const fontSize = Math.max(13, Math.round(width * 0.022));
    const lineHeight = Math.round(fontSize * 1.4);
    const padX = Math.max(14, Math.round(width * 0.024));
    const padY = Math.max(10, Math.round(fontSize * 0.7));
    const barHeight = padY * 2 + lineHeight * 2;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(0, height - barHeight, width, barHeight);

    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, height - barHeight, width, Math.max(2, Math.round(fontSize * 0.16)));

    const timeLabel = formatDateTimeWib(meta.capturedAtIso);
    const gpsLabel =
      meta.latitude !== null && meta.longitude !== null
        ? `GPS: ${meta.latitude.toFixed(5)}, ${meta.longitude.toFixed(5)}`
        : 'GPS: Tidak tersedia';

    ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'top';
    const line1 = `PT ARMSTRONG • DO ${meta.doNumber} • ${timeLabel}`;
    ctx.fillText(line1, padX, height - barHeight + padY, width - padX * 2);

    ctx.font = `500 ${Math.max(11, Math.round(fontSize * 0.9))}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = '#cbd5e1';
    const line2 = `${meta.shipmentNo} • ${meta.customerName} • ${gpsLabel}`;
    ctx.fillText(line2, padX, height - barHeight + padY + lineHeight, width - padX * 2);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error('Gagal mengompresi foto POD.'));
        },
        'image/jpeg',
        JPEG_QUALITY,
      );
    });

    const previewUrl = URL.createObjectURL(blob);
    return {
      blob,
      previewUrl,
      width,
      height,
      sizeBytes: blob.size,
    };
  } finally {
    loaded.cleanup();
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal mengonversi foto ke Data URL.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca data foto.'));
    reader.readAsDataURL(blob);
  });
}
