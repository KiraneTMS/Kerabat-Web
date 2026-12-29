import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ShoppingCart,
  Flame,
  Plus,
  Minus,
  Trash2,
  Gift,
  LogOut,
  Clock,
  Store,
  QrCode,
  CheckCircle2,
  Home,
  X,
  ShieldCheck,
  Wallet,
  Sparkles,
  ArrowRight,
  MapPin,
  Phone,
  Mail,
  User,
  ExternalLink,
  ChevronLeft,
  Search,
  Heart,
  SlidersHorizontal,
  CreditCard,
  Smartphone,
  Award,
  ShoppingBag,
} from 'lucide-react';
import { useEcosystem } from '../context/EcosystemContext';
import { BrandMark } from '../components/BrandMark';
import { MenuVisual } from '../components/menu/MenuVisual';
import { ProductDetailModal } from '../components/menu/ProductDetailModal';
import { CustomerOrderTracker } from '../components/menu/CustomerOrderTracker';
import {
  fetchBiteshipRates,
  bookBiteshipOrder,
  parseCoordsFromMapUrl,
  type ShippingRateQuote,
} from '../lib/shipping/biteship';
import { formatRupiah, generateId } from '../lib/format';
import type {
  FulfillmentType,
  Member,
  MenuItem,
  Order,
  OrderItem,
  PaymentMethod,
} from '../types/schema';

type QuickFilter = 'ALL' | 'FAVORITES' | 'COMBO' | 'SPICY';
type SortMode = 'POPULAR' | 'PRICE_ASC' | 'PRICE_DESC';

export const CustomerMenuPage: React.FC<{ mode: 'kiosk' | 'online' }> = ({ mode }) => {
  const [searchParams] = useSearchParams();
  const tableFromUrl = searchParams.get('table') || (mode === 'kiosk' ? '04' : '');

  const {
    db,
    brand,
    outlet,
    outletId,
    setOutletId,
    getAvailableStock,
    reserveStock,
    releaseSessionReservations,
    placeOrder,
    updateOrderDelivery,
    pushToast,
  } = useEcosystem();

  const sessionIdRef = useRef<string>(generateId('sess'));
  const timeoutSec = brand.config.loyaltyConfig.inactivityTimeoutSeconds || 50;

  // Storefront navigation & discovery
  const [branchSelected, setBranchSelected] = useState<boolean>(mode === 'kiosk');
  const [branchSearch, setBranchSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('POPULAR');
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('kerabat_menu_favs') || '[]') as string[];
    } catch {
      return [];
    }
  });
  const [detailItem, setDetailItem] = useState<MenuItem | null>(null);

  // Order & Cart
  const [fulfillment, setFulfillment] = useState<FulfillmentType>(
    mode === 'kiosk' ? 'DINE_IN' : 'DELIVERY'
  );
  const [tableNumber, setTableNumber] = useState(tableFromUrl);
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<'CART' | 'DETAILS'>('CART');
  const [submitting, setSubmitting] = useState(false);

  // Customer info before CO (auto-filled when Member logs in)
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerLocation, setCustomerLocation] = useState('');
  const [customerPostal, setCustomerPostal] = useState('');
  const [customerLat, setCustomerLat] = useState('');
  const [customerLng, setCustomerLng] = useState('');
  const [customerMapLink, setCustomerMapLink] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);

  // Biteship instant courier quotes (GoSend / GrabExpress / Lalamove)
  const [rates, setRates] = useState<ShippingRateQuote[]>([]);
  const [ratesMode, setRatesMode] = useState<'live' | 'mock'>('mock');
  const [ratesEnv, setRatesEnv] = useState<'sandbox' | 'production' | undefined>(undefined);
  const [ratesLoading, setRatesLoading] = useState(false);
  const [selectedRate, setSelectedRate] = useState<ShippingRateQuote | null>(null);

  // Member login
  const [memberInput, setMemberInput] = useState('');
  const [loggedMember, setLoggedMember] = useState<Member | null>(null);
  const [showMemberModal, setShowMemberModal] = useState(false);

  // Persistent active order tracker (survives refresh until delivery completes & dismissed)
  const trackerStorageKey = `kerabat_active_order_${mode}_v1`;
  const [idleLeft, setIdleLeft] = useState(timeoutSec);
  const [lastOrder, setLastOrder] = useState<Order | null>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(trackerStorageKey) || 'null');
      return saved?.order || null;
    } catch {
      return null;
    }
  });
  const [lastOrderBranch, setLastOrderBranch] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(trackerStorageKey) || 'null');
      return saved?.branch || outlet.meta;
    } catch {
      return outlet.meta;
    }
  });
  const [payMethod, setPayMethod] = useState<PaymentMethod>('QRIS');

  const clearTrackedOrder = () => {
    setLastOrder(null);
    try {
      localStorage.removeItem(trackerStorageKey);
    } catch {}
  };

  const liveMember = loggedMember ? brand.members[loggedMember.id] || loggedMember : null;
  const hasActiveSession = cart.length > 0 || Boolean(liveMember);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem('kerabat_menu_favs', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const forceResetSession = (reason?: string) => {
    releaseSessionReservations(sessionIdRef.current);
    sessionIdRef.current = generateId('sess');
    setCart([]);
    setLoggedMember(null);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerEmail('');
    setCustomerLocation('');
    setCustomerPostal('');
    setCustomerLat('');
    setCustomerLng('');
    setCustomerMapLink('');
    setRates([]);
    setRatesEnv(undefined);
    setSelectedRate(null);
    setCartOpen(false);
    setCheckoutStep('CART');
    setIdleLeft(timeoutSec);
    if (reason) pushToast(reason, 'info', 'Keranjang & reservasi stok dilepas otomatis.');
  };

  useEffect(() => {
    return () => {
      releaseSessionReservations(sessionIdRef.current);
    };
  }, [releaseSessionReservations]);

  // 45–60s inactivity countdown
  useEffect(() => {
    if (!hasActiveSession) {
      setIdleLeft(timeoutSec);
      return;
    }
    const reset = () => setIdleLeft(timeoutSec);
    window.addEventListener('pointerdown', reset);
    window.addEventListener('keydown', reset);
    window.addEventListener('scroll', reset, true);

    const tick = setInterval(() => {
      setIdleLeft((prev) => {
        if (prev <= 1) {
          forceResetSession('Sesi berakhir karena tidak aktif');
          return timeoutSec;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(tick);
      window.removeEventListener('pointerdown', reset);
      window.removeEventListener('keydown', reset);
      window.removeEventListener('scroll', reset, true);
    };
  }, [hasActiveSession, timeoutSec]);

  const categories = useMemo(
    () =>
      Object.values(brand.categories)
        .filter((c) => c.visibleWeb)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [brand.categories]
  );

  const allActiveItems = useMemo(
    () => Object.values(brand.menuItems).filter((m) => m.isActive),
    [brand.menuItems]
  );

  const menuList = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = allActiveItems
      .filter((m) => selectedCat === 'ALL' || m.categoryId === selectedCat)
      .filter((m) => {
        if (quickFilter === 'FAVORITES') return favorites.includes(m.id);
        if (quickFilter === 'COMBO') return m.itemType === 'COMBO';
        if (quickFilter === 'SPICY')
          return (
            (m.spiceLevel && m.spiceLevel !== 'ORIGINAL') ||
            m.modifiers?.some((mod) => mod.spice && mod.spice !== 'ORIGINAL')
          );
        return true;
      })
      .filter(
        (m) =>
          !q ||
          m.name.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q) ||
          m.shortName.toLowerCase().includes(q)
      );

    if (sortMode === 'PRICE_ASC') return [...filtered].sort((a, b) => a.basePrice - b.basePrice);
    if (sortMode === 'PRICE_DESC') return [...filtered].sort((a, b) => b.basePrice - a.basePrice);
    return [...filtered].sort((a, b) => (b.badge ? 1 : 0) - (a.badge ? 1 : 0));
  }, [allActiveItems, selectedCat, quickFilter, favorites, search, sortMode]);

  const upsellItems = useMemo(
    () => allActiveItems.filter((m) => m.isUpsell),
    [allActiveItems]
  );

  const getItemLeft = (item: MenuItem) => {
    if (!item.stockItemId) return 99;
    return Math.max(
      0,
      Math.floor(
        getAvailableStock(item.stockItemId, sessionIdRef.current) / (item.stockQtyPerUnit || 1)
      )
    );
  };

  const getItemQtyInCart = (menuItemId: string) =>
    cart
      .filter((l) => l.menuItemId === menuItemId && !l.isReward)
      .reduce((sum, l) => sum + l.qty, 0);

  const addItemWithOptions = (
    item: MenuItem,
    opts?: {
      qty?: number;
      modifierName?: string;
      modifierPrice?: number;
      spice?: MenuItem['spiceLevel'];
      notes?: string;
    }
  ) => {
    const qtyToAdd = opts?.qty || 1;
    if (item.stockItemId) {
      const res = reserveStock(
        item.stockItemId,
        (item.stockQtyPerUnit || 1) * qtyToAdd,
        sessionIdRef.current,
        mode === 'kiosk' ? 'TABLE_QR' : 'ONLINE'
      );
      if (!res.ok) {
        pushToast('Maaf, stok tidak mencukupi', 'warning', res.reason);
        return;
      }
    }

    const modName = opts?.modifierName || item.modifiers?.[0]?.name;
    const modPrice = opts?.modifierPrice ?? item.modifiers?.[0]?.price ?? 0;

    setCart((prev) => {
      const existing = prev.find(
        (l) =>
          l.menuItemId === item.id &&
          !l.isReward &&
          (l.modifierName || '') === (modName || '') &&
          (l.notes || '') === (opts?.notes || '')
      );
      if (existing) {
        return prev.map((l) =>
          l.lineId === existing.lineId ? { ...l, qty: l.qty + qtyToAdd } : l
        );
      }
      return [
        ...prev,
        {
          lineId: generateId('cln'),
          menuItemId: item.id,
          name: item.name,
          shortName: item.shortName,
          qty: qtyToAdd,
          unitPrice: item.basePrice,
          originalPrice: item.basePrice,
          loyaltyCategory: item.loyaltyCategory,
          spice: opts?.spice || item.spiceLevel,
          modifierName: modName,
          modifierPrice: modPrice,
          notes: opts?.notes,
          isReward: false,
          stockItemId: item.stockItemId,
          stockQtyPerUnit: item.stockQtyPerUnit || 1,
          prepComponents: item.prepComponents.map((p) => ({ label: p.label, qty: p.qty })),
        },
      ];
    });
    pushToast(`${qtyToAdd}× ${item.shortName} ditambahkan`, 'success', 'Soft-reserved 4 menit untuk Anda');
  };

  const handleCardQuickPlus = (e: React.MouseEvent, item: MenuItem) => {
    e.stopPropagation();
    if (item.modifiers && item.modifiers.length > 1) {
      setDetailItem(item);
      return;
    }
    addItemWithOptions(item, { qty: 1 });
  };

  const handleCardQuickMinus = (e: React.MouseEvent, item: MenuItem) => {
    e.stopPropagation();
    const target = [...cart].reverse().find((l) => l.menuItemId === item.id && !l.isReward);
    if (!target) return;
    updateLineQty(target.lineId, -1);
  };

  const updateLineQty = (lineId: string, delta: number) => {
    const line = cart.find((l) => l.lineId === lineId);
    if (!line) return;
    if (delta > 0 && !line.isReward && line.stockItemId) {
      const res = reserveStock(
        line.stockItemId,
        line.stockQtyPerUnit || 1,
        sessionIdRef.current,
        mode === 'kiosk' ? 'TABLE_QR' : 'ONLINE'
      );
      if (!res.ok) {
        pushToast('Stok habis / tidak cukup', 'warning', res.reason);
        return;
      }
    }
    setCart((prev) =>
      prev
        .map((l) => (l.lineId === lineId ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0)
    );
  };

  const handleRedeemVoucherInCart = (voucherId: string) => {
    if (!liveMember) return;
    const v = liveMember.vouchers.find((vch) => vch.id === voucherId && !vch.isRedeemed);
    if (!v || cart.some((l) => l.rewardVoucherId === voucherId)) return;
    const targetMenu =
      v.type === 'MEAL_PKG_FREE' ? brand.menuItems.item_paket_1 : brand.menuItems.item_dada;
    if (!targetMenu) return;

    setCart((prev) => [
      ...prev,
      {
        lineId: generateId('cln'),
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
    pushToast('Voucher gratis dipasang (Rp 0)', 'success', v.title);
  };

  const handleLoginMember = (e: React.FormEvent) => {
    e.preventDefault();
    const q = memberInput.trim().toLowerCase();
    const found = Object.values(brand.members).find(
      (m) => m.code.toLowerCase() === q || m.phone.includes(q) || m.qrToken.toLowerCase() === q
    );
    if (!found) {
      pushToast('Member tidak ditemukan', 'warning', 'Coba: KRB-0482 atau 081234567890');
      return;
    }
    setLoggedMember(found);
    setCustomerName(found.fullName || '');
    setCustomerPhone(found.phone || '');
    setCustomerEmail(found.email || '');
    if (mode === 'online' && found.address) setCustomerLocation(found.address);
    setMemberInput('');
    setShowMemberModal(false);
    pushToast(`Halo, ${found.fullName}!`, 'success', 'Data profil, poin & voucher tersinkronisasi.');
  };

  const gross = cart.reduce((a, i) => a + (i.originalPrice + i.modifierPrice) * i.qty, 0);
  const rewardVal = cart.filter((i) => i.isReward).reduce((a, i) => a + i.originalPrice * i.qty, 0);
  const net = Math.max(0, gross - rewardVal);
  const tax = Math.round(net * brand.config.taxRate);
  const shippingFee = mode === 'online' && fulfillment === 'DELIVERY' ? (selectedRate?.price || 0) : 0;
  const grandTotal = net + tax + shippingFee;
  const cartCount = cart.reduce((a, i) => a + i.qty, 0);

  const parsedDestLat = customerLat.trim() !== '' ? Number(customerLat) : undefined;
  const parsedDestLng = customerLng.trim() !== '' ? Number(customerLng) : undefined;
  const hasDestCoords =
    parsedDestLat !== undefined &&
    Number.isFinite(parsedDestLat) &&
    parsedDestLng !== undefined &&
    Number.isFinite(parsedDestLng);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      pushToast('GPS tidak didukung browser', 'warning', 'Tempel link Google Maps atau isi koordinat manual.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCustomerLat(pos.coords.latitude.toFixed(6));
        setCustomerLng(pos.coords.longitude.toFixed(6));
        setGpsLoading(false);
        pushToast('Lokasi GPS berhasil diambil', 'success', `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
      },
      (err) => {
        setGpsLoading(false);
        pushToast('Gagal mengambil GPS', 'warning', err.message || 'Izinkan akses lokasi atau tempel link Maps.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleLoadRates = async () => {
    setRatesLoading(true);
    try {
      const resp = await fetchBiteshipRates({
        originLat: outlet.meta.lat,
        originLng: outlet.meta.lng,
        originPostalCode: outlet.meta.postalCode ? Number(outlet.meta.postalCode) : undefined,
        destinationLat: hasDestCoords ? parsedDestLat : undefined,
        destinationLng: hasDestCoords ? parsedDestLng : undefined,
        destinationPostalCode: customerPostal ? Number(customerPostal) : undefined,
        couriers: 'gojek,grab,lalamove',
        items: cart.map((c) => ({
          name: c.shortName,
          value: c.originalPrice,
          quantity: c.qty,
          weight: 450,
        })),
      });
      setRates(resp.pricing);
      setRatesMode(resp.mode);
      setRatesEnv(resp.environment);
      if (resp.pricing.length > 0) {
        const stillExists =
          selectedRate &&
          resp.pricing.some(
            (r) =>
              r.courier_code === selectedRate.courier_code &&
              r.courier_service_code === selectedRate.courier_service_code
          );
        if (!stillExists) setSelectedRate(resp.pricing[0]);
      }
      pushToast(
        resp.mode === 'live'
          ? `Ongkir Biteship (${resp.environment || 'live'}) dimuat`
          : 'Ongkir preview (mock) dimuat',
        'info',
        `${resp.pricing.length} layanan kurir tersedia`
      );
    } catch (err) {
      pushToast(
        'Gagal memuat ongkir Biteship',
        'error',
        err instanceof Error ? err.message : 'Periksa koordinat & koneksi.'
      );
    } finally {
      setRatesLoading(false);
    }
  };

  const handleCheckout = async () => {
    if (cart.length === 0 || submitting) return;

    const finalName = (customerName || liveMember?.fullName || '').trim();
    const finalPhone = (customerPhone || liveMember?.phone || '').trim();
    const finalEmail = (customerEmail || liveMember?.email || '').trim();
    const finalLocation = mode === 'online' ? (customerLocation || liveMember?.address || '').trim() : '';

    if (!finalName || !finalPhone) {
      setCheckoutStep('DETAILS');
      pushToast('Lengkapi Nama & No. HP', 'warning', 'Diperlukan sebelum melanjutkan Checkout.');
      return;
    }
    if (mode === 'online' && !finalLocation) {
      setCheckoutStep('DETAILS');
      pushToast('Isi lokasi / alamat terlebih dahulu', 'warning', 'Tentukan alamat antar atau catatan pickup.');
      return;
    }
    if (payMethod === 'DEPOSIT' && (!liveMember || liveMember.depositBalance < grandTotal)) {
      pushToast('Saldo Deposit tidak mencukupi', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const branchSnapshot = { ...outlet.meta };
      const isDeliveryOrder = mode === 'online' && fulfillment === 'DELIVERY';
      const chosen = isDeliveryOrder
        ? selectedRate || {
            courier_name: 'GoSend',
            courier_code: 'gojek',
            courier_service_name: 'Instant',
            courier_service_code: 'instant',
            duration: '1 – 2 jam',
            price: shippingFee,
            type: 'instant',
          }
        : undefined;

      const destPostalNum = customerPostal ? Number(customerPostal) : undefined;
      const initialDelivery = isDeliveryOrder && chosen
        ? {
            status: 'WAITING_DRIVER' as const,
            courier: `${chosen.courier_name} ${chosen.courier_service_name}`,
            courierCode: chosen.courier_code,
            courierServiceCode: chosen.courier_service_code,
            shippingFee,
            destinationLat: hasDestCoords ? parsedDestLat : undefined,
            destinationLng: hasDestCoords ? parsedDestLng : undefined,
            destinationPostalCode:
              destPostalNum && Number.isInteger(destPostalNum) ? destPostalNum : undefined,
            updatedAt: Date.now(),
          }
        : undefined;

      // 1) Create the Firebase/local order FIRST so we have the real order.id for Biteship metadata & webhooks
      let order = await placeOrder({
        channel: mode === 'kiosk' ? 'TABLE_QR' : 'ONLINE',
        fulfillmentType: fulfillment,
        tableNumber: mode === 'kiosk' ? tableNumber : undefined,
        customerName: finalName,
        customerPhone: finalPhone,
        customerEmail: finalEmail || undefined,
        customerLocation: finalLocation || undefined,
        memberId: liveMember?.id,
        items: cart,
        discounts: [],
        shippingFee,
        initialDelivery,
        paymentMethod: payMethod,
        amountPaid: grandTotal,
        sessionId: sessionIdRef.current,
        queueOfflineIfNeeded: false,
      });

      // 2) Book courier via Biteship using the REAL order.id so webhooks patch the exact RTDB node
      if (isDeliveryOrder && chosen && initialDelivery) {
        try {
          const booked = await bookBiteshipOrder({
            referenceId: order.id,
            outletId: outlet.meta.id,
            originContactName: outlet.meta.name,
            originContactPhone: outlet.meta.phone || '081100000000',
            originAddress: outlet.meta.address,
            originLat: outlet.meta.lat,
            originLng: outlet.meta.lng,
            originPostalCode: outlet.meta.postalCode ? Number(outlet.meta.postalCode) : undefined,
            destinationContactName: finalName,
            destinationContactPhone: finalPhone,
            destinationAddress: finalLocation,
            destinationLat: hasDestCoords ? parsedDestLat : undefined,
            destinationLng: hasDestCoords ? parsedDestLng : undefined,
            destinationPostalCode: initialDelivery.destinationPostalCode,
            courierCompany: chosen.courier_code,
            courierType: chosen.courier_service_code,
            items: cart.map((c) => ({
              name: c.shortName,
              value: c.originalPrice,
              quantity: c.qty,
              weight: 450,
            })),
          });
          const mergedDelivery = {
            ...initialDelivery,
            status: 'WAITING_DRIVER' as const,
            courier: booked.courier,
            biteshipOrderId: booked.biteshipOrderId,
            waybillId: booked.waybillId,
            trackingUrl: booked.trackingUrl,
            bookingMode: booked.mode,
            environment: booked.environment,
            bookingError: undefined,
            driverName: booked.driverName,
            driverPhone: booked.driverPhone,
            vehiclePlate: booked.vehiclePlate,
            updatedAt: Date.now(),
          };
          await updateOrderDelivery(order.id, mergedDelivery, outlet.meta.id);
          order = { ...order, delivery: mergedDelivery };
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Gagal booking kurir otomatis';
          const errDelivery = {
            ...initialDelivery,
            bookingError: msg,
            updatedAt: Date.now(),
          };
          await updateOrderDelivery(order.id, errDelivery, outlet.meta.id);
          order = { ...order, delivery: errDelivery };
          pushToast(
            'Pesanan tersimpan, booking kurir perlu dicoba ulang di POS',
            'warning',
            msg
          );
        }
      }

      setLastOrderBranch(branchSnapshot);
      setLastOrder(order);
      try {
        localStorage.setItem(
          trackerStorageKey,
          JSON.stringify({ order, branch: branchSnapshot })
        );
      } catch {}
      forceResetSession();
    } finally {
      setSubmitting(false);
    }
  };

  const liveTrackedOrder = lastOrder
    ? db.outlets[lastOrder.outletId]?.orders?.[lastOrder.id] || lastOrder
    : null;
  const activeReservationsCount = Object.values(outlet.reservations || {}).filter(
    (r) => r.sessionId === sessionIdRef.current
  ).length;

  // =========================================================================
  // STEP 1 (ONLINE MENU ONLY): BRANCH PICKER
  // =========================================================================
  if (mode === 'online' && !branchSelected) {
    const q = branchSearch.trim().toLowerCase();
    const branches = Object.values(db.outlets).filter(
      (o) =>
        !q ||
        o.meta.name.toLowerCase().includes(q) ||
        o.meta.address.toLowerCase().includes(q) ||
        (o.meta.city || '').toLowerCase().includes(q) ||
        (o.meta.district || '').toLowerCase().includes(q)
    );

    return (
      <div className="min-h-screen bg-brand-canvas pb-16">
        <div className="tricolor-stripe" />
        <header className="sticky top-0 z-30 border-b border-brand-border bg-brand-surface/95 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <BrandMark size="sm" />
              <div>
                <h1 className="text-sm font-extrabold leading-tight text-brand-ink">
                  {brand.config.themeConfig.brandName}
                </h1>
                <p className="text-[11px] font-semibold text-brand-primary">
                  Online Order · Pilih Cabang
                </p>
              </div>
            </div>
            <Link
              to="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-border bg-brand-canvas text-brand-muted hover:text-brand-ink"
              aria-label="Home"
            >
              <Home className="h-4 w-4" />
            </Link>
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-4 py-6 sm:py-10 space-y-6">
          {/* Persisted Active Delivery Tracker even on Branch Picker after refresh */}
          {liveTrackedOrder && (
            <CustomerOrderTracker
              order={liveTrackedOrder}
              branch={lastOrderBranch}
              onDismiss={clearTrackedOrder}
            />
          )}

          {/* Hero Header */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-primary via-brand-primary-dark to-[#003B2A] p-6 text-white shadow-pos sm:p-8">
            <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10" />
            <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-brand-accent" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold backdrop-blur-sm">
              <MapPin className="h-3.5 w-3.5 text-amber-300" /> Langkah 1 dari 2
            </span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-4xl">
              Mau pesan dari cabang mana?
            </h2>
            <p className="mt-2 max-w-xl text-xs leading-relaxed text-white/85 sm:text-sm">
              Pilih cabang terdekat agar stok menu, harga, dan estimasi pengiriman selalu akurat secara realtime.
            </p>

            {/* Search Branch */}
            <div className="relative mt-5 max-w-md">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
              <input
                value={branchSearch}
                onChange={(e) => setBranchSearch(e.target.value)}
                placeholder="Cari kota, area, atau nama cabang..."
                className="w-full rounded-2xl bg-white py-3 pl-10 pr-9 text-sm font-medium text-brand-ink shadow-lg outline-none placeholder:text-brand-muted/80"
              />
              {branchSearch && (
                <button
                  onClick={() => setBranchSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-muted"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Branch Cards */}
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {branches.map((o) => {
              const m = o.meta;
              const open = m.isOnlineOrderOpen;
              const mapLink =
                m.mapUrl || `https://maps.google.com/?q=${encodeURIComponent(`${m.address} ${m.city || ''}`)}`;

              return (
                <div
                  key={m.id}
                  className={`group flex flex-col justify-between rounded-3xl border bg-brand-surface p-5 shadow-soft transition ${
                    open
                      ? 'border-brand-border hover:-translate-y-0.5 hover:border-brand-primary hover:shadow-card'
                      : 'border-dashed border-brand-border opacity-70'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-primary-soft text-brand-primary transition group-hover:bg-brand-primary group-hover:text-white">
                          <Store className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-extrabold text-brand-ink sm:text-base">
                            {m.name}
                          </h3>
                          <p className="font-mono text-[11px] font-bold text-brand-muted">{m.code}</p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                          open ? 'bg-brand-primary text-white' : 'bg-brand-accent-soft text-brand-accent'
                        }`}
                      >
                        {open ? 'BUKA' : 'TUTUP'}
                      </span>
                    </div>

                    <div className="space-y-1.5 rounded-2xl bg-brand-canvas/80 p-3.5 text-xs">
                      <p className="flex items-start gap-2 font-semibold text-brand-ink leading-snug">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-accent" />
                        <span>
                          {m.address}
                          {(m.district || m.city) && (
                            <span className="block font-normal text-[11px] text-brand-muted">
                              {[m.district, m.city, m.postalCode].filter(Boolean).join(', ')}
                            </span>
                          )}
                        </span>
                      </p>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-brand-muted pt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-brand-primary" /> {m.openingHours}
                        </span>
                        {m.phone && (
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Phone className="h-3 w-3 text-brand-primary" /> {m.phone}
                          </span>
                        )}
                      </div>
                      <a
                        href={mapLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 pt-1 text-[11px] font-bold text-brand-primary hover:underline"
                      >
                        Lihat Peta Lokasi <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>

                  <button
                    disabled={!open}
                    onClick={() => {
                      forceResetSession();
                      setOutletId(m.id);
                      setBranchSelected(true);
                    }}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-primary py-3.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-brand-primary-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-brand-border disabled:text-brand-muted"
                  >
                    {open ? (
                      <>
                        Pilih Cabang &amp; Lihat Menu <ArrowRight className="h-4 w-4" />
                      </>
                    ) : (
                      'Sedang Tidak Menerima Pesanan Online'
                    )}
                  </button>
                </div>
              );
            })}
            {branches.length === 0 && (
              <div className="col-span-full rounded-2xl border border-brand-border bg-brand-surface p-8 text-center text-sm text-brand-muted">
                Tidak ada cabang yang cocok dengan pencarian &ldquo;{branchSearch}&rdquo;.
              </div>
            )}
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // STEP 2: FULL E-COMMERCE MENU STOREFRONT (/menu & /kiosk)
  // =========================================================================
  return (
    <div className="min-h-screen bg-brand-canvas pb-28">
      <div className="tricolor-stripe" />

      {/* Sticky Responsive Header */}
      <header className="sticky top-0 z-30 border-b border-brand-border bg-brand-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3">
          <div className="flex items-center gap-2 min-w-0">
            <BrandMark size="sm" />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold leading-tight text-brand-ink">
                {brand.config.themeConfig.brandName}
              </h1>
              <button
                onClick={() => mode === 'online' && setBranchSelected(false)}
                className={`flex items-center gap-1 text-[11px] font-bold text-brand-primary truncate ${
                  mode === 'online' ? 'hover:underline' : 'cursor-default'
                }`}
              >
                <Store className="h-3 w-3 shrink-0" />
                <span className="truncate">
                  {mode === 'kiosk'
                    ? `Kiosk ${tableNumber ? `#${tableNumber}` : ''} · ${outlet.meta.code}`
                    : `${outlet.meta.code} · Ganti Cabang`}
                </span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {hasActiveSession && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-1 font-mono text-[11px] font-extrabold ${
                  idleLeft <= 15 ? 'bg-brand-accent text-white animate-pulse' : 'bg-amber-100 text-amber-800'
                }`}
                title="Batas waktu keamanan sesi publik"
              >
                <Clock className="h-3 w-3" /> {idleLeft}s
              </span>
            )}

            {liveMember ? (
              <button
                onClick={() => forceResetSession('Member logout & keranjang dibersihkan')}
                className="inline-flex items-center gap-1 rounded-xl border border-brand-accent/30 bg-brand-accent-soft px-2.5 py-1.5 text-xs font-bold text-brand-accent"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{liveMember.code}</span>
              </button>
            ) : (
              <button
                onClick={() => setShowMemberModal(true)}
                className="inline-flex items-center gap-1 rounded-xl bg-brand-primary-soft px-2.5 py-1.5 text-xs font-bold text-brand-primary transition hover:bg-brand-primary hover:text-white"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Member</span>
              </button>
            )}

            <button
              onClick={() => {
                setCheckoutStep('CART');
                setCartOpen(true);
              }}
              className="relative hidden h-9 items-center gap-1.5 rounded-xl bg-brand-primary px-3 text-xs font-extrabold text-white shadow-sm hover:bg-brand-primary-hover sm:inline-flex"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>{formatRupiah(grandTotal)}</span>
              {cartCount > 0 && (
                <span className="ml-0.5 rounded-full bg-brand-accent px-1.5 py-0.5 font-mono text-[10px]">
                  {cartCount}
                </span>
              )}
            </button>

            <Link
              to="/"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-brand-border bg-brand-canvas text-brand-muted hover:text-brand-ink"
              aria-label="Home"
            >
              <Home className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-3 py-4 sm:px-6 space-y-4">
        {/* Post-Payment Order Confirmation & Live Driver Tracker */}
        {liveTrackedOrder && (
          <CustomerOrderTracker
            order={liveTrackedOrder}
            branch={lastOrderBranch}
            onDismiss={clearTrackedOrder}
          />
        )}

        {/* Promotional Hero Banner OR Member Loyalty Card */}
        {liveMember ? (
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-primary to-brand-primary-dark p-4 text-white shadow-pos sm:p-5">
            <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10" />
            <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-brand-accent" />
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold text-white/80">Kerabat Loyalty Member</p>
                <h2 className="text-base font-extrabold sm:text-lg">{liveMember.fullName}</h2>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-white/80 uppercase tracking-wider">Deposit Balance</p>
                <p className="font-mono text-lg font-extrabold text-amber-300">
                  {formatRupiah(liveMember.depositBalance)}
                </p>
              </div>
            </div>
            <div className="relative z-10 mt-3 grid gap-2 sm:grid-cols-2">
              <div className="rounded-2xl bg-white/15 px-3 py-2 text-xs backdrop-blur-sm">
                <div className="flex justify-between font-bold">
                  <span>À La Carte</span>
                  <span>{liveMember.alaCarteStamps}/20</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/25">
                  <div
                    className="h-full rounded-full bg-white transition-all"
                    style={{ width: `${Math.min(100, (liveMember.alaCarteStamps / 20) * 100)}%` }}
                  />
                </div>
              </div>
              <div className="rounded-2xl bg-white/15 px-3 py-2 text-xs backdrop-blur-sm">
                <div className="flex justify-between font-bold">
                  <span>Meal Package</span>
                  <span>{liveMember.mealPkgStamps}/10</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/25">
                  <div
                    className="h-full rounded-full bg-amber-300 transition-all"
                    style={{ width: `${Math.min(100, (liveMember.mealPkgStamps / 10) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative overflow-hidden rounded-3xl border border-brand-border bg-gradient-to-r from-brand-primary via-brand-primary-dark to-[#113126] p-5 text-white shadow-card sm:p-6">
            <div className="absolute -right-8 -bottom-10 h-44 w-44 rounded-full bg-brand-accent/30 blur-2xl" />
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-brand-accent" />
            <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                  <Award className="h-3 w-3" /> Loyalty Rewards
                </span>
                <h2 className="text-lg font-extrabold tracking-tight sm:text-2xl">
                  10 Paket = 1 Gratis · 20 Ayam = 1 Gratis
                </h2>
                <p className="text-xs text-white/80 max-w-lg">
                  {brand.config.themeConfig.tagline}. Login Member untuk kumpulkan stamp, pakai voucher Rp 0 &amp; bayar pakai Deposit.
                </p>
              </div>
              <button
                onClick={() => setShowMemberModal(true)}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-white px-4 py-2.5 text-xs font-extrabold text-brand-primary shadow-lg transition hover:bg-amber-50"
              >
                <QrCode className="h-4 w-4" /> Masuk Member
              </button>
            </div>
          </div>
        )}

        {/* Fulfillment & Branch Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand-border bg-brand-surface p-2.5 shadow-soft sm:p-3">
          {mode === 'online' ? (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-xl bg-brand-canvas p-0.5 text-xs font-bold">
                {(['DELIVERY', 'PICKUP'] as FulfillmentType[]).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFulfillment(f)}
                    className={`rounded-lg px-3 py-1.5 transition ${
                      fulfillment === f ? 'bg-white text-brand-primary shadow-sm' : 'text-brand-muted'
                    }`}
                  >
                    {f === 'PICKUP' ? 'Pickup' : 'Delivery'}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setBranchSelected(false)}
                className="inline-flex items-center gap-1 rounded-xl border border-brand-border px-2.5 py-1.5 text-[11px] font-bold text-brand-ink hover:border-brand-primary"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                {outlet.meta.name.replace(/^Outlet #\d+ — /, '')}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs font-bold">
              <div className="flex rounded-xl bg-brand-canvas p-0.5">
                {(['DINE_IN', 'TAKEAWAY'] as FulfillmentType[]).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFulfillment(f)}
                    className={`rounded-lg px-3 py-1.5 transition ${
                      fulfillment === f ? 'bg-white text-brand-primary shadow-sm' : 'text-brand-muted'
                    }`}
                  >
                    {f === 'DINE_IN' ? 'Dine-In' : 'Takeaway'}
                  </button>
                ))}
              </div>
              {fulfillment === 'DINE_IN' && (
                <label className="flex items-center gap-1 text-[11px] font-bold text-brand-muted">
                  Meja
                  <input
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    className="w-14 rounded-xl border border-brand-border bg-brand-canvas px-2 py-1.5 text-center font-mono text-xs font-bold text-brand-ink outline-none focus:border-brand-primary"
                  />
                </label>
              )}
            </div>
          )}

          {activeReservationsCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-primary-soft px-3 py-1 text-[11px] font-bold text-brand-primary">
              <Clock className="h-3 w-3" /> {activeReservationsCount} soft-reserved (4m)
            </span>
          )}
        </div>

        {/* Search, Filter & Sort Controls */}
        <div className="space-y-2.5">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari ayam goreng, paket hemat, sambal..."
                className="w-full rounded-2xl border border-brand-border bg-brand-surface py-2.5 pl-10 pr-9 text-xs font-medium shadow-soft outline-none focus:border-brand-primary sm:text-sm"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-muted"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <label className="flex shrink-0 items-center gap-1.5 rounded-2xl border border-brand-border bg-brand-surface px-3 text-xs font-bold text-brand-ink shadow-soft">
              <SlidersHorizontal className="h-3.5 w-3.5 text-brand-primary" />
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="bg-transparent outline-none"
                aria-label="Urutkan menu"
              >
                <option value="POPULAR">Populer</option>
                <option value="PRICE_ASC">Termurah</option>
                <option value="PRICE_DESC">Termahal</option>
              </select>
            </label>
          </div>

          {/* Categories & Quick Filter Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scroll-thin">
            <button
              onClick={() => {
                setSelectedCat('ALL');
                setQuickFilter('ALL');
              }}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-extrabold transition ${
                selectedCat === 'ALL' && quickFilter === 'ALL'
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'border border-brand-border bg-brand-surface text-brand-ink hover:border-brand-primary'
              }`}
            >
              Semua ({allActiveItems.length})
            </button>
            {categories.map((c) => {
              const count = allActiveItems.filter((i) => i.categoryId === c.id).length;
              const active = selectedCat === c.id && quickFilter === 'ALL';
              return (
                <button
                  key={c.id}
                  onClick={() => {
                    setSelectedCat(c.id);
                    setQuickFilter('ALL');
                  }}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                    active
                      ? 'bg-brand-primary text-white shadow-sm'
                      : 'border border-brand-border bg-brand-surface text-brand-ink hover:border-brand-primary'
                  }`}
                >
                  {c.name} <span className="opacity-65">({count})</span>
                </button>
              );
            })}
            <span className="h-5 w-px shrink-0 bg-brand-border" />
            <button
              onClick={() => setQuickFilter(quickFilter === 'SPICY' ? 'ALL' : 'SPICY')}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                quickFilter === 'SPICY'
                  ? 'bg-brand-accent text-white shadow-sm'
                  : 'border border-brand-border bg-brand-surface text-brand-accent'
              }`}
            >
              <Flame className="h-3.5 w-3.5" /> Pedas
            </button>
            <button
              onClick={() => setQuickFilter(quickFilter === 'FAVORITES' ? 'ALL' : 'FAVORITES')}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                quickFilter === 'FAVORITES'
                  ? 'bg-brand-accent text-white shadow-sm'
                  : 'border border-brand-border bg-brand-surface text-brand-ink'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${favorites.length ? 'fill-brand-accent text-brand-accent' : ''}`} />
              Favorit ({favorites.length})
            </button>
          </div>
        </div>

        {/* Modern Responsive E-Commerce Product Grid (2 cols phone, 3 tablet, 4 desktop) */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
          {menuList.map((item) => {
            const left = getItemLeft(item);
            const soldOut = left <= 0;
            const qtyInCart = getItemQtyInCart(item.id);
            const isFav = favorites.includes(item.id);

            return (
              <article
                key={item.id}
                onClick={() => setDetailItem(item)}
                className={`group flex cursor-pointer flex-col overflow-hidden rounded-2xl border bg-brand-surface shadow-soft transition duration-200 sm:rounded-3xl ${
                  soldOut
                    ? 'border-dashed border-brand-border opacity-70'
                    : qtyInCart > 0
                      ? 'border-brand-primary ring-1 ring-brand-primary/20 shadow-card'
                      : 'border-brand-border hover:-translate-y-0.5 hover:border-brand-primary hover:shadow-card'
                }`}
              >
                {/* Visual Top */}
                <div className="relative">
                  <MenuVisual item={item} aspect="card" soldOut={soldOut} />
                  <span
                    className={`absolute left-2 top-2 rounded-full px-2 py-0.5 font-mono text-[9px] font-extrabold shadow-sm sm:left-2.5 sm:top-2.5 sm:text-[10px] ${
                      soldOut
                        ? 'bg-brand-accent text-white'
                        : left <= 5
                          ? 'bg-amber-400 text-amber-950'
                          : 'bg-white/95 text-brand-primary'
                    }`}
                  >
                    {soldOut ? 'HABIS' : `${left} left`}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(item.id);
                    }}
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 shadow-sm transition hover:scale-110 sm:right-2.5 sm:top-2.5 sm:h-8 sm:w-8"
                    aria-label="Simpan favorit"
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        isFav ? 'fill-brand-accent text-brand-accent' : 'text-brand-muted'
                      }`}
                    />
                  </button>
                  {item.badge && !soldOut && (
                    <span className="absolute bottom-2 left-2 rounded-full bg-brand-accent px-2 py-0.5 text-[9px] font-extrabold uppercase text-white shadow sm:left-2.5 sm:text-[10px]">
                      {item.badge}
                    </span>
                  )}
                </div>

                {/* Content */}
                <div className="flex flex-1 flex-col justify-between p-3 sm:p-3.5">
                  <div>
                    <h3 className="line-clamp-2 text-xs font-extrabold leading-snug text-brand-ink sm:text-sm">
                      {item.shortName}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-brand-muted sm:text-[11px]">
                      {item.description}
                    </p>
                  </div>

                  {/* Price + Inline Quick Stepper */}
                  <div className="mt-3 flex items-center justify-between gap-1.5 border-t border-brand-border/60 pt-2.5">
                    <div className="min-w-0">
                      <span className="block font-mono text-xs font-extrabold text-brand-primary-dark sm:text-sm">
                        {formatRupiah(item.basePrice)}
                      </span>
                      {item.modifiers && item.modifiers.length > 1 && (
                        <span className="text-[9px] font-semibold text-brand-muted">
                          Pilih varian
                        </span>
                      )}
                    </div>

                    {qtyInCart > 0 ? (
                      <div
                        className="flex items-center gap-1 rounded-xl bg-brand-primary p-0.5 text-white shadow-sm"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={(e) => handleCardQuickMinus(e, item)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/20"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[18px] text-center font-mono text-xs font-extrabold">
                          {qtyInCart}
                        </span>
                        <button
                          type="button"
                          disabled={soldOut}
                          onClick={(e) => handleCardQuickPlus(e, item)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/20 disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={soldOut}
                        onClick={(e) => handleCardQuickPlus(e, item)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-primary text-white shadow-sm transition hover:bg-brand-primary-hover active:scale-95 disabled:cursor-not-allowed disabled:bg-brand-border sm:h-9 sm:w-auto sm:gap-1 sm:px-3"
                        aria-label={`Tambah ${item.shortName}`}
                      >
                        <Plus className="h-4 w-4" />
                        <span className="hidden text-xs font-extrabold sm:inline">Add</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {menuList.length === 0 && (
          <div className="rounded-3xl border border-brand-border bg-brand-surface p-10 text-center">
            <p className="text-sm font-extrabold text-brand-ink">Menu tidak ditemukan</p>
            <p className="mt-1 text-xs text-brand-muted">Coba ubah filter atau kata kunci pencarian Anda.</p>
            <button
              onClick={() => {
                setSearch('');
                setSelectedCat('ALL');
                setQuickFilter('ALL');
              }}
              className="mt-4 rounded-xl bg-brand-primary px-4 py-2 text-xs font-bold text-white"
            >
              Reset Filter
            </button>
          </div>
        )}
      </main>

      {/* Mobile-First Floating Cart Bar */}
      {cartCount > 0 && !cartOpen && (
        <div className="fixed bottom-3 left-3 right-3 z-30 mx-auto max-w-6xl sm:bottom-5">
          <button
            onClick={() => {
              setCheckoutStep('CART');
              setCartOpen(true);
            }}
            className="flex w-full items-center justify-between rounded-2xl bg-brand-primary px-4 py-3.5 text-white shadow-pos transition hover:bg-brand-primary-hover active:scale-[0.99] sm:px-6"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20 font-mono text-sm font-extrabold">
                {cartCount}
              </span>
              <div className="text-left">
                <p className="text-xs font-extrabold leading-tight sm:text-sm">Lihat Keranjang</p>
                <p className="text-[10px] text-white/80">{outlet.meta.name.replace(/^Outlet #\d+ — /, '')}</p>
              </div>
            </div>
            <span className="flex items-center gap-1.5 font-mono text-sm font-extrabold sm:text-base">
              {formatRupiah(grandTotal)} <ArrowRight className="h-4 w-4" />
            </span>
          </button>
        </div>
      )}

      {/* Interactive Product Detail Modal / Mobile Bottom Sheet */}
      <ProductDetailModal
        item={detailItem}
        stockLeft={detailItem ? getItemLeft(detailItem) : 0}
        isFavorite={detailItem ? favorites.includes(detailItem.id) : false}
        onToggleFavorite={toggleFavorite}
        onClose={() => setDetailItem(null)}
        onConfirmAdd={(item, opts) => addItemWithOptions(item, opts)}
      />

      {/* Two-Step Checkout Drawer (Mobile Bottom Sheet / Desktop Modal) */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setCartOpen(false)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-brand-surface shadow-2xl sm:rounded-3xl border border-brand-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tricolor-stripe shrink-0" />

            {/* Drawer Header + Stepper */}
            <div className="shrink-0 border-b border-brand-border px-4 py-3 sm:px-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5 text-brand-primary" />
                  <h2 className="text-base font-extrabold text-brand-ink">
                    {checkoutStep === 'CART' ? `Keranjang (${cartCount})` : 'Data & Pembayaran'}
                  </h2>
                </div>
                <button
                  onClick={() => setCartOpen(false)}
                  className="rounded-lg p-1.5 text-brand-muted hover:bg-brand-canvas"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-1.5 rounded-xl bg-brand-canvas p-1 text-xs font-bold">
                <button
                  onClick={() => setCheckoutStep('CART')}
                  className={`rounded-lg py-1.5 transition ${
                    checkoutStep === 'CART' ? 'bg-white text-brand-primary shadow-sm' : 'text-brand-muted'
                  }`}
                >
                  1. Pesanan
                </button>
                <button
                  disabled={cart.length === 0}
                  onClick={() => setCheckoutStep('DETAILS')}
                  className={`rounded-lg py-1.5 transition disabled:opacity-40 ${
                    checkoutStep === 'DETAILS' ? 'bg-white text-brand-primary shadow-sm' : 'text-brand-muted'
                  }`}
                >
                  2. Data &amp; Bayar
                </button>
              </div>
            </div>

            {/* Drawer Scroll Body */}
            <div className="scroll-thin flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {checkoutStep === 'CART' ? (
                <>
                  {cart.length === 0 ? (
                    <div className="py-12 text-center text-brand-muted">
                      <ShoppingBag className="mx-auto h-10 w-10 opacity-30" />
                      <p className="mt-2 text-sm font-bold text-brand-ink">Keranjang masih kosong</p>
                      <p className="text-xs">Yuk pilih menu favoritmu!</p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {cart.map((line) => {
                        const menuRef = brand.menuItems[line.menuItemId];
                        return (
                          <div
                            key={line.lineId}
                            className={`flex items-start gap-3 rounded-2xl border p-2.5 ${
                              line.isReward
                                ? 'border-brand-accent/40 bg-brand-accent-soft/40'
                                : 'border-brand-border bg-white'
                            }`}
                          >
                            {menuRef && <MenuVisual item={menuRef} aspect="thumb" />}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-extrabold text-brand-ink">
                                    {line.shortName}
                                    {line.isReward && (
                                      <span className="ml-1.5 rounded bg-brand-accent px-1.5 py-0.5 text-[9px] text-white">
                                        REWARD
                                      </span>
                                    )}
                                  </p>
                                  {line.modifierName && (
                                    <p className="text-[10px] font-medium text-brand-muted">
                                      {line.modifierName}
                                    </p>
                                  )}
                                  {line.notes && (
                                    <p className="mt-0.5 text-[10px] italic text-brand-primary">
                                      “{line.notes}”
                                    </p>
                                  )}
                                </div>
                                <button
                                  onClick={() => setCart((p) => p.filter((x) => x.lineId !== line.lineId))}
                                  className="text-brand-muted hover:text-brand-accent p-0.5"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>

                              <div className="mt-2 flex items-center justify-between">
                                <span className="font-mono text-xs font-extrabold text-brand-primary-dark">
                                  {line.isReward
                                    ? 'Rp 0'
                                    : formatRupiah((line.unitPrice + line.modifierPrice) * line.qty)}
                                </span>
                                <div className="flex items-center gap-1 rounded-xl border border-brand-border bg-brand-canvas p-0.5">
                                  <button
                                    onClick={() => updateLineQty(line.lineId, -1)}
                                    className="flex h-6 w-6 items-center justify-center rounded-lg bg-white text-brand-ink"
                                  >
                                    <Minus className="h-3 w-3" />
                                  </button>
                                  <span className="w-5 text-center font-mono text-xs font-bold">
                                    {line.qty}
                                  </span>
                                  <button
                                    disabled={line.isReward}
                                    onClick={() => updateLineQty(line.lineId, 1)}
                                    className="flex h-6 w-6 items-center justify-center rounded-lg bg-white text-brand-ink disabled:opacity-40"
                                  >
                                    <Plus className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* In-cart Voucher Redemption */}
                  {liveMember && liveMember.vouchers.filter((v) => !v.isRedeemed).length > 0 && (
                    <div className="rounded-2xl border border-brand-accent/30 bg-brand-accent-soft/50 p-3">
                      <p className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-brand-accent">
                        <Gift className="h-4 w-4" /> Gunakan Voucher Gratis (Rp 0)
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {liveMember.vouchers
                          .filter((v) => !v.isRedeemed)
                          .map((v) => (
                            <button
                              key={v.id}
                              onClick={() => handleRedeemVoucherInCart(v.id)}
                              className="rounded-xl bg-brand-accent px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-accent-hover"
                            >
                              Redeem {v.title}
                            </button>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Upsells Carousel */}
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-brand-ink">
                      <Sparkles className="h-3.5 w-3.5 text-amber-500" /> Tambahan Favorit
                    </p>
                    <div className="flex gap-2 overflow-x-auto pb-1 scroll-thin">
                      {upsellItems.map((u) => (
                        <button
                          key={u.id}
                          onClick={() => addItemWithOptions(u, { qty: 1 })}
                          className="flex shrink-0 items-center gap-2 rounded-2xl border border-brand-border bg-white px-2.5 py-2 text-left transition hover:border-brand-primary"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-brand-ink">{u.shortName}</p>
                            <p className="font-mono text-[11px] font-bold text-brand-primary">
                              +{formatRupiah(u.basePrice)}
                            </p>
                          </div>
                          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-brand-primary-soft text-brand-primary">
                            <Plus className="h-3.5 w-3.5" />
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Full Branch Info Card */}
                  <div className="rounded-2xl border border-brand-primary/30 bg-brand-primary-soft/45 p-3.5 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 font-extrabold text-brand-primary">
                        <Store className="h-3.5 w-3.5" /> {outlet.meta.name}
                      </p>
                      <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-brand-primary">
                        {outlet.meta.code}
                      </span>
                    </div>
                    <p className="flex items-start gap-1.5 text-[11px] text-brand-ink">
                      <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-brand-accent" />
                      <span>
                        {outlet.meta.address}
                        {(outlet.meta.district || outlet.meta.city) &&
                          ` — ${[outlet.meta.district, outlet.meta.city, outlet.meta.postalCode].filter(Boolean).join(', ')}`}
                      </span>
                    </p>
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-brand-muted">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-brand-primary" /> {outlet.meta.openingHours}
                      </span>
                      {outlet.meta.phone && (
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Phone className="h-3 w-3 text-brand-primary" /> {outlet.meta.phone}
                        </span>
                      )}
                      {outlet.meta.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3 w-3 text-brand-primary" /> {outlet.meta.email}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* User Data Form */}
                  <div className="rounded-2xl border border-brand-border bg-brand-canvas/45 p-3.5 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <p className="flex items-center gap-1.5 font-extrabold text-brand-ink">
                        <User className="h-3.5 w-3.5 text-brand-primary" /> Data Pemesan
                      </p>
                      {liveMember ? (
                        <span className="rounded-full bg-brand-primary-soft px-2 py-0.5 text-[10px] font-bold text-brand-primary">
                          Auto-filled ({liveMember.code})
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowMemberModal(true)}
                          className="text-[11px] font-bold text-brand-primary hover:underline"
                        >
                          Isi otomatis via Member?
                        </button>
                      )}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Nama Lengkap *"
                        className="w-full rounded-xl border border-brand-border bg-white px-3 py-2.5 outline-none focus:border-brand-primary"
                      />
                      <input
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="No. HP / WhatsApp *"
                        className="w-full rounded-xl border border-brand-border bg-white px-3 py-2.5 font-mono outline-none focus:border-brand-primary"
                      />
                    </div>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="Email (untuk bukti transaksi)"
                      className="w-full rounded-xl border border-brand-border bg-white px-3 py-2.5 outline-none focus:border-brand-primary"
                    />
                    {mode === 'online' && (
                      <>
                        <textarea
                          required
                          rows={2}
                          value={customerLocation}
                          onChange={(e) => setCustomerLocation(e.target.value)}
                          placeholder={
                            fulfillment === 'DELIVERY'
                              ? 'Alamat / Lokasi Pengiriman lengkap *'
                              : 'Lokasi Anda / Catatan Pickup *'
                          }
                          className="w-full rounded-xl border border-brand-border bg-white px-3 py-2.5 outline-none focus:border-brand-primary"
                        />
                        {fulfillment === 'DELIVERY' && (
                          <div className="space-y-2.5 rounded-xl border border-brand-primary/25 bg-white p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-extrabold text-brand-primary">
                                Kurir Instant (Biteship · GoSend)
                              </span>
                              <button
                                type="button"
                                disabled={ratesLoading}
                                onClick={handleLoadRates}
                                className="rounded-lg bg-brand-primary px-2.5 py-1 text-[10px] font-bold text-white hover:bg-brand-primary-hover disabled:opacity-50"
                              >
                                {ratesLoading ? 'Mengecek...' : 'Cek Ongkir'}
                              </button>
                            </div>

                            <div className="space-y-1.5 rounded-lg border border-brand-border/80 bg-brand-canvas/50 p-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`text-[10px] font-bold ${
                                    hasDestCoords ? 'text-brand-primary' : 'text-amber-700'
                                  }`}
                                >
                                  {hasDestCoords
                                    ? `✓ Pin tujuan siap (${parsedDestLat!.toFixed(4)}, ${parsedDestLng!.toFixed(4)})`
                                    : 'Pin koordinat wajib untuk GoSend / GrabExpress'}
                                </span>
                                <button
                                  type="button"
                                  disabled={gpsLoading}
                                  onClick={handleUseGps}
                                  className="shrink-0 rounded-md border border-brand-primary bg-white px-2 py-0.5 text-[10px] font-bold text-brand-primary hover:bg-brand-primary-soft disabled:opacity-50"
                                >
                                  {gpsLoading ? 'GPS...' : 'Pakai GPS'}
                                </button>
                              </div>
                              <input
                                value={customerMapLink}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setCustomerMapLink(val);
                                  const parsed = parseCoordsFromMapUrl(val);
                                  if (parsed) {
                                    setCustomerLat(String(parsed.lat));
                                    setCustomerLng(String(parsed.lng));
                                  }
                                }}
                                placeholder="Atau tempel link Google Maps / lat, lng"
                                className="w-full rounded-lg border border-brand-border bg-white px-2.5 py-1.5 text-[11px] outline-none focus:border-brand-primary"
                              />
                              <div className="grid grid-cols-2 gap-1.5">
                                <input
                                  type="number"
                                  step="any"
                                  value={customerLat}
                                  onChange={(e) => setCustomerLat(e.target.value)}
                                  placeholder="Latitude (-6.26...)"
                                  className="rounded-lg border border-brand-border bg-white px-2 py-1 font-mono text-[10px] outline-none focus:border-brand-primary"
                                />
                                <input
                                  type="number"
                                  step="any"
                                  value={customerLng}
                                  onChange={(e) => setCustomerLng(e.target.value)}
                                  placeholder="Longitude (106.81...)"
                                  className="rounded-lg border border-brand-border bg-white px-2 py-1 font-mono text-[10px] outline-none focus:border-brand-primary"
                                />
                              </div>
                            </div>

                            <input
                              value={customerPostal}
                              onChange={(e) => setCustomerPostal(e.target.value.replace(/\D/g, '').slice(0, 5))}
                              placeholder="Kode pos tujuan (opsional, mis. 12730)"
                              className="w-full rounded-lg border border-brand-border bg-brand-canvas px-2.5 py-1.5 font-mono text-[11px] outline-none focus:border-brand-primary"
                            />
                            {rates.length > 0 && (
                              <div className="space-y-1.5">
                                {rates.map((r) => {
                                  const key = `${r.courier_code}_${r.courier_service_code}`;
                                  const active =
                                    selectedRate?.courier_code === r.courier_code &&
                                    selectedRate?.courier_service_code === r.courier_service_code;
                                  return (
                                    <button
                                      key={key}
                                      type="button"
                                      onClick={() => setSelectedRate(r)}
                                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-[11px] transition ${
                                        active
                                          ? 'border-brand-primary bg-brand-primary-soft font-bold text-brand-primary'
                                          : 'border-brand-border bg-brand-canvas/50 text-brand-ink'
                                      }`}
                                    >
                                      <span>
                                        {r.courier_name} {r.courier_service_name}{' '}
                                        <span className="text-[10px] text-brand-muted">({r.duration})</span>
                                      </span>
                                      <span className="font-mono font-extrabold">{formatRupiah(r.price)}</span>
                                    </button>
                                  );
                                })}
                                {ratesMode === 'mock' ? (
                                  <p className="text-[10px] text-amber-700">
                                    Preview tarif mock — isi <code className="font-mono">BITESHIP_API_KEY</code> di Vercel untuk tarif live.
                                  </p>
                                ) : (
                                  <p className="text-[10px] font-semibold text-brand-primary">
                                    Tarif Biteship {ratesEnv === 'sandbox' ? 'Sandbox (test key)' : 'Production (live)'}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Payment Method Cards */}
                  <div>
                    <p className="mb-2 text-xs font-extrabold text-brand-ink">Metode Pembayaran</p>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'QRIS', label: 'QRIS', Icon: QrCode },
                          { id: 'EWALLET', label: 'E-Wallet', Icon: Smartphone },
                          { id: 'DEPOSIT', label: 'Deposit', Icon: Wallet },
                        ] as const
                      ).map(({ id, label, Icon }) => {
                        const disabled =
                          id === 'DEPOSIT' && (!liveMember || liveMember.depositBalance < grandTotal);
                        const active = payMethod === id;
                        return (
                          <button
                            key={id}
                            disabled={disabled}
                            onClick={() => setPayMethod(id)}
                            className={`flex flex-col items-center gap-1 rounded-2xl border-2 py-3 text-xs font-bold transition ${
                              active
                                ? 'border-brand-primary bg-brand-primary text-white shadow-sm'
                                : disabled
                                  ? 'border-dashed border-brand-border text-brand-muted/50 cursor-not-allowed'
                                  : 'border-brand-border bg-white text-brand-ink hover:border-brand-primary/50'
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {/* Totals Summary */}
              {cart.length > 0 && (
                <div className="space-y-1 rounded-2xl border border-brand-border bg-brand-canvas/40 p-3.5 text-xs">
                  <div className="flex justify-between text-brand-muted">
                    <span>Subtotal</span>
                    <span className="font-mono">{formatRupiah(gross)}</span>
                  </div>
                  {rewardVal > 0 && (
                    <div className="flex justify-between font-bold text-brand-accent">
                      <span>Loyalty Reward</span>
                      <span className="font-mono">-{formatRupiah(rewardVal)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-brand-muted">
                    <span>PB1 ({Math.round(brand.config.taxRate * 100)}%)</span>
                    <span className="font-mono">{formatRupiah(tax)}</span>
                  </div>
                  {shippingFee > 0 && (
                    <div className="flex justify-between text-brand-primary font-semibold">
                      <span>Ongkir ({selectedRate?.courier_name} {selectedRate?.courier_service_name})</span>
                      <span className="font-mono">{formatRupiah(shippingFee)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-brand-border pt-2 text-base font-extrabold text-brand-ink">
                    <span>Total</span>
                    <span className="font-mono text-brand-primary-dark">{formatRupiah(grandTotal)}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Bottom Drawer Footer */}
            <div className="shrink-0 border-t border-brand-border bg-brand-surface px-4 py-3.5 sm:px-5">
              {checkoutStep === 'CART' ? (
                <div className="flex gap-2">
                  <button
                    onClick={() => forceResetSession('Pesanan dibatalkan')}
                    className="rounded-2xl border border-brand-border px-3.5 py-3 text-xs font-bold text-brand-accent hover:bg-brand-accent-soft"
                  >
                    Reset
                  </button>
                  <button
                    disabled={cart.length === 0}
                    onClick={() => setCheckoutStep('DETAILS')}
                    className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-brand-primary py-3.5 text-sm font-extrabold text-white shadow-pos transition hover:bg-brand-primary-hover disabled:opacity-40"
                  >
                    Lanjut Data &amp; Bayar <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button
                    onClick={() => setCheckoutStep('CART')}
                    className="rounded-2xl border border-brand-border px-4 py-3 text-xs font-bold text-brand-ink hover:bg-brand-canvas"
                  >
                    Kembali
                  </button>
                  <button
                    disabled={submitting || cart.length === 0}
                    onClick={handleCheckout}
                    className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-brand-primary py-3.5 text-sm font-extrabold text-white shadow-pos transition hover:bg-brand-primary-hover disabled:opacity-50"
                  >
                    <CreditCard className="h-4 w-4" />
                    {submitting ? 'Memproses...' : `Bayar ${formatRupiah(grandTotal)}`}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Member Login Modal */}
      {showMemberModal && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={() => setShowMemberModal(false)}
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-3xl bg-brand-surface shadow-2xl border border-brand-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tricolor-stripe" />
            <form onSubmit={handleLoginMember} className="p-5 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-brand-ink">Masuk Akun Member</h3>
                  <p className="text-xs text-brand-muted">
                    Isi data otomatis, kumpulkan stamp 20/10 &amp; pakai voucher
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMemberModal(false)}
                  className="p-1 text-brand-muted hover:text-brand-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <input
                type="text"
                value={memberInput}
                onChange={(e) => setMemberInput(e.target.value)}
                placeholder="Member ID / No. HP (KRB-0482)"
                className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-brand-primary focus:bg-white"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-brand-primary py-3 text-sm font-extrabold text-white hover:bg-brand-primary-hover"
              >
                Sambungkan Member
              </button>
              <p className="text-center text-[11px] text-brand-muted">
                Demo: <span className="font-mono font-bold">KRB-0482</span> (Budi) ·{' '}
                <span className="font-mono font-bold">KRB-0519</span> (Siti)
              </p>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
