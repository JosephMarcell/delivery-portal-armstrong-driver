import type {
  CachedTripRecord,
  QueuedDriverMutation,
  StoredPhotoBlob,
} from './types';

const DB_NAME = 'dop-driver-db';
const DB_VERSION = 1;

const STORE_TRIPS = 'trips';
const STORE_QUEUE = 'queue';
const STORE_BLOBS = 'blobs';

// In-memory fallback for SSR or restricted browsers without IndexedDB
const memoryTrips = new Map<string, CachedTripRecord>();
const memoryQueue = new Map<string, QueuedDriverMutation>();
const memoryBlobs = new Map<string, StoredPhotoBlob>();

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDriverDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_TRIPS)) {
          db.createObjectStore(STORE_TRIPS, { keyPath: 'code' });
        }
        if (!db.objectStoreNames.contains(STORE_QUEUE)) {
          const queueStore = db.createObjectStore(STORE_QUEUE, { keyPath: 'id' });
          queueStore.createIndex('by_createdAt', 'createdAt', { unique: false });
          queueStore.createIndex('by_shipmentCode', 'shipmentCode', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_BLOBS)) {
          db.createObjectStore(STORE_BLOBS, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

function runTx<T>(
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDriverDb().then((db) => {
    if (!db) {
      throw new Error('IDB_UNAVAILABLE');
    }
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const req = executor(store);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('IDB_REQUEST_FAILED'));
      tx.onerror = () => reject(tx.error ?? new Error('IDB_TX_FAILED'));
    });
  });
}

export async function getCachedTrip(code: string): Promise<CachedTripRecord | null> {
  const normalized = code.trim().toUpperCase();
  try {
    const db = await openDriverDb();
    if (!db) return memoryTrips.get(normalized) ?? null;
    const record = await runTx<CachedTripRecord | undefined>(
      STORE_TRIPS,
      'readonly',
      (store) => store.get(normalized),
    );
    return record ?? null;
  } catch {
    return memoryTrips.get(normalized) ?? null;
  }
}

export async function saveCachedTrip(record: CachedTripRecord): Promise<void> {
  const normalized: CachedTripRecord = {
    ...record,
    code: record.code.trim().toUpperCase(),
  };
  memoryTrips.set(normalized.code, normalized);
  try {
    const db = await openDriverDb();
    if (!db) return;
    await runTx(STORE_TRIPS, 'readwrite', (store) => store.put(normalized));
  } catch {
    // Kept in memory fallback
  }
}

export async function savePhotoBlob(record: StoredPhotoBlob): Promise<void> {
  memoryBlobs.set(record.key, record);
  try {
    const db = await openDriverDb();
    if (!db) return;
    await runTx(STORE_BLOBS, 'readwrite', (store) => store.put(record));
  } catch {
    // Kept in memory fallback
  }
}

export async function getPhotoBlob(key: string): Promise<StoredPhotoBlob | null> {
  try {
    const db = await openDriverDb();
    if (!db) return memoryBlobs.get(key) ?? null;
    const res = await runTx<StoredPhotoBlob | undefined>(
      STORE_BLOBS,
      'readonly',
      (store) => store.get(key),
    );
    return res ?? memoryBlobs.get(key) ?? null;
  } catch {
    return memoryBlobs.get(key) ?? null;
  }
}

export async function deletePhotoBlob(key: string): Promise<void> {
  memoryBlobs.delete(key);
  try {
    const db = await openDriverDb();
    if (!db) return;
    await runTx(STORE_BLOBS, 'readwrite', (store) => store.delete(key));
  } catch {
    // Ignore cleanup errors
  }
}

export async function addQueueMutation(item: QueuedDriverMutation): Promise<void> {
  memoryQueue.set(item.id, item);
  try {
    const db = await openDriverDb();
    if (!db) return;
    await runTx(STORE_QUEUE, 'readwrite', (store) => store.put(item));
  } catch {
    // Kept in memory fallback
  }
}

export async function updateQueueMutation(item: QueuedDriverMutation): Promise<void> {
  memoryQueue.set(item.id, item);
  try {
    const db = await openDriverDb();
    if (!db) return;
    await runTx(STORE_QUEUE, 'readwrite', (store) => store.put(item));
  } catch {
    // Kept in memory fallback
  }
}

export async function deleteQueueMutation(id: string): Promise<void> {
  memoryQueue.delete(id);
  try {
    const db = await openDriverDb();
    if (!db) return;
    await runTx(STORE_QUEUE, 'readwrite', (store) => store.delete(id));
  } catch {
    // Ignore cleanup errors
  }
}

export async function listQueueMutations(
  shipmentCode?: string,
): Promise<QueuedDriverMutation[]> {
  const filterCode = shipmentCode?.trim().toUpperCase();
  let items: QueuedDriverMutation[] = [];
  try {
    const db = await openDriverDb();
    if (!db) {
      items = Array.from(memoryQueue.values());
    } else {
      items = await runTx<QueuedDriverMutation[]>(STORE_QUEUE, 'readonly', (store) =>
        store.getAll(),
      );
    }
  } catch {
    items = Array.from(memoryQueue.values());
  }

  return items
    .filter((item) => !filterCode || item.shipmentCode.toUpperCase() === filterCode)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function clearAllOfflineData(): Promise<void> {
  memoryTrips.clear();
  memoryQueue.clear();
  memoryBlobs.clear();
  try {
    const db = await openDriverDb();
    if (!db) return;
    await Promise.all([
      runTx(STORE_TRIPS, 'readwrite', (s) => s.clear()),
      runTx(STORE_QUEUE, 'readwrite', (s) => s.clear()),
      runTx(STORE_BLOBS, 'readwrite', (s) => s.clear()),
    ]);
  } catch {
    // Ignore clear errors
  }
}
