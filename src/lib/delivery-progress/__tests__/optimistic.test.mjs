import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyOptimisticMutation,
  OptimisticMutationError,
} from '../optimistic.ts';

function createBaseTrip() {
  return {
    trip: {
      shipmentId: 'ship-1',
      shipmentNo: 'SI-NKB-260802099',
      plantCode: 'NKB J3',
      routeZoneName: 'GIIC Zone',
      assignedFleetType: 'CDD',
      shippingMethod: 'MILKRUN',
      vehicleNo: 'B 9775 BKL',
      driverName: 'Supriadi',
      driverPhone: '08123456789',
      capacityCbm: 8,
      departureAt: '2026-12-17T01:00:00.000Z',
      estimatedReturnAt: '2026-12-17T06:00:00.000Z',
      returnedAt: null,
      returnNotes: null,
      tripHealth: 'ON_SCHEDULE',
      progressPercent: 0,
      activeSegmentIndex: 0,
      totalBoxes: 9,
      totalVolumeCbm: 4.5,
      stops: [],
    },
    orderTimelines: [
      {
        deliveryOrderId: 'do-1',
        deliveryNo: 'B26-001',
        customerName: 'PT DAIKIN',
        customerAddress: 'GIIC Blok AA',
        stopSequence: 1,
        doStatus: 'DISPATCHED',
        stopDisplayStatus: 'DISPATCHED',
        etd: '2026-12-17T01:00:00.000Z',
        eta: '2026-12-17T02:00:00.000Z',
        estimatedEta: null,
        arrivedAt: null,
        unloadingStartedAt: null,
        unloadingCompletedAt: null,
        completedAt: null,
        delayMinutes: 0,
        earlyMinutes: 0,
        waitingMinutes: null,
        unloadingMinutes: null,
        totalDwellMinutes: null,
        volumeCbm: 1.5,
        totalBoxes: 3,
        podStatus: 'PENDING',
        podReceivedDate: null,
        receivedByName: null,
        latestIssueCategory: null,
        latestNote: null,
        lastUpdateSource: null,
        photoUrl: null,
        latitude: null,
        longitude: null,
        customerWindowTime1: '08:00 - 14:00',
        customerWindowTime2: null,
        isStrictWindow: false,
        unloadingSlaMinutes: 30,
        customerContactPerson: 'Agus',
        customerPhone: '08120001',
        items: [],
      },
      {
        deliveryOrderId: 'do-2',
        deliveryNo: 'B26-002',
        customerName: 'PT SUZUKI',
        customerAddress: 'GIIC Blok BD',
        stopSequence: 2,
        doStatus: 'DISPATCHED',
        stopDisplayStatus: 'PENDING',
        etd: '2026-12-17T02:30:00.000Z',
        eta: '2026-12-17T03:00:00.000Z',
        estimatedEta: null,
        arrivedAt: null,
        unloadingStartedAt: null,
        unloadingCompletedAt: null,
        completedAt: null,
        delayMinutes: 0,
        earlyMinutes: 0,
        waitingMinutes: null,
        unloadingMinutes: null,
        totalDwellMinutes: null,
        volumeCbm: 1.5,
        totalBoxes: 3,
        podStatus: 'PENDING',
        podReceivedDate: null,
        receivedByName: null,
        latestIssueCategory: null,
        latestNote: null,
        lastUpdateSource: null,
        photoUrl: null,
        latitude: null,
        longitude: null,
        customerWindowTime1: '08:00 - 14:00',
        customerWindowTime2: null,
        isStrictWindow: true,
        unloadingSlaMinutes: 30,
        customerContactPerson: 'Hendra',
        customerPhone: '08120002',
        items: [],
      },
      {
        deliveryOrderId: 'do-3',
        deliveryNo: 'B26-003',
        customerName: 'PT HYUNDAI',
        customerAddress: 'GIIC Kav 12',
        stopSequence: 3,
        doStatus: 'DISPATCHED',
        stopDisplayStatus: 'PENDING',
        etd: '2026-12-17T03:30:00.000Z',
        eta: '2026-12-17T04:00:00.000Z',
        estimatedEta: null,
        arrivedAt: null,
        unloadingStartedAt: null,
        unloadingCompletedAt: null,
        completedAt: null,
        delayMinutes: 0,
        earlyMinutes: 0,
        waitingMinutes: null,
        unloadingMinutes: null,
        totalDwellMinutes: null,
        volumeCbm: 1.5,
        totalBoxes: 3,
        podStatus: 'PENDING',
        podReceivedDate: null,
        receivedByName: null,
        latestIssueCategory: null,
        latestNote: null,
        lastUpdateSource: null,
        photoUrl: null,
        latitude: null,
        longitude: null,
        customerWindowTime1: '10:00 - 15:00',
        customerWindowTime2: null,
        isStrictWindow: false,
        unloadingSlaMinutes: 30,
        customerContactPerson: 'Sari',
        customerPhone: '08120003',
        items: [],
      },
    ],
    activityEvents: [],
  };
}

describe('applyOptimisticMutation lifecycle', () => {
  it('walks through all 5 stages across 3 stops and updates progress 0% -> 33% -> 67% -> 90% -> 100%', () => {
    let state = createBaseTrip();
    assert.equal(state.trip.progressPercent, 0);

    // Stop #1: Arrive late by 15 min
    state = applyOptimisticMutation(
      state,
      {
        clientEventId: 'e1',
        action: 'MARK_ARRIVED',
        deliveryOrderId: 'do-1',
        occurredAt: '2026-12-17T02:15:00.000Z',
        latitude: -6.3689,
        longitude: 107.1724,
      },
      'Supriadi',
    );
    assert.equal(state.orderTimelines[0].stopDisplayStatus, 'IN_TRANSIT_LATE');
    assert.equal(state.orderTimelines[0].delayMinutes, 15);
    assert.equal(state.trip.tripHealth, 'DELAYED');

    // Stop #1: Log issue remark
    state = applyOptimisticMutation(
      state,
      {
        clientEventId: 'e2',
        action: 'LOG_REMARK',
        deliveryOrderId: 'do-1',
        occurredAt: '2026-12-17T02:16:00.000Z',
        issueCategory: 'QUEUE_UNLOADING',
        notes: 'Antre 10 menit di dock',
      },
      'Supriadi',
    );
    assert.equal(state.orderTimelines[0].latestIssueCategory, 'QUEUE_UNLOADING');
    assert.equal(state.orderTimelines[0].latestNote, 'Antre 10 menit di dock');

    // Stop #1: Start & finish unloading, then POD
    state = applyOptimisticMutation(
      state,
      {
        clientEventId: 'e3',
        action: 'START_UNLOADING',
        deliveryOrderId: 'do-1',
        occurredAt: '2026-12-17T02:25:00.000Z',
        unloadingStartedAt: '2026-12-17T02:25:00.000Z',
      },
      'Supriadi',
    );
    assert.equal(state.orderTimelines[0].stopDisplayStatus, 'UNLOADING');
    assert.equal(state.orderTimelines[0].waitingMinutes, 10);

    state = applyOptimisticMutation(
      state,
      {
        clientEventId: 'e4',
        action: 'FINISH_UNLOADING',
        deliveryOrderId: 'do-1',
        occurredAt: '2026-12-17T02:45:00.000Z',
        unloadingCompletedAt: '2026-12-17T02:45:00.000Z',
      },
      'Supriadi',
    );
    assert.equal(state.orderTimelines[0].unloadingMinutes, 20);

    state = applyOptimisticMutation(
      state,
      {
        clientEventId: 'e5',
        action: 'MARK_COMPLETED',
        deliveryOrderId: 'do-1',
        occurredAt: '2026-12-17T02:50:00.000Z',
        receivedByName: 'Agus',
        photoUrl: 'data:image/jpeg;base64,abc',
      },
      'Supriadi',
    );
    assert.equal(state.trip.progressPercent, 33);
    assert.equal(state.orderTimelines[0].stopDisplayStatus, 'COMPLETED');
    assert.equal(state.orderTimelines[0].doStatus, 'DELIVERED');
    assert.equal(state.orderTimelines[1].stopDisplayStatus, 'IN_TRANSIT');

    // Idempotent duplicate check
    const dup = applyOptimisticMutation(
      state,
      {
        clientEventId: 'e5',
        action: 'MARK_COMPLETED',
        deliveryOrderId: 'do-1',
        occurredAt: '2026-12-17T02:50:00.000Z',
        receivedByName: 'Agus',
      },
      'Supriadi',
    );
    assert.equal(dup.activityEvents.length, state.activityEvents.length);

    // Complete Stop #2 (on time -> recovers tripHealth to ON_SCHEDULE)
    state = applyOptimisticMutation(
      state,
      {
        clientEventId: 'e6',
        action: 'MARK_ARRIVED',
        deliveryOrderId: 'do-2',
        occurredAt: '2026-12-17T02:58:00.000Z',
      },
      'Supriadi',
    );
    assert.equal(state.trip.tripHealth, 'ON_SCHEDULE');
    state = applyOptimisticMutation(
      state,
      {
        clientEventId: 'e7',
        action: 'START_UNLOADING',
        deliveryOrderId: 'do-2',
        occurredAt: '2026-12-17T03:00:00.000Z',
      },
      'Supriadi',
    );
    state = applyOptimisticMutation(
      state,
      {
        clientEventId: 'e8',
        action: 'FINISH_UNLOADING',
        deliveryOrderId: 'do-2',
        occurredAt: '2026-12-17T03:20:00.000Z',
      },
      'Supriadi',
    );
    state = applyOptimisticMutation(
      state,
      {
        clientEventId: 'e9',
        action: 'MARK_COMPLETED',
        deliveryOrderId: 'do-2',
        occurredAt: '2026-12-17T03:22:00.000Z',
        receivedByName: 'Hendra',
      },
      'Supriadi',
    );
    assert.equal(state.trip.progressPercent, 67);

    // Complete Stop #3
    state = applyOptimisticMutation(
      state,
      {
        clientEventId: 'e10',
        action: 'MARK_ARRIVED',
        deliveryOrderId: 'do-3',
        occurredAt: '2026-12-17T03:50:00.000Z',
      },
      'Supriadi',
    );
    state = applyOptimisticMutation(
      state,
      {
        clientEventId: 'e11',
        action: 'START_UNLOADING',
        deliveryOrderId: 'do-3',
        occurredAt: '2026-12-17T03:55:00.000Z',
      },
      'Supriadi',
    );
    state = applyOptimisticMutation(
      state,
      {
        clientEventId: 'e12',
        action: 'FINISH_UNLOADING',
        deliveryOrderId: 'do-3',
        occurredAt: '2026-12-17T04:10:00.000Z',
      },
      'Supriadi',
    );
    state = applyOptimisticMutation(
      state,
      {
        clientEventId: 'e13',
        action: 'MARK_COMPLETED',
        deliveryOrderId: 'do-3',
        occurredAt: '2026-12-17T04:12:00.000Z',
        receivedByName: 'Sari',
      },
      'Supriadi',
    );
    assert.equal(state.trip.progressPercent, 90);

    // Return to warehouse -> 100%
    state = applyOptimisticMutation(
      state,
      {
        clientEventId: 'e14',
        action: 'MARK_RETURNED',
        occurredAt: '2026-12-17T05:00:00.000Z',
        notes: 'Semua dokumen SJ kembali',
      },
      'Supriadi',
    );
    assert.equal(state.trip.progressPercent, 100);
    assert.equal(state.trip.tripHealth, 'COMPLETED');
    assert.equal(state.trip.returnNotes, 'Semua dokumen SJ kembali');
    assert.equal(state.activityEvents[0].source, 'DRIVER_APP');
  });

  it('rejects out-of-order stage transitions and premature return', () => {
    const state = createBaseTrip();

    assert.throws(
      () =>
        applyOptimisticMutation(
          state,
          {
            clientEventId: 'bad-1',
            action: 'START_UNLOADING',
            deliveryOrderId: 'do-1',
            occurredAt: '2026-12-17T02:00:00.000Z',
          },
          'Supriadi',
        ),
      OptimisticMutationError,
    );

    assert.throws(
      () =>
        applyOptimisticMutation(
          state,
          {
            clientEventId: 'bad-2',
            action: 'MARK_RETURNED',
            occurredAt: '2026-12-17T02:00:00.000Z',
          },
          'Supriadi',
        ),
      OptimisticMutationError,
    );
  });
});
