import type {
  DriverProgressMutationPayload,
  TripTrackingDetailResponse,
} from '@/lib/delivery-progress/types';
import { ProtocolError, type DriverProtocolAdapter } from '@/lib/protocol/adapter';
import {
  addQueueMutation,
  deletePhotoBlob,
  deleteQueueMutation,
  getCachedTrip,
  getPhotoBlob,
  listQueueMutations,
  saveCachedTrip,
  savePhotoBlob,
  updateQueueMutation,
} from './idb';
import { dispatchQueueChange } from './session';
import type { QueuedDriverMutation } from './types';

export interface EnqueueOfflineMutationParams {
  shipmentCode: string;
  shipmentId: string;
  deliveryNo?: string | null;
  stopSequence?: number | null;
  payload: DriverProgressMutationPayload;
  photoBlob?: Blob | null;
  photoFileName?: string | null;
}

export interface FlushQueueResult {
  syncedCount: number;
  failedCount: number;
  remainingCount: number;
  stoppedOffline: boolean;
  latestTrips: Record<string, TripTrackingDetailResponse>;
  lastError: string | null;
}

let flushChain: Promise<FlushQueueResult> = Promise.resolve({
  syncedCount: 0,
  failedCount: 0,
  remainingCount: 0,
  stoppedOffline: false,
  latestTrips: {},
  lastError: null,
});

export function createClientEventId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function enqueueOfflineMutation(
  params: EnqueueOfflineMutationParams,
): Promise<QueuedDriverMutation> {
  const normalizedCode = params.shipmentCode.trim().toUpperCase();
  const id = params.payload.clientEventId || createClientEventId();
  let photoBlobKey: string | null = null;
  let photoFileName: string | null = null;

  if (params.photoBlob) {
    photoBlobKey = `pod-blob-${id}`;
    photoFileName = params.photoFileName ?? `pod-${params.deliveryNo ?? id}.jpg`;
    await savePhotoBlob({
      key: photoBlobKey,
      blob: params.photoBlob,
      mimeType: params.photoBlob.type || 'image/jpeg',
      createdAt: new Date().toISOString(),
    });
  }

  const record: QueuedDriverMutation = {
    id,
    clientEventId: id,
    shipmentCode: normalizedCode,
    shipmentId: params.shipmentId,
    action: params.payload.action,
    deliveryOrderId: params.payload.deliveryOrderId ?? null,
    deliveryNo: params.deliveryNo ?? null,
    stopSequence: params.stopSequence ?? null,
    payload: {
      ...params.payload,
      clientEventId: id,
    },
    photoBlobKey,
    photoFileName,
    createdAt: params.payload.occurredAt || new Date().toISOString(),
    status: 'PENDING',
    retryCount: 0,
    lastError: null,
  };

  await addQueueMutation(record);
  dispatchQueueChange();
  return record;
}

export async function discardQueuedMutation(item: QueuedDriverMutation): Promise<void> {
  if (item.photoBlobKey) {
    await deletePhotoBlob(item.photoBlobKey);
  }
  await deleteQueueMutation(item.id);
  dispatchQueueChange();
}

async function runFlushInternal(
  adapter: DriverProtocolAdapter,
  options: { shipmentCode?: string; retryFailed?: boolean } = {},
): Promise<FlushQueueResult> {
  const allItems = await listQueueMutations(options.shipmentCode);
  let syncedCount = 0;
  let failedCount = 0;
  let stoppedOffline = false;
  let lastError: string | null = null;
  const latestTrips: Record<string, TripTrackingDetailResponse> = {};
  const blockedShipments = new Set<string>();

  for (const item of allItems) {
    if (blockedShipments.has(item.shipmentCode)) {
      continue;
    }

    if (item.status === 'FAILED' && !options.retryFailed) {
      blockedShipments.add(item.shipmentCode);
      failedCount += 1;
      continue;
    }

    await updateQueueMutation({
      ...item,
      status: 'SYNCING',
      lastError: null,
    });
    dispatchQueueChange();

    try {
      let nextPayload = { ...item.payload };

      if (item.photoBlobKey && item.deliveryOrderId) {
        const storedBlob = await getPhotoBlob(item.photoBlobKey);
        if (storedBlob) {
          const uploadRes = await adapter.uploadPodPhoto({
            shipmentId: item.shipmentId,
            deliveryOrderId: item.deliveryOrderId,
            blob: storedBlob.blob,
            fileName: item.photoFileName ?? `pod-${item.id}.jpg`,
          });
          nextPayload = {
            ...nextPayload,
            photoUrl: uploadRes.photoUrl,
          };
        }
      }

      const mutationRes = await adapter.submitProgressMutation(
        item.shipmentId,
        nextPayload,
      );

      if (mutationRes.trip) {
        latestTrips[item.shipmentCode] = mutationRes.trip;
        const existingCache = await getCachedTrip(item.shipmentCode);
        await saveCachedTrip({
          code: item.shipmentCode,
          data: mutationRes.trip,
          cachedAt: new Date().toISOString(),
          confirmedAt: existingCache?.confirmedAt ?? new Date().toISOString(),
        });
      }

      if (item.photoBlobKey) {
        await deletePhotoBlob(item.photoBlobKey);
      }
      await deleteQueueMutation(item.id);
      syncedCount += 1;
      dispatchQueueChange();
    } catch (err) {
      const isRetryable =
        err instanceof ProtocolError
          ? err.retryable
          : !(err instanceof Error && err.message.includes('wajib'));
      const message =
        err instanceof Error ? err.message : 'Gagal menyinkronkan data ke server.';
      lastError = message;

      if (isRetryable) {
        await updateQueueMutation({
          ...item,
          status: 'PENDING',
          retryCount: item.retryCount + 1,
          lastError: message,
        });
        stoppedOffline = true;
        dispatchQueueChange();
        break;
      }

      await updateQueueMutation({
        ...item,
        status: 'FAILED',
        retryCount: item.retryCount + 1,
        lastError: message,
      });
      blockedShipments.add(item.shipmentCode);
      failedCount += 1;
      dispatchQueueChange();
    }
  }

  const remaining = await listQueueMutations(options.shipmentCode);
  return {
    syncedCount,
    failedCount,
    remainingCount: remaining.length,
    stoppedOffline,
    latestTrips,
    lastError,
  };
}

export function flushOfflineQueue(
  adapter: DriverProtocolAdapter,
  options: { shipmentCode?: string; retryFailed?: boolean } = {},
): Promise<FlushQueueResult> {
  const next = flushChain.then(() => runFlushInternal(adapter, options));
  flushChain = next.catch(() => ({
    syncedCount: 0,
    failedCount: 0,
    remainingCount: 0,
    stoppedOffline: true,
    latestTrips: {},
    lastError: 'Terjadi kesalahan saat sinkronisasi antrean.',
  }));
  return next;
}
