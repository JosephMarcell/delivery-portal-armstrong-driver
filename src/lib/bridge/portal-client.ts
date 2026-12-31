import type { TripTrackingDetailResponse } from '@/lib/delivery-progress/types';

const PORTAL_POD_PREFIX = '/api/delivery-progress/pod-photos/';
const DRIVER_POD_PREFIX = '/api/driver/pod-photos/';
const DRIVER_BRIDGE_SECRET_HEADER = 'x-driver-bridge-secret';

export class PortalBridgeConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PortalBridgeConfigError';
  }
}

export function getPortalBridgeConfig(): { baseUrl: string; secret: string } {
  const baseUrl = (process.env['PORTAL_BRIDGE_BASE_URL'] ?? '').trim().replace(/\/+$/, '');
  const secret = (process.env['DRIVER_BRIDGE_SECRET'] ?? '').trim();

  if (!baseUrl) {
    throw new PortalBridgeConfigError(
      'Konfigurasi server belum lengkap (PORTAL_BRIDGE_BASE_URL).',
    );
  }
  if (secret.length < 24) {
    throw new PortalBridgeConfigError(
      'Konfigurasi server belum lengkap (DRIVER_BRIDGE_SECRET).',
    );
  }

  return { baseUrl, secret };
}

export async function forwardToPortalBridge(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const { baseUrl, secret } = getPortalBridgeConfig();
  const headers = new Headers(init.headers);
  headers.set(DRIVER_BRIDGE_SECRET_HEADER, secret);

  return fetch(`${baseUrl}${path}`, {
    ...init,
    headers,
    cache: 'no-store',
  });
}

function rewritePodUrl(photoUrl: string | null, token: string): string | null {
  if (!photoUrl) return null;
  if (photoUrl.startsWith(PORTAL_POD_PREFIX)) {
    const rest = photoUrl.slice(PORTAL_POD_PREFIX.length);
    return `${DRIVER_POD_PREFIX}${rest}?token=${encodeURIComponent(token)}`;
  }
  return photoUrl;
}

export function rewriteTripPhotoUrls(
  detail: TripTrackingDetailResponse,
  token: string,
): TripTrackingDetailResponse {
  return {
    ...detail,
    trip: {
      ...detail.trip,
      stops: detail.trip.stops.map((stop) => ({
        ...stop,
        photoUrl: rewritePodUrl(stop.photoUrl, token),
      })),
    },
    orderTimelines: detail.orderTimelines.map((stop) => ({
      ...stop,
      photoUrl: rewritePodUrl(stop.photoUrl, token),
    })),
  };
}
