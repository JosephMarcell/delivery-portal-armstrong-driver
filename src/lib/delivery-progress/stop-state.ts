import type { OrderTrackingTimeline, ProgressTripRow } from './types.ts';

export function isStopFailed(stop: Pick<OrderTrackingTimeline, 'stopDisplayStatus' | 'failedAt'>): boolean {
  return stop.stopDisplayStatus === 'FAILED' || Boolean(stop.failedAt);
}

export function isStopCompleted(
  stop: Pick<OrderTrackingTimeline, 'completedAt' | 'stopDisplayStatus' | 'failedAt'>,
): boolean {
  if (isStopFailed(stop)) return false;
  return stop.completedAt !== null || stop.stopDisplayStatus === 'COMPLETED';
}

export function isStopResolved(
  stop: Pick<OrderTrackingTimeline, 'completedAt' | 'stopDisplayStatus' | 'failedAt'>,
): boolean {
  return isStopCompleted(stop) || isStopFailed(stop);
}

/**
 * Option A (Strict Sequence): returns the earliest unresolved stop before `targetStop`,
 * or `null` if `targetStop` is unlocked for driver updates.
 */
export function getBlockingPreviousStop(
  stops: readonly OrderTrackingTimeline[],
  targetStop: OrderTrackingTimeline,
): OrderTrackingTimeline | null {
  if (isStopResolved(targetStop)) return null;
  const sorted = [...stops].sort((a, b) => a.stopSequence - b.stopSequence);
  for (const prev of sorted) {
    if (prev.deliveryOrderId === targetStop.deliveryOrderId) continue;
    if (prev.stopSequence >= targetStop.stopSequence) continue;
    if (!isStopResolved(prev)) {
      return prev;
    }
  }
  return null;
}

export function isStopLockedBySequence(
  stops: readonly OrderTrackingTimeline[],
  targetStop: OrderTrackingTimeline,
): boolean {
  return getBlockingPreviousStop(stops, targetStop) !== null;
}

export function allStopsResolved(stops: readonly OrderTrackingTimeline[]): boolean {
  return stops.length > 0 && stops.every((s) => isStopResolved(s));
}

export function isTripLocked(trip: Pick<ProgressTripRow, 'returnedAt' | 'tripHealth'>): boolean {
  return (
    trip.returnedAt !== null ||
    trip.tripHealth === 'COMPLETED' ||
    trip.tripHealth === 'FAILED'
  );
}

export function pickDefaultActiveStopId(stops: readonly OrderTrackingTimeline[]): string {
  const sorted = [...stops].sort((a, b) => a.stopSequence - b.stopSequence);
  const firstUnresolved = sorted.find((s) => !isStopResolved(s));
  if (firstUnresolved) return firstUnresolved.deliveryOrderId;
  return sorted[0]?.deliveryOrderId ?? '';
}
