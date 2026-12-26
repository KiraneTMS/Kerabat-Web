import React from 'react';
import { AlertTriangle, Gift } from 'lucide-react';
import { useEcosystem } from '../../context/EcosystemContext';
import { AdminPageHeader, StatCard } from './AdminShared';
import { formatRupiah, formatDateTime } from '../../lib/format';

export const AdminLoyaltySection: React.FC<{ sub: 'members' | 'deposits' }> = ({ sub }) => {
  const { brand, outlet } = useEcosystem();
  const members = Object.values(brand.members);
  const limit = brand.config.loyaltyConfig.dailyScanLimit;
  const alaT = brand.config.loyaltyConfig.alaCarteThreshold;
  const pkgT = brand.config.loyaltyConfig.mealPkgThreshold;

  if (sub === 'deposits') {
    const liability = members.reduce((a, m) => a + m.depositBalance, 0);
    const txns = Object.values(outlet.deposits).sort((a, b) => b.createdAt - a.createdAt);
    const totalTopup = txns.filter((t) => t.type === 'topup').reduce((a, t) => a + t.amount, 0);
    const totalSpend = txns.filter((t) => t.type === 'spend').reduce((a, t) => a + t.amount, 0);

    return (
      <div className="space-y-5">
        <AdminPageHeader
          title="Member Deposits & Unspent Liability Summary"
          subtitle="Saldo deposit belum terpakai dicatat sebagai liabilitas keuangan hingga ditransaksikan."
          tier="v1"
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label="Unspent Liability (Total Balance)" value={formatRupiah(liability)} tone="amber" />
          <StatCard label="Total Top-Ups" value={formatRupiah(totalTopup)} tone="primary" />
          <StatCard label="Total Spent" value={formatRupiah(totalSpend)} />
        </div>
        <div className="overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
          <table className="w-full text-left text-xs">
            <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
              <tr>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Tipe</th>
                <th className="px-4 py-3">Kasir / Channel</th>
                <th className="px-4 py-3 text-right">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {txns.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-3 text-brand-muted">{formatDateTime(d.createdAt)}</td>
                  <td className="px-4 py-3 font-bold">{d.memberName}</td>
                  <td className="px-4 py-3 font-mono text-[10px] font-bold uppercase">{d.type}</td>
                  <td className="px-4 py-3 text-brand-muted">{d.cashierName}</td>
                  <td className={`px-4 py-3 text-right font-mono font-extrabold ${d.type === 'topup' ? 'text-brand-primary' : 'text-brand-accent'}`}>
                    {d.type === 'topup' ? '+' : '-'}{formatRupiah(d.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const flaggedCount = members.filter((m) => m.dailyScansToday >= limit).length;
  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Member Lookup, Stamps (20/10) & Scan Alerts"
        subtitle={`Pantau progres stamp (${alaT} À La Carte / ${pkgT} Meal Package), voucher aktif, dan batas scan harian (${limit}x).`}
        tier="v1"
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Registered Members" value={String(members.length)} tone="primary" />
        <StatCard
          label="Active Free Vouchers"
          value={String(members.reduce((a, m) => a + m.vouchers.filter((v) => !v.isRedeemed).length, 0))}
        />
        <StatCard
          label="At Daily Scan Cap"
          value={String(flaggedCount)}
          tone={flaggedCount > 0 ? 'accent' : 'primary'}
        />
      </div>
      <div className="overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
        <table className="w-full text-left text-xs">
          <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
            <tr>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3 text-center">À La Carte</th>
              <th className="px-4 py-3 text-center">Meal Pkg</th>
              <th className="px-4 py-3 text-right">Deposit</th>
              <th className="px-4 py-3 text-center">Vouchers</th>
              <th className="px-4 py-3 text-right">Scan Hari Ini</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {members.map((m) => {
              const capped = m.dailyScansToday >= limit;
              return (
                <tr key={m.id}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-brand-ink">{m.fullName}</p>
                    <p className="font-mono text-[10px] text-brand-muted">{m.code} · {m.phone}</p>
                  </td>
                  <td className="px-4 py-3 text-center font-mono font-bold text-brand-primary">
                    {m.alaCarteStamps}/{alaT}
                  </td>
                  <td className="px-4 py-3 text-center font-mono font-bold text-brand-accent">
                    {m.mealPkgStamps}/{pkgT}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold">{formatRupiah(m.depositBalance)}</td>
                  <td className="px-4 py-3 text-center">
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-accent-soft px-2 py-0.5 text-[10px] font-bold text-brand-accent">
                      <Gift className="h-3 w-3" /> {m.vouchers.filter((v) => !v.isRedeemed).length}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                      capped ? 'bg-amber-100 text-amber-800' : 'bg-brand-canvas text-brand-muted'
                    }`}>
                      {capped && <AlertTriangle className="h-3 w-3" />}
                      {m.dailyScansToday}/{limit}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
