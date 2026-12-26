import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import type {
  RootDatabase,
  BrandData,
  OutletData,
  OutletMeta,
  StaffUser,
  Order,
  OrderDeliveryInfo,
  OrderItem,
  AppliedDiscount,
  OrderChannel,
  FulfillmentType,
  PaymentMethod,
  KitchenTicket,
  TicketCheckItem,
  FryerBatch,
  Member,
  DiscountPreset,
  PurchasingDocType,
  PurchasingRecord,
  FixedAsset,
  AuditLog,
  StockReservation,
  ShiftRecord,
  ThemeConfig,
  ActiveModules,
  LoyaltyConfig,
} from '../types/schema';
import { buildSeedDatabase } from '../data/seed';
import { DEFAULT_BRAND_ID, DEFAULT_OUTLET_ID, isFirebaseConfigured } from '../lib/firebase/config';
import {
  ensureFirebaseSeeded,
  pushSeedToFirebase,
  subscribeAllOutlets,
  subscribeRtdbConnection,
  subscribeTenantRtdb,
  writeRtdbPath,
  updateRtdbMultiPath,
  type FirebaseConnectionState,
} from '../lib/firebase/sync';
import { normalizeBrandData, normalizeOutletData, normalizeRootDb } from '../lib/firebase/normalize';
import { playIncomingOrderChime } from '../lib/sound';
import { generateId, getTodayKey, formatRupiah } from '../lib/format';
import {
  enqueueOfflineOrder,
  listOfflineOrders,
  removeOfflineOrder,
  type OfflineOrderEntry,
} from '../lib/offline/queue';

const STORAGE_KEY = 'kerabat_rtdb_state_v1';
const BROADCAST_CHANNEL_NAME = 'kerabat_rtdb_sync_v1';

export type SyncState = 'synced' | 'pending' | 'offline' | 'syncing';

export interface ToastMessage {
  id: string;
  title: string;
  subtitle?: string;
  tone: 'success' | 'warning' | 'error' | 'info';
}

export interface PlaceOrderInput {
  outletId?: string;
  channel: OrderChannel;
  fulfillmentType: FulfillmentType;
  tableNumber?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  customerLocation?: string;
  memberId?: string;
  items: OrderItem[];
  discounts: AppliedDiscount[];
  shippingFee?: number;
  initialDelivery?: OrderDeliveryInfo;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  sessionId?: string;
  queueOfflineIfNeeded?: boolean;
}

interface EcosystemContextValue {
  db: RootDatabase;
  brandId: string;
  outletId: string;
  brand: BrandData;
  outlet: OutletData;
  activeOperator: StaffUser;
  posSessionActive: boolean;
  loginPosOperator: (staff: StaffUser, targetOutletId?: string) => void;
  logoutPosOperator: () => void;
  setBrandId: (id: string) => void;
  setOutletId: (id: string) => void;
  setActiveOperator: (staff: StaffUser) => void;
  switchOperatorByPin: (pin: string) => StaffUser | null;
  verifyManagerPin: (pin: string) => StaffUser | null;

  // Connectivity & Offline Queue
  isSimulatedOffline: boolean;
  setSimulatedOffline: (v: boolean) => void;
  isOnline: boolean;
  syncState: SyncState;
  pendingOfflineCount: number;
  pendingOfflineOrders: OfflineOrderEntry[];
  lastSyncedAt: number;
  syncOfflineOrders: () => Promise<number>;
  backendMode: 'firebase-rtdb' | 'local-rtdb-mirror';
  firebaseState: FirebaseConnectionState;
  firebaseError: string | null;
  pushSeedToFirebaseNow: () => Promise<void>;

  // Incoming Online / Self-Service Order Alerts (Corner Popup for POS)
  incomingOrderAlerts: Order[];
  dismissIncomingOrderAlert: (orderId: string) => void;
  clearIncomingOrderAlerts: () => void;
  triggerTestIncomingOrderAlert: () => void;
  soundEnabled: boolean;
  setSoundEnabled: (v: boolean) => void;

  // Notifications
  toasts: ToastMessage[];
  pushToast: (title: string, tone?: ToastMessage['tone'], subtitle?: string) => void;
  dismissToast: (id: string) => void;

  // Stock & Soft Reservations
  getAvailableStock: (invItemId: string, excludeSessionId?: string) => number;
  reserveStock: (
    invItemId: string,
    qty: number,
    sessionId: string,
    channel: OrderChannel
  ) => { ok: boolean; reservation?: StockReservation; reason?: string };
  releaseSessionReservations: (sessionId: string) => void;
  adjustStock: (invItemId: string, delta: number, reason: string) => void;

  // Orders & Loyalty
  placeOrder: (input: PlaceOrderInput) => Promise<Order>;
  updateOrderDelivery: (orderId: string, delivery: OrderDeliveryInfo, targetOutletId?: string) => Promise<void>;
  voidOrder: (orderId: string, reason: string, approver: StaffUser) => void;
  recordMemberScan: (query: string) => { member: Member | null; dailyLimitWarning?: string };
  topupMemberDeposit: (memberId: string, amount: number, method: PaymentMethod) => void;

  // Kitchen & Batch Fryer
  toggleTicketCheck: (orderId: string, checkId: string) => void;
  bumpTicket: (orderId: string) => boolean;
  dropBatch: (invItemId: string, rawQty: number, fryerSlot: string) => void;
  finishBatchCooking: (batchId: string, cookedYield: number, wasteQty: number) => void;
  markBatchExpiredWaste: (batchId: string, reason: string) => void;

  // Shift & Attendance
  getActiveShift: () => ShiftRecord;
  closeShift: (
    type: 'X' | 'Z',
    countedCash: number,
    denominationCounts: Record<string, number>
  ) => ShiftRecord;
  clockInOut: (staffId: string, method: 'PIN' | 'QR') => { action: 'IN' | 'OUT'; staff: StaffUser };

  // ERP / Admin
  addPurchasingDoc: (
    docType: PurchasingDocType,
    payload: {
      supplierName: string;
      totalAmount: number;
      notes?: string;
      status?: PurchasingRecord['status'];
      items?: PurchasingRecord['items'];
      refDocId?: string;
    }
  ) => PurchasingRecord;
  updatePurchasingStatus: (
    bucket: keyof OutletData['purchasing'],
    id: string,
    status: PurchasingRecord['status']
  ) => void;
  addFixedAsset: (asset: Omit<FixedAsset, 'id'>) => void;
  saveDiscountPreset: (preset: DiscountPreset) => void;
  deleteDiscountPreset: (id: string) => void;
  updateBrandTheme: (patch: Partial<ThemeConfig>) => void;
  updateBrandModules: (patch: Partial<ActiveModules>) => void;
  updateLoyaltyConfig: (patch: Partial<LoyaltyConfig>) => void;
  toggleOutletOnlineOpen: (outletId: string) => void;
  createOutlet: (meta: Omit<OutletMeta, 'id' | 'brandId'> & { id?: string }) => OutletMeta;
  updateOutletMeta: (targetOutletId: string, patch: Partial<OutletMeta>) => void;
  deleteOutlet: (targetOutletId: string) => boolean;
  mutateDb: (updater: (draft: RootDatabase) => void) => void;
  logAudit: (entry: Omit<AuditLog, 'id' | 'brandId' | 'outletId' | 'createdAt'>) => void;
  resetDemoData: () => void;
}

const EcosystemContext = createContext<EcosystemContextValue | null>(null);

function loadInitialDb(): RootDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as RootDatabase;
      if (parsed?.brands && parsed?.outlets) return normalizeRootDb(parsed);
    }
  } catch {
    // Ignore corrupted storage
  }
  return buildSeedDatabase();
}

export const EcosystemProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<RootDatabase>(loadInitialDb);
  const [brandId, setBrandId] = useState<string>(DEFAULT_BRAND_ID);
  const [outletId, setOutletId] = useState<string>(DEFAULT_OUTLET_ID);
  const [activeOperatorId, setActiveOperatorId] = useState<string>('stf_ahsan');
  const [posSessionActive, setPosSessionActive] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('kerabat_pos_session_active') === '1';
    } catch {
      return false;
    }
  });
  const [isSimulatedOffline, setSimulatedOffline] = useState(false);
  const [navigatorOnline, setNavigatorOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingOfflineOrders, setPendingOfflineOrders] = useState<OfflineOrderEntry[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number>(Date.now());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [firebaseState, setFirebaseState] = useState<FirebaseConnectionState>(
    isFirebaseConfigured ? 'connecting' : 'not-configured'
  );
  const [firebaseError, setFirebaseError] = useState<string | null>(null);
  const [incomingOrderAlerts, setIncomingOrderAlerts] = useState<Order[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  const channelRef = useRef<BroadcastChannel | null>(null);
  const dbRef = useRef(db);
  dbRef.current = db;
  const seenOrderIdsRef = useRef<Set<string>>(new Set());
  const hasInitializedSeenRef = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const suppressRtdbPushRef = useRef(false);

  const isOnline = navigatorOnline && !isSimulatedOffline;

  const pushToast = useCallback(
    (title: string, tone: ToastMessage['tone'] = 'info', subtitle?: string) => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, title, subtitle, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist, broadcast across tabs, and mirror to Firebase RTDB when configured
  const mutateDb = useCallback(
    (updater: (draft: RootDatabase) => void) => {
      setDb((prev) => {
        const next: RootDatabase = JSON.parse(JSON.stringify(prev));
        updater(next);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore quota errors
        }
        channelRef.current?.postMessage({ type: 'SYNC', payload: next });

        if (isFirebaseConfigured && !suppressRtdbPushRef.current) {
          const b = next.brands[brandId];
          const o = next.outlets[outletId];
          const logs = next.auditLogs[brandId]?.[outletId];
          if (b) writeRtdbPath(`brands/${brandId}`, b).catch(() => {});
          if (o) writeRtdbPath(`outlets/${outletId}`, o).catch(() => {});
          if (logs) writeRtdbPath(`auditLogs/${brandId}/${outletId}`, logs).catch(() => {});
        }
        return next;
      });
      setLastSyncedAt(Date.now());
    },
    [brandId, outletId]
  );

  // Live Firebase RTDB Connection & Subtree Subscriptions
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setFirebaseState('not-configured');
      return;
    }

    setFirebaseState('connecting');
    setFirebaseError(null);

    let unsubTenant: (() => void) | null = null;
    let unsubOutlets: (() => void) | null = null;
    const unsubConn = subscribeRtdbConnection((connected) => {
      setFirebaseState(connected ? 'connected' : 'connecting');
    });

    (async () => {
      try {
        await ensureFirebaseSeeded(buildSeedDatabase());
        unsubOutlets = subscribeAllOutlets((remoteOutlets) => {
          suppressRtdbPushRef.current = true;
          const normalized: Record<string, OutletData> = {};
          Object.entries(remoteOutlets || {}).forEach(([id, o]) => {
            if (o && o.meta) normalized[id] = normalizeOutletData(o);
          });
          if (Object.keys(normalized).length > 0) {
            setDb((prev) => {
              const next: RootDatabase = { ...prev, outlets: normalized };
              try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
              } catch {}
              return next;
            });
          }
          suppressRtdbPushRef.current = false;
        });
        unsubTenant = subscribeTenantRtdb(brandId, outletId, {
          onBrand: (remoteBrand) => {
            suppressRtdbPushRef.current = true;
            const cleanBrand = normalizeBrandData(remoteBrand);
            setDb((prev) => {
              const next: RootDatabase = {
                ...prev,
                brands: { ...prev.brands, [brandId]: cleanBrand },
              };
              try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
              } catch {}
              return next;
            });
            setLastSyncedAt(Date.now());
            suppressRtdbPushRef.current = false;
          },
          onOutlet: (remoteOutlet) => {
            suppressRtdbPushRef.current = true;
            const cleanOutlet = normalizeOutletData(remoteOutlet);
            setDb((prev) => {
              const next: RootDatabase = {
                ...prev,
                outlets: { ...prev.outlets, [outletId]: cleanOutlet },
              };
              try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
              } catch {}
              return next;
            });
            setLastSyncedAt(Date.now());
            suppressRtdbPushRef.current = false;
          },
          onAuditLogs: (remoteLogs) => {
            suppressRtdbPushRef.current = true;
            setDb((prev) => ({
              ...prev,
              auditLogs: {
                ...prev.auditLogs,
                [brandId]: {
                  ...(prev.auditLogs[brandId] || {}),
                  [outletId]: remoteLogs,
                },
              },
            }));
            suppressRtdbPushRef.current = false;
          },
          onError: (err) => {
            setFirebaseState('error');
            setFirebaseError(err.message);
          },
        });
      } catch (err) {
        setFirebaseState('error');
        setFirebaseError(err instanceof Error ? err.message : 'Failed to connect Firebase RTDB');
      }
    })();

    return () => {
      unsubConn?.();
      unsubTenant?.();
      unsubOutlets?.();
    };
  }, [brandId, outletId]);

  // Cross-tab BroadcastChannel listener
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    channelRef.current = ch;
    ch.onmessage = (ev) => {
      if (ev.data?.type === 'SYNC' && ev.data?.payload) {
        setDb(normalizeRootDb(ev.data.payload as RootDatabase));
        setLastSyncedAt(Date.now());
      }
    };
    return () => {
      ch.close();
      channelRef.current = null;
    };
  }, []);

  // Browser online/offline listener
  useEffect(() => {
    const onUp = () => setNavigatorOnline(true);
    const onDown = () => setNavigatorOnline(false);
    window.addEventListener('online', onUp);
    window.addEventListener('offline', onDown);
    return () => {
      window.removeEventListener('online', onUp);
      window.removeEventListener('offline', onDown);
    };
  }, []);

  // Load IndexedDB offline queue on mount
  const refreshOfflineQueue = useCallback(async () => {
    const items = await listOfflineOrders();
    setPendingOfflineOrders(items);
  }, []);

  useEffect(() => {
    refreshOfflineQueue();
  }, [refreshOfflineQueue]);

  // Apply dynamic brand theme CSS variables whenever active brand or themeConfig changes
  const brand = db.brands[brandId] || Object.values(db.brands)[0];
  const outlet = db.outlets[outletId] || Object.values(db.outlets)[0];
  const activeOperator =
    brand.staff[activeOperatorId] || Object.values(brand.staff)[0];

  // Detect brand-new incoming Online / Self-Service / Kiosk / Aggregator orders for POS corner popup
  useEffect(() => {
    const orders = Object.values(outlet.orders || {});
    if (!hasInitializedSeenRef.current) {
      orders.forEach((o) => seenOrderIdsRef.current.add(o.id));
      hasInitializedSeenRef.current = true;
      return;
    }

    const newlyArrived = orders.filter(
      (o) => !seenOrderIdsRef.current.has(o.id) && o.channel !== 'POS'
    );
    orders.forEach((o) => seenOrderIdsRef.current.add(o.id));

    if (newlyArrived.length > 0) {
      setIncomingOrderAlerts((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const uniqueNew = newlyArrived.filter((o) => !existingIds.has(o.id));
        return [...uniqueNew, ...prev].slice(0, 6);
      });
      if (soundEnabledRef.current) {
        playIncomingOrderChime();
      }
    }
  }, [outlet.orders]);

  const dismissIncomingOrderAlert = useCallback((orderId: string) => {
    setIncomingOrderAlerts((prev) => prev.filter((o) => o.id !== orderId));
  }, []);

  const clearIncomingOrderAlerts = useCallback(() => {
    setIncomingOrderAlerts([]);
  }, []);

  const triggerTestIncomingOrderAlert = useCallback(() => {
    const now = Date.now();
    const fakeOrder: Order = {
      id: generateId('test_ord'),
      orderNumber: `W-${String(Math.floor(150 + Math.random() * 800))}`,
      queueNumber: `W${String(Math.floor(10 + Math.random() * 89))}`,
      outletId,
      brandId,
      channel: Math.random() > 0.5 ? 'ONLINE' : 'TABLE_QR',
      fulfillmentType: Math.random() > 0.5 ? 'PICKUP' : 'DINE_IN',
      tableNumber: '07',
      customerName: 'Raka Pratama (Demo)',
      items: [
        {
          lineId: generateId('tl'),
          menuItemId: 'item_paket_1',
          name: 'Paket Kerabat 1 (Dada)',
          shortName: 'Paket 1 (Dada)',
          qty: 2,
          unitPrice: 28000,
          originalPrice: 28000,
          loyaltyCategory: 'MEAL_PACKAGE',
          modifierPrice: 0,
          isReward: false,
          prepComponents: [],
        },
        {
          lineId: generateId('tl'),
          menuItemId: 'item_es_teh',
          name: 'Es Teh Manis Kerabat',
          shortName: 'Es Teh',
          qty: 2,
          unitPrice: 6000,
          originalPrice: 6000,
          loyaltyCategory: 'DRINK',
          modifierPrice: 0,
          isReward: false,
          prepComponents: [],
        },
      ],
      discounts: [],
      totals: {
        subtotal: 68000,
        discountPresetAmount: 0,
        manualDiscountAmount: 0,
        loyaltyRewardAmount: 0,
        tax: 6800,
        serviceCharge: 0,
        grandTotal: 74800,
        estimatedCogs: 31400,
        loyaltyMarketingCogs: 0,
      },
      paymentMethod: 'QRIS',
      amountPaid: 74800,
      changeDue: 0,
      paymentStatus: 'paid',
      orderStatus: 'preparing',
      createdAt: now,
      paidAt: now,
    };
    setIncomingOrderAlerts((prev) => [fakeOrder, ...prev].slice(0, 6));
    if (soundEnabledRef.current) playIncomingOrderChime();
  }, [brandId, outletId]);

  const pushSeedToFirebaseNow = useCallback(async () => {
    try {
      await pushSeedToFirebase(dbRef.current);
      pushToast('Data berhasil dikirim ke Firebase RTDB', 'success');
    } catch (err) {
      pushToast(
        'Gagal push ke Firebase',
        'error',
        err instanceof Error ? err.message : 'Periksa .env.local Anda'
      );
    }
  }, [pushToast]);

  useEffect(() => {
    const t = brand.config.themeConfig;
    const root = document.documentElement;
    root.style.setProperty('--brand-primary', t.primary);
    root.style.setProperty('--brand-primary-hover', t.primaryHover);
    root.style.setProperty('--brand-primary-soft', t.primarySoft);
    root.style.setProperty('--brand-primary-dark', t.primaryDark);
    root.style.setProperty('--brand-accent', t.accent);
    root.style.setProperty('--brand-accent-hover', t.accentHover);
    root.style.setProperty('--brand-accent-soft', t.accentSoft);
    root.style.setProperty('--brand-surface', t.surface);
    root.style.setProperty('--brand-canvas', t.canvas);
    root.style.setProperty('--brand-ink', t.ink);
    root.style.setProperty('--brand-muted', t.muted);
    root.style.setProperty('--brand-border', t.border);
    document.title = `${t.brandName} — Operational Ecosystem`;
  }, [brand.config.themeConfig]);

  // Sweep expired soft-cart stock reservations every 5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      const current = dbRef.current;
      const now = Date.now();
      let hasExpired = false;
      Object.values(current.outlets).forEach((o) => {
        Object.values(o.reservations).forEach((r) => {
          if (r.expiresAt <= now) hasExpired = true;
        });
      });
      if (!hasExpired) return;
      mutateDb((draft) => {
        Object.values(draft.outlets).forEach((o) => {
          Object.values(o.reservations).forEach((r) => {
            if (r.expiresAt <= now) {
              const stk = o.stock[r.invItemId];
              if (stk) {
                stk.reservedQty = Math.max(0, stk.reservedQty - r.qty);
                stk.updatedAt = now;
              }
              delete o.reservations[r.id];
            }
          });
        });
      });
    }, 5000);
    return () => clearInterval(timer);
  }, [mutateDb]);

  const loginPosOperator = useCallback(
    (staff: StaffUser, targetOutletId?: string) => {
      setActiveOperatorId(staff.id);
      if (targetOutletId && dbRef.current.outlets[targetOutletId]) {
        setOutletId(targetOutletId);
      } else if (staff.role === 'CASHIER' && dbRef.current.outlets[staff.outletId]) {
        setOutletId(staff.outletId);
      }
      setPosSessionActive(true);
      try {
        sessionStorage.setItem('kerabat_pos_session_active', '1');
      } catch {}
      pushToast(`Login berhasil: ${staff.name}`, 'success', staff.role);
    },
    [pushToast]
  );

  const logoutPosOperator = useCallback(() => {
    setPosSessionActive(false);
    try {
      sessionStorage.removeItem('kerabat_pos_session_active');
    } catch {}
    pushToast('Operator logout dari terminal POS', 'info');
  }, [pushToast]);

  const setActiveOperator = useCallback((staff: StaffUser) => {
    setActiveOperatorId(staff.id);
    pushToast(`Operator aktif: ${staff.name}`, 'info', staff.role);
  }, [pushToast]);

  const switchOperatorByPin = useCallback(
    (pin: string): StaffUser | null => {
      const match = Object.values(dbRef.current.brands[brandId].staff).find(
        (s) => s.pin === pin && s.isActive
      );
      if (match) {
        setActiveOperatorId(match.id);
        pushToast(`Switched to ${match.name}`, 'success', match.role);
        return match;
      }
      return null;
    },
    [brandId, pushToast]
  );

  const verifyManagerPin = useCallback(
    (pin: string): StaffUser | null => {
      const match = Object.values(dbRef.current.brands[brandId].staff).find(
        (s) =>
          s.pin === pin &&
          s.isActive &&
          (s.role === 'SUPERADMIN' || s.role === 'OWNER' || s.role === 'OUTLET_MANAGER')
      );
      return match || null;
    },
    [brandId]
  );

  const logAudit = useCallback(
    (entry: Omit<AuditLog, 'id' | 'brandId' | 'outletId' | 'createdAt'>) => {
      mutateDb((draft) => {
        const id = generateId('log');
        draft.auditLogs[brandId] = draft.auditLogs[brandId] || {};
        draft.auditLogs[brandId][outletId] = draft.auditLogs[brandId][outletId] || {};
        draft.auditLogs[brandId][outletId][id] = {
          ...entry,
          id,
          brandId,
          outletId,
          createdAt: Date.now(),
        };
      });
    },
    [brandId, outletId, mutateDb]
  );

  const getAvailableStock = useCallback(
    (invItemId: string, excludeSessionId?: string): number => {
      const o = db.outlets[outletId] || outlet;
      const stk = o.stock[invItemId];
      if (!stk) return 999;
      let reservedByOthers = stk.reservedQty;
      if (excludeSessionId) {
        const ownReserved = Object.values(o.reservations)
          .filter((r) => r.invItemId === invItemId && r.sessionId === excludeSessionId)
          .reduce((acc, r) => acc + r.qty, 0);
        reservedByOthers = Math.max(0, stk.reservedQty - ownReserved);
      }
      return Math.max(0, stk.onHandQty - reservedByOthers);
    },
    [db.outlets, outletId, outlet]
  );

  const reserveStock = useCallback(
    (invItemId: string, qty: number, sessionId: string, channel: OrderChannel) => {
      const currentOutlet = dbRef.current.outlets[outletId];
      const stk = currentOutlet?.stock[invItemId];
      if (!stk) return { ok: true };

      const available = stk.onHandQty - stk.reservedQty;
      if (available < qty) {
        return { ok: false, reason: `Stok tersisa ${Math.max(0, available)} ${stk.unit}` };
      }

      const ttl = dbRef.current.brands[brandId].config.loyaltyConfig.reservationTtlSeconds || 240;
      const reservation: StockReservation = {
        id: generateId('res'),
        invItemId,
        sessionId,
        channel,
        qty,
        createdAt: Date.now(),
        expiresAt: Date.now() + ttl * 1000,
      };

      mutateDb((draft) => {
        const o = draft.outlets[outletId];
        if (!o || !o.stock[invItemId]) return;
        o.stock[invItemId].reservedQty += qty;
        o.stock[invItemId].updatedAt = Date.now();
        o.reservations[reservation.id] = reservation;
      });

      return { ok: true, reservation };
    },
    [brandId, outletId, mutateDb]
  );

  const releaseSessionReservations = useCallback(
    (sessionId: string) => {
      const currentOutlet = dbRef.current.outlets[outletId];
      if (!currentOutlet) return;
      const matches = Object.values(currentOutlet.reservations).filter(
        (r) => r.sessionId === sessionId
      );
      if (matches.length === 0) return;

      mutateDb((draft) => {
        const o = draft.outlets[outletId];
        matches.forEach((r) => {
          const stk = o.stock[r.invItemId];
          if (stk) {
            stk.reservedQty = Math.max(0, stk.reservedQty - r.qty);
            stk.updatedAt = Date.now();
          }
          delete o.reservations[r.id];
        });
      });
    },
    [outletId, mutateDb]
  );

  const adjustStock = useCallback(
    (invItemId: string, delta: number, reason: string) => {
      mutateDb((draft) => {
        const o = draft.outlets[outletId];
        const stk = o?.stock[invItemId];
        if (!stk) return;
        stk.onHandQty = Math.max(0, stk.onHandQty + delta);
        stk.warmerReadyQty = Math.max(0, Math.min(stk.onHandQty, stk.warmerReadyQty + delta));
        stk.updatedAt = Date.now();

        const id = generateId('log');
        draft.auditLogs[brandId] = draft.auditLogs[brandId] || {};
        draft.auditLogs[brandId][outletId] = draft.auditLogs[brandId][outletId] || {};
        draft.auditLogs[brandId][outletId][id] = {
          id,
          brandId,
          outletId,
          type: 'stock_waste',
          actorId: activeOperator.id,
          actorName: activeOperator.name,
          summary: `Penyesuaian stok ${stk.name}: ${delta > 0 ? `+${delta}` : delta} ${stk.unit} (${reason})`,
          payload: { invItemId, delta, reason },
          createdAt: Date.now(),
        };
      });
      pushToast('Stok diperbarui', 'success', reason);
    },
    [brandId, outletId, activeOperator, mutateDb, pushToast]
  );

  const commitOrderIntoDraft = useCallback(
    (draft: RootDatabase, order: Order, sessionId?: string) => {
      const o = draft.outlets[order.outletId];
      const b = draft.brands[order.brandId];
      if (!o || !b) return;

      // Save order
      o.orders[order.id] = order;

      // Release session reservations first
      if (sessionId) {
        Object.values(o.reservations)
          .filter((r) => r.sessionId === sessionId)
          .forEach((r) => {
            if (o.stock[r.invItemId]) {
              o.stock[r.invItemId].reservedQty = Math.max(
                0,
                o.stock[r.invItemId].reservedQty - r.qty
              );
            }
            delete o.reservations[r.id];
          });
      }

      // Atomic stock & BOM deduction (only on paid)
      if (order.paymentStatus === 'paid') {
        order.items.forEach((line) => {
          const menu = b.menuItems[line.menuItemId];
          if (menu?.bomRef?.length) {
            menu.bomRef.forEach((ing) => {
              const stk = o.stock[ing.invItemId];
              if (stk) {
                stk.onHandQty = Math.max(0, Number((stk.onHandQty - ing.qty * line.qty).toFixed(2)));
                stk.warmerReadyQty = Math.max(
                  0,
                  Number((stk.warmerReadyQty - ing.qty * line.qty).toFixed(2))
                );
                stk.updatedAt = Date.now();
              }
            });
          } else if (line.stockItemId && o.stock[line.stockItemId]) {
            const qty = (line.stockQtyPerUnit || 1) * line.qty;
            o.stock[line.stockItemId].onHandQty = Math.max(
              0,
              o.stock[line.stockItemId].onHandQty - qty
            );
            o.stock[line.stockItemId].warmerReadyQty = Math.max(
              0,
              o.stock[line.stockItemId].warmerReadyQty - qty
            );
          }
        });

        // Commit Member Deposit deduction
        if (order.paymentMethod === 'DEPOSIT' && order.memberId && b.members[order.memberId]) {
          b.members[order.memberId].depositBalance = Math.max(
            0,
            b.members[order.memberId].depositBalance - order.totals.grandTotal
          );
          const depId = generateId('dep');
          o.deposits[depId] = {
            id: depId,
            memberId: order.memberId,
            memberName: order.memberName || b.members[order.memberId].fullName,
            type: 'spend',
            amount: order.totals.grandTotal,
            orderId: order.id,
            cashierId: order.cashierId || 'SYSTEM',
            cashierName: order.cashierName || order.channel,
            createdAt: Date.now(),
          };
        }

        // Commit Loyalty Stamps & Vouchers STRICTLY when paymentStatus === 'paid'
        if (order.memberId && b.members[order.memberId]) {
          const mem = b.members[order.memberId];
          const alaThreshold = b.config.loyaltyConfig.alaCarteThreshold || 20;
          const pkgThreshold = b.config.loyaltyConfig.mealPkgThreshold || 10;

          let earnedAla = 0;
          let earnedPkg = 0;
          order.items.forEach((line) => {
            if (line.isReward && line.rewardVoucherId) {
              const v = mem.vouchers.find((vch) => vch.id === line.rewardVoucherId);
              if (v) {
                v.isRedeemed = true;
                v.redeemedAt = Date.now();
                v.redeemedOrderId = order.id;
              }
              return;
            }
            if (!line.isReward) {
              if (line.loyaltyCategory === 'ALACARTE') earnedAla += line.qty;
              if (line.loyaltyCategory === 'MEAL_PACKAGE') earnedPkg += line.qty;
            }
          });

          mem.alaCarteStamps += earnedAla;
          mem.mealPkgStamps += earnedPkg;
          order.stampsAwarded = { alaCarte: earnedAla, mealPkg: earnedPkg };

          // Mint free vouchers automatically when threshold crossed
          while (mem.alaCarteStamps >= alaThreshold) {
            mem.alaCarteStamps -= alaThreshold;
            mem.vouchers.unshift({
              id: generateId('vch'),
              type: 'ALACARTE_FREE',
              title: 'Gratis 1 Ayam À La Carte',
              code: `FREE-ALC-${Math.floor(1000 + Math.random() * 9000)}`,
              earnedAt: Date.now(),
              expiresAt: Date.now() + 60 * 24 * 60 * 60 * 1000,
              isRedeemed: false,
            });
          }
          while (mem.mealPkgStamps >= pkgThreshold) {
            mem.mealPkgStamps -= pkgThreshold;
            mem.vouchers.unshift({
              id: generateId('vch'),
              type: 'MEAL_PKG_FREE',
              title: 'Gratis 1 Paket Kerabat',
              code: `FREE-PKT-${Math.floor(1000 + Math.random() * 9000)}`,
              earnedAt: Date.now(),
              expiresAt: Date.now() + 60 * 24 * 60 * 60 * 1000,
              isRedeemed: false,
            });
          }
        }

        // Finance entries
        const finId = generateId('fin');
        o.finance[finId] = {
          id: finId,
          direction: 'IN',
          category: order.paymentMethod === 'DEPOSIT' ? 'DEPOSIT_REDEEM' : 'SALES',
          amount: order.totals.grandTotal,
          refType: 'ORDER',
          refId: order.id,
          description: `Penjualan ${order.orderNumber} (${order.channel} / ${order.paymentMethod})`,
          date: Date.now(),
        };

        if (order.totals.loyaltyMarketingCogs > 0) {
          const lfinId = generateId('fin');
          o.finance[lfinId] = {
            id: lfinId,
            direction: 'OUT',
            category: 'LOYALTY_MARKETING',
            amount: order.totals.loyaltyMarketingCogs,
            refType: 'ORDER',
            refId: order.id,
            description: `HPP Item Gratis Loyalitas (${order.orderNumber})`,
            date: Date.now(),
          };
        }

        // Create Kitchen CO Checklist Ticket
        const checks: Record<string, TicketCheckItem> = {};
        let cIdx = 1;
        order.items.forEach((line) => {
          if (line.isReward) {
            checks[`c${cIdx}`] = {
              id: `c${cIdx}`,
              label: `${line.shortName}${line.modifierName ? ` (${line.modifierName})` : ''}`,
              qty: line.qty,
              isReward: true,
              checked: false,
            };
            cIdx++;
          } else if (line.prepComponents?.length) {
            line.prepComponents.forEach((pc) => {
              checks[`c${cIdx}`] = {
                id: `c${cIdx}`,
                label: `${pc.label}${line.modifierName && pc.label.toLowerCase().includes('dada') ? ` (${line.modifierName})` : ''}`,
                qty: pc.qty * line.qty,
                isReward: false,
                checked: false,
              };
              cIdx++;
            });
          } else {
            checks[`c${cIdx}`] = {
              id: `c${cIdx}`,
              label: line.shortName,
              qty: line.qty,
              isReward: false,
              checked: false,
            };
            cIdx++;
          }
        });

        const ticket: KitchenTicket = {
          orderId: order.id,
          orderNumber: order.orderNumber,
          queueNumber: order.queueNumber,
          channel: order.channel,
          fulfillmentType: order.fulfillmentType,
          tableNumber: order.tableNumber,
          slaStatus: 'green',
          startedAt: Date.now(),
          checks,
        };
        o.tickets[order.id] = ticket;

        // Audit logs for discounts / loyalty redeems
        if (order.discounts.length > 0) {
          draft.auditLogs[order.brandId] = draft.auditLogs[order.brandId] || {};
          draft.auditLogs[order.brandId][order.outletId] =
            draft.auditLogs[order.brandId][order.outletId] || {};
          const lid = generateId('log');
          draft.auditLogs[order.brandId][order.outletId][lid] = {
            id: lid,
            brandId: order.brandId,
            outletId: order.outletId,
            type: 'discount',
            actorId: order.cashierId || 'SYSTEM',
            actorName: order.cashierName || order.channel,
            approverName: order.discounts.find((d) => d.approvedBy)?.approvedBy,
            summary: `Diskon ${order.orderNumber}: ${order.discounts.map((d) => `${d.name} (${formatRupiah(d.amount)})`).join(', ')}`,
            payload: { orderNumber: order.orderNumber, discounts: order.discounts },
            createdAt: Date.now(),
          };
        }
        if (order.items.some((i) => i.isReward)) {
          draft.auditLogs[order.brandId] = draft.auditLogs[order.brandId] || {};
          draft.auditLogs[order.brandId][order.outletId] =
            draft.auditLogs[order.brandId][order.outletId] || {};
          const lid = generateId('log');
          draft.auditLogs[order.brandId][order.outletId][lid] = {
            id: lid,
            brandId: order.brandId,
            outletId: order.outletId,
            type: 'loyalty_redeem',
            actorId: order.cashierId || 'SYSTEM',
            actorName: order.cashierName || order.channel,
            summary: `Redeem LOYALTY_REWARD pada ${order.orderNumber} (${order.memberCode || 'Member'})`,
            payload: { orderNumber: order.orderNumber, value: order.totals.loyaltyRewardAmount },
            createdAt: Date.now(),
          };
        }
      }
    },
    []
  );

  const placeOrder = useCallback(
    async (input: PlaceOrderInput): Promise<Order> => {
      const targetOutletId = input.outletId || outletId;
      const currentBrand = dbRef.current.brands[brandId];
      const currentOutlet = dbRef.current.outlets[targetOutletId];
      const existingCount = Object.keys(currentOutlet.orders).length;
      const seq = 141 + existingCount + 1;

      const grossSubtotal = input.items.reduce(
        (acc, it) => acc + (it.originalPrice + it.modifierPrice) * it.qty,
        0
      );
      const loyaltyRewardAmount = input.items
        .filter((it) => it.isReward)
        .reduce((acc, it) => acc + it.originalPrice * it.qty, 0);
      const discountPresetAmount = input.discounts
        .filter((d) => d.kind === 'PRESET')
        .reduce((acc, d) => acc + d.amount, 0);
      const manualDiscountAmount = input.discounts
        .filter((d) => d.kind === 'MANUAL')
        .reduce((acc, d) => acc + d.amount, 0);

      const netBeforeTax = Math.max(
        0,
        grossSubtotal - loyaltyRewardAmount - discountPresetAmount - manualDiscountAmount
      );
      const tax = Math.round(netBeforeTax * currentBrand.config.taxRate);
      const serviceCharge = Math.round(netBeforeTax * currentBrand.config.serviceChargeRate);
      const shippingFee = Math.max(0, Math.round(input.shippingFee || 0));
      const grandTotal = netBeforeTax + tax + serviceCharge + shippingFee;

      let estimatedCogs = 0;
      let loyaltyMarketingCogs = 0;
      input.items.forEach((line) => {
        const menu = currentBrand.menuItems[line.menuItemId];
        const hpp = (menu?.costHpp || 8000) * line.qty;
        if (line.isReward) loyaltyMarketingCogs += hpp;
        else estimatedCogs += hpp;
      });

      const mem = input.memberId ? currentBrand.members[input.memberId] : undefined;
      const order: Order = {
        id: generateId('ord'),
        orderNumber: `${currentOutlet.meta.code.split('-')[0] || 'AGK'}-${String(seq).padStart(4, '0')}`,
        queueNumber: `${input.channel === 'ONLINE' ? 'W' : input.channel === 'KIOSK' ? 'K' : 'A'}${String(
          (existingCount % 99) + 1
        ).padStart(2, '0')}`,
        outletId: targetOutletId,
        brandId,
        channel: input.channel,
        fulfillmentType: input.fulfillmentType,
        tableNumber: input.tableNumber,
        customerName: input.customerName || mem?.fullName || 'Pelanggan',
        customerPhone: input.customerPhone || mem?.phone,
        customerEmail: input.customerEmail || mem?.email,
        customerLocation: input.customerLocation || mem?.address,
        memberId: mem?.id,
        memberCode: mem?.code,
        memberName: mem?.fullName,
        cashierId: input.channel === 'POS' ? activeOperator.id : undefined,
        cashierName: input.channel === 'POS' ? activeOperator.name : undefined,
        items: input.items,
        discounts: input.discounts,
        totals: {
          subtotal: grossSubtotal,
          discountPresetAmount,
          manualDiscountAmount,
          loyaltyRewardAmount,
          shippingFee,
          tax,
          serviceCharge,
          grandTotal,
          estimatedCogs,
          loyaltyMarketingCogs,
        },
        paymentMethod: input.paymentMethod,
        amountPaid: input.amountPaid,
        changeDue: Math.max(0, input.amountPaid - grandTotal),
        paymentStatus: 'paid',
        orderStatus: 'preparing',
        delivery:
          input.initialDelivery ||
          (input.fulfillmentType === 'DELIVERY'
            ? {
                status: 'WAITING_DRIVER',
                courier: 'Menunggu Driver (Placeholder)',
                shippingFee,
                updatedAt: Date.now(),
              }
            : undefined),
        offlineCreated: !isOnline,
        syncedAt: isOnline ? Date.now() : undefined,
        createdAt: Date.now(),
        paidAt: Date.now(),
      };

      if (!isOnline && input.queueOfflineIfNeeded !== false) {
        await enqueueOfflineOrder(targetOutletId, order);
        await refreshOfflineQueue();
        pushToast(
          `Offline: ${order.orderNumber} masuk antrean lokal`,
          'warning',
          'Akan tersinkronisasi otomatis saat kembali online'
        );
        return order;
      }

      // Compute atomic next state & targeted multi-path RTDB updates BEFORE mutating local state
      const nextDraft: RootDatabase = JSON.parse(JSON.stringify(dbRef.current));
      const beforeFinanceIds = new Set(Object.keys(nextDraft.outlets[targetOutletId]?.finance || {}));
      const beforeDepositIds = new Set(Object.keys(nextDraft.outlets[targetOutletId]?.deposits || {}));
      const beforeAuditIds = new Set(
        Object.keys(nextDraft.auditLogs[brandId]?.[targetOutletId] || {})
      );
      const beforeResIds = Object.values(nextDraft.outlets[targetOutletId]?.reservations || {})
        .filter((r) => input.sessionId && r.sessionId === input.sessionId)
        .map((r) => r.id);

      commitOrderIntoDraft(nextDraft, order, input.sessionId);

      if (isFirebaseConfigured) {
        const oNext = nextDraft.outlets[targetOutletId];
        const updates: Record<string, unknown> = {};
        if (oNext.orders[order.id]) {
          updates[`outlets/${targetOutletId}/orders/${order.id}`] = oNext.orders[order.id];
        }
        if (oNext.tickets[order.id]) {
          updates[`outlets/${targetOutletId}/tickets/${order.id}`] = oNext.tickets[order.id];
        }
        Object.keys(oNext.stock || {}).forEach((stkId) => {
          updates[`outlets/${targetOutletId}/stock/${stkId}`] = oNext.stock[stkId];
        });
        beforeResIds.forEach((resId) => {
          updates[`outlets/${targetOutletId}/reservations/${resId}`] = null;
        });
        Object.keys(oNext.finance || {}).forEach((finId) => {
          if (!beforeFinanceIds.has(finId)) {
            updates[`outlets/${targetOutletId}/finance/${finId}`] = oNext.finance[finId];
          }
        });
        Object.keys(oNext.deposits || {}).forEach((depId) => {
          if (!beforeDepositIds.has(depId)) {
            updates[`outlets/${targetOutletId}/deposits/${depId}`] = oNext.deposits[depId];
          }
        });
        if (order.memberId && nextDraft.brands[brandId]?.members[order.memberId]) {
          updates[`brands/${brandId}/members/${order.memberId}`] =
            nextDraft.brands[brandId].members[order.memberId];
        }
        const logsNext = nextDraft.auditLogs[brandId]?.[targetOutletId] || {};
        Object.keys(logsNext).forEach((lid) => {
          if (!beforeAuditIds.has(lid)) {
            updates[`auditLogs/${brandId}/${targetOutletId}/${lid}`] = logsNext[lid];
          }
        });

        try {
          await updateRtdbMultiPath(updates);
        } catch (err) {
          pushToast(
            'Gagal menyimpan Checkout ke Firebase RTDB',
            'error',
            err instanceof Error ? err.message : 'Periksa Rules / koneksi internet.'
          );
          throw err;
        }
      }

      // Apply local state & cross-tab BroadcastChannel without full-node RTDB overwrite
      suppressRtdbPushRef.current = true;
      setDb(nextDraft);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextDraft));
      } catch {}
      channelRef.current?.postMessage({ type: 'SYNC', payload: nextDraft });
      setLastSyncedAt(Date.now());
      suppressRtdbPushRef.current = false;

      pushToast(
        `Pembayaran berhasil: ${order.orderNumber}`,
        'success',
        `Antrean ${order.queueNumber} dikirim ke Dapur${isFirebaseConfigured ? ' (Firebase RTDB)' : ''}`
      );
      return order;
    },
    [brandId, outletId, activeOperator, isOnline, commitOrderIntoDraft, mutateDb, pushToast, refreshOfflineQueue]
  );

  const syncOfflineOrders = useCallback(async (): Promise<number> => {
    if (!isOnline) {
      pushToast('Tidak bisa sinkronisasi saat offline', 'warning', 'Matikan mode offline terlebih dahulu.');
      return 0;
    }
    setIsSyncing(true);
    try {
      const queued = await listOfflineOrders();
      if (queued.length === 0) {
        setLastSyncedAt(Date.now());
        pushToast('Semua penjualan tersinkronisasi', 'success', 'Tidak ada antrean offline.');
        return 0;
      }
      mutateDb((draft) => {
        queued.forEach((entry) => {
          commitOrderIntoDraft(draft, {
            ...entry.order,
            syncedAt: Date.now(),
          });
        });
        const lid = generateId('log');
        draft.auditLogs[brandId] = draft.auditLogs[brandId] || {};
        draft.auditLogs[brandId][outletId] = draft.auditLogs[brandId][outletId] || {};
        draft.auditLogs[brandId][outletId][lid] = {
          id: lid,
          brandId,
          outletId,
          type: 'sync',
          actorId: activeOperator.id,
          actorName: activeOperator.name,
          summary: `Sinkronisasi ${queued.length} transaksi offline dari IndexedDB`,
          payload: { count: queued.length },
          createdAt: Date.now(),
        };
      });
      for (const entry of queued) {
        await removeOfflineOrder(entry.id);
      }
      await refreshOfflineQueue();
      pushToast(`${queued.length} transaksi offline tersinkronisasi`, 'success');
      return queued.length;
    } finally {
      setIsSyncing(false);
    }
  }, [isOnline, brandId, outletId, activeOperator, commitOrderIntoDraft, mutateDb, pushToast, refreshOfflineQueue]);

  // Auto-sync when connectivity returns
  useEffect(() => {
    if (isOnline && pendingOfflineOrders.length > 0 && !isSyncing) {
      syncOfflineOrders();
    }
  }, [isOnline, pendingOfflineOrders.length, isSyncing, syncOfflineOrders]);

  const updateOrderDelivery = useCallback(
    async (orderId: string, delivery: OrderDeliveryInfo, targetOutletId?: string) => {
      const oId = targetOutletId || outletId;
      const updatedDelivery: OrderDeliveryInfo = {
        ...delivery,
        updatedAt: Date.now(),
      };
      const isDone = updatedDelivery.status === 'DELIVERED';

      const nextDraft: RootDatabase = JSON.parse(JSON.stringify(dbRef.current));
      const ord = nextDraft.outlets[oId]?.orders?.[orderId];
      if (!ord) return;
      ord.delivery = updatedDelivery;
      if (isDone) {
        ord.orderStatus = 'completed';
        delete nextDraft.outlets[oId].tickets?.[orderId];
      }

      if (isFirebaseConfigured) {
        const updates: Record<string, unknown> = {
          [`outlets/${oId}/orders/${orderId}/delivery`]: updatedDelivery,
        };
        if (isDone) {
          updates[`outlets/${oId}/orders/${orderId}/orderStatus`] = 'completed';
          updates[`outlets/${oId}/tickets/${orderId}`] = null;
        }
        try {
          await updateRtdbMultiPath(updates);
        } catch (err) {
          pushToast(
            'Gagal update status driver ke Firebase',
            'error',
            err instanceof Error ? err.message : 'Periksa koneksi / rules.'
          );
          return;
        }
      }

      suppressRtdbPushRef.current = true;
      setDb(nextDraft);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextDraft));
      } catch {}
      channelRef.current?.postMessage({ type: 'SYNC', payload: nextDraft });
      setLastSyncedAt(Date.now());
      suppressRtdbPushRef.current = false;

      pushToast(
        isDone ? 'Pesanan terkirim (Selesai)' : 'Status driver diperbarui',
        'success',
        updatedDelivery.driverName ? `Driver: ${updatedDelivery.driverName}` : updatedDelivery.status
      );
    },
    [outletId, pushToast]
  );

  const voidOrder = useCallback(
    (orderId: string, reason: string, approver: StaffUser) => {
      mutateDb((draft) => {
        const o = draft.outlets[outletId];
        const ord = o.orders[orderId];
        if (!ord || ord.paymentStatus === 'voided') return;
        ord.paymentStatus = 'voided';
        ord.orderStatus = 'cancelled';
        ord.voidReason = reason;
        ord.voidedBy = approver.name;
        ord.voidedAt = Date.now();
        delete o.tickets[orderId];

        const finId = generateId('fin');
        o.finance[finId] = {
          id: finId,
          direction: 'OUT',
          category: 'REFUND',
          amount: ord.totals.grandTotal,
          refType: 'VOID',
          refId: orderId,
          description: `Void/Refund ${ord.orderNumber}: ${reason}`,
          date: Date.now(),
        };

        const lid = generateId('log');
        draft.auditLogs[brandId] = draft.auditLogs[brandId] || {};
        draft.auditLogs[brandId][outletId] = draft.auditLogs[brandId][outletId] || {};
        draft.auditLogs[brandId][outletId][lid] = {
          id: lid,
          brandId,
          outletId,
          type: 'void',
          actorId: activeOperator.id,
          actorName: activeOperator.name,
          approverId: approver.id,
          approverName: approver.name,
          summary: `Void ${ord.orderNumber} (${formatRupiah(ord.totals.grandTotal)}) — ${reason}`,
          payload: { orderNumber: ord.orderNumber, reason, amount: ord.totals.grandTotal },
          createdAt: Date.now(),
        };
      });
      pushToast('Transaksi di-void', 'warning', `Disetujui oleh ${approver.name}`);
    },
    [brandId, outletId, activeOperator, mutateDb, pushToast]
  );

  const recordMemberScan = useCallback(
    (query: string): { member: Member | null; dailyLimitWarning?: string } => {
      const q = query.trim().toLowerCase();
      if (!q) return { member: null };
      const b = dbRef.current.brands[brandId];
      const match = Object.values(b.members).find(
        (m) =>
          m.code.toLowerCase() === q ||
          m.phone.replace(/\s|-/g, '').includes(q.replace(/\s|-/g, '')) ||
          m.qrToken.toLowerCase() === q ||
          m.fullName.toLowerCase().includes(q)
      );
      if (!match) return { member: null };

      const today = getTodayKey();
      const scans = match.lastScanDate === today ? match.dailyScansToday + 1 : 1;
      const limit = b.config.loyaltyConfig.dailyScanLimit || 3;
      const warning =
        scans > limit
          ? `Peringatan Anti-Fraud: Scan ke-${scans} hari ini (batas harian: ${limit}x).`
          : undefined;

      mutateDb((draft) => {
        const mem = draft.brands[brandId].members[match.id];
        if (!mem) return;
        mem.dailyScansToday = scans;
        mem.lastScanDate = today;

        const lid = generateId('log');
        draft.auditLogs[brandId] = draft.auditLogs[brandId] || {};
        draft.auditLogs[brandId][outletId] = draft.auditLogs[brandId][outletId] || {};
        draft.auditLogs[brandId][outletId][lid] = {
          id: lid,
          brandId,
          outletId,
          type: 'loyalty_scan',
          actorId: activeOperator.id,
          actorName: activeOperator.name,
          summary: `Lookup Member ${mem.fullName} (${mem.code}) — scan #${scans} hari ini`,
          payload: { memberCode: mem.code, scans, limitExceeded: Boolean(warning) },
          createdAt: Date.now(),
        };
      });

      return { member: { ...match, dailyScansToday: scans, lastScanDate: today }, dailyLimitWarning: warning };
    },
    [brandId, outletId, activeOperator, mutateDb]
  );

  const topupMemberDeposit = useCallback(
    (memberId: string, amount: number, method: PaymentMethod) => {
      if (amount <= 0) return;
      const bonusRate = dbRef.current.brands[brandId].config.loyaltyConfig.depositBonusRate || 0;
      const bonusAmount = Math.round(amount * bonusRate);
      mutateDb((draft) => {
        const b = draft.brands[brandId];
        const o = draft.outlets[outletId];
        const mem = b.members[memberId];
        if (!mem) return;
        mem.depositBalance += amount + bonusAmount;

        const depId = generateId('dep');
        o.deposits[depId] = {
          id: depId,
          memberId,
          memberName: mem.fullName,
          type: 'topup',
          amount,
          bonusAmount,
          method,
          cashierId: activeOperator.id,
          cashierName: activeOperator.name,
          notes: bonusAmount > 0 ? `Bonus ${Math.round(bonusRate * 100)}% (+${formatRupiah(bonusAmount)})` : undefined,
          createdAt: Date.now(),
        };

        const finId = generateId('fin');
        o.finance[finId] = {
          id: finId,
          direction: 'IN',
          category: 'DEPOSIT_LIABILITY',
          amount,
          refType: 'DEPOSIT',
          refId: depId,
          description: `Top-up Deposit ${mem.fullName} (${method})`,
          date: Date.now(),
        };

        const lid = generateId('log');
        draft.auditLogs[brandId] = draft.auditLogs[brandId] || {};
        draft.auditLogs[brandId][outletId] = draft.auditLogs[brandId][outletId] || {};
        draft.auditLogs[brandId][outletId][lid] = {
          id: lid,
          brandId,
          outletId,
          type: 'deposit',
          actorId: activeOperator.id,
          actorName: activeOperator.name,
          summary: `Top-up Deposit ${mem.fullName}: ${formatRupiah(amount)} (+bonus ${formatRupiah(bonusAmount)})`,
          payload: { memberId, amount, bonusAmount, method },
          createdAt: Date.now(),
        };
      });
      pushToast(
        `Top-up berhasil: ${formatRupiah(amount)}`,
        'success',
        bonusAmount > 0 ? `Termasuk bonus saldo ${formatRupiah(bonusAmount)}` : undefined
      );
    },
    [brandId, outletId, activeOperator, mutateDb, pushToast]
  );

  const toggleTicketCheck = useCallback(
    (orderId: string, checkId: string) => {
      mutateDb((draft) => {
        const chk = draft.outlets[outletId]?.tickets[orderId]?.checks[checkId];
        if (chk) chk.checked = !chk.checked;
      });
    },
    [outletId, mutateDb]
  );

  const bumpTicket = useCallback(
    (orderId: string): boolean => {
      const t = dbRef.current.outlets[outletId]?.tickets[orderId];
      if (!t) return false;
      const allChecked = Object.values(t.checks).every((c) => c.checked);
      if (!allChecked) {
        pushToast('Checklist belum lengkap', 'warning', 'Centang semua item sebelum Bump / Ready.');
        return false;
      }
      mutateDb((draft) => {
        const o = draft.outlets[outletId];
        if (o.tickets[orderId]) {
          o.tickets[orderId].bumpedAt = Date.now();
          o.tickets[orderId].bumpedBy = activeOperator.name;
          delete o.tickets[orderId];
        }
        if (o.orders[orderId]) {
          o.orders[orderId].orderStatus = 'ready';
        }
      });
      pushToast(`Pesanan ${t.orderNumber} READY!`, 'success', `Antrean ${t.queueNumber} siap dipanggil.`);
      return true;
    },
    [outletId, activeOperator, mutateDb, pushToast]
  );

  const dropBatch = useCallback(
    (invItemId: string, rawQty: number, fryerSlot: string) => {
      const stk = dbRef.current.outlets[outletId]?.stock[invItemId];
      if (!stk) return;
      const batch: FryerBatch = {
        id: generateId('bat'),
        invItemId,
        cutName: stk.name.replace(' (Finished)', ''),
        fryerSlot,
        rawDropped: rawQty,
        cookedYield: 0,
        wasteQty: 0,
        droppedAt: Date.now(),
        cookDurationSec: 480,
        warmerExpiresAt: Date.now() + 60 * 60 * 1000,
        status: 'FRYING',
        operatorId: activeOperator.id,
      };
      mutateDb((draft) => {
        draft.outlets[outletId].batches[batch.id] = batch;
      });
      pushToast(`Batch baru turun: ${batch.cutName}`, 'info', `${rawQty} pcs di ${fryerSlot}`);
    },
    [outletId, activeOperator, mutateDb, pushToast]
  );

  const finishBatchCooking = useCallback(
    (batchId: string, cookedYield: number, wasteQty: number) => {
      mutateDb((draft) => {
        const o = draft.outlets[outletId];
        const b = o.batches[batchId];
        if (!b) return;
        b.cookedYield = cookedYield;
        b.wasteQty = wasteQty;
        b.status = 'WARMER_READY';
        b.warmerExpiresAt = Date.now() + 60 * 60 * 1000;
        const stk = o.stock[b.invItemId];
        if (stk) {
          stk.onHandQty += cookedYield;
          stk.warmerReadyQty += cookedYield;
          stk.updatedAt = Date.now();
        }
        if (wasteQty > 0) {
          const lid = generateId('log');
          draft.auditLogs[brandId] = draft.auditLogs[brandId] || {};
          draft.auditLogs[brandId][outletId] = draft.auditLogs[brandId][outletId] || {};
          draft.auditLogs[brandId][outletId][lid] = {
            id: lid,
            brandId,
            outletId,
            type: 'stock_waste',
            actorId: activeOperator.id,
            actorName: activeOperator.name,
            summary: `Yield ${b.cutName}: ${b.rawDropped} raw → ${cookedYield} cooked (${wasteQty} waste)`,
            payload: { batchId, rawDropped: b.rawDropped, cookedYield, wasteQty },
            createdAt: Date.now(),
          };
        }
      });
      pushToast('Batch masuk warmer', 'success', `+${cookedYield} pcs siap jual`);
    },
    [brandId, outletId, activeOperator, mutateDb, pushToast]
  );

  const markBatchExpiredWaste = useCallback(
    (batchId: string, reason: string) => {
      mutateDb((draft) => {
        const o = draft.outlets[outletId];
        const b = o.batches[batchId];
        if (!b) return;
        const removed = Math.min(b.cookedYield, Math.max(0, o.stock[b.invItemId]?.warmerReadyQty || 0));
        b.status = 'EXPIRED';
        b.wasteQty += removed;
        b.notes = reason;
        if (o.stock[b.invItemId]) {
          o.stock[b.invItemId].onHandQty = Math.max(0, o.stock[b.invItemId].onHandQty - removed);
          o.stock[b.invItemId].warmerReadyQty = Math.max(
            0,
            o.stock[b.invItemId].warmerReadyQty - removed
          );
          o.stock[b.invItemId].updatedAt = Date.now();
        }
        const lid = generateId('log');
        draft.auditLogs[brandId] = draft.auditLogs[brandId] || {};
        draft.auditLogs[brandId][outletId] = draft.auditLogs[brandId][outletId] || {};
        draft.auditLogs[brandId][outletId][lid] = {
          id: lid,
          brandId,
          outletId,
          type: 'stock_waste',
          actorId: activeOperator.id,
          actorName: activeOperator.name,
          summary: `Waste batch kedaluwarsa: ${b.cutName} (${removed} pcs) — ${reason}`,
          payload: { batchId, removed, reason },
          createdAt: Date.now(),
        };
      });
      pushToast('Batch ditandai expired / waste', 'warning', reason);
    },
    [brandId, outletId, activeOperator, mutateDb, pushToast]
  );

  const getActiveShift = useCallback((): ShiftRecord => {
    const shifts = Object.values(outlet.shifts);
    const open = shifts.find((s) => !s.closedAt);
    return (
      open || {
        id: 'shf_default',
        userId: activeOperator.id,
        userName: activeOperator.name,
        type: 'X',
        openedAt: Date.now(),
        openingFloat: 500000,
        expectedCash: 500000,
      }
    );
  }, [outlet.shifts, activeOperator]);

  const closeShift = useCallback(
    (type: 'X' | 'Z', countedCash: number, denominationCounts: Record<string, number>): ShiftRecord => {
      const orders = Object.values(dbRef.current.outlets[outletId].orders);
      const activeShift = getActiveShift();
      const paidOrders = orders.filter((o) => o.paymentStatus === 'paid');
      const voidOrders = orders.filter((o) => o.paymentStatus === 'voided');

      const cashSales = paidOrders
        .filter((o) => o.paymentMethod === 'CASH')
        .reduce((a, o) => a + o.totals.grandTotal, 0);
      const qrisSales = paidOrders
        .filter((o) => o.paymentMethod === 'QRIS')
        .reduce((a, o) => a + o.totals.grandTotal, 0);
      const ewalletSales = paidOrders
        .filter((o) => o.paymentMethod === 'EWALLET')
        .reduce((a, o) => a + o.totals.grandTotal, 0);
      const cardSales = paidOrders
        .filter((o) => o.paymentMethod === 'CARD')
        .reduce((a, o) => a + o.totals.grandTotal, 0);
      const depositSales = paidOrders
        .filter((o) => o.paymentMethod === 'DEPOSIT')
        .reduce((a, o) => a + o.totals.grandTotal, 0);
      const aggregatorSales = paidOrders
        .filter((o) => ['GOFOOD', 'GRABFOOD', 'SHOPEEFOOD'].includes(o.paymentMethod || ''))
        .reduce((a, o) => a + o.totals.grandTotal, 0);

      const expectedCash = activeShift.openingFloat + cashSales;
      const variance = countedCash - expectedCash;

      const byChannel: Record<string, number> = {};
      paidOrders.forEach((o) => {
        byChannel[o.channel] = (byChannel[o.channel] || 0) + o.totals.grandTotal;
      });

      const closed: ShiftRecord = {
        id: type === 'X' ? generateId('shf_x') : activeShift.id === 'shf_default' ? generateId('shf_z') : activeShift.id,
        userId: activeOperator.id,
        userName: activeOperator.name,
        type,
        openedAt: activeShift.openedAt,
        closedAt: type === 'Z' ? Date.now() : undefined,
        openingFloat: activeShift.openingFloat,
        expectedCash,
        countedCash,
        variance,
        denominationCounts,
        summary: {
          orderCount: paidOrders.length,
          grossSales: paidOrders.reduce((a, o) => a + o.totals.subtotal, 0),
          manualDiscounts: paidOrders.reduce(
            (a, o) => a + o.totals.manualDiscountAmount + o.totals.discountPresetAmount,
            0
          ),
          loyaltyRewardsValue: paidOrders.reduce((a, o) => a + o.totals.loyaltyRewardAmount, 0),
          loyaltyRewardsCount: paidOrders.reduce(
            (a, o) => a + o.items.filter((i) => i.isReward).reduce((s, i) => s + i.qty, 0),
            0
          ),
          netSales: paidOrders.reduce((a, o) => a + o.totals.grandTotal, 0),
          cashSales,
          qrisSales,
          ewalletSales,
          cardSales,
          depositSales,
          aggregatorSales,
          voidCount: voidOrders.length,
          refundAmount: voidOrders.reduce((a, o) => a + o.totals.grandTotal, 0),
          byChannel,
        },
      };

      mutateDb((draft) => {
        const o = draft.outlets[outletId];
        o.shifts[closed.id] = closed;
        if (type === 'Z') {
          const nextId = generateId('shf_open');
          o.shifts[nextId] = {
            id: nextId,
            userId: activeOperator.id,
            userName: activeOperator.name,
            type: 'X',
            openedAt: Date.now(),
            openingFloat: 500000,
            expectedCash: 500000,
          };
        }
        const lid = generateId('log');
        draft.auditLogs[brandId] = draft.auditLogs[brandId] || {};
        draft.auditLogs[brandId][outletId] = draft.auditLogs[brandId][outletId] || {};
        draft.auditLogs[brandId][outletId][lid] = {
          id: lid,
          brandId,
          outletId,
          type: 'shift_close',
          actorId: activeOperator.id,
          actorName: activeOperator.name,
          summary: `${type}-Report disinkronkan: Expected ${formatRupiah(expectedCash)}, Hitung ${formatRupiah(countedCash)} (Selisih ${formatRupiah(variance, true)})`,
          payload: { type, expectedCash, countedCash, variance },
          createdAt: Date.now(),
        };
      });

      pushToast(`${type}-Report tersimpan`, 'success', `Selisih kas: ${formatRupiah(variance, true)}`);
      return closed;
    },
    [brandId, outletId, activeOperator, getActiveShift, mutateDb, pushToast]
  );

  const clockInOut = useCallback(
    (staffId: string, method: 'PIN' | 'QR') => {
      const staff = dbRef.current.brands[brandId].staff[staffId];
      const existingOpen = Object.values(dbRef.current.outlets[outletId].attendance).find(
        (a) => a.userId === staffId && !a.clockOutAt
      );
      if (existingOpen) {
        mutateDb((draft) => {
          draft.outlets[outletId].attendance[existingOpen.id].clockOutAt = Date.now();
        });
        pushToast(`Absen Pulang: ${staff.name}`, 'info', `Via ${method}`);
        return { action: 'OUT' as const, staff };
      }
      mutateDb((draft) => {
        const id = generateId('att');
        draft.outlets[outletId].attendance[id] = {
          id,
          userId: staff.id,
          userName: staff.name,
          role: staff.role,
          clockInAt: Date.now(),
          shiftLabel: staff.shiftLabel,
          method,
        };
      });
      pushToast(`Absen Masuk: ${staff.name}`, 'success', `Via ${method}`);
      return { action: 'IN' as const, staff };
    },
    [brandId, outletId, mutateDb, pushToast]
  );

  const addPurchasingDoc = useCallback(
    (
      docType: PurchasingDocType,
      payload: {
        supplierName: string;
        totalAmount: number;
        notes?: string;
        status?: PurchasingRecord['status'];
        items?: PurchasingRecord['items'];
        refDocId?: string;
      }
    ): PurchasingRecord => {
      const bucketMap: Record<PurchasingDocType, keyof OutletData['purchasing']> = {
        REQUEST: 'requests',
        ORDER: 'orders',
        CENTRAL_PO: 'orders',
        ADVANCE: 'advances',
        INVOICE: 'invoices',
        PAYMENT: 'payments',
        RETURN: 'returns',
        SIMPLE: 'simple',
      };
      const prefixMap: Record<PurchasingDocType, string> = {
        REQUEST: 'PR',
        ORDER: 'PO',
        CENTRAL_PO: 'CPO',
        ADVANCE: 'ADV',
        INVOICE: 'INV',
        PAYMENT: 'PAY',
        RETURN: 'RET',
        SIMPLE: 'SMP',
      };
      const bucket = bucketMap[docType];
      const count = Object.keys(dbRef.current.outlets[outletId].purchasing[bucket]).length + 1;
      const rec: PurchasingRecord = {
        id: generateId(prefixMap[docType].toLowerCase()),
        docNumber: `${prefixMap[docType]}-2612-${String(count).padStart(3, '0')}`,
        docType,
        supplierName: payload.supplierName,
        status: payload.status || (docType === 'SIMPLE' ? 'CLOSED' : 'PENDING'),
        totalAmount: payload.totalAmount,
        paidAmount: docType === 'PAYMENT' || docType === 'SIMPLE' ? payload.totalAmount : 0,
        items: payload.items,
        refDocId: payload.refDocId,
        buyerId: activeOperator.id,
        notes: payload.notes,
        createdAt: Date.now(),
      };

      mutateDb((draft) => {
        const o = draft.outlets[outletId];
        o.purchasing[bucket][rec.id] = rec;

        if (docType === 'SIMPLE' || docType === 'PAYMENT') {
          const finId = generateId('fin');
          o.finance[finId] = {
            id: finId,
            direction: 'OUT',
            category: docType === 'SIMPLE' ? 'SIMPLE_PURCHASE' : 'COGS_PURCHASE',
            amount: rec.totalAmount,
            refType: docType,
            refId: rec.id,
            description: `${rec.docNumber}: ${rec.supplierName}${rec.notes ? ` — ${rec.notes}` : ''}`,
            date: Date.now(),
          };
        }

        const lid = generateId('log');
        draft.auditLogs[brandId] = draft.auditLogs[brandId] || {};
        draft.auditLogs[brandId][outletId] = draft.auditLogs[brandId][outletId] || {};
        draft.auditLogs[brandId][outletId][lid] = {
          id: lid,
          brandId,
          outletId,
          type: 'purchasing',
          actorId: activeOperator.id,
          actorName: activeOperator.name,
          summary: `Dokumen ${rec.docNumber} (${rec.supplierName}) senilai ${formatRupiah(rec.totalAmount)}`,
          payload: { docType, docNumber: rec.docNumber, totalAmount: rec.totalAmount },
          createdAt: Date.now(),
        };
      });
      pushToast(`Dokumen ${rec.docNumber} dibuat`, 'success', formatRupiah(rec.totalAmount));
      return rec;
    },
    [brandId, outletId, activeOperator, mutateDb, pushToast]
  );

  const updatePurchasingStatus = useCallback(
    (bucket: keyof OutletData['purchasing'], id: string, status: PurchasingRecord['status']) => {
      mutateDb((draft) => {
        const doc = draft.outlets[outletId].purchasing[bucket][id];
        if (doc) doc.status = status;
      });
      pushToast('Status dokumen diperbarui', 'info', status);
    },
    [outletId, mutateDb, pushToast]
  );

  const addFixedAsset = useCallback(
    (asset: Omit<FixedAsset, 'id'>) => {
      mutateDb((draft) => {
        const id = generateId('ast');
        draft.outlets[outletId].assets[id] = { ...asset, id };
      });
      pushToast('Aset tetap ditambahkan', 'success', asset.name);
    },
    [outletId, mutateDb, pushToast]
  );

  const saveDiscountPreset = useCallback(
    (preset: DiscountPreset) => {
      mutateDb((draft) => {
        draft.brands[brandId].discounts[preset.id] = preset;
      });
      pushToast(`Promo ${preset.code} disimpan`, 'success');
    },
    [brandId, mutateDb, pushToast]
  );

  const deleteDiscountPreset = useCallback(
    (id: string) => {
      mutateDb((draft) => {
        delete draft.brands[brandId].discounts[id];
      });
      pushToast('Promo dihapus', 'info');
    },
    [brandId, mutateDb, pushToast]
  );

  const updateBrandTheme = useCallback(
    (patch: Partial<ThemeConfig>) => {
      mutateDb((draft) => {
        Object.assign(draft.brands[brandId].config.themeConfig, patch);
      });
      pushToast('Tema brand diperbarui', 'success');
    },
    [brandId, mutateDb, pushToast]
  );

  const updateBrandModules = useCallback(
    (patch: Partial<ActiveModules>) => {
      mutateDb((draft) => {
        Object.assign(draft.brands[brandId].config.activeModules, patch);
      });
      pushToast('Konfigurasi modul diperbarui', 'success');
    },
    [brandId, mutateDb, pushToast]
  );

  const updateLoyaltyConfig = useCallback(
    (patch: Partial<LoyaltyConfig>) => {
      mutateDb((draft) => {
        Object.assign(draft.brands[brandId].config.loyaltyConfig, patch);
      });
      pushToast('Aturan loyalitas diperbarui', 'success');
    },
    [brandId, mutateDb, pushToast]
  );

  const toggleOutletOnlineOpen = useCallback(
    (targetOutletId: string) => {
      mutateDb((draft) => {
        const meta = draft.outlets[targetOutletId]?.meta;
        if (meta) {
          meta.isOnlineOrderOpen = !meta.isOnlineOrderOpen;
          if (isFirebaseConfigured) {
            writeRtdbPath(`outlets/${targetOutletId}/meta`, meta).catch(() => {});
          }
        }
      });
    },
    [mutateDb]
  );

  const createOutlet = useCallback(
    (input: Omit<OutletMeta, 'id' | 'brandId'> & { id?: string }): OutletMeta => {
      const slug = (input.code || input.name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const newId =
        input.id?.trim() ||
        (dbRef.current.outlets[slug] ? `${slug}-${Date.now().toString(36).slice(-4)}` : slug || generateId('out'));

      const meta: OutletMeta = {
        ...input,
        id: newId,
        brandId,
        code: (input.code || newId.slice(0, 6)).toUpperCase(),
        isOnlineOrderOpen: input.isOnlineOrderOpen ?? true,
        pinThresholdAmount: input.pinThresholdAmount ?? 20000,
        pinThresholdPercent: input.pinThresholdPercent ?? 15,
        receiptHeader: input.receiptHeader || `${brand.config.name.toUpperCase()}\n${input.name}`,
      };

      const templateStock = JSON.parse(
        JSON.stringify(dbRef.current.outlets[outletId]?.stock || {})
      );
      const now = Date.now();
      Object.values(templateStock).forEach((s: unknown) => {
        const item = s as { reservedQty: number; updatedAt: number };
        item.reservedQty = 0;
        item.updatedAt = now;
      });

      const newOutlet: OutletData = normalizeOutletData({
        meta,
        stock: templateStock,
        reservations: {},
        batches: {},
        orders: {},
        tickets: {},
        shifts: {},
        attendance: {},
        deposits: {},
        purchasing: {
          requests: {},
          orders: {},
          advances: {},
          invoices: {},
          payments: {},
          returns: {},
          simple: {},
        },
        assets: {},
        finance: {},
        wasteLogs: {},
        transfers: {},
        opnameLogs: {},
        settlements: {},
      });

      mutateDb((draft) => {
        draft.outlets[newId] = newOutlet;
      });

      if (isFirebaseConfigured) {
        writeRtdbPath(`outlets/${newId}`, newOutlet).catch(() => {});
      }

      pushToast(`Cabang ${meta.name} ditambahkan`, 'success', `${meta.code} · ${meta.city || meta.address}`);
      return meta;
    },
    [brandId, brand.config.name, outletId, mutateDb, pushToast]
  );

  const updateOutletMeta = useCallback(
    (targetOutletId: string, patch: Partial<OutletMeta>) => {
      mutateDb((draft) => {
        const o = draft.outlets[targetOutletId];
        if (!o) return;
        o.meta = { ...o.meta, ...patch, id: targetOutletId };
        if (isFirebaseConfigured) {
          writeRtdbPath(`outlets/${targetOutletId}/meta`, o.meta).catch(() => {});
        }
      });
      pushToast('Data cabang diperbarui', 'success', patch.name || patch.code);
    },
    [mutateDb, pushToast]
  );

  const deleteOutlet = useCallback(
    (targetOutletId: string): boolean => {
      const total = Object.keys(dbRef.current.outlets).length;
      if (total <= 1) {
        pushToast('Tidak bisa menghapus cabang terakhir', 'warning', 'Minimal harus ada 1 cabang aktif.');
        return false;
      }
      const targetName = dbRef.current.outlets[targetOutletId]?.meta.name || targetOutletId;
      mutateDb((draft) => {
        delete draft.outlets[targetOutletId];
      });
      if (isFirebaseConfigured) {
        writeRtdbPath(`outlets/${targetOutletId}`, null).catch(() => {});
      }
      if (outletId === targetOutletId) {
        const fallback = Object.keys(dbRef.current.outlets).find((k) => k !== targetOutletId);
        if (fallback) setOutletId(fallback);
      }
      pushToast(`Cabang dihapus`, 'info', targetName);
      return true;
    },
    [outletId, mutateDb, pushToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh = buildSeedDatabase();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    setDb(fresh);
    channelRef.current?.postMessage({ type: 'SYNC', payload: fresh });
    pushToast('Data demo di-reset ke awal', 'info');
  }, [pushToast]);

  const syncState: SyncState = !isOnline
    ? 'offline'
    : isSyncing
      ? 'syncing'
      : pendingOfflineOrders.length > 0
        ? 'pending'
        : 'synced';

  return (
    <EcosystemContext.Provider
      value={{
        db,
        brandId,
        outletId,
        brand,
        outlet,
        activeOperator,
        posSessionActive,
        loginPosOperator,
        logoutPosOperator,
        setBrandId,
        setOutletId,
        setActiveOperator,
        switchOperatorByPin,
        verifyManagerPin,
        isSimulatedOffline,
        setSimulatedOffline,
        isOnline,
        syncState,
        pendingOfflineCount: pendingOfflineOrders.length,
        pendingOfflineOrders,
        lastSyncedAt,
        syncOfflineOrders,
        backendMode: isFirebaseConfigured ? 'firebase-rtdb' : 'local-rtdb-mirror',
        firebaseState,
        firebaseError,
        pushSeedToFirebaseNow,
        incomingOrderAlerts,
        dismissIncomingOrderAlert,
        clearIncomingOrderAlerts,
        triggerTestIncomingOrderAlert,
        soundEnabled,
        setSoundEnabled,
        toasts,
        pushToast,
        dismissToast,
        getAvailableStock,
        reserveStock,
        releaseSessionReservations,
        adjustStock,
        placeOrder,
        updateOrderDelivery,
        voidOrder,
        recordMemberScan,
        topupMemberDeposit,
        toggleTicketCheck,
        bumpTicket,
        dropBatch,
        finishBatchCooking,
        markBatchExpiredWaste,
        getActiveShift,
        closeShift,
        clockInOut,
        addPurchasingDoc,
        updatePurchasingStatus,
        addFixedAsset,
        saveDiscountPreset,
        deleteDiscountPreset,
        updateBrandTheme,
        updateBrandModules,
        updateLoyaltyConfig,
        toggleOutletOnlineOpen,
        createOutlet,
        updateOutletMeta,
        deleteOutlet,
        mutateDb,
        logAudit,
        resetDemoData,
      }}
    >
      {children}
    </EcosystemContext.Provider>
  );
};

export function useEcosystem() {
  const ctx = useContext(EcosystemContext);
  if (!ctx) throw new Error('useEcosystem must be used inside EcosystemProvider');
  return ctx;
}
