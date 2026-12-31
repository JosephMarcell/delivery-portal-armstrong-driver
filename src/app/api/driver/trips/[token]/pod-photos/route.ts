import { NextResponse } from 'next/server';
import {
  forwardToPortalBridge,
  PortalBridgeConfigError,
} from '@/lib/bridge/portal-client';
import type { DriverPhotoUploadResult } from '@/lib/delivery-progress/types';

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await context.params;
    const incomingForm = await request.formData();
    const outboundForm = new FormData();
    const file = incomingForm.get('file');
    const deliveryOrderId = incomingForm.get('deliveryOrderId');

    if (file instanceof File) {
      outboundForm.append('file', file, file.name || 'pod.jpg');
    }
    if (typeof deliveryOrderId === 'string') {
      outboundForm.append('deliveryOrderId', deliveryOrderId);
    }

    const upstream = await forwardToPortalBridge(
      `/trips/${encodeURIComponent(token)}/pod-photos`,
      {
        method: 'POST',
        body: outboundForm,
      },
    );
    const json = (await upstream.json().catch(() => null)) as {
      data?: DriverPhotoUploadResult;
      error?: string;
    } | null;

    if (!upstream.ok || !json?.data) {
      return NextResponse.json(
        { error: json?.error ?? 'Gagal mengunggah foto POD.' },
        { status: upstream.status || 502 },
      );
    }

    return NextResponse.json(
      { data: json.data },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    if (err instanceof PortalBridgeConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    return NextResponse.json(
      { error: 'Tidak dapat mengunggah foto POD. Periksa koneksi lalu coba lagi.' },
      { status: 502 },
    );
  }
}
