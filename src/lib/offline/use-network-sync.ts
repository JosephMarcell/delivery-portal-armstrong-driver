'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { TripTrackingDetailResponse } from '@/lib/delivery-progress/types';
import { getDriverProtocolAdapter } from '@/lib/protocol';
import { listQueueMutations } from './idb';
import {
  isMockOfflineSimulated,
  QUEUE_CHANGE_EVENT,
  SESSION_CHANGE_EVENT,
  setMockOfflineSimulated,
} from './session';
import {
  discardQueuedMutation,
  flushOfflineQueue,
  type FlushQueueResult,
} from './sync-engine';
import type { QueuedDriverMutation } from './types';

export interface NetworkSyncState {
  isOnline: boolean;
  isMockMode: boolean;
  isSimulatingOffline: boolean;
  queueItems: QueuedDriverMutation[];
  pendingCount: number;
  failedCount: number;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  refreshQueue: () => Promise<QueuedDriverMutation[]>;
  triggerSync: (retryFailed?: boolean) => Promise<FlushQueueResult | null>;
  toggleMockOffline: () => void;
  discardQueueItem: (item: QueuedDriverMutation) => Promise<void>;
}

function subscribeNetworkStore(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  window.addEventListener(SESSION_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
    window.removeEventListener(SESSION_CHANGE_EVENT, callback);
  };
}

export function useNetworkSync(
  shipmentCode?: string,
  onTripSynced?: (trips: Record<string, TripTrackingDetailResponse>) => void,
): NetworkSyncState {
  const adapter = getDriverProtocolAdapter();
  const isMockMode = adapter.mode === 'mock';

  const browserOnline = useSyncExternalStore(
    subscribeNetworkStore,
    () => (typeof navigator === 'undefined' ? true : navigator.onLine),
    () => true,
  );
  const simOffline = useSyncExternalStore(
    subscribeNetworkStore,
    () => (isMockMode ? isMockOfflineSimulated() : false),
    () => false,
  );

  const [queueItems, setQueueItems] = useState<QueuedDriverMutation[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);

  const isOnline = browserOnline && !(isMockMode && simOffline);

  const refreshQueue = useCallback(async () => {
    const items = await listQueueMutations(shipmentCode);
    setQueueItems(items);
    return items;
  }, [shipmentCode]);

  const triggerSync = useCallback(
    async (retryFailed = false): Promise<FlushQueueResult | null> => {
      const currentlyOnline =
        (typeof navigator === 'undefined' || navigator.onLine !== false) &&
        !(isMockMode && isMockOfflineSimulated());

      if (!currentlyOnline) {
        return null;
      }

      setIsSyncing(true);
      try {
        const res = await flushOfflineQueue(adapter, {
          shipmentCode,
          retryFailed,
        });
        await refreshQueue();
        if (res.syncedCount > 0) {
          setLastSyncedAt(new Date().toISOString());
          setLastSyncError(null);
        } else if (res.lastError) {
          setLastSyncError(res.lastError);
        }
        if (Object.keys(res.latestTrips).length > 0 && onTripSynced) {
          onTripSynced(res.latestTrips);
        }
        return res;
      } finally {
        setIsSyncing(false);
      }
    },
    [adapter, isMockMode, onTripSynced, refreshQueue, shipmentCode],
  );

  const toggleMockOffline = useCallback(() => {
    if (!isMockMode) return;
    const nextOffline = !isMockOfflineSimulated();
    setMockOfflineSimulated(nextOffline);
    if (!nextOffline) {
      void triggerSync(false);
    }
  }, [isMockMode, triggerSync]);

  const discardQueueItem = useCallback(
    async (item: QueuedDriverMutation) => {
      await discardQueuedMutation(item);
      await refreshQueue();
    },
    [refreshQueue],
  );

  useEffect(() => {
    let active = true;

    const loadQueueOnly = () => {
      void listQueueMutations(shipmentCode).then((items) => {
        if (active) setQueueItems(items);
      });
    };

    loadQueueOnly();

    const handleOnline = () => {
      void triggerSync(false);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void listQueueMutations(shipmentCode).then((items) => {
          if (!active) return;
          setQueueItems(items);
          if (items.some((i) => i.status === 'PENDING')) {
            void triggerSync(false);
          }
        });
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener(QUEUE_CHANGE_EVENT, loadQueueOnly);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener(QUEUE_CHANGE_EVENT, loadQueueOnly);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [shipmentCode, triggerSync]);

  const pendingCount = queueItems.filter((i) => i.status !== 'FAILED').length;
  const failedCount = queueItems.filter((i) => i.status === 'FAILED').length;

  return {
    isOnline,
    isMockMode,
    isSimulatingOffline: simOffline,
    queueItems,
    pendingCount,
    failedCount,
    isSyncing,
    lastSyncedAt,
    lastSyncError,
    refreshQueue,
    triggerSync,
    toggleMockOffline,
    discardQueueItem,
  };
}
