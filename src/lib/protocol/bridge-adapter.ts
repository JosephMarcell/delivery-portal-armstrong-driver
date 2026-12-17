import type {
  DriverMutationResult,
  DriverPhotoUploadResult,
  DriverProgressMutationPayload,
  TripTrackingDetailResponse,
} from '@/lib/delivery-progress/types';
import { ProtocolError, type DriverProtocolAdapter } from './adapter';

/**
 * BridgeProtocolAdapter is the integration point for the upcoming dedicated
 * inter-service protocol connecting `delivery-portal-driver` with
 * `delivery-portal-pt-armstrong-industri`.
 *
 * Refer to `docs/protocol-adapter.md` for the exact DTO contracts and
 * idempotency requirements (`clientEventId`).
 */
export class BridgeProtocolAdapter implements DriverProtocolAdapter {
  readonly mode = 'bridge' as const;
  private readonly baseUrl: string;

  constructor(baseUrl?: string) {
    this.baseUrl = (baseUrl ?? process.env['NEXT_PUBLIC_BRIDGE_BASE_URL'] ?? '').trim();
  }

  private assertConfigured(): string {
    if (!this.baseUrl) {
      throw new ProtocolError(
        'Bridge protocol belum dikonfigurasi (NEXT_PUBLIC_BRIDGE_BASE_URL kosong).',
        { status: 503, code: 'UNCONFIGURED', retryable: false },
      );
    }
    return this.baseUrl.replace(/\/+$/, '');
  }

  async fetchTripByCode(code: string): Promise<TripTrackingDetailResponse> {
    const base = this.assertConfigured();
    throw new ProtocolError(
      `Bridge endpoint GET ${base}/trips/${encodeURIComponent(code)} belum diimplementasikan.`,
      { status: 501, code: 'UNCONFIGURED', retryable: false },
    );
  }

  async uploadPodPhoto(params: {
    shipmentId: string;
    deliveryOrderId: string;
    blob: Blob;
    fileName: string;
  }): Promise<DriverPhotoUploadResult> {
    const base = this.assertConfigured();
    throw new ProtocolError(
      `Bridge endpoint POST ${base}/pod-photos (${params.deliveryOrderId}) belum diimplementasikan.`,
      { status: 501, code: 'UNCONFIGURED', retryable: false },
    );
  }

  async submitProgressMutation(
    shipmentId: string,
    payload: DriverProgressMutationPayload,
  ): Promise<DriverMutationResult> {
    const base = this.assertConfigured();
    throw new ProtocolError(
      `Bridge endpoint PATCH ${base}/trips/${encodeURIComponent(shipmentId)}/progress (${payload.action}) belum diimplementasikan.`,
      { status: 501, code: 'UNCONFIGURED', retryable: false },
    );
  }
}
