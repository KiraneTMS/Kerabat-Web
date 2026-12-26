import { ref, runTransaction, set, push, update } from 'firebase/database';
import { rtdb, isFirebaseConfigured } from './config';
import type { Order, StockItem, StockReservation, AuditLog } from '../../types/schema';

/**
 * Atomic RTDB soft-stock reservation transaction.
 * Reserves `qty` on `/outlets/{outletId}/stock/{invItemId}` for 3–5 minutes
 * preventing double-selling across Cashier POS, Kiosk/QR, and Online Web Menu.
 */
export async function reserveStockAtomic(
  outletId: string,
  invItemId: string,
  sessionId: string,
  qty: number,
  ttlSeconds = 240
): Promise<{ committed: boolean; reservation?: StockReservation; availableAfter?: number; reason?: string }> {
  if (!isFirebaseConfigured || !rtdb) {
    throw new Error('Firebase RTDB is not configured; use the unified local real-time store.');
  }

  const stockRef = ref(rtdb, `outlets/${outletId}/stock/${invItemId}`);
  const result = await runTransaction(stockRef, (current: StockItem | null) => {
    if (!current) return undefined;
    const available = current.onHandQty - current.reservedQty;
    if (available < qty) {
      return; // abort transaction
    }
    return {
      ...current,
      reservedQty: current.reservedQty + qty,
      updatedAt: Date.now(),
    };
  });

  if (!result.committed || !result.snapshot.exists()) {
    return { committed: false, reason: 'INSUFFICIENT_STOCK' };
  }

  const updated = result.snapshot.val() as StockItem;
  const resRef = push(ref(rtdb, `outlets/${outletId}/reservations`));
  const reservation: StockReservation = {
    id: resRef.key || `res_${Date.now()}`,
    invItemId,
    sessionId,
    channel: 'KIOSK',
    qty,
    createdAt: Date.now(),
    expiresAt: Date.now() + ttlSeconds * 1000,
  };
  await set(resRef, reservation);

  return {
    committed: true,
    reservation,
    availableAfter: updated.onHandQty - updated.reservedQty,
  };
}

/**
 * Atomic RTDB release for expired or cancelled soft-cart reservations.
 */
export async function releaseReservationAtomic(
  outletId: string,
  reservation: StockReservation
): Promise<void> {
  if (!isFirebaseConfigured || !rtdb) return;

  const stockRef = ref(rtdb, `outlets/${outletId}/stock/${reservation.invItemId}`);
  await runTransaction(stockRef, (current: StockItem | null) => {
    if (!current) return undefined;
    return {
      ...current,
      reservedQty: Math.max(0, current.reservedQty - reservation.qty),
      updatedAt: Date.now(),
    };
  });

  await set(ref(rtdb, `outlets/${outletId}/reservations/${reservation.id}`), null);
}

/**
 * Atomic paid-order stock deduction + loyalty commit helper.
 * IMPORTANT: Stamps and voucher redemptions commit strictly when paymentStatus transitions to 'paid'.
 */
export async function commitPaidOrderAtomic(
  brandId: string,
  outletId: string,
  order: Order,
  stockDeductions: { invItemId: string; qty: number; releaseReserved?: number }[],
  auditLog?: Omit<AuditLog, 'id'>
): Promise<void> {
  if (!isFirebaseConfigured || !rtdb) return;
  if (order.paymentStatus !== 'paid') {
    throw new Error('Loyalty and final stock deductions can only commit when paymentStatus === "paid".');
  }

  // 1. Atomic stock deduction per inventory item
  for (const d of stockDeductions) {
    const stockRef = ref(rtdb, `outlets/${outletId}/stock/${d.invItemId}`);
    await runTransaction(stockRef, (current: StockItem | null) => {
      if (!current) return undefined;
      return {
        ...current,
        onHandQty: Math.max(0, current.onHandQty - d.qty),
        warmerReadyQty: Math.max(0, current.warmerReadyQty - d.qty),
        reservedQty: Math.max(0, current.reservedQty - (d.releaseReserved || 0)),
        updatedAt: Date.now(),
      };
    });
  }

  // 2. Write paid order
  await update(ref(rtdb, `outlets/${outletId}/orders/${order.id}`), order);

  // 3. Atomic loyalty stamp accrual (20 À La Carte / 10 Meal Package)
  if (order.memberId && order.stampsAwarded) {
    const alaRef = ref(rtdb, `brands/${brandId}/members/${order.memberId}/alaCarteStamps`);
    const pkgRef = ref(rtdb, `brands/${brandId}/members/${order.memberId}/mealPkgStamps`);
    if (order.stampsAwarded.alaCarte > 0) {
      await runTransaction(alaRef, (val: number | null) => (val || 0) + (order.stampsAwarded?.alaCarte || 0));
    }
    if (order.stampsAwarded.mealPkg > 0) {
      await runTransaction(pkgRef, (val: number | null) => (val || 0) + (order.stampsAwarded?.mealPkg || 0));
    }
  }

  // 4. Append immutable audit log
  if (auditLog) {
    const logRef = push(ref(rtdb, `auditLogs/${brandId}/${outletId}`));
    await set(logRef, { ...auditLog, id: logRef.key });
  }
}
