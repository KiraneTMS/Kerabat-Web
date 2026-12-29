export type UserRole = 'SUPERADMIN' | 'OWNER' | 'OUTLET_MANAGER' | 'CASHIER' | 'KITCHEN';

export type OrderChannel = 'POS' | 'KIOSK' | 'TABLE_QR' | 'ONLINE' | 'GOFOOD' | 'GRABFOOD' | 'SHOPEEFOOD';
export type FulfillmentType = 'DINE_IN' | 'TAKEAWAY' | 'PICKUP' | 'DELIVERY';
export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'voided' | 'refunded';
export type PaymentMethod = 'CASH' | 'QRIS' | 'EWALLET' | 'CARD' | 'DEPOSIT' | 'GOFOOD' | 'GRABFOOD' | 'SHOPEEFOOD';
export type OrderStatus = 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled';
export type SlaStatus = 'green' | 'yellow' | 'red';
export type DeliveryStatus = 'WAITING_DRIVER' | 'PICKING_UP' | 'ON_THE_WAY' | 'DELIVERED' | 'CANCELLED';
export type LoyaltyCategory = 'ALACARTE' | 'MEAL_PACKAGE' | 'SIDE' | 'DRINK' | 'ADDON';
export type SpiceLevel = 'ORIGINAL' | 'PEDAS' | 'EXTRA_PEDAS' | 'NONE';

export interface ThemeConfig {
  brandName: string;
  tagline: string;
  logoMark: string;
  primary: string;
  primaryHover: string;
  primarySoft: string;
  primaryDark: string;
  accent: string;
  accentHover: string;
  accentSoft: string;
  surface: string;
  canvas: string;
  ink: string;
  muted: string;
  border: string;
  receiptFooter: string;
}

export interface LoyaltyConfig {
  alaCarteThreshold: number;
  mealPkgThreshold: number;
  dailyScanLimit: number;
  reservationTtlSeconds: number;
  inactivityTimeoutSeconds: number;
  depositMinTopup: number;
  depositBonusRate: number;
  allowStacking: boolean;
}

export interface ActiveModules {
  pos: boolean;
  kiosk: boolean;
  webMenu: boolean;
  kitchen: boolean;
  admin: boolean;
  memberPwa: boolean;
  purchasing: boolean;
  batchFryer: boolean;
  memberDeposit: boolean;
}

export type AdminRoleKey = 'SUPERADMIN' | 'OWNER' | 'OUTLET_MANAGER';

export type AdminRouteKey =
  | '/admin/dashboard'
  | '/admin/sales/orders'
  | '/admin/sales/shifts'
  | '/admin/sales/reconciliation'
  | '/admin/production/batches'
  | '/admin/production/waste'
  | '/admin/purchasing/requests'
  | '/admin/purchasing/request-items'
  | '/admin/purchasing/orders'
  | '/admin/purchasing/central-po'
  | '/admin/purchasing/advances'
  | '/admin/purchasing/invoices'
  | '/admin/purchasing/payments'
  | '/admin/purchasing/returns'
  | '/admin/purchasing/simple'
  | '/admin/purchasing/import'
  | '/admin/inventory/stock'
  | '/admin/inventory/transfers'
  | '/admin/inventory/opname'
  | '/admin/inventory/recipes'
  | '/admin/catalog/menu'
  | '/admin/catalog/price-books'
  | '/admin/catalog/discounts'
  | '/admin/loyalty/members'
  | '/admin/loyalty/deposits'
  | '/admin/assets'
  | '/admin/finance/ledger'
  | '/admin/finance/ap-ar'
  | '/admin/finance/pnl'
  | '/admin/people/staff'
  | '/admin/people/attendance'
  | '/admin/audit-logs'
  | '/admin/settings/brands'
  | '/admin/settings/outlets';

export interface BrandConfig {
  id: string;
  name: string;
  slug: string;
  currency: string;
  taxRate: number;
  serviceChargeRate: number;
  themeConfig: ThemeConfig;
  loyaltyConfig: LoyaltyConfig;
  activeModules: ActiveModules;
  enabledAdminRoutes?: Partial<Record<AdminRoleKey, string[]>>;
}

export interface Category {
  id: string;
  name: string;
  sortOrder: number;
  visiblePos: boolean;
  visibleWeb: boolean;
}

export interface BomIngredient {
  invItemId: string;
  qty: number;
}

export interface MenuItem {
  id: string;
  sku: string;
  categoryId: string;
  name: string;
  shortName: string;
  description: string;
  basePrice: number;
  costHpp: number;
  itemType: 'SINGLE' | 'COMBO';
  loyaltyCategory: LoyaltyCategory;
  spiceLevel?: SpiceLevel;
  stockItemId?: string;
  stockQtyPerUnit?: number;
  isActive: boolean;
  isUpsell?: boolean;
  badge?: string;
  bomRef: BomIngredient[];
  prepComponents: { label: string; invItemId?: string; qty: number }[];
  modifiers?: { id: string; name: string; price: number; spice?: SpiceLevel }[];
}

export interface DiscountPreset {
  id: string;
  name: string;
  code: string;
  description: string;
  type: 'PERCENT' | 'FIXED';
  value: number;
  maxCap: number;
  scope: 'ORDER' | 'ITEM';
  minSpend: number;
  requiresPin: boolean;
  stackable: boolean;
  active: boolean;
}

export interface MemberVoucher {
  id: string;
  type: 'ALACARTE_FREE' | 'MEAL_PKG_FREE' | 'PROMO';
  title: string;
  code: string;
  earnedAt: number;
  expiresAt: number;
  redeemedAt?: number;
  redeemedOrderId?: string;
  isRedeemed: boolean;
}

export interface Member {
  id: string;
  code: string;
  fullName: string;
  phone: string;
  email?: string;
  address?: string;
  qrToken: string;
  alaCarteStamps: number;
  mealPkgStamps: number;
  depositBalance: number;
  dailyScansToday: number;
  lastScanDate: string;
  vouchers: MemberVoucher[];
  joinedAt: number;
}

export interface StaffUser {
  id: string;
  name: string;
  role: UserRole;
  outletId: string;
  pin: string;
  qrBadge: string;
  shiftLabel: string;
  isActive: boolean;
}

export interface OutletMeta {
  id: string;
  brandId: string;
  name: string;
  code: string;
  address: string;
  city?: string;
  district?: string;
  postalCode?: string;
  mapUrl?: string;
  lat?: number;
  lng?: number;
  phone: string;
  whatsapp?: string;
  email?: string;
  managerName?: string;
  isOnlineOrderOpen: boolean;
  openingHours: string;
  pinThresholdAmount?: number;
  pinThresholdPercent?: number;
  receiptHeader?: string;
  notes?: string;
}

export interface WasteLog {
  id: string;
  invItemId?: string;
  itemName: string;
  category: 'SPOILAGE' | 'OIL_DISCARD' | 'COMP' | 'STAFF_MEAL' | 'FRY_DEFECT';
  qty: number;
  unit: string;
  estimatedCost: number;
  reason: string;
  actorName: string;
  createdAt: number;
}

export interface StockTransfer {
  id: string;
  docNumber: string;
  fromOutletId: string;
  toOutletId: string;
  itemName: string;
  qty: number;
  unit: string;
  status: 'DRAFT' | 'IN_TRANSIT' | 'RECEIVED' | 'DISCREPANCY';
  notes?: string;
  createdAt: number;
}

export interface OpnameRecord {
  id: string;
  invItemId: string;
  itemName: string;
  unit: string;
  systemQty: number;
  physicalQty: number;
  variance: number;
  varianceCost: number;
  actorName: string;
  notes?: string;
  createdAt: number;
}

export interface PayoutSettlement {
  id: string;
  channel: 'QRIS' | 'GOFOOD' | 'GRABFOOD' | 'SHOPEEFOOD' | 'CARD';
  refBatch: string;
  expectedAmount: number;
  settledAmount: number;
  feeAmount: number;
  status: 'PENDING' | 'MATCHED' | 'DISCREPANCY';
  periodLabel: string;
  settledAt?: number;
}

export interface PriceOverride {
  id: string;
  menuItemId: string;
  outletId?: string;
  channel: 'ALL' | OrderChannel;
  overridePrice: number;
  label?: string;
  active: boolean;
}

export interface StockItem {
  id: string;
  name: string;
  unit: string;
  kind: 'FINISHED_CUT' | 'RAW' | 'SUB_RECIPE' | 'SIDE' | 'DRINK' | 'PACKAGING';
  onHandQty: number;
  warmerReadyQty: number;
  reservedQty: number;
  minAlertQty: number;
  unitCost: number;
  isKitchenTracked?: boolean;
  recipeSummary?: string;
  updatedAt: number;
}

export interface StockReservation {
  id: string;
  invItemId: string;
  sessionId: string;
  channel: OrderChannel;
  qty: number;
  createdAt: number;
  expiresAt: number;
}

export interface FryerBatch {
  id: string;
  invItemId: string;
  cutName: string;
  fryerSlot: string;
  rawDropped: number;
  cookedYield: number;
  wasteQty: number;
  droppedAt: number;
  cookDurationSec: number;
  warmerExpiresAt: number;
  status: 'FRYING' | 'WARMER_READY' | 'EXPIRING' | 'EXPIRED' | 'DEPLETED';
  operatorId: string;
  notes?: string;
}

export interface OrderItem {
  lineId: string;
  menuItemId: string;
  name: string;
  shortName: string;
  qty: number;
  unitPrice: number;
  originalPrice: number;
  loyaltyCategory: LoyaltyCategory;
  spice?: SpiceLevel;
  modifierName?: string;
  modifierPrice: number;
  isReward: boolean;
  rewardVoucherId?: string;
  rewardTag?: 'LOYALTY_REWARD';
  notes?: string;
  stockItemId?: string;
  stockQtyPerUnit?: number;
  prepComponents: { label: string; qty: number }[];
}

export interface OrderTotals {
  subtotal: number;
  discountPresetAmount: number;
  manualDiscountAmount: number;
  loyaltyRewardAmount: number;
  shippingFee?: number;
  tax: number;
  serviceCharge: number;
  grandTotal: number;
  estimatedCogs: number;
  loyaltyMarketingCogs: number;
}

export interface AppliedDiscount {
  kind: 'PRESET' | 'MANUAL';
  presetId?: string;
  code?: string;
  name: string;
  type: 'PERCENT' | 'FIXED';
  value: number;
  amount: number;
  reason?: string;
  approvedBy?: string;
}

export interface OrderDeliveryInfo {
  status: DeliveryStatus;
  driverName?: string;
  driverPhone?: string;
  vehiclePlate?: string;
  courier?: string;
  courierCode?: string;
  courierServiceCode?: string;
  shippingFee?: number;
  actualShippingPrice?: number;
  destinationLat?: number;
  destinationLng?: number;
  destinationPostalCode?: number;
  biteshipOrderId?: string;
  waybillId?: string;
  trackingUrl?: string;
  bookingMode?: 'live' | 'mock';
  environment?: 'sandbox' | 'production';
  bookingError?: string;
  etaMinutes?: number;
  notes?: string;
  updatedAt: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  queueNumber: string;
  outletId: string;
  brandId: string;
  channel: OrderChannel;
  fulfillmentType: FulfillmentType;
  tableNumber?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  customerLocation?: string;
  memberId?: string;
  memberCode?: string;
  memberName?: string;
  cashierId?: string;
  cashierName?: string;
  items: OrderItem[];
  discounts: AppliedDiscount[];
  totals: OrderTotals;
  paymentMethod?: PaymentMethod;
  amountPaid?: number;
  changeDue?: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  delivery?: OrderDeliveryInfo;
  offlineCreated?: boolean;
  syncedAt?: number;
  voidReason?: string;
  voidedBy?: string;
  voidedAt?: number;
  stampsAwarded?: { alaCarte: number; mealPkg: number };
  createdAt: number;
  paidAt?: number;
}

export interface TicketCheckItem {
  id: string;
  label: string;
  qty: number;
  isReward: boolean;
  checked: boolean;
}

export interface KitchenTicket {
  orderId: string;
  orderNumber: string;
  queueNumber: string;
  channel: OrderChannel;
  fulfillmentType: FulfillmentType;
  tableNumber?: string;
  slaStatus: SlaStatus;
  startedAt: number;
  bumpedAt?: number;
  bumpedBy?: string;
  checks: Record<string, TicketCheckItem>;
}

export interface ShiftRecord {
  id: string;
  userId: string;
  userName: string;
  type: 'X' | 'Z';
  openedAt: number;
  closedAt?: number;
  openingFloat: number;
  expectedCash: number;
  countedCash?: number;
  variance?: number;
  denominationCounts?: Record<string, number>;
  summary?: {
    orderCount: number;
    grossSales: number;
    manualDiscounts: number;
    loyaltyRewardsValue: number;
    loyaltyRewardsCount: number;
    netSales: number;
    cashSales: number;
    qrisSales: number;
    ewalletSales: number;
    cardSales: number;
    depositSales: number;
    aggregatorSales: number;
    voidCount: number;
    refundAmount: number;
    byChannel: Record<string, number>;
  };
}

export interface AttendanceRecord {
  id: string;
  userId: string;
  userName: string;
  role: UserRole;
  clockInAt: number;
  clockOutAt?: number;
  shiftLabel: string;
  method: 'PIN' | 'QR';
}

export interface DepositTxn {
  id: string;
  memberId: string;
  memberName: string;
  type: 'topup' | 'spend' | 'refund';
  amount: number;
  bonusAmount?: number;
  method?: PaymentMethod;
  orderId?: string;
  cashierId: string;
  cashierName: string;
  notes?: string;
  createdAt: number;
}

export type PurchasingDocType =
  | 'REQUEST'
  | 'ORDER'
  | 'CENTRAL_PO'
  | 'ADVANCE'
  | 'INVOICE'
  | 'PAYMENT'
  | 'RETURN'
  | 'SIMPLE';

export interface PurchasingRecord {
  id: string;
  docNumber: string;
  docType: PurchasingDocType;
  supplierId?: string;
  supplierName: string;
  status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'ORDERED' | 'PARTIAL' | 'PAID' | 'RETURNED' | 'CLOSED';
  totalAmount: number;
  paidAmount?: number;
  items?: { name: string; qty: number; unit: string; unitCost: number }[];
  refDocId?: string;
  buyerId?: string;
  notes?: string;
  neededBy?: number;
  createdAt: number;
}

export interface FixedAsset {
  id: string;
  name: string;
  category: 'FRYER' | 'WARMER' | 'POS' | 'COLD_STORAGE' | 'PREP' | 'FACILITY';
  serialNo: string;
  purchaseDate: string;
  cost: number;
  condition: 'GOOD' | 'SERVICE_DUE' | 'MAINTENANCE' | 'RETIRED';
  notes: string;
  lastMaintenance?: string;
}

export interface FinanceEntry {
  id: string;
  direction: 'IN' | 'OUT';
  category:
    | 'SALES'
    | 'DEPOSIT_LIABILITY'
    | 'DEPOSIT_REDEEM'
    | 'COGS_PURCHASE'
    | 'SIMPLE_PURCHASE'
    | 'LOYALTY_MARKETING'
    | 'OPERATING_EXPENSE'
    | 'SETTLEMENT'
    | 'REFUND';
  amount: number;
  refType: string;
  refId: string;
  description: string;
  date: number;
}

export interface AuditLog {
  id: string;
  brandId: string;
  outletId: string;
  type:
    | 'discount'
    | 'void'
    | 'refund'
    | 'loyalty_scan'
    | 'loyalty_redeem'
    | 'pin_override'
    | 'shift_close'
    | 'stock_waste'
    | 'deposit'
    | 'purchasing'
    | 'sync';
  actorId: string;
  actorName: string;
  approverId?: string;
  approverName?: string;
  summary: string;
  payload: Record<string, unknown>;
  createdAt: number;
}

export interface OutletData {
  meta: OutletMeta;
  stock: Record<string, StockItem>;
  reservations: Record<string, StockReservation>;
  batches: Record<string, FryerBatch>;
  orders: Record<string, Order>;
  tickets: Record<string, KitchenTicket>;
  shifts: Record<string, ShiftRecord>;
  attendance: Record<string, AttendanceRecord>;
  deposits: Record<string, DepositTxn>;
  purchasing: {
    requests: Record<string, PurchasingRecord>;
    orders: Record<string, PurchasingRecord>;
    advances: Record<string, PurchasingRecord>;
    invoices: Record<string, PurchasingRecord>;
    payments: Record<string, PurchasingRecord>;
    returns: Record<string, PurchasingRecord>;
    simple: Record<string, PurchasingRecord>;
  };
  assets: Record<string, FixedAsset>;
  finance: Record<string, FinanceEntry>;
  wasteLogs?: Record<string, WasteLog>;
  transfers?: Record<string, StockTransfer>;
  opnameLogs?: Record<string, OpnameRecord>;
  settlements?: Record<string, PayoutSettlement>;
}

export interface BrandData {
  config: BrandConfig;
  categories: Record<string, Category>;
  menuItems: Record<string, MenuItem>;
  discounts: Record<string, DiscountPreset>;
  members: Record<string, Member>;
  staff: Record<string, StaffUser>;
  priceOverrides?: Record<string, PriceOverride>;
}

export interface RootDatabase {
  brands: Record<string, BrandData>;
  outlets: Record<string, OutletData>;
  auditLogs: Record<string, Record<string, Record<string, AuditLog>>>;
}
