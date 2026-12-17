const JAKARTA_TZ = 'Asia/Jakarta';

const wibTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: JAKARTA_TZ,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const wibDateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: JAKARTA_TZ,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const wibDateFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: JAKARTA_TZ,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

export function formatTimeWib(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${wibTimeFormatter.format(date)} WIB`;
}

export function formatTimeShortWib(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return wibTimeFormatter.format(date);
}

export function formatDateTimeWib(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${wibDateTimeFormatter.format(date).replace(',', '')} WIB`;
}

export function formatDateWib(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return wibDateFormatter.format(date);
}

export function formatDurationMinutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) return '—';
  const safe = Math.max(0, Math.round(minutes));
  if (safe < 60) return `${safe} mnt`;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return m > 0 ? `${h}j ${m}m` : `${h}j`;
}

export function formatElapsedHms(elapsedSeconds: number): string {
  const safe = Math.max(0, Math.floor(elapsedSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export function normalizeWhatsappPhone(rawPhone: string | null | undefined): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/[^\d+]/g, '');
  if (!digits) return null;
  if (digits.startsWith('+')) {
    const clean = digits.slice(1).replace(/\D/g, '');
    return clean.length >= 8 ? clean : null;
  }
  const onlyDigits = digits.replace(/\D/g, '');
  if (onlyDigits.startsWith('0')) {
    return `62${onlyDigits.slice(1)}`;
  }
  if (onlyDigits.startsWith('62')) {
    return onlyDigits;
  }
  return onlyDigits.length >= 8 ? onlyDigits : null;
}

export function normalizeTelPhone(rawPhone: string | null | undefined): string | null {
  if (!rawPhone) return null;
  const cleaned = rawPhone.replace(/[^\d+]/g, '');
  return cleaned.length >= 6 ? cleaned : null;
}
