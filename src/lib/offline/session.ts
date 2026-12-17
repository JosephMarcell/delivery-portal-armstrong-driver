const ACTIVE_SHIPMENT_KEY = 'dop_driver_active_shipment_v1';
const CONFIRMED_SHIPMENTS_KEY = 'dop_driver_confirmed_shipments_v1';
const MOCK_OFFLINE_KEY = 'dop_driver_sim_offline_v1';

export const SESSION_CHANGE_EVENT = 'dop-driver-session-change';
export const QUEUE_CHANGE_EVENT = 'dop-driver-queue-change';

export function dispatchSessionChange(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(SESSION_CHANGE_EVENT));
}

export function dispatchQueueChange(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(QUEUE_CHANGE_EVENT));
}

export function getLastActiveShipmentCode(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem(ACTIVE_SHIPMENT_KEY);
    return val && val.trim() ? val.trim().toUpperCase() : null;
  } catch {
    return null;
  }
}

export function setLastActiveShipmentCode(code: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!code || !code.trim()) {
      window.localStorage.removeItem(ACTIVE_SHIPMENT_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_SHIPMENT_KEY, code.trim().toUpperCase());
    }
    dispatchSessionChange();
  } catch {
    // Ignore storage quota errors
  }
}

function readConfirmedSet(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CONFIRMED_SHIPMENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

export function isShipmentConfirmed(code: string): boolean {
  const normalized = code.trim().toUpperCase();
  return readConfirmedSet().includes(normalized);
}

export function markShipmentConfirmed(code: string): void {
  if (typeof window === 'undefined') return;
  const normalized = code.trim().toUpperCase();
  const current = readConfirmedSet();
  if (!current.includes(normalized)) {
    const next = [normalized, ...current].slice(0, 20);
    try {
      window.localStorage.setItem(CONFIRMED_SHIPMENTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  setLastActiveShipmentCode(normalized);
}

export function clearConfirmedShipments(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CONFIRMED_SHIPMENTS_KEY);
    window.localStorage.removeItem(ACTIVE_SHIPMENT_KEY);
    dispatchSessionChange();
  } catch {
    // Ignore
  }
}

export function isMockOfflineSimulated(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(MOCK_OFFLINE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setMockOfflineSimulated(offline: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (offline) {
      window.localStorage.setItem(MOCK_OFFLINE_KEY, '1');
    } else {
      window.localStorage.removeItem(MOCK_OFFLINE_KEY);
    }
    dispatchSessionChange();
  } catch {
    // Ignore
  }
}
