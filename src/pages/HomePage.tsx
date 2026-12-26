import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag,
  Smartphone,
  MonitorSmartphone,
  ChefHat,
  LayoutDashboard,
  Award,
  ArrowRight,
  Radio,
  Layers,
  Store,
  RefreshCw,
  WifiOff,
  CheckCircle2,
} from 'lucide-react';
import { useEcosystem } from '../context/EcosystemContext';
import { BrandMark } from '../components/BrandMark';
import { FirebaseStatusPill } from '../components/FirebaseStatusPill';
import { formatRupiah } from '../lib/format';

export const HomePage: React.FC = () => {
  const {
    db,
    brand,
    brandId,
    setBrandId,
    outlet,
    outletId,
    setOutletId,
    backendMode,
    pendingOfflineCount,
    isOnline,
    resetDemoData,
  } = useEcosystem();

  const orders = Object.values(outlet.orders || {}).filter((o) => o.paymentStatus === 'paid');
  const todaySales = orders.reduce((acc, o) => acc + o.totals.grandTotal, 0);
  const openTickets = Object.keys(outlet.tickets || {}).length;
  const lowStockCount = Object.values(outlet.stock || {}).filter(
    (s) => s.onHandQty <= s.minAlertQty
  ).length;
  const activeReservations = Object.keys(outlet.reservations || {}).length;

  const stations = [
    {
      path: '/pos',
      title: 'Cashier POS Terminal',
      subtitle: 'Slide-out drawer, live stock locks, Discount Popup + Manager PIN, X/Z closing & offline queue.',
      badge: 'Phase 1 Core',
      badgeTone: 'green',
      icon: ShoppingBag,
      enabled: brand.config.activeModules.pos,
    },
    {
      path: '/kitchen',
      title: 'Kitchen & CO Checklist',
      subtitle: 'High-contrast dark mode, SLA timers (0-3-6m), batch fryer/warmer alerts & bump lock.',
      badge: `${openTickets} Active Tickets`,
      badgeTone: openTickets > 0 ? 'red' : 'green',
      icon: ChefHat,
      enabled: brand.config.activeModules.kitchen,
    },
    {
      path: '/kiosk',
      title: 'Self-Service Kiosk / QR',
      subtitle: 'Locked to outlet + table QR, 3–5m soft stock reservations & 50s auto-logout countdown.',
      badge: 'Public Security',
      badgeTone: 'green',
      icon: MonitorSmartphone,
      enabled: brand.config.activeModules.kiosk,
    },
    {
      path: '/menu',
      title: 'Online Web Menu',
      subtitle: 'Outlet picker, pickup/delivery, live order tracker, upsells & Member Deposit checkout.',
      badge: 'Customer App',
      badgeTone: 'neutral',
      icon: Smartphone,
      enabled: brand.config.activeModules.webMenu,
    },
    {
      path: '/admin',
      title: 'Management Admin ERP',
      subtitle: 'RBAC, Purchasing Suite (PR/PO/Adv/Inv/Pay/Ret/Simple), BOM, Assets, Finance P&L & Audits.',
      badge: 'ERP Suite',
      badgeTone: 'neutral',
      icon: LayoutDashboard,
      enabled: brand.config.activeModules.admin,
    },
    {
      path: '/member',
      title: 'Customer Loyalty PWA',
      subtitle: 'Digital Member ID, scannable QR, 20/10 stamp trackers, voucher wallet & deposit balance.',
      badge: 'Mobile PWA',
      badgeTone: 'red',
      icon: Award,
      enabled: brand.config.activeModules.memberPwa,
    },
  ];

  return (
    <div className="min-h-screen bg-brand-canvas">
      <div className="tricolor-stripe" />

      {/* Top Navigation Header */}
      <header className="sticky top-0 z-30 border-b border-brand-border bg-brand-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <BrandMark size="md" />
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-brand-ink sm:text-lg">
                {brand.config.themeConfig.brandName}
              </h1>
              <p className="text-xs text-brand-muted">{brand.config.themeConfig.tagline}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Multi-brand switcher */}
            <label className="flex items-center gap-1.5 rounded-xl border border-brand-border bg-brand-canvas px-2.5 py-1.5 text-xs">
              <Layers className="h-3.5 w-3.5 text-brand-primary" />
              <select
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
                className="bg-transparent font-semibold text-brand-ink outline-none"
              >
                {Object.values(db.brands).map((b) => (
                  <option key={b.config.id} value={b.config.id}>
                    {b.config.name}
                  </option>
                ))}
              </select>
            </label>

            {/* Outlet switcher */}
            <label className="flex items-center gap-1.5 rounded-xl border border-brand-border bg-brand-canvas px-2.5 py-1.5 text-xs">
              <Store className="h-3.5 w-3.5 text-brand-accent" />
              <select
                value={outletId}
                onChange={(e) => setOutletId(e.target.value)}
                className="bg-transparent font-semibold text-brand-ink outline-none"
              >
                {Object.values(db.outlets).map((o) => (
                  <option key={o.meta.id} value={o.meta.id}>
                    {o.meta.code} — {o.meta.name.replace(/^Outlet #\d+ — /, '')}
                  </option>
                ))}
              </select>
            </label>

            <button
              onClick={resetDemoData}
              className="flex items-center gap-1.5 rounded-xl border border-brand-border bg-brand-surface px-3 py-1.5 text-xs font-semibold text-brand-muted transition hover:border-brand-accent hover:text-brand-accent"
              title="Reset local demo data to seed state"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reset Seed
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {/* Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-brand-border bg-brand-surface shadow-card">
          <div className="grid lg:grid-cols-12">
            <div className="p-6 sm:p-8 lg:col-span-8">
              <div className="flex flex-wrap items-center gap-2">
                <FirebaseStatusPill />
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-primary-soft px-3 py-1 text-xs font-bold text-brand-primary">
                  <Radio className="h-3.5 w-3.5 animate-pulse" />
                  Sub-500ms Cross-Station Sync
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                    isOnline
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-brand-accent-soft text-brand-accent'
                  }`}
                >
                  {isOnline ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <WifiOff className="h-3.5 w-3.5" />
                  )}
                  {isOnline ? 'Online' : 'Offline Mode'}
                  {pendingOfflineCount > 0 ? ` · ${pendingOfflineCount} queued` : ''}
                </span>
              </div>

              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-brand-ink sm:text-4xl">
                Unified F&amp;B Operations,{' '}
                <span className="text-brand-primary">Built to Scale</span>{' '}
                <span className="text-brand-accent">Multi-Brand.</span>
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-brand-muted sm:text-base">
                Every station — Cashier POS, Self-Service Kiosk / Table QR, Online Web Menu, Batch
                Fryer Kitchen Checklist, Admin ERP, and Customer Loyalty PWA — shares live inventory
                counts, atomic soft reservations, and `brandId` / `outletId` tenant isolation.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/pos"
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-3 text-sm font-bold text-white shadow-pos transition hover:bg-brand-primary-hover"
                >
                  <ShoppingBag className="h-4 w-4" />
                  Open Cashier POS
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/kitchen"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#121816] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1E2A26]"
                >
                  <ChefHat className="h-4 w-4 text-amber-400" />
                  Kitchen CO Checklist
                </Link>
                <Link
                  to="/member"
                  className="inline-flex items-center gap-2 rounded-xl border border-brand-accent/30 bg-brand-accent-soft px-4 py-3 text-sm font-bold text-brand-accent transition hover:bg-brand-accent hover:text-white"
                >
                  <Award className="h-4 w-4" />
                  Member PWA
                </Link>
              </div>
            </div>

            {/* Right Live Telemetry Strip */}
            <div className="flex flex-col justify-between bg-brand-primary p-6 text-white lg:col-span-4 relative overflow-hidden">
              <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10" />
              <div className="absolute bottom-0 left-0 right-0 h-2 bg-brand-accent" />
              <div className="relative z-10">
                <p className="text-xs font-bold uppercase tracking-wider text-white/75">
                  Live Branch Telemetry · {outlet.meta.code}
                </p>
                <p className="mt-2 text-3xl font-extrabold">{formatRupiah(todaySales)}</p>
                <p className="text-xs text-white/80">Paid sales synced across {orders.length} orders</p>
              </div>
              <div className="relative z-10 mt-6 grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-white/12 p-3 backdrop-blur-sm">
                  <p className="text-[11px] text-white/75">CO Tickets</p>
                  <p className="mt-0.5 text-xl font-extrabold">{openTickets}</p>
                </div>
                <div className="rounded-xl bg-white/12 p-3 backdrop-blur-sm">
                  <p className="text-[11px] text-white/75">Low Stock</p>
                  <p className="mt-0.5 text-xl font-extrabold text-amber-200">{lowStockCount}</p>
                </div>
                <div className="rounded-xl bg-white/12 p-3 backdrop-blur-sm">
                  <p className="text-[11px] text-white/75">Soft Hold</p>
                  <p className="mt-0.5 text-xl font-extrabold">{activeReservations}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Station Launch Grid */}
        <section className="mt-8">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-extrabold text-brand-ink">Operational Stations</h3>
            <span className="text-xs font-medium text-brand-muted">
              Brand schema: <code className="rounded bg-brand-surface px-1.5 py-0.5 font-mono border border-brand-border">/brands/{brandId}</code>
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {stations.map((st) => {
              const Icon = st.icon;
              const badgeCls =
                st.badgeTone === 'green'
                  ? 'bg-brand-primary-soft text-brand-primary'
                  : st.badgeTone === 'red'
                    ? 'bg-brand-accent-soft text-brand-accent'
                    : 'bg-brand-canvas text-brand-muted';
              return (
                <Link
                  key={st.path}
                  to={st.path}
                  className={`group relative flex flex-col justify-between rounded-2xl border border-brand-border bg-brand-surface p-5 shadow-soft transition hover:-translate-y-0.5 hover:border-brand-primary hover:shadow-card ${
                    !st.enabled ? 'opacity-60' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-primary-soft text-brand-primary transition group-hover:bg-brand-primary group-hover:text-white">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${badgeCls}`}>
                        {st.enabled ? st.badge : 'Module Off'}
                      </span>
                    </div>
                    <h4 className="mt-4 text-base font-extrabold text-brand-ink group-hover:text-brand-primary">
                      {st.title}
                    </h4>
                    <p className="mt-1.5 text-xs leading-relaxed text-brand-muted">{st.subtitle}</p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-brand-border/70 pt-3 text-xs font-bold">
                    <span className="font-mono text-brand-muted">{st.path}</span>
                    <span className="inline-flex items-center gap-1 text-brand-primary">
                      Launch <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Architecture Footer Note */}
        <section className="mt-8 grid gap-4 rounded-2xl border border-brand-border bg-brand-surface p-5 sm:grid-cols-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-primary">
              Demo Credentials (PIN)
            </p>
            <p className="mt-1 text-xs text-brand-muted">
              Superadmin: <span className="font-mono font-bold text-brand-ink">1111</span> · Manager:{' '}
              <span className="font-mono font-bold text-brand-ink">2222</span> · Cashier:{' '}
              <span className="font-mono font-bold text-brand-ink">3333</span>
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-accent">
              Loyalty Test Accounts
            </p>
            <p className="mt-1 text-xs text-brand-muted">
              Budi: <span className="font-mono font-bold text-brand-ink">KRB-0482</span> (18/20, 9/10, 2 vouchers) · Dimas:{' '}
              <span className="font-mono font-bold text-brand-ink">KRB-0604</span>
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-ink">
              Cross-Station Sync Tip
            </p>
            <p className="mt-1 text-xs text-brand-muted">
              Open <code className="font-mono font-semibold">/pos</code> and{' '}
              <code className="font-mono font-semibold">/kitchen</code> in two browser tabs to watch
              orders, stock locks &amp; checklists sync live!
            </p>
          </div>
        </section>
      </main>
    </div>
  );
};
