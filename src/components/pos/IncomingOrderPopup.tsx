import React from 'react';
import { BellRing, X, Smartphone, MonitorSmartphone, Bike, Gift, Check, ArrowRight } from 'lucide-react';
import { useEcosystem } from '../../context/EcosystemContext';
import { formatRupiah, formatTime } from '../../lib/format';
import type { OrderChannel } from '../../types/schema';

function getChannelMeta(channel: OrderChannel) {
  switch (channel) {
    case 'ONLINE':
      return {
        label: 'ONLINE ORDER',
        icon: Smartphone,
        cls: 'bg-brand-primary text-white',
      };
    case 'KIOSK':
      return {
        label: 'SELF-SERVICE KIOSK',
        icon: MonitorSmartphone,
        cls: 'bg-emerald-700 text-white',
      };
    case 'TABLE_QR':
      return {
        label: 'TABLE QR ORDER',
        icon: Smartphone,
        cls: 'bg-brand-accent text-white',
      };
    case 'GOFOOD':
    case 'GRABFOOD':
    case 'SHOPEEFOOD':
      return {
        label: channel,
        icon: Bike,
        cls: 'bg-amber-600 text-white',
      };
    default:
      return {
        label: channel,
        icon: BellRing,
        cls: 'bg-brand-primary text-white',
      };
  }
}

export const IncomingOrderPopup: React.FC<{
  onOpenOrderDashboard: () => void;
}> = ({ onOpenOrderDashboard }) => {
  const {
    incomingOrderAlerts,
    dismissIncomingOrderAlert,
    clearIncomingOrderAlerts,
  } = useEcosystem();

  if (incomingOrderAlerts.length === 0) return null;

  const latest = incomingOrderAlerts[0];
  const extraCount = incomingOrderAlerts.length - 1;
  const meta = getChannelMeta(latest.channel);
  const Icon = meta.icon;
  const visibleItems = latest.items.slice(0, 3);
  const moreItems = latest.items.length - visibleItems.length;

  return (
    <div
      className="fixed bottom-14 left-4 z-[70] w-[340px] max-w-[calc(100vw-2rem)] sm:bottom-5 sm:left-5"
      role="alert"
      aria-live="assertive"
    >
      <div className="overflow-hidden rounded-2xl border-2 border-brand-primary bg-brand-surface shadow-2xl animate-pulse-urgent">
        <div className="tricolor-stripe" />

        {/* Header */}
        <div className="flex items-start justify-between gap-2 bg-brand-primary-soft/70 px-3.5 py-2.5 border-b border-brand-border">
          <div className="flex items-center gap-2 min-w-0">
            <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${meta.cls} shadow-sm`}>
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex h-2 w-2 rounded-full bg-brand-accent animate-ping" />
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-brand-accent">
                  Pesanan Baru Masuk!
                </p>
              </div>
              <p className="truncate text-xs font-extrabold text-brand-ink">
                {meta.label}
                {latest.tableNumber ? ` · Meja ${latest.tableNumber}` : ` · ${latest.fulfillmentType}`}
              </p>
            </div>
          </div>
          <button
            onClick={() => dismissIncomingOrderAlert(latest.id)}
            className="rounded-lg p-1 text-brand-muted hover:bg-white hover:text-brand-ink"
            aria-label="Dismiss popup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-mono text-2xl font-black text-brand-primary-dark leading-none">
                #{latest.queueNumber}
              </span>
              <span className="ml-2 font-mono text-[11px] font-semibold text-brand-muted">
                {latest.orderNumber}
              </span>
            </div>
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
              PAID · {latest.paymentMethod}
            </span>
          </div>

          <div className="rounded-xl bg-brand-canvas/80 px-3 py-2 text-xs space-y-1">
            <p className="text-[11px] font-bold text-brand-muted">
              {latest.customerName || 'Pelanggan'}
              {latest.customerPhone ? ` (${latest.customerPhone})` : ''} · {formatTime(latest.createdAt)}
            </p>
            {latest.customerLocation && (
              <p className="text-[10px] font-medium text-brand-primary truncate">
                📍 {latest.customerLocation}
              </p>
            )}
            {visibleItems.map((it) => (
              <div key={it.lineId} className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold text-brand-ink">
                  <span className="font-mono text-brand-primary mr-1">{it.qty}x</span>
                  {it.shortName}
                  {it.isReward && (
                    <span className="ml-1 inline-flex items-center gap-0.5 rounded bg-brand-accent px-1 py-0.5 text-[9px] font-bold text-white">
                      <Gift className="h-2.5 w-2.5" /> REWARD
                    </span>
                  )}
                </span>
                <span className="font-mono text-[11px] font-bold text-brand-muted shrink-0">
                  {it.isReward ? 'Rp 0' : formatRupiah((it.unitPrice + it.modifierPrice) * it.qty)}
                </span>
              </div>
            ))}
            {moreItems > 0 && (
              <p className="text-[10px] font-semibold text-brand-muted">+{moreItems} item lainnya</p>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-brand-border/70 pt-2">
            <span className="text-xs font-semibold text-brand-muted">Total Diterima</span>
            <span className="font-mono text-sm font-extrabold text-brand-primary-dark">
              {formatRupiah(latest.totals.grandTotal)}
            </span>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                dismissIncomingOrderAlert(latest.id);
                onOpenOrderDashboard();
              }}
              className="flex items-center justify-center gap-1 rounded-xl border border-brand-primary/40 bg-brand-primary-soft py-2 text-xs font-extrabold text-brand-primary transition hover:bg-brand-primary hover:text-white"
            >
              Dashboard <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => dismissIncomingOrderAlert(latest.id)}
              className="flex items-center justify-center gap-1 rounded-xl bg-brand-primary py-2 text-xs font-extrabold text-white transition hover:bg-brand-primary-hover"
            >
              <Check className="h-3.5 w-3.5" /> OK / Terima
            </button>
          </div>

          {extraCount > 0 && (
            <div className="flex items-center justify-between border-t border-brand-border/60 pt-2 text-[11px]">
              <span className="font-bold text-brand-accent">
                +{extraCount} pesanan baru lainnya dalam antrean
              </span>
              <button
                onClick={clearIncomingOrderAlerts}
                className="font-semibold text-brand-muted hover:text-brand-ink underline"
              >
                Tutup semua
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
