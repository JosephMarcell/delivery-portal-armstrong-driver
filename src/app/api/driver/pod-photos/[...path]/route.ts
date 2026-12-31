import { NextResponse } from 'next/server';
import {
  forwardToPortalBridge,
  PortalBridgeConfigError,
} from '@/lib/bridge/portal-client';

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  try {
    const { path: segments } = await context.params;
    const url = new URL(request.url);
    const token = url.searchParams.get('token')?.trim() ?? '';
    if (!token || !Array.isArray(segments) || segments.length !== 3) {
      return NextResponse.json({ error: 'Permintaan foto tidak valid.' }, { status: 400 });
    }

    const encodedPath = segments.map((s) => encodeURIComponent(s)).join('/');
    const upstream = await forwardToPortalBridge(
      `/pod-photos/${encodedPath}?token=${encodeURIComponent(token)}`,
      { method: 'GET' },
    );

    if (!upstream.ok) {
      return NextResponse.json(
        { error: 'Foto POD tidak tersedia.' },
        { status: upstream.status },
      );
    }

    const buffer = await upstream.arrayBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': upstream.headers.get('content-type') ?? 'image/jpeg',
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    if (err instanceof PortalBridgeConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    return NextResponse.json({ error: 'Gagal memuat foto POD.' }, { status: 502 });
  }
}
