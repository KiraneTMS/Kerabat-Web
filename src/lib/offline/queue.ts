import type { Order } from '../../types/schema';

const DB_NAME = 'kerabat_offline_pos_db';
const DB_VERSION = 1;
const STORE_NAME = 'pending_orders';

export interface OfflineOrderEntry {
  id: string;
  outletId: string;
  order: Order;
  queuedAt: number;
  attempts: number;
  lastError?: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueueOfflineOrder(outletId: string, order: Order): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const entry: OfflineOrderEntry = {
        id: order.id,
        outletId,
        order,
        queuedAt: Date.now(),
        attempts: 0,
      };
      tx.objectStore(STORE_NAME).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback for restricted private browsing contexts
    const key = 'kerabat_offline_queue_fallback';
    const existing = JSON.parse(localStorage.getItem(key) || '[]') as OfflineOrderEntry[];
    existing.push({ id: order.id, outletId, order, queuedAt: Date.now(), attempts: 0 });
    localStorage.setItem(key, JSON.stringify(existing));
  }
}

export async function listOfflineOrders(): Promise<OfflineOrderEntry[]> {
  try {
    const db = await openDb();
    return await new Promise<OfflineOrderEntry[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as OfflineOrderEntry[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    const key = 'kerabat_offline_queue_fallback';
    return JSON.parse(localStorage.getItem(key) || '[]') as OfflineOrderEntry[];
  }
}

export async function removeOfflineOrder(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const key = 'kerabat_offline_queue_fallback';
    const existing = JSON.parse(localStorage.getItem(key) || '[]') as OfflineOrderEntry[];
    localStorage.setItem(
      key,
      JSON.stringify(existing.filter((e) => e.id !== id))
    );
  }
}

export async function clearOfflineQueue(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.removeItem('kerabat_offline_queue_fallback');
  }
}
