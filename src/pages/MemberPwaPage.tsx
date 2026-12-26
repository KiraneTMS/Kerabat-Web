import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Wallet,
  Gift,
  History,
  Home,
  LogOut,
  CheckCircle2,
  Sparkles,
  QrCode,
} from 'lucide-react';
import { useEcosystem } from '../context/EcosystemContext';
import { BrandMark } from '../components/BrandMark';
import { QrCodeSvg } from '../components/QrCodeSvg';
import { formatRupiah, formatDateTime } from '../lib/format';

export const MemberPwaPage: React.FC = () => {
  const { brand, db } = useEcosystem();
  const [selectedId, setSelectedId] = useState<string>('mem_budi');
  const [loginInput, setLoginInput] = useState('');
  const [activeTab, setActiveTab] = useState<'CARD' | 'VOUCHERS' | 'HISTORY'>('CARD');

  const member = brand.members[selectedId];
  const alaThreshold = brand.config.loyaltyConfig.alaCarteThreshold || 20;
  const pkgThreshold = brand.config.loyaltyConfig.mealPkgThreshold || 10;

  const memberOrders = useMemo(() => {
    if (!member) return [];
    return Object.values(db.outlets)
      .flatMap((o) => Object.values(o.orders))
      .filter((ord) => ord.memberId === member.id)
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [db.outlets, member]);

  const handleQuickLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const q = loginInput.trim().toLowerCase();
    const found = Object.values(brand.members).find(
      (m) => m.code.toLowerCase() === q || m.phone.includes(q)
    );
    if (found) {
      setSelectedId(found.id);
      setLoginInput('');
    }
  };

  if (!member) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-brand-canvas p-6">
        <BrandMark size="lg" />
        <h1 className="mt-4 text-xl font-extrabold text-brand-ink">Kerabat Loyalty PWA</h1>
        <form onSubmit={handleQuickLogin} className="mt-4 w-full max-w-xs space-y-2.5">
          <input
            value={loginInput}
            onChange={(e) => setLoginInput(e.target.value)}
            placeholder="Member ID / Phone (KRB-0482)"
            className="w-full rounded-xl border border-brand-border bg-white px-4 py-3 text-sm font-semibold outline-none focus:border-brand-primary"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-brand-primary py-3 text-sm font-bold text-white"
          >
            Masuk
          </button>
        </form>
      </div>
    );
  }

  const unusedVouchers = member.vouchers.filter((v) => !v.isRedeemed);

  return (
    <div className="min-h-screen bg-brand-canvas pb-20">
      <div className="mx-auto max-w-md min-h-screen bg-brand-surface shadow-xl flex flex-col">
        <div className="tricolor-stripe" />

        {/* App Bar */}
        <header className="flex items-center justify-between border-b border-brand-border px-4 py-3">
          <div className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <div>
              <h1 className="text-sm font-extrabold text-brand-ink">Kerabat Rewards</h1>
              <p className="text-[10px] font-semibold text-brand-muted">Customer Loyalty PWA</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="rounded-lg border border-brand-border bg-brand-canvas px-2 py-1 text-[11px] font-bold"
              aria-label="Switch demo member"
            >
              {Object.values(brand.members).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.code}
                </option>
              ))}
            </select>
            <Link
              to="/"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-border bg-brand-canvas text-brand-muted"
            >
              <Home className="h-4 w-4" />
            </Link>
          </div>
        </header>

        <main className="flex-1 space-y-4 p-4">
          {activeTab === 'CARD' && (
            <>
              {/* Digital Member ID + Scannable QR Card */}
              <div className="relative overflow-hidden rounded-3xl bg-brand-primary p-5 text-white shadow-pos">
                <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10" />
                <div className="absolute bottom-0 left-0 right-0 h-2 bg-brand-accent" />
                <div className="relative z-10 flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/75">
                      Official Member Pass
                    </p>
                    <h2 className="mt-0.5 text-xl font-extrabold">{member.fullName}</h2>
                    <p className="font-mono text-xs font-bold text-amber-200">{member.code}</p>
                  </div>
                  <Sparkles className="h-5 w-5 text-amber-200" />
                </div>

                <div className="relative z-10 mt-4 flex flex-col items-center rounded-2xl bg-white p-3.5 text-brand-ink shadow-inner">
                  <QrCodeSvg value={member.qrToken} size={148} fgColor="#12211C" />
                  <p className="mt-1.5 font-mono text-[11px] font-bold tracking-wider text-brand-muted">
                    {member.qrToken}
                  </p>
                  <p className="text-[10px] text-brand-muted">Tunjukkan ke kasir / scan di Kiosk</p>
                </div>
              </div>

              {/* Member Deposit Balance */}
              <div className="flex items-center justify-between rounded-2xl border border-brand-border bg-brand-canvas p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-primary-soft text-brand-primary">
                    <Wallet className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-brand-muted">Member Deposit Balance</p>
                    <p className="font-mono text-xl font-extrabold text-brand-primary-dark">
                      {formatRupiah(member.depositBalance)}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-brand-primary-soft px-2.5 py-1 text-[10px] font-bold text-brand-primary">
                  +{Math.round(brand.config.loyaltyConfig.depositBonusRate * 100)}% Bonus
                </span>
              </div>

              {/* Dual Live Stamp Trackers */}
              <div className="space-y-3 rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-soft">
                <div>
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span className="text-brand-ink">À La Carte Tracker</span>
                    <span className="font-mono text-brand-primary">
                      {member.alaCarteStamps} / {alaThreshold}
                    </span>
                  </div>
                  <div className="mt-2 h-3 overflow-hidden rounded-full bg-brand-canvas">
                    <div
                      className="h-full rounded-full bg-brand-primary transition-all duration-500"
                      style={{
                        width: `${Math.min(100, (member.alaCarteStamps / alaThreshold) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-brand-muted">
                    {alaThreshold - member.alaCarteStamps > 0
                      ? `${alaThreshold - member.alaCarteStamps} potongan lagi untuk 1 Ayam À La Carte Gratis`
                      : 'Selamat! Kamu berhak mendapatkan voucher gratis!'}
                  </p>
                </div>

                <div className="border-t border-brand-border/60 pt-3">
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span className="text-brand-ink">Meal Package Tracker</span>
                    <span className="font-mono text-brand-accent">
                      {member.mealPkgStamps} / {pkgThreshold}
                    </span>
                  </div>
                  <div className="mt-2 h-3 overflow-hidden rounded-full bg-brand-canvas">
                    <div
                      className="h-full rounded-full bg-brand-accent transition-all duration-500"
                      style={{
                        width: `${Math.min(100, (member.mealPkgStamps / pkgThreshold) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-brand-muted">
                    {pkgThreshold - member.mealPkgStamps > 0
                      ? `${pkgThreshold - member.mealPkgStamps} paket lagi untuk 1 Paket Kerabat Gratis`
                      : 'Voucher Paket Gratis tersedia di dompet!'}
                  </p>
                </div>
              </div>
            </>
          )}

          {activeTab === 'VOUCHERS' && (
            <div className="space-y-3">
              <h2 className="text-base font-extrabold text-brand-ink">
                Voucher Wallet ({unusedVouchers.length} Aktif)
              </h2>
              {member.vouchers.map((v) => (
                <div
                  key={v.id}
                  className={`rounded-2xl border p-4 ${
                    v.isRedeemed
                      ? 'border-brand-border bg-brand-canvas opacity-60'
                      : 'border-brand-accent/40 bg-brand-accent-soft/40'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-accent px-2 py-0.5 text-[10px] font-bold text-white">
                        <Gift className="h-3 w-3" />
                        {v.isRedeemed ? 'SUDAH DIPAKAI' : 'FREE Rp 0'}
                      </span>
                      <h3 className="mt-2 text-sm font-extrabold text-brand-ink">{v.title}</h3>
                      <p className="font-mono text-xs font-bold text-brand-muted">{v.code}</p>
                    </div>
                    {!v.isRedeemed && <CheckCircle2 className="h-5 w-5 text-brand-primary" />}
                  </div>
                  <p className="mt-2 text-[11px] text-brand-muted">
                    {v.isRedeemed
                      ? `Ditukar pada ${formatDateTime(v.redeemedAt || Date.now())}`
                      : `Berlaku hingga ${new Date(v.expiresAt).toLocaleDateString('id-ID')}`}
                  </p>
                </div>
              ))}
              {member.vouchers.length === 0 && (
                <p className="py-10 text-center text-xs text-brand-muted">
                  Belum ada voucher. Kumpulkan stamp dari setiap transaksi!
                </p>
              )}
            </div>
          )}

          {activeTab === 'HISTORY' && (
            <div className="space-y-3">
              <h2 className="text-base font-extrabold text-brand-ink">Riwayat Transaksi &amp; Stamp</h2>
              {memberOrders.map((o) => (
                <div
                  key={o.id}
                  className="rounded-2xl border border-brand-border bg-brand-surface p-3.5 shadow-soft"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-extrabold text-brand-ink">
                      {o.orderNumber}
                    </span>
                    <span className="font-mono text-xs font-extrabold text-brand-primary">
                      {formatRupiah(o.totals.grandTotal)}
                    </span>
                  </div>
                  <p className="text-[11px] text-brand-muted">
                    {formatDateTime(o.createdAt)} · {o.channel} · {o.paymentMethod}
                  </p>
                  {o.stampsAwarded && (
                    <p className="mt-1.5 text-[11px] font-bold text-brand-primary">
                      +{o.stampsAwarded.alaCarte} À La Carte · +{o.stampsAwarded.mealPkg} Paket
                    </p>
                  )}
                </div>
              ))}
              {memberOrders.length === 0 && (
                <p className="py-10 text-center text-xs text-brand-muted">
                  Belum ada riwayat transaksi.
                </p>
              )}
            </div>
          )}
        </main>

        {/* Bottom PWA Tab Bar */}
        <nav className="sticky bottom-0 grid grid-cols-3 border-t border-brand-border bg-brand-surface py-2">
          {[
            { id: 'CARD', label: 'Member ID', icon: QrCode },
            { id: 'VOUCHERS', label: `Voucher (${unusedVouchers.length})`, icon: Gift },
            { id: 'HISTORY', label: 'History', icon: History },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as 'CARD' | 'VOUCHERS' | 'HISTORY')}
                className={`flex flex-col items-center gap-0.5 py-1 text-[11px] font-bold ${
                  active ? 'text-brand-primary' : 'text-brand-muted'
                }`}
              >
                <Icon className="h-5 w-5" />
                {t.label}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
