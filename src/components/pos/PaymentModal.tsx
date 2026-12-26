import React, { useState } from 'react';
import {
  Banknote,
  QrCode,
  Wallet,
  CreditCard,
  Bike,
  X,
  CheckCircle2,
  Printer,
  WifiOff,
} from 'lucide-react';
import type { Member, Order, PaymentMethod } from '../../types/schema';
import { formatRupiah } from '../../lib/format';
import { useEcosystem } from '../../context/EcosystemContext';

const METHODS: { id: PaymentMethod; label: string; icon: React.FC<{ className?: string }>; group: string }[] = [
  { id: 'CASH', label: 'Tunai', icon: Banknote, group: 'Langsung' },
  { id: 'QRIS', label: 'QRIS', icon: QrCode, group: 'Digital' },
  { id: 'EWALLET', label: 'E-Wallet', icon: Wallet, group: 'Digital' },
  { id: 'CARD', label: 'Debit / Credit', icon: CreditCard, group: 'Digital' },
  { id: 'DEPOSIT', label: 'Member Deposit', icon: Wallet, group: 'Member' },
  { id: 'GOFOOD', label: 'GoFood', icon: Bike, group: 'Delivery' },
  { id: 'GRABFOOD', label: 'GrabFood', icon: Bike, group: 'Delivery' },
  { id: 'SHOPEEFOOD', label: 'ShopeeFood', icon: Bike, group: 'Delivery' },
];

export const PaymentModal: React.FC<{
  open: boolean;
  total: number;
  member?: Member | null;
  onClose: () => void;
  onConfirm: (method: PaymentMethod, amountPaid: number) => Promise<Order>;
}> = ({ open, total, member, onClose, onConfirm }) => {
  const { isOnline, outlet } = useEcosystem();
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [cashInput, setCashInput] = useState<string>('');
  const [processing, setProcessing] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  if (!open) return null;

  const cashValue = cashInput === '' ? total : Number(cashInput) || 0;
  const depositEnough = member ? member.depositBalance >= total : false;
  const canPay =
    method === 'CASH'
      ? cashValue >= total
      : method === 'DEPOSIT'
        ? Boolean(member && depositEnough)
        : true;

  const quickCash = [total, Math.ceil(total / 10000) * 10000, 50000, 100000].filter(
    (v, i, arr) => v >= total && arr.indexOf(v) === i
  );

  const handlePay = async () => {
    if (!canPay || processing) return;
    setProcessing(true);
    try {
      const ord = await onConfirm(method, method === 'CASH' ? cashValue : total);
      setCompletedOrder(ord);
    } finally {
      setProcessing(false);
    }
  };

  const resetAndClose = () => {
    setCompletedOrder(null);
    setCashInput('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-brand-border bg-brand-surface shadow-2xl">
        <div className="tricolor-stripe" />

        {completedOrder ? (
          <div className="p-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-primary-soft text-brand-primary">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h3 className="mt-3 text-xl font-extrabold text-brand-ink">
              {completedOrder.offlineCreated
                ? 'Disimpan ke Antrean Offline'
                : 'Pembayaran Berhasil!'}
            </h3>
            <p className="mt-1 text-xs text-brand-muted">
              Order {completedOrder.orderNumber} · Antrean{' '}
              <span className="font-mono font-bold text-brand-accent">
                {completedOrder.queueNumber}
              </span>
            </p>

            {/* Compact thermal receipt */}
            <div className="mx-auto mt-4 max-w-xs rounded-xl border border-dashed border-brand-border bg-brand-canvas/40 p-3 text-left font-mono text-[11px]">
              <div className="text-center border-b border-dashed border-brand-border pb-1.5 mb-1.5">
                <p className="font-bold">AYAM GORENG KERABAT</p>
                <p className="text-[10px] text-brand-muted">{outlet.meta.name}</p>
              </div>
              {completedOrder.items.map((it) => (
                <div key={it.lineId} className="flex justify-between gap-2">
                  <span className="truncate">
                    {it.qty}x {it.shortName}
                    {it.isReward ? ' [REWARD]' : ''}
                  </span>
                  <span>
                    {it.isReward ? 'Rp 0' : formatRupiah((it.unitPrice + it.modifierPrice) * it.qty)}
                  </span>
                </div>
              ))}
              <div className="mt-1.5 border-t border-dashed border-brand-border pt-1.5 font-bold flex justify-between">
                <span>TOTAL ({completedOrder.paymentMethod})</span>
                <span>{formatRupiah(completedOrder.totals.grandTotal)}</span>
              </div>
              {completedOrder.paymentMethod === 'CASH' && (
                <div className="flex justify-between text-brand-primary">
                  <span>Kembalian</span>
                  <span>{formatRupiah(completedOrder.changeDue || 0)}</span>
                </div>
              )}
              {completedOrder.stampsAwarded &&
                (completedOrder.stampsAwarded.alaCarte > 0 ||
                  completedOrder.stampsAwarded.mealPkg > 0) && (
                  <p className="mt-1.5 text-center text-[10px] text-brand-primary font-bold">
                    +{completedOrder.stampsAwarded.alaCarte} À La Carte / +
                    {completedOrder.stampsAwarded.mealPkg} Paket Stamp
                  </p>
                )}
            </div>

            <div className="mt-5 flex gap-2.5">
              <button
                onClick={() => window.print()}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-brand-border bg-brand-surface py-3 text-sm font-bold text-brand-ink hover:bg-brand-canvas"
              >
                <Printer className="h-4 w-4" /> Cetak Struk
              </button>
              <button
                onClick={resetAndClose}
                className="flex-1 rounded-xl bg-brand-primary py-3 text-sm font-bold text-white hover:bg-brand-primary-hover"
              >
                Transaksi Baru
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-brand-border px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold text-brand-ink">Pembayaran</h2>
                <p className="text-xs text-brand-muted">Pilih metode pembayaran &amp; selesaikan order</p>
              </div>
              <button
                onClick={resetAndClose}
                className="rounded-lg p-1.5 text-brand-muted hover:bg-brand-canvas"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {!isOnline && (
                <div className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-800">
                  <WifiOff className="h-4 w-4 shrink-0" />
                  Mode Offline aktif: transaksi akan masuk IndexedDB Queue &amp; otomatis tersinkronisasi saat online.
                </div>
              )}

              <div className="flex items-center justify-between rounded-2xl bg-brand-primary-soft px-4 py-3">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-primary">
                  Total Tagihan
                </span>
                <span className="font-mono text-2xl font-extrabold text-brand-primary-dark">
                  {formatRupiah(total)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {METHODS.map((m) => {
                  const Icon = m.icon;
                  const disabled = m.id === 'DEPOSIT' && (!member || !depositEnough);
                  const active = method === m.id;
                  return (
                    <button
                      key={m.id}
                      disabled={disabled}
                      onClick={() => setMethod(m.id)}
                      className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2.5 text-xs font-bold transition ${
                        active
                          ? 'border-brand-primary bg-brand-primary text-white shadow-sm'
                          : disabled
                            ? 'cursor-not-allowed border-dashed border-brand-border bg-brand-canvas/60 text-brand-muted/50'
                            : 'border-brand-border bg-brand-surface text-brand-ink hover:border-brand-primary'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span className="truncate max-w-full">{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {method === 'DEPOSIT' && member && (
                <p className="rounded-xl bg-brand-canvas px-3 py-2 text-xs text-brand-ink">
                  Saldo Deposit <strong>{member.fullName}</strong>:{' '}
                  <span className="font-mono font-bold text-brand-primary">
                    {formatRupiah(member.depositBalance)}
                  </span>
                </p>
              )}

              {method === 'CASH' && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap gap-2">
                    {quickCash.map((amt) => (
                      <button
                        key={amt}
                        onClick={() => setCashInput(String(amt))}
                        className="rounded-lg border border-brand-border bg-brand-canvas px-3 py-1.5 font-mono text-xs font-bold text-brand-ink hover:border-brand-primary hover:bg-brand-primary-soft hover:text-brand-primary"
                      >
                        {amt === total ? 'Uang Pas' : formatRupiah(amt)}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex-1">
                      <label className="mb-1 block text-[11px] font-bold text-brand-muted">
                        Diterima (Rp)
                      </label>
                      <input
                        type="number"
                        value={cashInput}
                        placeholder={String(total)}
                        onChange={(e) => setCashInput(e.target.value)}
                        className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono text-base font-bold outline-none focus:border-brand-primary focus:bg-white"
                      />
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] font-bold text-brand-muted">Kembalian</p>
                      <p
                        className={`font-mono text-lg font-extrabold ${
                          cashValue >= total ? 'text-brand-primary' : 'text-brand-accent'
                        }`}
                      >
                        {formatRupiah(Math.max(0, cashValue - total))}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <button
                disabled={!canPay || processing}
                onClick={handlePay}
                className="w-full rounded-xl bg-brand-primary py-3.5 text-sm font-extrabold text-white shadow-pos transition hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {processing ? 'Memproses...' : `Konfirmasi Bayar ${formatRupiah(total)}`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
