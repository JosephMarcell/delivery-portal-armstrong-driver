import { NextResponse } from 'next/server';
import {
  forwardToPortalBridge,
  PortalBridgeConfigError,
  rewriteTripPhotoUrls,
} from '@/lib/bridge/portal-client';
import type { TripTrackingDetailResponse } from '@/lib/delivery-progress/types';

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await context.params;
    const upstream = await forwardToPortalBridge(
      `/trips/${encodeURIComponent(token)}`,
      { method: 'GET' },
    );
    const json = (await upstream.json().catch(() => null)) as {
      data?: TripTrackingDetailResponse;
      error?: string;
    } | null;

    if (!upstream.ok || !json?.data) {
      return NextResponse.json(
        { error: json?.error ?? 'Tiket pengiriman tidak ditemukan.' },
        { status: upstream.status || 502 },
      );
    }

    return NextResponse.json(
      { data: rewriteTripPhotoUrls(json.data, token) },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    if (err instanceof PortalBridgeConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    return NextResponse.json(
      { error: 'Tidak dapat terhubung ke server Portal Utama. Coba lagi.' },
      { status: 502 },
    );
  }
}
