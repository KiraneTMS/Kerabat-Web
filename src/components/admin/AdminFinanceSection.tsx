import React, { useMemo } from 'react';
import { Download } from 'lucide-react';
import { useEcosystem } from '../../context/EcosystemContext';
import { AdminPageHeader, StatCard } from './AdminShared';
import { formatRupiah, formatDateTime } from '../../lib/format';

export const AdminFinanceSection: React.FC<{ sub: 'ledger' | 'ap-ar' | 'pnl' }> = ({ sub }) => {
  const { db, brand, outlet, pushToast } = useEcosystem();

  const metrics = useMemo(() => {
    const paid = Object.values(outlet.orders).filter((o) => o.paymentStatus === 'paid');
    const revenue = paid.reduce((a, o) => a + o.totals.grandTotal, 0);
    const cogs = paid.reduce((a, o) => a + o.totals.estimatedCogs, 0);
    const loyaltyExp = paid.reduce((a, o) => a + o.totals.loyaltyMarketingCogs, 0);
    const simpleExp = Object.values(outlet.purchasing.simple).reduce((a, p) => a + p.totalAmount, 0);
    const wasteCost = Object.values(outlet.wasteLogs || {}).reduce((a, w) => a + w.estimatedCost, 0);
    const depositLiability = Object.values(brand.members).reduce((a, m) => a + m.depositBalance, 0);
    const invoicesUnpaid = Object.values(outlet.purchasing.invoices)
      .filter((i) => i.status !== 'PAID')
      .reduce((a, i) => a + (i.totalAmount - (i.paidAmount || 0)), 0);
    const grossProfit = revenue - cogs;
    const netProfit = grossProfit - loyaltyExp - simpleExp - wasteCost;

    const byOutlet = Object.values(db.outlets).map((o) => {
      const oPaid = Object.values(o.orders).filter((ord) => ord.paymentStatus === 'paid');
      const rev = oPaid.reduce((a, ord) => a + ord.totals.grandTotal, 0);
      const oCogs = oPaid.reduce((a, ord) => a + ord.totals.estimatedCogs, 0);
      const oLoy = oPaid.reduce((a, ord) => a + ord.totals.loyaltyMarketingCogs, 0);
      return { id: o.meta.id, code: o.meta.code, name: o.meta.name, rev, oCogs, oLoy, net: rev - oCogs - oLoy };
    });

    return { revenue, cogs, loyaltyExp, simpleExp, wasteCost, depositLiability, invoicesUnpaid, grossProfit, netProfit, byOutlet };
  }, [outlet, brand.members, db.outlets]);

  const exportCsv = () => {
    const rows = [
      ['Date', 'Direction', 'Category', 'Amount', 'RefType', 'Description'],
      ...Object.values(outlet.finance).map((f) => [
        new Date(f.date).toISOString(),
        f.direction,
        f.category,
        String(f.amount),
        f.refType,
        `"${f.description.replace(/"/g, '""')}"`,
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kerabat-finance-${outlet.meta.code}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('CSV Finance diekspor', 'success');
  };

  if (sub === 'ap-ar') {
    const invoices = Object.values(outlet.purchasing.invoices);
    const pendingSettle = Object.values(outlet.settlements || {}).filter((s) => s.status !== 'MATCHED');
    const arPending = pendingSettle.reduce((a, s) => a + (s.expectedAmount - s.feeAmount - s.settledAmount), 0);

    return (
      <div className="space-y-5">
        <AdminPageHeader
          title="AP / AR & Aging Overview"
          subtitle="Hutang invoice supplier (AP) dan piutang payout delivery/QRIS (AR)."
          tier="v1"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <StatCard label="Accounts Payable (Supplier Invoices)" value={formatRupiah(metrics.invoicesUnpaid)} tone="accent" />
          <StatCard label="Accounts Receivable (Unsettled Payouts)" value={formatRupiah(arPending)} tone="primary" />
        </div>
        <div className="overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
          <table className="w-full text-left text-xs">
            <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
              <tr>
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3 text-right">Billed</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Remaining</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {invoices.map((i) => (
                <tr key={i.id}>
                  <td className="px-4 py-3 font-mono font-bold">{i.docNumber}</td>
                  <td className="px-4 py-3">{i.supplierName}</td>
                  <td className="px-4 py-3 text-right font-mono">{formatRupiah(i.totalAmount)}</td>
                  <td className="px-4 py-3 text-right font-mono text-brand-primary">{formatRupiah(i.paidAmount || 0)}</td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-brand-accent">
                    {formatRupiah(Math.max(0, i.totalAmount - (i.paidAmount || 0)))}
                  </td>
                  <td className="px-4 py-3 font-bold text-[10px]">{i.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (sub === 'pnl') {
    const totalAllRev = metrics.byOutlet.reduce((a, o) => a + o.rev, 0);
    const totalAllNet = metrics.byOutlet.reduce((a, o) => a + o.net, 0);
    return (
      <div className="space-y-5">
        <AdminPageHeader
          title="Branch & Consolidated P&L / HPP"
          subtitle="Laporan laba rugi cabang dan konsolidasi lintas outlet (khusus Owner / Super Admin)."
          tier="v1"
        />
        <div className="grid gap-3 sm:grid-cols-4">
          <StatCard label="Total Consolidated Revenue" value={formatRupiah(totalAllRev)} tone="primary" />
          <StatCard label="Branch COGS (HPP)" value={formatRupiah(metrics.cogs)} />
          <StatCard label="Loyalty Marketing HPP" value={formatRupiah(metrics.loyaltyExp)} tone="accent" />
          <StatCard label="Consolidated Net (Pre-OpEx)" value={formatRupiah(totalAllNet)} tone="primary" />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-brand-border bg-brand-surface p-5 shadow-soft">
            <h3 className="text-sm font-extrabold text-brand-ink">P&amp;L Breakdown — {outlet.meta.code}</h3>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between"><span>Revenue (Paid)</span><span className="font-mono font-bold text-brand-primary">{formatRupiah(metrics.revenue)}</span></div>
              <div className="flex justify-between"><span>COGS (BOM/HPP)</span><span className="font-mono">-{formatRupiah(metrics.cogs)}</span></div>
              <div className="flex justify-between border-t border-brand-border pt-1.5 font-bold"><span>Gross Profit</span><span className="font-mono">{formatRupiah(metrics.grossProfit)}</span></div>
              <div className="flex justify-between text-brand-accent"><span>Rp 0 Loyalty Item HPP</span><span className="font-mono">-{formatRupiah(metrics.loyaltyExp)}</span></div>
              <div className="flex justify-between text-amber-700"><span>Simple Purchases (Cash)</span><span className="font-mono">-{formatRupiah(metrics.simpleExp)}</span></div>
              <div className="flex justify-between text-brand-accent"><span>Waste &amp; Oil Discard</span><span className="font-mono">-{formatRupiah(metrics.wasteCost)}</span></div>
              <div className="flex justify-between border-t border-brand-border pt-1.5 text-sm font-extrabold text-brand-primary-dark">
                <span>Est. Operating Profit</span>
                <span className="font-mono">{formatRupiah(metrics.netProfit)}</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-brand-border bg-brand-surface p-5 shadow-soft">
            <h3 className="text-sm font-extrabold text-brand-ink">Per-Outlet Comparison</h3>
            <div className="mt-3 space-y-2.5 text-xs">
              {metrics.byOutlet.map((o) => (
                <div key={o.id} className="rounded-xl bg-brand-canvas p-3">
                  <div className="flex justify-between font-bold">
                    <span>{o.code} — {o.name.replace(/^Outlet #\d+ — /, '')}</span>
                    <span className="font-mono text-brand-primary">{formatRupiah(o.rev)}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-brand-muted">
                    COGS: {formatRupiah(o.oCogs)} · Loyalty HPP: {formatRupiah(o.oLoy)} · Net: <strong className="text-brand-ink">{formatRupiah(o.net)}</strong>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Cash Flow & Expense Ledger"
        subtitle={`Buku besar arus kas masuk/keluar · Liabilitas deposit belum terpakai: ${formatRupiah(metrics.depositLiability)}`}
        tier="v1"
        actions={
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-xs font-bold text-white hover:bg-brand-primary-hover"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        }
      />
      <div className="overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
        <table className="w-full text-left text-xs">
          <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
            <tr>
              <th className="px-4 py-3">Tanggal</th>
              <th className="px-4 py-3">Kategori</th>
              <th className="px-4 py-3">Deskripsi</th>
              <th className="px-4 py-3 text-right">Arus</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {Object.values(outlet.finance)
              .sort((a, b) => b.date - a.date)
              .map((f) => (
                <tr key={f.id}>
                  <td className="px-4 py-3 text-brand-muted">{formatDateTime(f.date)}</td>
                  <td className="px-4 py-3 font-mono text-[10px] font-bold">{f.category}</td>
                  <td className="px-4 py-3">{f.description}</td>
                  <td className={`px-4 py-3 text-right font-mono font-extrabold ${f.direction === 'IN' ? 'text-brand-primary' : 'text-brand-accent'}`}>
                    {f.direction === 'IN' ? '+' : '-'}{formatRupiah(f.amount)}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
