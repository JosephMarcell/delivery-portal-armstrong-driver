import { NextResponse } from 'next/server';
import {
  forwardToPortalBridge,
  PortalBridgeConfigError,
  rewriteTripPhotoUrls,
} from '@/lib/bridge/portal-client';
import type { DriverMutationResult } from '@/lib/delivery-progress/types';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await context.params;
    const body = await request.text();
    const upstream = await forwardToPortalBridge(
      `/trips/${encodeURIComponent(token)}/progress`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body,
      },
    );
    const json = (await upstream.json().catch(() => null)) as {
      data?: DriverMutationResult;
      error?: string;
    } | null;

    if (!upstream.ok || !json?.data) {
      return NextResponse.json(
        { error: json?.error ?? 'Gagal menyimpan update status pengiriman.' },
        { status: upstream.status || 502 },
      );
    }

    const rewritten: DriverMutationResult = {
      ...json.data,
      trip: rewriteTripPhotoUrls(json.data.trip, token),
    };

    return NextResponse.json(
      { data: rewritten },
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
