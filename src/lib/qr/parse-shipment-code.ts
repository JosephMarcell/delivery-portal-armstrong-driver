export interface ParsedShipmentQr {
  code: string;
  sourceFormat: 'url' | 'json' | 'code';
}

const VALID_SHIPMENT_CODE_REGEX = /^[A-Z0-9_-]{4,64}$/;

function normalizeCandidate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toUpperCase();
  if (!VALID_SHIPMENT_CODE_REGEX.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function tryExtractFromUrl(raw: string): string | null {
  const looksLikeUrl =
    /^https?:\/\//i.test(raw) ||
    raw.startsWith('/') ||
    raw.toLowerCase().includes('/trip/') ||
    raw.toLowerCase().includes('/t/') ||
    raw.includes('?');

  if (!looksLikeUrl) return null;

  try {
    const parsed = new URL(raw, 'https://driver.armstrong.local');
    const queryKeys = ['code', 'shipment', 'shipmentNo', 'shipment_no'];
    for (const key of queryKeys) {
      const val = parsed.searchParams.get(key);
      const valid = normalizeCandidate(val);
      if (valid) return valid;
    }

    const segments = parsed.pathname
      .split('/')
      .map((s) => {
        try {
          return decodeURIComponent(s);
        } catch {
          return s;
        }
      })
      .filter(Boolean);

    for (let i = 0; i < segments.length; i += 1) {
      const seg = segments[i]!.toLowerCase();
      if ((seg === 'trip' || seg === 't') && segments[i + 1]) {
        const valid = normalizeCandidate(segments[i + 1]);
        if (valid) return valid;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function parseShipmentQrInput(raw: string): ParsedShipmentQr | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return null;

  // 1. JSON payload format
  if (trimmed.startsWith('{')) {
    try {
      const obj = JSON.parse(trimmed) as Record<string, unknown>;
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        const candidateKeys = ['shipmentNo', 'shipment_no', 'code', 'token'];
        for (const key of candidateKeys) {
          const val = obj[key];
          if (typeof val === 'string') {
            const valid = normalizeCandidate(val);
            if (valid) {
              return { code: valid, sourceFormat: 'json' };
            }
          }
        }
      }
    } catch {
      return null;
    }
    return null;
  }

  // 2. URL or path format (/trip/SI-..., ?code=SI-...)
  const fromUrl = tryExtractFromUrl(trimmed);
  if (fromUrl) {
    return { code: fromUrl, sourceFormat: 'url' };
  }

  // Reject arbitrary URLs that didn't carry a valid shipment code
  if (/^[a-zA-Z]+:\/\//.test(trimmed) || trimmed.toLowerCase().startsWith('javascript:')) {
    return null;
  }

  // 3. Plain shipping code
  const plain = normalizeCandidate(trimmed);
  if (plain) {
    return { code: plain, sourceFormat: 'code' };
  }

  return null;
}
