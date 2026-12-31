import { NextResponse } from 'next/server';

interface CachedGeocode {
  lines: string[];
  expiresAt: number;
}

const CACHE_TTL_MS = 15 * 60_000;
const geocodeCache = new Map<string, CachedGeocode>();

interface NominatimAddress {
  industrial?: string;
  commercial?: string;
  amenity?: string;
  building?: string;
  road?: string;
  neighbourhood?: string;
  hamlet?: string;
  village?: string;
  suburb?: string;
  quarter?: string;
  city_district?: string;
  municipality?: string;
  town?: string;
  district?: string;
  county?: string;
  city?: string;
  state?: string;
}

function cleanPart(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed.toUpperCase() : null;
}

function buildIndonesianLocationLines(addr: NominatimAddress): string[] {
  const line1Parts = [
    cleanPart(addr.industrial ?? addr.commercial ?? addr.building ?? addr.amenity),
    cleanPart(addr.road),
    cleanPart(addr.village ?? addr.suburb ?? addr.neighbourhood ?? addr.quarter ?? addr.hamlet),
  ].filter((x): x is string => Boolean(x));

  const district = cleanPart(
    addr.city_district ?? addr.municipality ?? addr.district ?? addr.town,
  );
  const regencyOrCity = cleanPart(addr.county ?? addr.city);
  const province = cleanPart(addr.state);

  // Match SPX style: "JAWA BARAT KAB. BEKASI" + "CIKARANG SELATAN"
  const lines: string[] = [];
  if (province || regencyOrCity) {
    lines.push([province, regencyOrCity].filter(Boolean).join(' '));
  }
  if (district) {
    lines.push(district);
  }
  if (line1Parts.length > 0) {
    const deduped = [...new Set(line1Parts)].join(', ');
    lines.push(deduped);
  }

  return lines.slice(0, 3);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const lat = Number(url.searchParams.get('lat'));
  const lng = Number(url.searchParams.get('lng'));

  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return NextResponse.json({ data: { lines: [] } }, { status: 400 });
  }

  const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const now = Date.now();
  const cached = geocodeCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return NextResponse.json({ data: { lines: cached.lines } });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);

  try {
    const endpoint = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat.toFixed(6),
    )}&lon=${encodeURIComponent(lng.toFixed(6))}&zoom=18&addressdetails=1&accept-language=id`;

    const res = await fetch(endpoint, {
      headers: {
        'User-Agent': 'ArmstrongDeliveryDriverApp/1.0',
        Accept: 'application/json',
      },
      signal: controller.signal,
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json({ data: { lines: [] } });
    }

    const json = (await res.json().catch(() => null)) as {
      address?: NominatimAddress;
      display_name?: string;
    } | null;

    let lines = json?.address ? buildIndonesianLocationLines(json.address) : [];
    if (lines.length === 0 && json?.display_name) {
      lines = [json.display_name.split(',').slice(0, 3).join(',').trim().toUpperCase()];
    }

    if (geocodeCache.size > 500) {
      const firstKey = geocodeCache.keys().next().value;
      if (firstKey) geocodeCache.delete(firstKey);
    }
    geocodeCache.set(cacheKey, { lines, expiresAt: now + CACHE_TTL_MS });

    return NextResponse.json({ data: { lines } });
  } catch {
    return NextResponse.json({ data: { lines: [] } });
  } finally {
    clearTimeout(timer);
  }
}
