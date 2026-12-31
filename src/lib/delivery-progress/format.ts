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

const wibShortDateFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: JAKARTA_TZ,
  day: '2-digit',
  month: 'short',
});

const wibYmdFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: JAKARTA_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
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

export function formatShortDateTimeWib(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${wibShortDateFormatter.format(date)}, ${wibTimeFormatter.format(date)}`;
}

export function formatDateWib(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return wibDateFormatter.format(date);
}

/**
 * Resolves the primary Delivery Schedule date label from stop ETDs (WIB).
 * Single day -> "01 Jan 2027", multi-day -> "31 Des 2026 – 01 Jan 2027" or "01 Jan – 02 Jan 2027".
 */
export function formatTripScheduleDateLabel(
  stops: ReadonlyArray<{ etd?: string | null }>,
  fallbackIso?: string | null,
): string {
  const dated: Array<{ ymd: string; date: Date }> = [];
  for (const stop of stops) {
    if (!stop.etd) continue;
    const d = new Date(stop.etd);
    if (Number.isNaN(d.getTime())) continue;
    dated.push({ ymd: wibYmdFormatter.format(d), date: d });
  }

  if (dated.length === 0) {
    return formatDateWib(fallbackIso);
  }

  dated.sort((a, b) => a.ymd.localeCompare(b.ymd));
  const first = dated[0]!;
  const last = dated[dated.length - 1]!;
  if (first.ymd === last.ymd) {
    return wibDateFormatter.format(first.date);
  }

  const sameYear = first.ymd.slice(0, 4) === last.ymd.slice(0, 4);
  const startLabel = sameYear
    ? wibShortDateFormatter.format(first.date)
    : wibDateFormatter.format(first.date);
  return `${startLabel} – ${wibDateFormatter.format(last.date)}`;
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
