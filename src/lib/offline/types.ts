import type {
  DriverProgressAction,
  DriverProgressMutationPayload,
  TripTrackingDetailResponse,
} from '@/lib/delivery-progress/types';

export type QueueItemStatus = 'PENDING' | 'SYNCING' | 'FAILED';

export interface CachedTripRecord {
  code: string;
  data: TripTrackingDetailResponse;
  cachedAt: string;
  confirmedAt: string | null;
}

export interface StoredPhotoBlob {
  key: string;
  blob: Blob;
  mimeType: string;
  createdAt: string;
}

export interface QueuedDriverMutation {
  id: string;
  clientEventId: string;
  shipmentCode: string;
  shipmentId: string;
  action: DriverProgressAction;
  deliveryOrderId: string | null;
  deliveryNo: string | null;
  stopSequence: number | null;
  payload: DriverProgressMutationPayload;
  photoBlobKey: string | null;
  photoFileName: string | null;
  createdAt: string;
  status: QueueItemStatus;
  retryCount: number;
  lastError: string | null;
}
