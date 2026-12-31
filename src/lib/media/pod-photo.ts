export interface PodWatermarkMeta {
  shipmentNo: string;
  doNumber: string;
  batchNo?: number | null;
  customerName: string;
  driverName?: string | null;
  capturedAtIso: string;
  latitude: number | null;
  longitude: number | null;
  locationLines?: string[];
}

export interface ProcessedPodPhoto {
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
}

const MAX_EDGE_PX = 1280;
const JPEG_QUALITY = 0.8;

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function formatPodTimestampWib(iso: string): string {
  const date = new Date(iso);
  const effective = Number.isNaN(date.getTime()) ? new Date() : date;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(effective);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  const monthIdx = Math.max(0, Math.min(11, Number(get('month')) - 1));
  const monthName = INDONESIAN_MONTHS[monthIdx] ?? 'Januari';

  return `${get('day')}-${monthName}-${get('year')} ${get('hour')}:${get('minute')}:${get('second')} WIB`;
}

function toDmsSingle(decimal: number, posDir: string, negDir: string): string {
  const dir = decimal >= 0 ? posDir : negDir;
  const abs = Math.abs(decimal);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const sec = ((minFloat - min) * 60).toFixed(3);
  return `${deg}°${min}'${sec}"${dir}`;
}

function formatGpsDms(lat: number | null, lng: number | null): string {
  if (lat === null || lng === null) {
    return 'GPS TIDAK TERSEDIA';
  }
  return `${toDmsSingle(lat, 'N', 'S')} ${toDmsSingle(lng, 'E', 'W')}`;
}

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

    const timeLine = formatPodTimestampWib(meta.capturedAtIso);
    const addressLines = (meta.locationLines ?? [])
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 3);
    const gpsLine = formatGpsDms(meta.latitude, meta.longitude);

    const batchTag = meta.batchNo ? ` (B#${meta.batchNo})` : '';
    const driverTag = meta.driverName?.trim()
      ? `[${meta.driverName.trim().toUpperCase()}]`
      : '';
    const footerIdLine = [
      `${meta.doNumber}${batchTag}`,
      meta.shipmentNo,
      driverTag || meta.customerName.toUpperCase(),
    ]
      .filter(Boolean)
      .join('   ');

    const textLines = [timeLine, ...addressLines, gpsLine];

    const fontSize = Math.max(14, Math.round(width * 0.024));
    const lineHeight = Math.round(fontSize * 1.38);
    const padX = Math.max(16, Math.round(width * 0.028));
    const padBottom = Math.max(16, Math.round(height * 0.026));
    const footerGap = Math.round(lineHeight * 0.45);
    const totalTextHeight =
      textLines.length * lineHeight + footerGap + lineHeight + padBottom;
    const gradientHeight = Math.min(height, Math.round(totalTextHeight + lineHeight * 1.8));

    // Smooth transparent-to-dark bottom gradient so white text stays crisp on any background
    const gradient = ctx.createLinearGradient(0, height - gradientHeight, 0, height);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
    gradient.addColorStop(0.32, 'rgba(15, 23, 42, 0.38)');
    gradient.addColorStop(1, 'rgba(15, 23, 42, 0.78)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, height - gradientHeight, width, gradientHeight);

    ctx.save();
    ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1;

    let cursorY = height - totalTextHeight;
    const maxTextWidth = width - padX * 2;

    for (const line of textLines) {
      ctx.fillText(line, padX, cursorY, maxTextWidth);
      cursorY += lineHeight;
    }

    cursorY += footerGap;
    ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
    ctx.fillText(footerIdLine, padX, cursorY, maxTextWidth);
    ctx.restore();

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
