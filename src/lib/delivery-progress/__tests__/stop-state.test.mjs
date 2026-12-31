import assert from 'node:assert/strict';
import test from 'node:test';
import {
  allStopsResolved,
  getBlockingPreviousStop,
  isStopCompleted,
  isStopFailed,
  isStopLockedBySequence,
  isTripLocked,
  pickDefaultActiveStopId,
} from '../stop-state.ts';

function makeStop(overrides) {
  return {
    deliveryOrderId: 'do-1',
    deliveryNo: 'B26-00001',
    customerName: 'PT Customer A',
    stopSequence: 1,
    doStatus: 'DISPATCHED',
    stopDisplayStatus: 'DISPATCHED',
    etd: '2026-12-31T01:00:00.000Z',
    eta: '2026-12-31T02:00:00.000Z',
    estimatedEta: null,
    arrivedAt: null,
    unloadingStartedAt: null,
    unloadingCompletedAt: null,
    completedAt: null,
    failedAt: null,
    rescheduledEtd: null,
    delayMinutes: 0,
    earlyMinutes: 0,
    waitingMinutes: null,
    unloadingMinutes: null,
    totalDwellMinutes: null,
    volumeCbm: 1.5,
    totalBoxes: 5,
    podStatus: 'PENDING',
    podReceivedDate: null,
    receivedByName: null,
    latestIssueCategory: null,
    latestNote: null,
    lastUpdateSource: null,
    photoUrl: null,
    latitude: null,
    longitude: null,
    customerWindowTime1: null,
    customerWindowTime2: null,
    isStrictWindow: false,
    unloadingSlaMinutes: 30,
    customerContactPerson: null,
    customerPhone: null,
    items: [],
    ...overrides,
  };
}

test('Option A locks Stop #2 while Stop #1 is still pending/in-progress', () => {
  const s1 = makeStop({ deliveryOrderId: 'do-1', stopSequence: 1, stopDisplayStatus: 'IN_TRANSIT' });
  const s2 = makeStop({ deliveryOrderId: 'do-2', stopSequence: 2, stopDisplayStatus: 'PENDING' });
  const stops = [s1, s2];

  assert.equal(isStopLockedBySequence(stops, s1), false);
  assert.equal(isStopLockedBySequence(stops, s2), true);
  assert.equal(getBlockingPreviousStop(stops, s2)?.deliveryOrderId, 'do-1');
  assert.equal(allStopsResolved(stops), false);
});

test('Option A unlocks Stop #2 once Stop #1 is COMPLETED or FAILED', () => {
  const s1Done = makeStop({
    deliveryOrderId: 'do-1',
    stopSequence: 1,
    stopDisplayStatus: 'COMPLETED',
    completedAt: '2026-12-31T02:10:00.000Z',
  });
  const s2 = makeStop({ deliveryOrderId: 'do-2', stopSequence: 2, stopDisplayStatus: 'IN_TRANSIT' });
  assert.equal(isStopLockedBySequence([s1Done, s2], s2), false);

  const s1Failed = makeStop({
    deliveryOrderId: 'do-1',
    stopSequence: 1,
    stopDisplayStatus: 'FAILED',
    failedAt: '2026-12-31T02:10:00.000Z',
  });
  assert.equal(isStopFailed(s1Failed), true);
  assert.equal(isStopCompleted(s1Failed), false);
  assert.equal(isStopLockedBySequence([s1Failed, s2], s2), false);
  assert.equal(pickDefaultActiveStopId([s1Failed, s2]), 'do-2');
});

test('allStopsResolved is true when mix of COMPLETED and FAILED covers all stops', () => {
  const s1 = makeStop({
    deliveryOrderId: 'do-1',
    stopSequence: 1,
    stopDisplayStatus: 'COMPLETED',
    completedAt: '2026-12-31T02:10:00.000Z',
  });
  const s2 = makeStop({
    deliveryOrderId: 'do-2',
    stopSequence: 2,
    stopDisplayStatus: 'FAILED',
    failedAt: '2026-12-31T03:00:00.000Z',
  });
  assert.equal(allStopsResolved([s1, s2]), true);
});

test('multi-batch DO RECEIVED status does not falsely mark an uncompleted stop completed', () => {
  const batch2 = makeStop({
    deliveryOrderId: 'do-1',
    stopSequence: 1,
    doStatus: 'RECEIVED',
    stopDisplayStatus: 'DISPATCHED',
    completedAt: null,
  });
  assert.equal(isStopCompleted(batch2), false);
});

test('isTripLocked returns true for COMPLETED, FAILED, or returnedAt', () => {
  assert.equal(isTripLocked({ returnedAt: null, tripHealth: 'ON_SCHEDULE' }), false);
  assert.equal(isTripLocked({ returnedAt: '2026-12-31T05:00:00.000Z', tripHealth: 'ON_SCHEDULE' }), true);
  assert.equal(isTripLocked({ returnedAt: null, tripHealth: 'COMPLETED' }), true);
  assert.equal(isTripLocked({ returnedAt: null, tripHealth: 'FAILED' }), true);
});
