import React, { useMemo, useState } from 'react';
import { Printer, CheckCircle2, AlertTriangle, Search } from 'lucide-react';
import { useEcosystem } from '../../context/EcosystemContext';
import { AdminPageHeader, StatCard } from './AdminShared';
import { formatRupiah, formatDateTime } from '../../lib/format';
import type { Order } from '../../types/schema';

export const AdminSalesSection: React.FC<{ sub: 'orders' | 'shifts' | 'reconciliation' }> = ({ sub }) => {
  const { outlet, outletId, mutateDb, pushToast } = useEcosystem();
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState('ALL');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const orders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return Object.values(outlet.orders)
      .filter((o) => channelFilter === 'ALL' || o.channel === channelFilter)
      .filter(
        (o) =>
          !q ||
          o.orderNumber.toLowerCase().includes(q) ||
          (o.customerName || '').toLowerCase().includes(q) ||
          (o.memberCode || '').toLowerCase().includes(q)
      )
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [outlet.orders, search, channelFilter]);

  const shifts = useMemo(
    () => Object.values(outlet.shifts).sort((a, b) => (b.closedAt || b.openedAt) - (a.closedAt || a.openedAt)),
    [outlet.shifts]
  );

  const settlements = useMemo(() => Object.values(outlet.settlements || {}), [outlet.settlements]);

  const markMatched = (id: string) => {
    mutateDb((draft) => {
      const s = draft.outlets[outletId]?.settlements?.[id];
      if (!s) return;
      s.status = 'MATCHED';
      s.settledAmount = s.expectedAmount - s.feeAmount;
      s.settledAt = Date.now();
    });
    pushToast('Payout ditandai MATCHED', 'success');
  };

  if (sub === 'shifts') {
    const closedZ = shifts.filter((s) => s.type === 'Z');
    const netVariance = closedZ.reduce((a, s) => a + (s.variance || 0), 0);
    return (
      <div className="space-y-5">
        <AdminPageHeader
          title="X/Z Closing Audits & Cash Variance"
          subtitle="Review hasil blind count kasir, Over/Short variance, dan pemisahan diskon vs loyalty reward."
          tier="v1"
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label="Total Shifts Recorded" value={String(shifts.length)} />
          <StatCard label="Z-Reports Closed" value={String(closedZ.length)} tone="primary" />
          <StatCard
            label="Cumulative Over/Short"
            value={formatRupiah(netVariance, true)}
            tone={netVariance < 0 ? 'accent' : 'primary'}
          />
        </div>
        <div className="overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
          <table className="w-full text-left text-xs">
            <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
              <tr>
                <th className="px-4 py-3">Tipe</th>
                <th className="px-4 py-3">Operator</th>
                <th className="px-4 py-3">Waktu Buka</th>
                <th className="px-4 py-3 text-right">Expected Cash</th>
                <th className="px-4 py-3 text-right">Counted Cash</th>
                <th className="px-4 py-3 text-right">Over / Short</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {shifts.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-mono font-extrabold text-brand-primary">{s.type}-Report</td>
                  <td className="px-4 py-3 font-semibold">{s.userName}</td>
                  <td className="px-4 py-3 text-brand-muted">{formatDateTime(s.openedAt)}</td>
                  <td className="px-4 py-3 text-right font-mono">{formatRupiah(s.expectedCash)}</td>
                  <td className="px-4 py-3 text-right font-mono">{s.countedCash !== undefined ? formatRupiah(s.countedCash) : '—'}</td>
                  <td className={`px-4 py-3 text-right font-mono font-bold ${(s.variance || 0) < 0 ? 'text-brand-accent' : 'text-brand-primary'}`}>
                    {s.variance !== undefined ? formatRupiah(s.variance, true) : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${s.closedAt ? 'bg-brand-primary-soft text-brand-primary' : 'bg-amber-100 text-amber-800'}`}>
                      {s.closedAt ? 'CLOSED' : 'OPEN'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (sub === 'reconciliation') {
    const totalExpected = settlements.reduce((a, s) => a + s.expectedAmount, 0);
    const totalFee = settlements.reduce((a, s) => a + s.feeAmount, 0);
    const discCount = settlements.filter((s) => s.status === 'DISCREPANCY').length;
    return (
      <div className="space-y-5">
        <AdminPageHeader
          title="QRIS, Bank & Delivery Payout Reconciliation"
          subtitle="Pencocokan pencairan dana dari QRIS, EDC, GoFood, GrabFood & ShopeeFood."
          tier="v1"
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label="Expected Settlement" value={formatRupiah(totalExpected)} tone="primary" />
          <StatCard label="MDR / Commission Fees" value={formatRupiah(totalFee)} tone="amber" />
          <StatCard
            label="Discrepancies"
            value={String(discCount)}
            tone={discCount > 0 ? 'accent' : 'primary'}
          />
        </div>
        <div className="overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
          <table className="w-full text-left text-xs">
            <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
              <tr>
                <th className="px-4 py-3">Batch Ref</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Periode</th>
                <th className="px-4 py-3 text-right">Expected</th>
                <th className="px-4 py-3 text-right">MDR / Fee</th>
                <th className="px-4 py-3 text-right">Settled</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {settlements.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-mono font-bold text-brand-ink">{s.refBatch}</td>
                  <td className="px-4 py-3 font-bold text-brand-primary">{s.channel}</td>
                  <td className="px-4 py-3 text-brand-muted">{s.periodLabel}</td>
                  <td className="px-4 py-3 text-right font-mono">{formatRupiah(s.expectedAmount)}</td>
                  <td className="px-4 py-3 text-right font-mono text-amber-700">-{formatRupiah(s.feeAmount)}</td>
                  <td className="px-4 py-3 text-right font-mono font-bold">{formatRupiah(s.settledAmount)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        s.status === 'MATCHED'
                          ? 'bg-brand-primary-soft text-brand-primary'
                          : s.status === 'DISCREPANCY'
                            ? 'bg-brand-accent-soft text-brand-accent'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {s.status === 'MATCHED' && <CheckCircle2 className="h-3 w-3" />}
                      {s.status === 'DISCREPANCY' && <AlertTriangle className="h-3 w-3" />}
                      {s.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {s.status !== 'MATCHED' && (
                      <button
                        onClick={() => markMatched(s.id)}
                        className="rounded-lg bg-brand-primary px-2.5 py-1 text-[10px] font-bold text-white hover:bg-brand-primary-hover"
                      >
                        Match Payout
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Cross-Channel Orders & Receipts"
        subtitle="Audit log seluruh transaksi POS, Table QR, Kiosk, Online Menu & Aggregator."
        tier="v1"
      />
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari order #, nama, member ID..."
            className="w-full rounded-xl border border-brand-border bg-brand-surface py-2 pl-9 pr-3 text-xs outline-none focus:border-brand-primary"
          />
        </div>
        <select
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value)}
          className="rounded-xl border border-brand-border bg-brand-surface px-3 py-2 text-xs font-bold"
        >
          <option value="ALL">Semua Channel</option>
          <option value="POS">POS</option>
          <option value="TABLE_QR">TABLE_QR</option>
          <option value="KIOSK">KIOSK</option>
          <option value="ONLINE">ONLINE</option>
          <option value="GOFOOD">GOFOOD</option>
          <option value="GRABFOOD">GRABFOOD</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
        <table className="w-full text-left text-xs">
          <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Waktu</th>
              <th className="px-4 py-3">Channel</th>
              <th className="px-4 py-3">Pelanggan</th>
              <th className="px-4 py-3">Bayar</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Struk</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-brand-canvas/40">
                <td className="px-4 py-3 font-mono font-bold text-brand-ink">{o.orderNumber}</td>
                <td className="px-4 py-3 text-brand-muted">{formatDateTime(o.createdAt)}</td>
                <td className="px-4 py-3 font-bold text-brand-primary">{o.channel}</td>
                <td className="px-4 py-3">{o.customerName || '—'}</td>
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
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => setSelectedOrder(o)}
                    className="inline-flex items-center gap-1 rounded-lg border border-brand-border px-2.5 py-1 font-bold hover:bg-brand-canvas"
                  >
                    <Printer className="h-3 w-3" /> Detail
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-brand-surface p-5 shadow-2xl border border-brand-border font-mono text-xs space-y-2">
            <div className="text-center border-b border-dashed border-brand-border pb-2">
              <p className="font-bold text-sm">{outlet.meta.name}</p>
              <p className="text-[10px] text-brand-muted">{outlet.meta.address}</p>
              <p className="text-[11px] text-brand-muted">{selectedOrder.orderNumber} · #{selectedOrder.queueNumber}</p>
            </div>
            <div className="border-b border-dashed border-brand-border pb-2 text-[11px] font-sans space-y-0.5">
              <p><strong>Pemesan:</strong> {selectedOrder.customerName || '—'}</p>
              {selectedOrder.customerPhone && <p><strong>HP:</strong> {selectedOrder.customerPhone}</p>}
              {selectedOrder.customerEmail && <p><strong>Email:</strong> {selectedOrder.customerEmail}</p>}
              {selectedOrder.customerLocation && <p><strong>Lokasi:</strong> {selectedOrder.customerLocation}</p>}
            </div>
            {selectedOrder.items.map((it) => (
              <div key={it.lineId} className="flex justify-between">
                <span>{it.qty}x {it.shortName}{it.isReward ? ' [REWARD]' : ''}</span>
                <span>{it.isReward ? 'Rp 0' : formatRupiah((it.unitPrice + it.modifierPrice) * it.qty)}</span>
              </div>
            ))}
            <div className="border-t border-dashed border-brand-border pt-2 flex justify-between font-bold text-sm">
              <span>TOTAL</span>
              <span>{formatRupiah(selectedOrder.totals.grandTotal)}</span>
            </div>
            <button
              onClick={() => setSelectedOrder(null)}
              className="mt-2 w-full rounded-xl bg-brand-primary py-2 font-sans text-xs font-bold text-white"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
