import type {
  DriverMutationResult,
  DriverPhotoUploadResult,
  DriverProgressMutationPayload,
  TripTrackingDetailResponse,
} from '@/lib/delivery-progress/types';

export type ProtocolErrorCode =
  | 'NOT_FOUND'
  | 'OFFLINE'
  | 'VALIDATION'
  | 'CONFLICT'
  | 'UNCONFIGURED'
  | 'UNKNOWN';

export class ProtocolError extends Error {
  readonly status: number;
  readonly code: ProtocolErrorCode;
  readonly retryable: boolean;

  constructor(
    message: string,
    options: {
      status?: number;
      code?: ProtocolErrorCode;
      retryable?: boolean;
    } = {},
  ) {
    super(message);
    this.name = 'ProtocolError';
    this.status = options.status ?? 500;
    this.code = options.code ?? 'UNKNOWN';
    this.retryable = options.retryable ?? false;
  }
}

export interface SampleShipmentSummary {
  shipmentNo: string;
  plantCode: string;
  routeZoneName: string;
  assignedFleetType: string;
  vehicleNo: string;
  driverName: string;
  stopsCount: number;
  statusLabel: string;
}

export interface DriverProtocolAdapter {
  readonly mode: 'mock' | 'bridge';
  fetchTripByCode(code: string): Promise<TripTrackingDetailResponse>;
  uploadPodPhoto(params: {
    shipmentId: string;
    deliveryOrderId: string;
    blob: Blob;
    fileName: string;
  }): Promise<DriverPhotoUploadResult>;
  submitProgressMutation(
    shipmentId: string,
    payload: DriverProgressMutationPayload,
  ): Promise<DriverMutationResult>;
  listSampleShipments?(): SampleShipmentSummary[];
  resetDemoData?(): void;
}
