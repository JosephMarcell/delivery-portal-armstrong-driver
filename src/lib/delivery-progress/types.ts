export type TripHealthStatus = 'ON_SCHEDULE' | 'DELAYED' | 'COMPLETED' | 'FAILED';

export type StopDisplayStatus =
  | 'DISPATCHED'
  | 'IN_TRANSIT_ON_TIME'
  | 'IN_TRANSIT_LATE'
  | 'IN_TRANSIT'
  | 'UNLOADING'
  | 'COMPLETED'
  | 'FAILED'
  | 'DELAYED'
  | 'PENDING';

export type PodDocumentStatus = 'PENDING' | 'COPY' | 'ORIGINAL';

export type ProgressUpdateSource = 'PORTAL' | 'DRIVER_APP';

export type StopIssueCategory =
  | 'TRAFFIC'
  | 'QUEUE_UNLOADING'
  | 'CUSTOMER_NOT_READY'
  | 'MISSED_WINDOW_TIME'
  | 'DOCUMENT_ISSUE'
  | 'VEHICLE_ISSUE'
  | 'OTHER';

export const STOP_ISSUE_CATEGORIES: ReadonlyArray<{
  code: StopIssueCategory;
  label: string;
}> = [
  { code: 'TRAFFIC', label: 'Macet / Kendala Lalu Lintas' },
  { code: 'QUEUE_UNLOADING', label: 'Antri Bongkar di Customer' },
  { code: 'CUSTOMER_NOT_READY', label: 'Customer Belum Siap / Tutup' },
  { code: 'MISSED_WINDOW_TIME', label: 'Terlewat Window Time Customer' },
  { code: 'DOCUMENT_ISSUE', label: 'Kendala Dokumen / SJ / PO' },
  { code: 'VEHICLE_ISSUE', label: 'Kendala Kendaraan / Armada' },
  { code: 'OTHER', label: 'Keterangan Lainnya' },
];

export const STOP_ISSUE_CATEGORY_LABELS: Record<StopIssueCategory, string> = {
  TRAFFIC: 'Macet / Kendala Lalu Lintas',
  QUEUE_UNLOADING: 'Antri Bongkar di Customer',
  CUSTOMER_NOT_READY: 'Customer Belum Siap / Tutup',
  MISSED_WINDOW_TIME: 'Terlewat Window Time Customer',
  DOCUMENT_ISSUE: 'Kendala Dokumen / SJ / PO',
  VEHICLE_ISSUE: 'Kendala Kendaraan / Armada',
  OTHER: 'Keterangan Lainnya',
};

export type DriverProgressAction =
  | 'MARK_ARRIVED'
  | 'START_UNLOADING'
  | 'FINISH_UNLOADING'
  | 'MARK_COMPLETED'
  | 'LOG_REMARK'
  | 'MARK_RETURNED';

export type TripProgressAction =
  | DriverProgressAction
  | 'UPDATE_STOP_DETAILS'
  | 'UPDATE_RETURN_DETAILS'
  | 'FAIL_STOPS'
  | 'CONFIRM_MILKRUN_PICKUP';

export interface ProgressStopItemPreview {
  erpItemCode: string;
  itemName: string;
  qtyOrder: number;
  qtyPrep: number;
  unitCode: string;
  soNo: string;
  boxCount: number;
}

export interface ProgressStopRow {
  deliveryOrderId: string;
  deliveryNo: string;
  customerName: string;
  doStatus: string;
  batchNo?: number | null;
  isMultiBatch?: boolean;
  stopSequence: number;
  etd: string;
  eta: string;
  estimatedEta: string | null;
  arrivedAt: string | null;
  unloadingStartedAt: string | null;
  unloadingCompletedAt: string | null;
  completedAt: string | null;
  failedAt?: string | null;
  rescheduledEtd?: string | null;
  lateAsOf: string | null;
  delayMinutes: number;
  earlyMinutes: number;
  waitingMinutes: number | null;
  unloadingMinutes: number | null;
  totalDwellMinutes: number | null;
  displayStatus: StopDisplayStatus;
  volumeCbm: number | null;
  itemCount: number;
  totalBoxes: number;
  podStatus: PodDocumentStatus;
  podReceivedDate: string | null;
  receivedByName: string | null;
  latestIssueCategory: StopIssueCategory | null;
  latestNote: string | null;
  lastUpdateSource: ProgressUpdateSource | null;
  photoUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  hasIssue: boolean;
  itemsPreview: ProgressStopItemPreview[];
}

export interface ProgressTripRow {
  shipmentId: string;
  shipmentNo: string;
  plantCode: string;
  routeZoneName: string;
  assignedFleetType: string;
  shippingMethod: string;
  vehicleNo: string | null;
  driverName: string | null;
  driverPhone: string | null;
  capacityCbm: number | null;
  departureAt: string;
  estimatedReturnAt: string;
  returnedAt: string | null;
  returnNotes: string | null;
  tripHealth: TripHealthStatus;
  failedStopsCount?: number;
  completedStopsCount?: number;
  progressPercent: number;
  activeSegmentIndex: number;
  totalBoxes: number;
  totalVolumeCbm: number;
  stops: ProgressStopRow[];
}

export interface OrderTrackingTimeline {
  deliveryOrderId: string;
  deliveryNo: string;
  customerName: string;
  customerAddress?: string | null;
  batchNo?: number | null;
  isMultiBatch?: boolean;
  stopSequence: number;
  doStatus: string;
  stopDisplayStatus: StopDisplayStatus;
  etd: string;
  eta: string;
  estimatedEta: string | null;
  arrivedAt: string | null;
  unloadingStartedAt: string | null;
  unloadingCompletedAt: string | null;
  completedAt: string | null;
  failedAt?: string | null;
  rescheduledEtd?: string | null;
  delayMinutes: number;
  earlyMinutes: number;
  waitingMinutes: number | null;
  unloadingMinutes: number | null;
  totalDwellMinutes: number | null;
  volumeCbm: number | null;
  totalBoxes: number;
  podStatus: PodDocumentStatus;
  podReceivedDate: string | null;
  receivedByName: string | null;
  latestIssueCategory: StopIssueCategory | null;
  latestNote: string | null;
  lastUpdateSource: ProgressUpdateSource | null;
  photoUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  customerWindowTime1: string | null;
  customerWindowTime2: string | null;
  isStrictWindow: boolean;
  unloadingSlaMinutes: number | null;
  customerContactPerson: string | null;
  customerPhone: string | null;
  items: ProgressStopItemPreview[];
}

export interface TripActivityEvent {
  id: string;
  deliveryOrderId: string | null;
  deliveryNo: string | null;
  stopSequence: number | null;
  progressAction: TripProgressAction;
  source: ProgressUpdateSource;
  actorName: string;
  occurredAt: string | null;
  recordedAt: string;
  issueCategory: StopIssueCategory | null;
  notes: string | null;
  receivedByName: string | null;
  changedFields: string[];
}

export interface TripTrackingDetailResponse {
  trip: ProgressTripRow;
  orderTimelines: OrderTrackingTimeline[];
  activityEvents: TripActivityEvent[];
}

export interface DriverProgressMutationPayload {
  action: DriverProgressAction;
  deliveryOrderId?: string | null;
  receivedByName?: string | null;
  issueCategory?: StopIssueCategory | null;
  notes?: string | null;
  photoUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface DriverMutationResult {
  shipmentId: string;
  action: DriverProgressAction;
  updatedAt: string;
  trip: TripTrackingDetailResponse;
}

export interface DriverPhotoUploadResult {
  photoUrl: string;
  uploadedAt: string;
}
