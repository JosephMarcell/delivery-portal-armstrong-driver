import {
  applyOptimisticMutation,
  OptimisticMutationError,
} from '@/lib/delivery-progress/optimistic';
import type {
  DriverMutationResult,
  DriverPhotoUploadResult,
  DriverProgressMutationPayload,
  TripTrackingDetailResponse,
} from '@/lib/delivery-progress/types';
import { blobToDataUrl } from '@/lib/media/pod-photo';
import { isMockOfflineSimulated } from '@/lib/offline/session';
import {
  ProtocolError,
  type DriverProtocolAdapter,
  type SampleShipmentSummary,
} from './adapter';
import {
  createInitialMockTrips,
  SAMPLE_SHIPMENT_SUMMARIES,
} from './mock-data';

const MOCK_TRIPS_STORAGE_KEY = 'dop_driver_mock_trips_v1';

let memoryTripsCache: Record<string, TripTrackingDetailResponse> | null = null;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assertMockOnline(): void {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ProtocolError('Perangkat sedang offline. Aksi disimpan di antrean lokal.', {
      status: 0,
      code: 'OFFLINE',
      retryable: true,
    });
  }
  if (isMockOfflineSimulated()) {
    throw new ProtocolError(
      'Mode simulasi offline aktif. Aksi masuk ke antrean sinkronisasi lokal.',
      {
        status: 0,
        code: 'OFFLINE',
        retryable: true,
      },
    );
  }
}

function readMockStore(): Record<string, TripTrackingDetailResponse> {
  if (typeof window === 'undefined') {
    if (!memoryTripsCache) {
      memoryTripsCache = createInitialMockTrips();
    }
    return memoryTripsCache;
  }

  try {
    const raw = window.localStorage.getItem(MOCK_TRIPS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, TripTrackingDetailResponse>;
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch {
    // Fallback to fresh seed if localStorage is corrupted
  }

  const seeded = createInitialMockTrips();
  writeMockStore(seeded);
  return seeded;
}

function writeMockStore(store: Record<string, TripTrackingDetailResponse>): void {
  memoryTripsCache = store;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MOCK_TRIPS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota errors in constrained environments
  }
}

export class MockDriverProtocolAdapter implements DriverProtocolAdapter {
  readonly mode = 'mock' as const;

  async fetchTripByCode(code: string): Promise<TripTrackingDetailResponse> {
    assertMockOnline();
    await delay(180);

    const normalized = code.trim().toUpperCase();
    const store = readMockStore();
    const found =
      store[normalized] ??
      Object.values(store).find(
        (entry) =>
          entry.trip.shipmentNo.toUpperCase() === normalized ||
          entry.trip.shipmentId.toUpperCase() === normalized,
      );

    if (!found) {
      throw new ProtocolError(
        `Kode shipping "${normalized}" tidak ditemukan. Pastikan QR code dari surat jalan valid.`,
        { status: 404, code: 'NOT_FOUND', retryable: false },
      );
    }

    return structuredClone(found);
  }

  async uploadPodPhoto(params: {
    shipmentId: string;
    deliveryOrderId: string;
    blob: Blob;
    fileName: string;
  }): Promise<DriverPhotoUploadResult> {
    assertMockOnline();
    await delay(180);

    const dataUrl = await blobToDataUrl(params.blob);
    return {
      photoUrl: dataUrl,
      uploadedAt: new Date().toISOString(),
    };
  }

  async submitProgressMutation(
    shipmentId: string,
    payload: DriverProgressMutationPayload,
  ): Promise<DriverMutationResult> {
    assertMockOnline();
    await delay(200);

    const store = readMockStore();
    const key = Object.keys(store).find(
      (k) =>
        store[k]?.trip.shipmentId === shipmentId ||
        store[k]?.trip.shipmentNo.toUpperCase() === shipmentId.toUpperCase(),
    );

    if (!key || !store[key]) {
      throw new ProtocolError('Shipment tidak ditemukan.', {
        status: 404,
        code: 'NOT_FOUND',
        retryable: false,
      });
    }

    const current = store[key]!;
    try {
      const updated = applyOptimisticMutation(
        current,
        payload,
        current.trip.driverName ?? 'Driver App',
      );
      store[key] = updated;
      writeMockStore(store);

      return {
        shipmentId: updated.trip.shipmentId,
        action: payload.action,
        updatedAt: new Date().toISOString(),
        trip: structuredClone(updated),
      };
    } catch (err) {
      if (err instanceof OptimisticMutationError) {
        throw new ProtocolError(err.message, {
          status: err.status,
          code: err.status === 404 ? 'NOT_FOUND' : 'VALIDATION',
          retryable: false,
        });
      }
      throw new ProtocolError(
        err instanceof Error ? err.message : 'Gagal memperbarui status trip.',
        { status: 500, code: 'UNKNOWN', retryable: true },
      );
    }
  }

  listSampleShipments(): SampleShipmentSummary[] {
    return [...SAMPLE_SHIPMENT_SUMMARIES];
  }

  resetDemoData(): void {
    const fresh = createInitialMockTrips();
    writeMockStore(fresh);
  }
}
