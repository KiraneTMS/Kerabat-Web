import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, AlertTriangle, CheckCircle2, Flame } from 'lucide-react';
import { useEcosystem } from '../../context/EcosystemContext';
import { AdminPageHeader, StatCard } from './AdminShared';
import { formatRupiah } from '../../lib/format';
import type { AdminRoleKey } from '../../types/schema';

export const AdminDashboardSection: React.FC<{ adminRole: AdminRoleKey }> = ({ adminRole }) => {
  const { db, brand, outlet, toggleOutletOnlineOpen } = useEcosystem();
  const isOwner = adminRole !== 'OUTLET_MANAGER';

  const stats = useMemo(() => {
    const paid = Object.values(outlet.orders).filter((o) => o.paymentStatus === 'paid');
    const revenue = paid.reduce((a, o) => a + o.totals.grandTotal, 0);
    const cogs = paid.reduce((a, o) => a + o.totals.estimatedCogs, 0);
    const loyaltyExp = paid.reduce((a, o) => a + o.totals.loyaltyMarketingCogs, 0);
    const lowStock = Object.values(outlet.stock).filter((s) => s.onHandQty <= s.minAlertQty);
    const pendingPr = Object.values(outlet.purchasing.requests).filter((p) => p.status === 'PENDING').length;
    const depositLiability = Object.values(brand.members).reduce((a, m) => a + m.depositBalance, 0);
    const allOutletsRev = Object.values(db.outlets).reduce(
      (sum, o) =>
        sum +
        Object.values(o.orders)
          .filter((ord) => ord.paymentStatus === 'paid')
          .reduce((s, ord) => s + ord.totals.grandTotal, 0),
      0
    );

    const openTickets = Object.values(outlet.tickets);
    const now = Date.now();
    const slaRed = openTickets.filter((t) => (now - t.startedAt) / 60000 >= 6).length;
    const slaYellow = openTickets.filter((t) => {
      const m = (now - t.startedAt) / 60000;
      return m >= 3 && m < 6;
    }).length;
    const slaGreen = openTickets.length - slaRed - slaYellow;

    // Top selling items
    const itemMap: Record<string, { name: string; qty: number; rev: number }> = {};
    paid.forEach((o) => {
      o.items.forEach((it) => {
        if (!itemMap[it.menuItemId]) itemMap[it.menuItemId] = { name: it.shortName, qty: 0, rev: 0 };
        itemMap[it.menuItemId].qty += it.qty;
        if (!it.isReward) itemMap[it.menuItemId].rev += (it.unitPrice + it.modifierPrice) * it.qty;
      });
    });
    const topItems = Object.values(itemMap).sort((a, b) => b.qty - a.qty).slice(0, 4);

    return {
      revenue,
      cogs,
      loyaltyExp,
      lowStock,
      pendingPr,
      depositLiability,
      allOutletsRev,
      slaRed,
      slaYellow,
      slaGreen,
      openCount: openTickets.length,
      paidCount: paid.length,
      topItems,
    };
  }, [outlet, brand.members, db.outlets]);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Overview & Live SLA Health"
        subtitle={
          isOwner
            ? `Ringkasan multi-outlet ${brand.config.name} · Fokus aktif: ${outlet.meta.name}`
            : `Operasional harian cabang ${outlet.meta.name}`
        }
        tier="v1"
      />

      {/* Primary KPI Row */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={isOwner ? 'Revenue (All Outlets)' : `Revenue (${outlet.meta.code})`}
          value={formatRupiah(isOwner ? stats.allOutletsRev : stats.revenue)}
          hint={`${stats.paidCount} transaksi paid`}
          tone="primary"
        />
        <StatCard
          label="Estimated COGS (HPP)"
          value={formatRupiah(stats.cogs)}
          hint={`Loyalty HPP: ${formatRupiah(stats.loyaltyExp)}`}
        />
        <StatCard
          label="Pending PR & Low Stock"
          value={`${stats.pendingPr} PR · ${stats.lowStock.length} Item`}
          hint={stats.lowStock[0]?.name || 'Semua stok aman'}
          tone={stats.lowStock.length > 0 ? 'accent' : 'primary'}
        />
        <StatCard
          label="Unspent Deposit Liability"
          value={formatRupiah(stats.depositLiability)}
          hint={`${Object.keys(brand.members).length} member terdaftar`}
          tone="amber"
        />
      </div>

      {/* SLA Health + Quick Operations */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-brand-border bg-brand-surface p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-brand-ink">
              <Flame className="h-4 w-4 text-brand-accent" /> Live Kitchen SLA
            </h3>
            <Link to="/kitchen" className="text-[11px] font-bold text-brand-primary hover:underline">
              Open KDS →
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-emerald-50 p-3">
              <p className="font-mono text-2xl font-extrabold text-brand-primary">{stats.slaGreen}</p>
              <p className="text-[10px] font-bold text-emerald-800">0–3m Green</p>
            </div>
            <div className="rounded-xl bg-amber-50 p-3">
              <p className="font-mono text-2xl font-extrabold text-amber-700">{stats.slaYellow}</p>
              <p className="text-[10px] font-bold text-amber-800">3–6m Yellow</p>
            </div>
            <div className="rounded-xl bg-brand-accent-soft p-3">
              <p className="font-mono text-2xl font-extrabold text-brand-accent">{stats.slaRed}</p>
              <p className="text-[10px] font-bold text-brand-accent">6+m Urgent</p>
            </div>
          </div>
          <p className="mt-3 text-[11px] text-brand-muted">
            {stats.openCount === 0 ? (
              <span className="inline-flex items-center gap-1 text-brand-primary font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5" /> Semua tiket dapur bersih!
              </span>
            ) : (
              `${stats.openCount} tiket aktif sedang diproses di station produksi.`
            )}
          </p>
        </div>

        {/* Top Selling Items */}
        <div className="rounded-2xl border border-brand-border bg-brand-surface p-5 shadow-soft">
          <h3 className="text-sm font-extrabold text-brand-ink">Top Selling Items</h3>
          <div className="mt-3 space-y-2.5">
            {stats.topItems.map((it, idx) => (
              <div key={it.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-brand-canvas font-mono text-[10px] font-bold text-brand-muted">
                    {idx + 1}
                  </span>
                  <span className="truncate font-semibold text-brand-ink">{it.name}</span>
                </div>
                <span className="font-mono font-bold text-brand-primary shrink-0">
                  {it.qty}x · {formatRupiah(it.rev)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Branch Switches */}
        <div className="rounded-2xl border border-brand-border bg-brand-surface p-5 shadow-soft">
          <h3 className="text-sm font-extrabold text-brand-ink">Branch Online Status</h3>
          <div className="mt-3 space-y-2">
            {Object.values(db.outlets).map((o) => (
              <div
                key={o.meta.id}
                className="flex items-center justify-between rounded-xl bg-brand-canvas px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-brand-ink">{o.meta.code}</p>
                  <p className="truncate text-[10px] text-brand-muted">{o.meta.openingHours}</p>
                </div>
                <button
                  onClick={() => toggleOutletOnlineOpen(o.meta.id)}
                  className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                    o.meta.isOnlineOrderOpen
                      ? 'bg-brand-primary text-white'
                      : 'bg-brand-accent-soft text-brand-accent'
                  }`}
                >
                  {o.meta.isOnlineOrderOpen ? 'OPEN' : 'PAUSED'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Shortcuts tailored by Role */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { to: '/admin/purchasing/requests', title: 'Purchase Request', desc: 'Approve PR & antrean barang' },
          { to: '/admin/inventory/opname', title: 'Stock Opname', desc: 'Audit selisih fisik & sistem' },
          { to: '/admin/sales/shifts', title: 'X/Z Shift Closing', desc: 'Cek blind count & variance kas' },
          isOwner
            ? { to: '/admin/finance/pnl', title: 'Branch & Total P&L', desc: 'Margin, COGS & loyalty HPP' }
            : { to: '/admin/production/waste', title: 'Waste & Oil Logs', desc: 'Catat minyak & spoilage harian' },
        ].map((card) => (
          <Link
            key={card.to}
            to={card.to}
            className="group flex items-center justify-between rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-soft transition hover:border-brand-primary"
          >
            <div>
              <p className="text-xs font-extrabold text-brand-ink group-hover:text-brand-primary">
                {card.title}
              </p>
              <p className="text-[11px] text-brand-muted">{card.desc}</p>
            </div>
            <ArrowRight className="h-4 w-4 text-brand-muted group-hover:text-brand-primary" />
          </Link>
        ))}
      </div>

      {/* Low Stock Alert Strip */}
      {stats.lowStock.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand-accent/30 bg-brand-accent-soft/60 px-4 py-3 text-xs">
          <span className="flex items-center gap-2 font-bold text-brand-accent">
            <AlertTriangle className="h-4 w-4" />
            Stok kritis terdeteksi: {stats.lowStock.map((s) => `${s.name} (${s.onHandQty} ${s.unit})`).join(', ')}
          </span>
          <Link to="/admin/purchasing/requests" className="font-extrabold text-brand-accent underline">
            Buat PR sekarang →
          </Link>
        </div>
      )}
    </div>
  );
};
