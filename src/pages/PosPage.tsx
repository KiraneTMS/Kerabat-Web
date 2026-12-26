import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Menu,
  X,
  RefreshCw,
  ShoppingBag,
  ClipboardList,
  History,
  Clock,
  BarChart3,
  Wallet,
  UserCheck,
  Settings,
  Search,
  QrCode,
  Tag,
  Gift,
  Trash2,
  Plus,
  Minus,
  Printer,
  ShieldAlert,
  Wifi,
  WifiOff,
  Home,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Lock,
  Flame,
  Volume2,
  DollarSign,
  BellRing,
  LogOut,
  Store,
} from 'lucide-react';
import { useEcosystem } from '../context/EcosystemContext';
import { BrandMark } from '../components/BrandMark';
import { FirebaseStatusPill } from '../components/FirebaseStatusPill';
import { IncomingOrderPopup } from '../components/pos/IncomingOrderPopup';
import { PosDeliveryCard } from '../components/pos/PosDeliveryCard';
import { PosLoginScreen } from '../components/pos/PosLoginScreen';
import { DiscountModal } from '../components/pos/DiscountModal';
import { ShiftCloseModal } from '../components/pos/ShiftCloseModal';
import { PaymentModal } from '../components/pos/PaymentModal';
import { ManagerPinModal } from '../components/ManagerPinModal';
import { formatRupiah, formatTime, formatDateTime, generateId } from '../lib/format';
import type {
  AppliedDiscount,
  FulfillmentType,
  Member,
  MenuItem,
  OrderItem,
  PaymentMethod,
} from '../types/schema';

type PosView =
  | 'SELL'
  | 'ORDERS'
  | 'HISTORY'
  | 'RECAP'
  | 'DEPOSIT'
  | 'ATTENDANCE'
  | 'SETTINGS';

export const PosPage: React.FC = () => {
  const {
    db,
    brand,
    outlet,
    outletId,
    setOutletId,
    activeOperator,
    posSessionActive,
    logoutPosOperator,
    switchOperatorByPin,
    getAvailableStock,
    placeOrder,
    voidOrder,
    recordMemberScan,
    topupMemberDeposit,
    clockInOut,
    syncState,
    pendingOfflineCount,
    isOnline,
    isSimulatedOffline,
    setSimulatedOffline,
    syncOfflineOrders,
    lastSyncedAt,
    triggerTestIncomingOrderAlert,
    soundEnabled,
    setSoundEnabled,
    pushToast,
  } = useEcosystem();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [view, setView] = useState<PosView>('SELL');
  const [selectedCat, setSelectedCat] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [fulfillment, setFulfillment] = useState<FulfillmentType>('TAKEAWAY');
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [discounts, setDiscounts] = useState<AppliedDiscount[]>([]);

  // Member lookup
  const [memberQuery, setMemberQuery] = useState('');
  const [activeMember, setActiveMember] = useState<Member | null>(null);
  const [scanWarning, setScanWarning] = useState<string>('');

  // Modals
  const [discountOpen, setDiscountOpen] = useState(false);
  const [shiftOpen, setShiftOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState<{ orderId: string; orderNumber: string } | null>(null);
  const [voidReason, setVoidReason] = useState('Salah input pesanan');
  const [pinForVoidOpen, setPinForVoidOpen] = useState(false);
  const [modifierItem, setModifierItem] = useState<MenuItem | null>(null);

  // Deposit form state
  const [depMemberId, setDepMemberId] = useState<string>('mem_budi');
  const [depAmount, setDepAmount] = useState<string>('100000');
  const [depMethod, setDepMethod] = useState<PaymentMethod>('QRIS');

  // Attendance & Settings state
  const [switchPin, setSwitchPin] = useState('');
  const [slaChime, setSlaChime] = useState(true);
  const [autoPrint, setAutoPrint] = useState(true);
  const [drawerKick, setDrawerKick] = useState(true);

  // Keep activeMember synced with live DB updates
  const liveMember = activeMember ? brand.members[activeMember.id] || activeMember : null;

  const categories = useMemo(
    () =>
      Object.values(brand.categories)
        .filter((c) => c.visiblePos)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [brand.categories]
  );

  const menuList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return Object.values(brand.menuItems)
      .filter((m) => m.isActive)
      .filter((m) => selectedCat === 'ALL' || m.categoryId === selectedCat)
      .filter(
        (m) =>
          !q ||
          m.name.toLowerCase().includes(q) ||
          m.shortName.toLowerCase().includes(q) ||
          m.sku.toLowerCase().includes(q)
      );
  }, [brand.menuItems, selectedCat, search]);

  const getCartUsedStock = (invItemId: string) =>
    cart
      .filter((l) => l.stockItemId === invItemId)
      .reduce((acc, l) => acc + (l.stockQtyPerUnit || 1) * l.qty, 0);

  const getRemainingForItem = (item: MenuItem) => {
    if (!item.stockItemId) return 999;
    const avail = getAvailableStock(item.stockItemId);
    const inCart = getCartUsedStock(item.stockItemId);
    return Math.max(0, Math.floor((avail - inCart) / (item.stockQtyPerUnit || 1)));
  };

  const addToCart = (
    item: MenuItem,
    mod?: { name: string; price: number; spice?: MenuItem['spiceLevel'] }
  ) => {
    if (getRemainingForItem(item) <= 0) {
      pushToast('Stok habis (Sold Out)', 'warning', item.shortName);
      return;
    }
    setCart((prev) => {
      const existing = prev.find(
        (l) =>
          l.menuItemId === item.id &&
          !l.isReward &&
          (l.modifierName || '') === (mod?.name || '')
      );
      if (existing) {
        return prev.map((l) => (l.lineId === existing.lineId ? { ...l, qty: l.qty + 1 } : l));
      }
      return [
        ...prev,
        {
          lineId: generateId('ln'),
          menuItemId: item.id,
          name: item.name,
          shortName: item.shortName,
          qty: 1,
          unitPrice: item.basePrice,
          originalPrice: item.basePrice,
          loyaltyCategory: item.loyaltyCategory,
          spice: mod?.spice || item.spiceLevel,
          modifierName: mod?.name,
          modifierPrice: mod?.price || 0,
          isReward: false,
          stockItemId: item.stockItemId,
          stockQtyPerUnit: item.stockQtyPerUnit || 1,
          prepComponents: item.prepComponents.map((p) => ({ label: p.label, qty: p.qty })),
        },
      ];
    });
  };

  const handleCardTap = (item: MenuItem) => {
    if (getRemainingForItem(item) <= 0) return;
    if (item.modifiers && item.modifiers.length > 0) {
      setModifierItem(item);
      return;
    }
    addToCart(item);
  };

  const handleRedeemVoucher = (voucherId: string) => {
    if (!liveMember) return;
    const v = liveMember.vouchers.find((vch) => vch.id === voucherId && !vch.isRedeemed);
    if (!v) return;
    if (cart.some((l) => l.rewardVoucherId === voucherId)) {
      pushToast('Voucher sudah ada di keranjang', 'info');
      return;
    }
    const targetMenu =
      v.type === 'MEAL_PKG_FREE'
        ? brand.menuItems.item_paket_1 || Object.values(brand.menuItems).find((m) => m.loyaltyCategory === 'MEAL_PACKAGE')
        : brand.menuItems.item_dada || Object.values(brand.menuItems).find((m) => m.loyaltyCategory === 'ALACARTE');
    if (!targetMenu) return;

    setCart((prev) => [
      ...prev,
      {
        lineId: generateId('ln'),
        menuItemId: targetMenu.id,
        name: targetMenu.name,
        shortName: targetMenu.shortName,
        qty: 1,
        unitPrice: 0,
        originalPrice: targetMenu.basePrice,
        loyaltyCategory: targetMenu.loyaltyCategory,
        isReward: true,
        rewardVoucherId: v.id,
        rewardTag: 'LOYALTY_REWARD',
        modifierPrice: 0,
        stockItemId: targetMenu.stockItemId,
        stockQtyPerUnit: 1,
        prepComponents: targetMenu.prepComponents.map((p) => ({ label: p.label, qty: p.qty })),
      },
    ]);
    pushToast(`Free Reward ditambahkan (Rp 0)`, 'success', `${v.title} — ${v.code}`);
  };

  const updateLineQty = (lineId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.lineId !== lineId) return l;
          if (l.isReward && delta > 0) return l;
          if (delta > 0 && l.stockItemId) {
            const avail = getAvailableStock(l.stockItemId) - getCartUsedStock(l.stockItemId);
            if (avail < (l.stockQtyPerUnit || 1)) return l;
          }
          return { ...l, qty: l.qty + delta };
        })
        .filter((l) => l.qty > 0)
    );
  };

  // Totals calculation
  const grossSubtotal = cart.reduce(
    (acc, it) => acc + (it.originalPrice + it.modifierPrice) * it.qty,
    0
  );
  const rewardValue = cart
    .filter((it) => it.isReward)
    .reduce((acc, it) => acc + it.originalPrice * it.qty, 0);
  const eligibleSubtotal = Math.max(0, grossSubtotal - rewardValue);
  const totalDiscount = discounts.reduce((acc, d) => acc + d.amount, 0);
  const netBeforeTax = Math.max(0, eligibleSubtotal - totalDiscount);
  const tax = Math.round(netBeforeTax * brand.config.taxRate);
  const grandTotal = netBeforeTax + tax;

  const handleLookupMember = (e?: React.FormEvent) => {
    e?.preventDefault();
    const res = recordMemberScan(memberQuery);
    if (!res.member) {
      pushToast('Member tidak ditemukan', 'warning', 'Coba: KRB-0482 / 081234567890 / KRB-0519');
      return;
    }
    setActiveMember(res.member);
    setScanWarning(res.dailyLimitWarning || '');
    setMemberQuery('');
  };

  const handleClearCart = () => {
    setCart([]);
    setDiscounts([]);
    setActiveMember(null);
    setScanWarning('');
  };

  const handleConfirmPayment = async (method: PaymentMethod, amountPaid: number) => {
    const order = await placeOrder({
      channel: 'POS',
      fulfillmentType: fulfillment,
      memberId: liveMember?.id,
      items: cart,
      discounts,
      paymentMethod: method,
      amountPaid,
      queueOfflineIfNeeded: true,
    });
    handleClearCart();
    return order;
  };

  // Orders & Recap aggregations
  const allOrders = useMemo(
    () => Object.values(outlet.orders).sort((a, b) => b.createdAt - a.createdAt),
    [outlet.orders]
  );
  const activeOrders = allOrders.filter(
    (o) => o.orderStatus === 'pending' || o.orderStatus === 'preparing' || o.orderStatus === 'ready'
  );
  const paidOrders = allOrders.filter((o) => o.paymentStatus === 'paid');
  const recapTotals = useMemo(() => {
    const byMethod: Record<string, number> = {};
    const byChannel: Record<string, number> = {};
    let gross = 0;
    let manualDisc = 0;
    let rewardVal = 0;
    let rewardCnt = 0;
    let net = 0;
    paidOrders.forEach((o) => {
      gross += o.totals.subtotal;
      manualDisc += o.totals.manualDiscountAmount + o.totals.discountPresetAmount;
      rewardVal += o.totals.loyaltyRewardAmount;
      rewardCnt += o.items.filter((i) => i.isReward).reduce((s, i) => s + i.qty, 0);
      net += o.totals.grandTotal;
      byMethod[o.paymentMethod || 'OTHER'] =
        (byMethod[o.paymentMethod || 'OTHER'] || 0) + o.totals.grandTotal;
      byChannel[o.channel] = (byChannel[o.channel] || 0) + o.totals.grandTotal;
    });
    return { gross, manualDisc, rewardVal, rewardCnt, net, byMethod, byChannel };
  }, [paidOrders]);

  const syncDotClass =
    syncState === 'synced'
      ? 'bg-emerald-500'
      : syncState === 'offline'
        ? 'bg-brand-accent'
        : 'bg-amber-500 animate-pulse';

  const syncText =
    syncState === 'synced'
      ? 'Semua penjualan tersinkronisasi'
      : syncState === 'offline'
        ? `Mode Offline (${pendingOfflineCount} antrean)`
        : syncState === 'syncing'
          ? 'Menyinkronkan...'
          : `${pendingOfflineCount} transaksi menunggu sinkronisasi`;

  const navItems: { id: PosView | 'SHIFT'; label: string; icon: React.FC<{ className?: string }>; badge?: number }[] = [
    { id: 'SELL', label: 'Mulai Penjualan', icon: ShoppingBag },
    { id: 'ORDERS', label: 'Order Dashboard', icon: ClipboardList, badge: activeOrders.length },
    { id: 'HISTORY', label: 'Riwayat Penjualan', icon: History },
    { id: 'SHIFT', label: 'Ganti Shift / Hari', icon: Clock },
    { id: 'RECAP', label: 'Detail Rekapitulasi', icon: BarChart3 },
    { id: 'DEPOSIT', label: 'Member Deposit', icon: Wallet },
    { id: 'ATTENDANCE', label: 'Absen', icon: UserCheck },
    { id: 'SETTINGS', label: 'Pengaturan', icon: Settings },
  ];

  const handleDrawerNav = (id: PosView | 'SHIFT') => {
    setDrawerOpen(false);
    if (id === 'SHIFT') {
      setShiftOpen(true);
      return;
    }
    setView(id);
  };

  const handleSwitchBranch = (newOutletId: string) => {
    if (newOutletId === outletId) return;
    if (activeOperator.role === 'CASHIER' && newOutletId !== activeOperator.outletId) {
      pushToast('Akses cabang dibatasi', 'warning', 'Kasir hanya dapat mengakses cabang penugasan.');
      return;
    }
    handleClearCart();
    setOutletId(newOutletId);
    pushToast(
      `Berpindah ke ${db.outlets[newOutletId]?.meta.code || newOutletId}`,
      'info',
      db.outlets[newOutletId]?.meta.name
    );
  };

  const handleLogout = () => {
    handleClearCart();
    setDrawerOpen(false);
    logoutPosOperator();
  };

  if (!posSessionActive) {
    return <PosLoginScreen />;
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-brand-canvas">
      <div className="tricolor-stripe shrink-0" />

      {/* Top POS Bar */}
      <header className="z-30 flex shrink-0 items-center justify-between gap-3 border-b border-brand-border bg-brand-surface px-3 py-2.5 sm:px-4">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setDrawerOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-brand-border bg-brand-canvas text-brand-ink transition hover:border-brand-primary hover:text-brand-primary"
            aria-label="Open POS Menu Drawer"
          >
            <Menu className="h-5 w-5" />
          </button>
          <BrandMark size="sm" />
          <div className="hidden sm:block">
            <h1 className="text-sm font-extrabold leading-tight text-brand-ink">
              {brand.config.themeConfig.brandName}
            </h1>
            <p className="text-[11px] font-medium text-brand-muted">
              {outlet.meta.name} ·{' '}
              <span className="font-mono font-bold text-brand-primary">{activeOperator.role}</span>
            </p>
          </div>
        </div>

        {/* Center Search */}
        {view === 'SELL' && (
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari menu / SKU..."
              className="w-full rounded-xl border border-brand-border bg-brand-canvas py-2 pl-9 pr-3 text-xs font-medium outline-none focus:border-brand-primary focus:bg-white sm:text-sm"
            />
          </div>
        )}

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {/* Branch Switcher */}
          <label className="hidden items-center gap-1 rounded-xl border border-brand-border bg-brand-canvas px-2 py-1.5 text-[11px] sm:flex">
            <Store className="h-3.5 w-3.5 text-brand-accent" />
            <select
              value={outletId}
              disabled={activeOperator.role === 'CASHIER'}
              onChange={(e) => handleSwitchBranch(e.target.value)}
              className="bg-transparent font-bold text-brand-ink outline-none disabled:opacity-80"
              title="Ganti cabang POS"
            >
              {Object.values(db.outlets).map((o) => (
                <option key={o.meta.id} value={o.meta.id}>
                  {o.meta.code}
                </option>
              ))}
            </select>
          </label>

          <div className="hidden xl:block">
            <FirebaseStatusPill compact />
          </div>
          <button
            onClick={triggerTestIncomingOrderAlert}
            className="hidden items-center gap-1 rounded-xl border border-brand-primary/30 bg-brand-primary-soft px-2.5 py-2 text-[11px] font-bold text-brand-primary transition hover:bg-brand-primary hover:text-white lg:flex"
            title="Simulasikan popup pesanan Online / Self-Service masuk"
          >
            <BellRing className="h-3.5 w-3.5" />
            Test Alert
          </button>
          <button
            onClick={() => setSimulatedOffline(!isSimulatedOffline)}
            className={`hidden items-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-bold transition md:flex ${
              isOnline
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                : 'border-brand-accent/30 bg-brand-accent-soft text-brand-accent'
            }`}
            title="Simulasikan koneksi offline untuk menguji IndexedDB Queue"
          >
            {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {isOnline ? 'Online' : `Offline (${pendingOfflineCount})`}
          </button>

          <Link
            to="/kitchen"
            className="hidden rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs font-bold text-brand-ink transition hover:border-brand-primary sm:block"
          >
            Kitchen →
          </Link>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1 rounded-xl border border-brand-accent/30 bg-brand-accent-soft px-2.5 py-2 text-xs font-bold text-brand-accent transition hover:bg-brand-accent hover:text-white"
            title="Logout / Ganti Operator POS"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Logout</span>
          </button>
          <Link
            to="/"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-border bg-brand-canvas text-brand-muted hover:text-brand-ink"
            title="Back to Launcher"
          >
            <Home className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Persistent Quick Side Drawer (visible on xl or overlay on smaller) */}
        {drawerOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
        )}

        <aside
          className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-brand-border bg-brand-surface shadow-2xl transition-transform duration-200 ${
            drawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="tricolor-stripe shrink-0" />
          <div className="flex items-center justify-between border-b border-brand-border p-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-primary font-extrabold text-white">
                {activeOperator.name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-extrabold text-brand-ink">{activeOperator.name}</p>
                <span className="inline-flex rounded-full bg-brand-accent-soft px-2 py-0.5 font-mono text-[10px] font-bold text-brand-accent">
                  {activeOperator.role}
                </span>
              </div>
            </div>
            <button
              onClick={() => setDrawerOpen(false)}
              className="rounded-lg p-1.5 text-brand-muted hover:bg-brand-canvas"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="border-b border-brand-border px-4 py-3 space-y-2">
            <label className="block space-y-1">
              <span className="text-[10px] font-bold text-brand-muted uppercase tracking-wider">
                Cabang Aktif ({brand.config.name})
              </span>
              <select
                value={outletId}
                disabled={activeOperator.role === 'CASHIER'}
                onChange={(e) => handleSwitchBranch(e.target.value)}
                className="w-full rounded-xl border border-brand-border bg-brand-canvas px-2.5 py-2 text-xs font-bold text-brand-ink outline-none focus:border-brand-primary disabled:opacity-75"
              >
                {Object.values(db.outlets).map((o) => (
                  <option key={o.meta.id} value={o.meta.id}>
                    {o.meta.code} — {o.meta.name.replace(/^Outlet #\d+ — /, '')}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={() => syncOfflineOrders()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-primary px-3 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-primary-hover"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncState === 'syncing' ? 'animate-spin' : ''}`} />
              Sinkronkan Penjualan
              {pendingOfflineCount > 0 && (
                <span className="rounded-full bg-brand-accent px-1.5 py-0.5 text-[10px]">
                  {pendingOfflineCount}
                </span>
              )}
            </button>
          </div>

          <nav className="scroll-thin flex-1 space-y-1 overflow-y-auto p-3">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleDrawerNav(item.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    active
                      ? 'bg-brand-primary-soft text-brand-primary font-bold'
                      : 'text-brand-ink hover:bg-brand-canvas'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="rounded-full bg-brand-accent px-2 py-0.5 text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Persistent Sync Footer + Logout */}
          <div className="border-t border-brand-border bg-brand-canvas px-4 py-3 space-y-2.5">
            <button
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-brand-accent/30 bg-brand-accent-soft py-2 text-xs font-bold text-brand-accent hover:bg-brand-accent hover:text-white transition"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout / Ganti Operator
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${syncDotClass}`} />
                <p className="text-xs font-bold text-brand-ink truncate">{syncText}</p>
              </div>
              <p className="mt-0.5 text-[10px] text-brand-muted">
                Last sync: {formatTime(lastSyncedAt)}
              </p>
            </div>
          </div>
        </aside>

        {/* VIEW: MULAI PENJUALAN */}
        {view === 'SELL' && (
          <div className="flex flex-1 flex-col lg:flex-row overflow-hidden">
            {/* Left Catalog Grid */}
            <div className="flex flex-1 flex-col overflow-hidden p-3 sm:p-4">
              {/* Category Chips */}
              <div className="mb-3 flex shrink-0 items-center gap-2 overflow-x-auto pb-1">
                <button
                  onClick={() => setSelectedCat('ALL')}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                    selectedCat === 'ALL'
                      ? 'bg-brand-primary text-white shadow-sm'
                      : 'border border-brand-border bg-brand-surface text-brand-ink hover:border-brand-primary'
                  }`}
                >
                  Semua Menu
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCat(cat.id)}
                    className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                      selectedCat === cat.id
                        ? 'bg-brand-primary text-white shadow-sm'
                        : 'border border-brand-border bg-brand-surface text-brand-ink hover:border-brand-primary'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>

              {/* Menu Grid */}
              <div className="scroll-thin grid flex-1 auto-rows-max grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 xl:grid-cols-4">
                {menuList.map((item) => {
                  const left = getRemainingForItem(item);
                  const soldOut = left <= 0;
                  const low = left > 0 && left <= 5;
                  return (
                    <button
                      key={item.id}
                      disabled={soldOut}
                      onClick={() => handleCardTap(item)}
                      className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-3.5 text-left transition ${
                        soldOut
                          ? 'cursor-not-allowed border-dashed border-brand-accent/40 bg-brand-canvas/80 opacity-70'
                          : 'border-brand-border bg-brand-surface shadow-soft hover:-translate-y-0.5 hover:border-brand-primary hover:shadow-card active:scale-[0.98]'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                              soldOut
                                ? 'bg-brand-accent text-white'
                                : low
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-brand-primary-soft text-brand-primary'
                            }`}
                          >
                            {soldOut ? 'SOLD OUT' : `${left} left`}
                          </span>
                          {item.badge && !soldOut && (
                            <span className="rounded-full bg-brand-accent-soft px-2 py-0.5 text-[10px] font-bold text-brand-accent">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-2.5 text-sm font-extrabold leading-snug text-brand-ink">
                          {item.shortName}
                        </h3>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-brand-muted">
                          {item.description}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-brand-border/60 pt-2">
                        <span className="font-mono text-sm font-extrabold text-brand-primary-dark">
                          {formatRupiah(item.basePrice)}
                        </span>
                        {item.loyaltyCategory === 'MEAL_PACKAGE' && (
                          <span className="text-[10px] font-bold text-brand-muted">PKG</span>
                        )}
                        {item.loyaltyCategory === 'ALACARTE' && (
                          <span className="text-[10px] font-bold text-brand-muted">ALC</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Compact Bottom Sync Bar on Desktop */}
              <div className="mt-2 hidden shrink-0 items-center justify-between rounded-xl border border-brand-border bg-brand-surface px-3.5 py-2 text-xs sm:flex">
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${syncDotClass}`} />
                  <span className="font-bold text-brand-ink">{syncText}</span>
                </div>
                <div className="flex items-center gap-3 text-brand-muted">
                  <span>
                    Operator: <strong className="text-brand-ink">{activeOperator.name}</strong>
                  </span>
                  <button
                    onClick={() => syncOfflineOrders()}
                    className="inline-flex items-center gap-1 font-bold text-brand-primary hover:underline"
                  >
                    <RefreshCw className="h-3 w-3" /> Sync Now
                  </button>
                </div>
              </div>
            </div>

            {/* Right Active Cart & Member Banner */}
            <div className="flex w-full shrink-0 flex-col border-t border-brand-border bg-brand-surface lg:w-[390px] lg:border-l lg:border-t-0">
              {/* Member Lookup Banner */}
              <div className="border-b border-brand-border bg-brand-canvas/60 p-3">
                {liveMember ? (
                  <div className="rounded-xl border border-brand-primary/30 bg-brand-surface p-2.5 shadow-sm">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-extrabold text-brand-ink">
                          {liveMember.fullName}{' '}
                          <span className="font-mono text-[10px] text-brand-muted">
                            ({liveMember.code})
                          </span>
                        </p>
                        <p className="text-[11px] font-semibold text-brand-primary">
                          Deposit: {formatRupiah(liveMember.depositBalance)}
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          setActiveMember(null);
                          setScanWarning('');
                        }}
                        className="rounded-lg p-1 text-brand-muted hover:bg-brand-canvas"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
                      <div className="rounded-lg bg-brand-primary-soft px-2 py-1 font-bold text-brand-primary">
                        À La C: {liveMember.alaCarteStamps}/
                        {brand.config.loyaltyConfig.alaCarteThreshold}
                      </div>
                      <div className="rounded-lg bg-brand-accent-soft px-2 py-1 font-bold text-brand-accent">
                        Pkg: {liveMember.mealPkgStamps}/
                        {brand.config.loyaltyConfig.mealPkgThreshold}
                      </div>
                    </div>
                    {scanWarning && (
                      <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-800 border border-amber-200">
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                        {scanWarning}
                      </div>
                    )}
                    {liveMember.vouchers.filter((v) => !v.isRedeemed).length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {liveMember.vouchers
                          .filter((v) => !v.isRedeemed)
                          .map((v) => (
                            <button
                              key={v.id}
                              onClick={() => handleRedeemVoucher(v.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-brand-accent px-2.5 py-1 text-[10px] font-bold text-white shadow-sm hover:bg-brand-accent-hover"
                            >
                              <Gift className="h-3 w-3" />
                              Redeem {v.type === 'MEAL_PKG_FREE' ? '1 Free Pkg' : '1 Free Ayam'} (Rp 0)
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleLookupMember} className="flex gap-1.5">
                    <div className="relative flex-1">
                      <QrCode className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-brand-muted" />
                      <input
                        type="text"
                        value={memberQuery}
                        onChange={(e) => setMemberQuery(e.target.value)}
                        placeholder="Member ID / HP / QR (KRB-0482)"
                        className="w-full rounded-xl border border-brand-border bg-white py-2 pl-8 pr-2 text-xs outline-none focus:border-brand-primary"
                      />
                    </div>
                    <button
                      type="submit"
                      className="rounded-xl bg-brand-primary px-3 text-xs font-bold text-white hover:bg-brand-primary-hover"
                    >
                      Scan
                    </button>
                  </form>
                )}
              </div>

              {/* Cart Header & Fulfillment */}
              <div className="flex items-center justify-between border-b border-brand-border px-3.5 py-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-brand-ink">
                  Active Cart ({cart.reduce((s, i) => s + i.qty, 0)})
                </span>
                <div className="flex rounded-lg bg-brand-canvas p-0.5 text-[11px] font-bold">
                  {(['TAKEAWAY', 'DINE_IN'] as FulfillmentType[]).map((f) => (
                    <button
                      key={f}
                      onClick={() => setFulfillment(f)}
                      className={`rounded-md px-2.5 py-1 transition ${
                        fulfillment === f ? 'bg-white text-brand-primary shadow-sm' : 'text-brand-muted'
                      }`}
                    >
                      {f === 'DINE_IN' ? 'Dine-In' : 'Takeaway'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Cart Items */}
              <div className="scroll-thin flex-1 space-y-2 overflow-y-auto p-3">
                {cart.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center py-8 text-center text-brand-muted">
                    <ShoppingBag className="h-10 w-10 opacity-25" />
                    <p className="mt-2 text-xs font-semibold">Keranjang masih kosong</p>
                    <p className="text-[11px]">Ketuk menu untuk mulai pesanan</p>
                  </div>
                ) : (
                  cart.map((line) => (
                    <div
                      key={line.lineId}
                      className={`rounded-xl border p-2.5 ${
                        line.isReward
                          ? 'border-brand-accent/40 bg-brand-accent-soft/40'
                          : 'border-brand-border bg-brand-surface'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-xs font-extrabold text-brand-ink">
                              {line.shortName}
                            </p>
                            {line.isReward && (
                              <span className="rounded bg-brand-accent px-1.5 py-0.5 text-[9px] font-bold text-white">
                                REWARD
                              </span>
                            )}
                          </div>
                          {line.modifierName && (
                            <p className="text-[11px] text-brand-muted">{line.modifierName}</p>
                          )}
                        </div>
                        <p className="font-mono text-xs font-extrabold text-brand-ink">
                          {line.isReward
                            ? 'Rp 0'
                            : formatRupiah((line.unitPrice + line.modifierPrice) * line.qty)}
                        </p>
                      </div>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-[10px] font-medium text-brand-muted">
                          {line.isReward ? 'LOYALTY_REWARD (HPP -> Marketing)' : `${formatRupiah(line.unitPrice + line.modifierPrice)} / pcs`}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => updateLineQty(line.lineId, -1)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-brand-border bg-brand-canvas text-brand-ink hover:border-brand-accent hover:text-brand-accent"
                          >
                            {line.qty === 1 ? <Trash2 className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
                          </button>
                          <span className="w-5 text-center font-mono text-xs font-bold">
                            {line.qty}
                          </span>
                          <button
                            disabled={line.isReward}
                            onClick={() => updateLineQty(line.lineId, 1)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-brand-border bg-brand-canvas text-brand-ink hover:border-brand-primary hover:text-brand-primary disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}

                {discounts.length > 0 && (
                  <div className="space-y-1 pt-1">
                    {discounts.map((d, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-lg bg-brand-primary-soft px-2.5 py-1.5 text-[11px] font-bold text-brand-primary"
                      >
                        <span className="truncate">
                          {d.name} {d.approvedBy ? `(PIN: ${d.approvedBy.split(' ')[0]})` : ''}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono">-{formatRupiah(d.amount)}</span>
                          <button
                            onClick={() => setDiscounts((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-brand-accent"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Cart Footer Summary & CTA */}
              <div className="border-t border-brand-border bg-brand-canvas/40 p-3 space-y-2.5">
                <button
                  disabled={cart.length === 0}
                  onClick={() => setDiscountOpen(true)}
                  className="flex w-full items-center justify-between rounded-xl border border-dashed border-brand-primary/50 bg-brand-primary-soft/50 px-3 py-2 text-xs font-bold text-brand-primary transition hover:bg-brand-primary-soft disabled:opacity-40"
                >
                  <span className="flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5" />
                    Apply Discount (Presets / Custom)
                  </span>
                  <Lock className="h-3.5 w-3.5 opacity-70" />
                </button>

                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-brand-muted">
                    <span>Subtotal</span>
                    <span className="font-mono">{formatRupiah(grossSubtotal)}</span>
                  </div>
                  {rewardValue > 0 && (
                    <div className="flex justify-between text-brand-accent font-semibold">
                      <span>Loyalty Reward</span>
                      <span className="font-mono">-{formatRupiah(rewardValue)}</span>
                    </div>
                  )}
                  {totalDiscount > 0 && (
                    <div className="flex justify-between text-brand-primary font-semibold">
                      <span>Diskon</span>
                      <span className="font-mono">-{formatRupiah(totalDiscount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-brand-muted">
                    <span>PB1 / Pajak ({Math.round(brand.config.taxRate * 100)}%)</span>
                    <span className="font-mono">{formatRupiah(tax)}</span>
                  </div>
                  <div className="flex justify-between border-t border-brand-border pt-1.5 text-base font-extrabold text-brand-ink">
                    <span>Total</span>
                    <span className="font-mono text-brand-primary-dark">{formatRupiah(grandTotal)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    disabled={cart.length === 0}
                    onClick={handleClearCart}
                    className="rounded-xl border border-brand-border bg-white py-3 text-xs font-bold text-brand-accent hover:bg-brand-accent-soft disabled:opacity-40"
                  >
                    Cancel
                  </button>
                  <button
                    disabled={cart.length === 0}
                    onClick={() => setPaymentOpen(true)}
                    className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl bg-brand-primary py-3 text-sm font-extrabold text-white shadow-pos transition hover:bg-brand-primary-hover disabled:opacity-40"
                  >
                    PAY NOW <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* VIEW: ORDER DASHBOARD */}
        {view === 'ORDERS' && (
          <div className="scroll-thin flex-1 overflow-y-auto p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-brand-ink">Order Dashboard (Semua Channel)</h2>
                <p className="text-xs text-brand-muted">Live monitoring POS, Table QR, Kiosk, Online &amp; Aggregator</p>
              </div>
              <button
                onClick={triggerTestIncomingOrderAlert}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-primary-hover"
              >
                <BellRing className="h-3.5 w-3.5" /> Test Popup Online
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {activeOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-soft"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="font-mono text-lg font-extrabold text-brand-ink">
                        #{ord.queueNumber}
                      </span>
                      <p className="text-xs font-semibold text-brand-muted">{ord.orderNumber}</p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        ord.orderStatus === 'ready'
                          ? 'bg-brand-primary text-white'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {ord.orderStatus}
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-bold text-brand-primary">
                    {ord.channel} · {ord.fulfillmentType}
                    {ord.tableNumber ? ` (Meja ${ord.tableNumber})` : ''}
                  </p>
                  <ul className="mt-2 space-y-1 border-t border-brand-border/60 pt-2 text-xs">
                    {ord.items.map((it) => (
                      <li key={it.lineId} className="flex justify-between">
                        <span>
                          {it.qty}x {it.shortName}{' '}
                          {it.isReward && <strong className="text-brand-accent">[REWARD]</strong>}
                        </span>
                        <span className="font-mono">{it.isReward ? 'Rp 0' : formatRupiah((it.unitPrice + it.modifierPrice) * it.qty)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-[11px] text-brand-muted">
                    Masuk: {formatTime(ord.createdAt)} · {ord.customerName}
                  </p>
                  <PosDeliveryCard order={ord} />
                </div>
              ))}
              {activeOrders.length === 0 && (
                <p className="text-sm text-brand-muted">Semua pesanan aktif sudah selesai.</p>
              )}
            </div>
          </div>
        )}

        {/* VIEW: RIWAYAT PENJUALAN */}
        {view === 'HISTORY' && (
          <div className="scroll-thin flex-1 overflow-y-auto p-4 sm:p-6">
            <h2 className="text-lg font-extrabold text-brand-ink">Riwayat Penjualan</h2>
            <p className="text-xs text-brand-muted">Cetak ulang struk &amp; Void/Refund dengan persetujuan Manager PIN</p>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
              <table className="w-full text-left text-xs">
                <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Waktu</th>
                    <th className="px-4 py-3">Channel</th>
                    <th className="px-4 py-3">Bayar</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border">
                  {allOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-brand-canvas/40">
                      <td className="px-4 py-3 font-mono font-bold text-brand-ink">{o.orderNumber}</td>
                      <td className="px-4 py-3 text-brand-muted">{formatDateTime(o.createdAt)}</td>
                      <td className="px-4 py-3 font-semibold">{o.channel}</td>
                      <td className="px-4 py-3">{o.paymentMethod}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold">{formatRupiah(o.totals.grandTotal)}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            o.paymentStatus === 'paid'
                              ? 'bg-brand-primary-soft text-brand-primary'
                              : 'bg-brand-accent-soft text-brand-accent'
                          }`}
                        >
                          {o.paymentStatus.toUpperCase()}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          onClick={() => pushToast(`Reprint struk ${o.orderNumber}`, 'info')}
                          className="inline-flex items-center gap-1 rounded-lg border border-brand-border px-2.5 py-1 font-bold text-brand-ink hover:bg-brand-canvas"
                        >
                          <Printer className="h-3 w-3" /> Reprint
                        </button>
                        {o.paymentStatus === 'paid' && (
                          <button
                            onClick={() => {
                              setVoidTarget({ orderId: o.id, orderNumber: o.orderNumber });
                              setPinForVoidOpen(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-brand-accent/30 bg-brand-accent-soft px-2.5 py-1 font-bold text-brand-accent hover:bg-brand-accent hover:text-white"
                          >
                            <ShieldAlert className="h-3 w-3" /> Void
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* VIEW: DETAIL REKAPITULASI */}
        {view === 'RECAP' && (
          <div className="scroll-thin flex-1 overflow-y-auto p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-brand-ink">Detail Rekapitulasi Shift</h2>
                <p className="text-xs text-brand-muted">Memisahkan Diskon Manual vs Loyalty Rewards secara otomatis</p>
              </div>
              <button
                onClick={() => setShiftOpen(true)}
                className="rounded-xl bg-brand-primary px-4 py-2 text-xs font-bold text-white"
              >
                Buka Closing X/Z Report
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: 'Gross Sales', value: formatRupiah(recapTotals.gross), tone: 'text-brand-ink' },
                { label: 'Manual/Preset Disc.', value: `-${formatRupiah(recapTotals.manualDisc)}`, tone: 'text-amber-700' },
                { label: `Loyalty Rewards (${recapTotals.rewardCnt}x)`, value: `-${formatRupiah(recapTotals.rewardVal)}`, tone: 'text-brand-accent' },
                { label: 'Net Sales (Paid)', value: formatRupiah(recapTotals.net), tone: 'text-brand-primary' },
              ].map((card) => (
                <div key={card.label} className="rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-soft">
                  <p className="text-xs font-semibold text-brand-muted">{card.label}</p>
                  <p className={`mt-1 font-mono text-2xl font-extrabold ${card.tone}`}>{card.value}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-brand-border bg-brand-surface p-4">
                <h3 className="text-sm font-extrabold text-brand-ink">By Payment Method</h3>
                <div className="mt-3 space-y-2 text-xs">
                  {Object.entries(recapTotals.byMethod).map(([m, val]) => (
                    <div key={m} className="flex justify-between border-b border-brand-border/50 pb-1.5">
                      <span className="font-semibold">{m}</span>
                      <span className="font-mono font-bold">{formatRupiah(val)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-brand-border bg-brand-surface p-4">
                <h3 className="text-sm font-extrabold text-brand-ink">By Channel</h3>
                <div className="mt-3 space-y-2 text-xs">
                  {Object.entries(recapTotals.byChannel).map(([c, val]) => (
                    <div key={c} className="flex justify-between border-b border-brand-border/50 pb-1.5">
                      <span className="font-semibold">{c}</span>
                      <span className="font-mono font-bold">{formatRupiah(val)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* VIEW: MEMBER DEPOSIT */}
        {view === 'DEPOSIT' && (
          <div className="scroll-thin flex-1 overflow-y-auto p-4 sm:p-6">
            <h2 className="text-lg font-extrabold text-brand-ink">Member Deposit (Prepaid Top-Up)</h2>
            <p className="text-xs text-brand-muted">
              Bonus otomatis +{Math.round(brand.config.loyaltyConfig.depositBonusRate * 100)}% dicatat sebagai liabilitas di Admin ERP.
            </p>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-brand-border bg-brand-surface p-5 shadow-soft space-y-3">
                <h3 className="text-sm font-extrabold text-brand-ink">Top-Up Saldo Member</h3>
                <select
                  value={depMemberId}
                  onChange={(e) => setDepMemberId(e.target.value)}
                  className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2.5 text-sm font-semibold"
                >
                  {Object.values(brand.members).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({m.code}) — Saldo {formatRupiah(m.depositBalance)}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-3 gap-2">
                  {[50000, 100000, 200000].map((v) => (
                    <button
                      key={v}
                      onClick={() => setDepAmount(String(v))}
                      className="rounded-xl border border-brand-border bg-brand-canvas py-2 font-mono text-xs font-bold hover:border-brand-primary"
                    >
                      {formatRupiah(v)}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  value={depAmount}
                  onChange={(e) => setDepAmount(e.target.value)}
                  className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2.5 font-mono text-base font-bold"
                />
                <select
                  value={depMethod}
                  onChange={(e) => setDepMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2.5 text-sm font-semibold"
                >
                  <option value="CASH">Tunai</option>
                  <option value="QRIS">QRIS</option>
                  <option value="CARD">Debit / Credit</option>
                </select>
                <button
                  onClick={() => topupMemberDeposit(depMemberId, Number(depAmount) || 0, depMethod)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-primary py-3 text-sm font-bold text-white hover:bg-brand-primary-hover"
                >
                  <DollarSign className="h-4 w-4" /> Proses Top-Up Deposit
                </button>
              </div>

              <div className="rounded-2xl border border-brand-border bg-brand-surface p-5 shadow-soft">
                <h3 className="text-sm font-extrabold text-brand-ink">Riwayat Mutasi Deposit</h3>
                <div className="mt-3 space-y-2 text-xs">
                  {Object.values(outlet.deposits)
                    .sort((a, b) => b.createdAt - a.createdAt)
                    .map((d) => (
                      <div key={d.id} className="flex items-center justify-between rounded-xl bg-brand-canvas p-2.5">
                        <div>
                          <p className="font-bold text-brand-ink">{d.memberName}</p>
                          <p className="text-[10px] text-brand-muted">
                            {formatDateTime(d.createdAt)} · {d.type.toUpperCase()} ({d.cashierName})
                          </p>
                        </div>
                        <span
                          className={`font-mono font-extrabold ${
                            d.type === 'topup' ? 'text-brand-primary' : 'text-brand-accent'
                          }`}
                        >
                          {d.type === 'topup' ? '+' : '-'}
                          {formatRupiah(d.amount)}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* VIEW: ABSEN */}
        {view === 'ATTENDANCE' && (
          <div className="scroll-thin flex-1 overflow-y-auto p-4 sm:p-6">
            <h2 className="text-lg font-extrabold text-brand-ink">Absensi Staf (PIN / QR Clock-In/Out)</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-brand-border bg-brand-surface p-5 shadow-soft space-y-3">
                <h3 className="text-sm font-extrabold text-brand-ink">Daftar Operator Outlet</h3>
                {Object.values(brand.staff).map((s) => {
                  const activeLog = Object.values(outlet.attendance).find(
                    (a) => a.userId === s.id && !a.clockOutAt
                  );
                  return (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-xl border border-brand-border p-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-brand-ink">{s.name}</p>
                        <p className="text-[11px] text-brand-muted">
                          {s.role} · PIN <span className="font-mono font-bold">{s.pin}</span>
                        </p>
                      </div>
                      <button
                        onClick={() => clockInOut(s.id, 'PIN')}
                        className={`rounded-xl px-3.5 py-2 text-xs font-bold text-white ${
                          activeLog ? 'bg-brand-accent hover:bg-brand-accent-hover' : 'bg-brand-primary hover:bg-brand-primary-hover'
                        }`}
                      >
                        {activeLog ? 'Clock Out' : 'Clock In'}
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="rounded-2xl border border-brand-border bg-brand-surface p-5 shadow-soft space-y-3">
                <h3 className="text-sm font-extrabold text-brand-ink">Ganti Operator Cepat via PIN</h3>
                <div className="flex gap-2">
                  <input
                    type="password"
                    maxLength={4}
                    value={switchPin}
                    onChange={(e) => setSwitchPin(e.target.value)}
                    placeholder="Masukkan PIN 4-digit"
                    className="flex-1 rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono text-sm font-bold"
                  />
                  <button
                    onClick={() => {
                      const ok = switchOperatorByPin(switchPin);
                      if (!ok) pushToast('PIN tidak dikenali', 'error');
                      setSwitchPin('');
                    }}
                    className="rounded-xl bg-brand-primary px-4 py-2 text-xs font-bold text-white"
                  >
                    Switch
                  </button>
                </div>
                <div className="pt-2 border-t border-brand-border space-y-2">
                  <p className="text-xs font-bold text-brand-muted">Log Absen Hari Ini</p>
                  {Object.values(outlet.attendance)
                    .sort((a, b) => b.clockInAt - a.clockInAt)
                    .slice(0, 6)
                    .map((a) => (
                      <div key={a.id} className="flex justify-between text-xs bg-brand-canvas rounded-lg px-3 py-2">
                        <span className="font-semibold">{a.userName}</span>
                        <span className="font-mono text-brand-muted">
                          {formatTime(a.clockInAt)} – {a.clockOutAt ? formatTime(a.clockOutAt) : 'Aktif'}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* VIEW: PENGATURAN */}
        {view === 'SETTINGS' && (
          <div className="scroll-thin flex-1 overflow-y-auto p-4 sm:p-6">
            <h2 className="text-lg font-extrabold text-brand-ink">Pengaturan Terminal POS</h2>
            <div className="mt-4 max-w-xl space-y-3 rounded-2xl border border-brand-border bg-brand-surface p-5 shadow-soft">
              {[
                { label: 'Mode Offline Simulasi (IndexedDB Queue)', desc: 'Simpan transaksi kasir ke antrean lokal saat internet putus', value: isSimulatedOffline, toggle: () => setSimulatedOffline(!isSimulatedOffline) },
                { label: 'Chime Pesanan Online / Self-Service', desc: 'Bunyikan notifikasi saat popup pesanan baru muncul di pojok POS', value: soundEnabled, toggle: () => setSoundEnabled(!soundEnabled) },
                { label: 'Auto-Print Thermal Receipt (58mm)', desc: 'Cetak struk otomatis setelah pembayaran berhasil', value: autoPrint, toggle: () => setAutoPrint(!autoPrint) },
                { label: 'Cash Drawer Kick Pulse', desc: 'Buka laci kasir otomatis untuk pembayaran tunai', value: drawerKick, toggle: () => setDrawerKick(!drawerKick) },
                { label: 'SLA Warning Chime', desc: 'Bunyikan alarm saat tiket dapur masuk status Merah (6+ menit)', value: slaChime, toggle: () => setSlaChime(!slaChime) },
              ].map((s) => (
                <div key={s.label} className="flex items-center justify-between gap-4 border-b border-brand-border/60 pb-3 last:border-0 last:pb-0">
                  <div>
                    <p className="text-sm font-bold text-brand-ink">{s.label}</p>
                    <p className="text-xs text-brand-muted">{s.desc}</p>
                  </div>
                  <button
                    onClick={s.toggle}
                    className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                      s.value ? 'bg-brand-primary' : 'bg-brand-border'
                    }`}
                  >
                    <span
                      className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${
                        s.value ? 'left-6' : 'left-1'
                      }`}
                    />
                  </button>
                </div>
              ))}
              <div className="pt-2 flex items-center gap-2 text-xs text-brand-muted">
                <Volume2 className="h-4 w-4 text-brand-primary" />
                <span>Service Worker &amp; IndexedDB siap untuk operasi offline.</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modifier Quick Picker Modal */}
      {modifierItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-brand-border bg-brand-surface shadow-2xl">
            <div className="tricolor-stripe" />
            <div className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-brand-ink">{modifierItem.name}</h3>
                  <p className="text-xs text-brand-muted">Pilih level bumbu / modifier</p>
                </div>
                <button
                  onClick={() => setModifierItem(null)}
                  className="rounded-lg p-1 text-brand-muted hover:bg-brand-canvas"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-4 space-y-2">
                {modifierItem.modifiers?.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      addToCart(modifierItem, m);
                      setModifierItem(null);
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-brand-border bg-brand-canvas px-4 py-3 text-sm font-bold text-brand-ink transition hover:border-brand-primary hover:bg-brand-primary-soft"
                  >
                    <span className="flex items-center gap-2">
                      {m.spice && m.spice !== 'ORIGINAL' && <Flame className="h-4 w-4 text-brand-accent" />}
                      {m.name}
                    </span>
                    <span className="font-mono text-xs text-brand-primary">
                      {m.price > 0 ? `+${formatRupiah(m.price)}` : 'Gratis'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Discount Popup Modal */}
      <DiscountModal
        open={discountOpen}
        eligibleSubtotal={eligibleSubtotal}
        applied={discounts}
        onClose={() => setDiscountOpen(false)}
        onApply={(d) => {
          setDiscounts((prev) => (brand.config.loyaltyConfig.allowStacking ? [...prev, d] : [d]));
          pushToast(`Diskon diterapkan: ${d.name}`, 'success', `-${formatRupiah(d.amount)}`);
        }}
      />

      {/* Shift X/Z Close Modal */}
      <ShiftCloseModal open={shiftOpen} onClose={() => setShiftOpen(false)} />

      {/* Payment Modal */}
      <PaymentModal
        open={paymentOpen}
        total={grandTotal}
        member={liveMember}
        onClose={() => setPaymentOpen(false)}
        onConfirm={handleConfirmPayment}
      />

      {/* Incoming Online / Self-Service Order Corner Popup */}
      <IncomingOrderPopup onOpenOrderDashboard={() => setView('ORDERS')} />

      {/* Manager PIN for Void */}
      <ManagerPinModal
        open={pinForVoidOpen}
        title={`Void Order ${voidTarget?.orderNumber || ''}`}
        subtitle="Diperlukan persetujuan Manager PIN untuk membatalkan & merefund transaksi."
        onClose={() => {
          setPinForVoidOpen(false);
          setVoidTarget(null);
        }}
        onApproved={(approver) => {
          if (voidTarget) {
            voidOrder(voidTarget.orderId, voidReason, approver);
          }
          setPinForVoidOpen(false);
          setVoidTarget(null);
        }}
      />
    </div>
  );
};
