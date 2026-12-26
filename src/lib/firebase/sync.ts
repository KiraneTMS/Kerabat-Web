import { ref, get, set, update, onValue, off, runTransaction, type Unsubscribe } from 'firebase/database';
import { rtdb, isFirebaseConfigured } from './config';
import type { RootDatabase, BrandData, OutletData, AuditLog, StockItem, StockReservation } from '../../types/schema';

export type FirebaseConnectionState = 'not-configured' | 'connecting' | 'connected' | 'error';

/**
 * Checks if Firebase RTDB has been seeded yet; if empty, writes the full initial seed.
 */
export async function ensureFirebaseSeeded(seed: RootDatabase): Promise<boolean> {
  if (!isFirebaseConfigured || !rtdb) return false;
  const checkRef = ref(rtdb, 'brands/ayam-goreng-kerabat/config');
  const snap = await get(checkRef);
  if (!snap.exists()) {
    await set(ref(rtdb, '/'), JSON.parse(JSON.stringify(seed)));
    return true;
  }
  return false;
}

/**
 * Explicitly pushes seed data to Firebase RTDB (used by Admin "Seed to Firebase" button).
 */
export async function pushSeedToFirebase(seed: RootDatabase): Promise<void> {
  if (!isFirebaseConfigured || !rtdb) {
    throw new Error('Firebase credentials are not configured in .env.local.');
  }
  await set(ref(rtdb, '/'), JSON.parse(JSON.stringify(seed)));
}

/**
 * Writes an arbitrary RTDB path when Firebase is configured.
 * Silently no-ops in local mirror mode.
 */
export async function writeRtdbPath(path: string, value: unknown): Promise<void> {
  if (!isFirebaseConfigured || !rtdb) return;
  const sanitized = value === undefined ? null : JSON.parse(JSON.stringify(value));
  await set(ref(rtdb, path), sanitized);
}

/**
 * Atomic multi-path RTDB update for Checkout (CO).
 * Commits order, ticket, stock deductions, finance entries, deposit txn,
 * member loyalty stamps/vouchers, reservation releases, and audit logs
 * in ONE atomic round-trip — never overwriting concurrent orders from other stations.
 */
export async function updateRtdbMultiPath(updates: Record<string, unknown>): Promise<void> {
  if (!isFirebaseConfigured || !rtdb) return;
  const sanitized: Record<string, unknown> = {};
  Object.entries(updates).forEach(([path, val]) => {
    sanitized[path] = val === undefined || val === null ? null : JSON.parse(JSON.stringify(val));
  });
  await update(ref(rtdb), sanitized);
}

/**
 * Atomically reserves stock directly in Firebase RTDB.
 */
export async function rtdbReserveStock(
  outletId: string,
  invItemId: string,
  qty: number,
  reservation: StockReservation
): Promise<{ committed: boolean; reason?: string }> {
  if (!isFirebaseConfigured || !rtdb) return { committed: true };
  const stockRef = ref(rtdb, `outlets/${outletId}/stock/${invItemId}`);
  const result = await runTransaction(stockRef, (current: StockItem | null) => {
    if (!current) return undefined;
    const available = current.onHandQty - current.reservedQty;
    if (available < qty) return;
    return {
      ...current,
      reservedQty: current.reservedQty + qty,
      updatedAt: Date.now(),
    };
  });
  if (!result.committed) {
    return { committed: false, reason: 'Stok tidak mencukupi (reservasi bersamaan).' };
  }
  await set(ref(rtdb, `outlets/${outletId}/reservations/${reservation.id}`), reservation);
  return { committed: true };
}

/**
 * Subscribes to Firebase RTDB socket status (.info/connected).
 */
export function subscribeRtdbConnection(
  onChange: (connected: boolean) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !rtdb) return null;
  const connRef = ref(rtdb, '.info/connected');
  return onValue(connRef, (snap) => {
    onChange(snap.val() === true);
  });
}

export function subscribeAllOutlets(
  onOutlets: (data: Record<string, OutletData>) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !rtdb) return null;
  const outletsRef = ref(rtdb, 'outlets');
  return onValue(outletsRef, (snap) => {
    if (snap.exists()) {
      onOutlets(snap.val() as Record<string, OutletData>);
    }
  });
}

/**
 * Subscribes to live scoped brand, outlet, and auditLog subtrees in Firebase RTDB.
 */
export function subscribeTenantRtdb(
  brandId: string,
  outletId: string,
  handlers: {
    onBrand?: (data: BrandData) => void;
    onOutlet?: (data: OutletData) => void;
    onAuditLogs?: (data: Record<string, AuditLog>) => void;
    onError?: (err: Error) => void;
  }
): () => void {
  if (!isFirebaseConfigured || !rtdb) return () => {};
  const brandRef = ref(rtdb, `brands/${brandId}`);
  const outletRef = ref(rtdb, `outlets/${outletId}`);
  const auditRef = ref(rtdb, `auditLogs/${brandId}/${outletId}`);

  const unsubs: Unsubscribe[] = [];

  if (handlers.onBrand) {
    unsubs.push(
      onValue(
        brandRef,
        (snap) => {
          if (snap.exists()) handlers.onBrand?.(snap.val() as BrandData);
        },
        (err) => handlers.onError?.(err)
      )
    );
  }
  if (handlers.onOutlet) {
    unsubs.push(
      onValue(
        outletRef,
        (snap) => {
          if (snap.exists()) handlers.onOutlet?.(snap.val() as OutletData);
        },
        (err) => handlers.onError?.(err)
      )
    );
  }
  if (handlers.onAuditLogs) {
    unsubs.push(
      onValue(
        auditRef,
        (snap) => {
          handlers.onAuditLogs?.((snap.val() as Record<string, AuditLog>) || {});
        },
        (err) => handlers.onError?.(err)
      )
    );
  }

  return () => {
    unsubs.forEach((u) => u());
    off(brandRef);
    off(outletRef);
    off(auditRef);
  };
}
