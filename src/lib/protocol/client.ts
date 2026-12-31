import type {
  DriverMutationResult,
  DriverPhotoUploadResult,
  DriverProgressMutationPayload,
  TripTrackingDetailResponse,
} from '@/lib/delivery-progress/types';

export class DriverApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'DriverApiError';
    this.status = status;
  }
}

async function parseJsonResponse<T>(res: Response, fallbackError: string): Promise<T> {
  const json = (await res.json().catch(() => null)) as {
    data?: T;
    error?: string;
  } | null;

  if (!res.ok || !json?.data) {
    throw new DriverApiError(json?.error ?? fallbackError, res.status || 500);
  }
  return json.data;
}

export async function fetchDriverTrip(token: string): Promise<TripTrackingDetailResponse> {
  const res = await fetch(`/api/driver/trips/${encodeURIComponent(token)}`, {
    method: 'GET',
    cache: 'no-store',
  });
  return parseJsonResponse<TripTrackingDetailResponse>(
    res,
    'Gagal memuat data perjalanan. Periksa koneksi internet Anda.',
  );
}

export async function uploadDriverPodPhoto(params: {
  token: string;
  deliveryOrderId: string;
  blob: Blob;
  fileName: string;
}): Promise<DriverPhotoUploadResult> {
  const formData = new FormData();
  formData.append('file', params.blob, params.fileName);
  formData.append('deliveryOrderId', params.deliveryOrderId);

  const res = await fetch(
    `/api/driver/trips/${encodeURIComponent(params.token)}/pod-photos`,
    {
      method: 'POST',
      body: formData,
    },
  );
  return parseJsonResponse<DriverPhotoUploadResult>(
    res,
    'Gagal mengunggah foto POD. Silakan coba lagi.',
  );
}

export async function submitDriverProgress(
  token: string,
  payload: DriverProgressMutationPayload,
): Promise<DriverMutationResult> {
  const res = await fetch(
    `/api/driver/trips/${encodeURIComponent(token)}/progress`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  return parseJsonResponse<DriverMutationResult>(
    res,
    'Gagal menyimpan status pengiriman. Silakan coba lagi.',
  );
}
