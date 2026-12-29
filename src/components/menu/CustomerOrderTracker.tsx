import React from 'react';
import {
  CheckCircle2,
  Bike,
  Phone,
  Clock,
  Store,
  MapPin,
  ShieldCheck,
  X,
  User,
  ExternalLink,
} from 'lucide-react';
import type { DeliveryStatus, Order, OutletMeta } from '../../types/schema';
import { formatRupiah, formatTime } from '../../lib/format';

const DELIVERY_STEPS: { id: DeliveryStatus; label: string }[] = [
  { id: 'WAITING_DRIVER', label: 'Cari Driver' },
  { id: 'PICKING_UP', label: 'Ke Outlet' },
  { id: 'ON_THE_WAY', label: 'Diantar' },
  { id: 'DELIVERED', label: 'Terkirim' },
];

export const CustomerOrderTracker: React.FC<{
  order: Order;
  branch: OutletMeta;
  onDismiss: () => void;
}> = ({ order, branch, onDismiss }) => {
  const isDelivery = order.fulfillmentType === 'DELIVERY' || Boolean(order.delivery);
  const deliveryStatus: DeliveryStatus = order.delivery?.status || 'WAITING_DRIVER';
  const isCancelled = deliveryStatus === 'CANCELLED';
  const deliveryStepIdx = DELIVERY_STEPS.findIndex((s) => s.id === deliveryStatus);
  const isDelivered = deliveryStatus === 'DELIVERED' || order.orderStatus === 'completed';

  const driverName = order.delivery?.driverName || (isCancelled ? 'Pengiriman Dibatalkan' : 'Menunggu Driver');
  const driverCourier = order.delivery?.courier || 'Akan segera ditugaskan';
  const driverPlate = order.delivery?.vehiclePlate || '—';
  const driverPhone = order.delivery?.driverPhone || '';
  const eta = order.delivery?.etaMinutes;

  return (
    <div className="overflow-hidden rounded-3xl border-2 border-brand-primary/40 bg-brand-surface shadow-card">
      {/* Header */}
      <div className="flex items-center justify-between bg-brand-primary px-4 py-3 text-white sm:px-5">
        <div className="flex items-center gap-2.5 min-w-0">
          <CheckCircle2 className="h-6 w-6 shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-white/80">
              {isDelivered ? 'Pesanan Selesai / Terkirim' : 'Pesanan Aktif — Tersimpan Otomatis'}
            </p>
            <p className="truncate text-sm font-extrabold sm:text-base">
              {order.orderNumber} · Antrean{' '}
              <span className="font-mono text-amber-300">#{order.queueNumber}</span>
            </p>
          </div>
        </div>
        <button
          onClick={onDismiss}
          className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
          title="Tutup tracker pesanan"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-4 space-y-4 sm:p-5">
        {/* Kitchen Progress */}
        <div>
          <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-brand-muted">
            Status Dapur
          </p>
          <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-bold sm:text-xs">
            {(['pending', 'preparing', 'ready'] as const).map((step) => {
              const idx = ['pending', 'preparing', 'ready'].indexOf(step);
              const cur = ['pending', 'preparing', 'ready', 'completed'].indexOf(order.orderStatus);
              const done = cur >= idx;
              return (
                <div
                  key={step}
                  className={`rounded-xl py-2 transition ${
                    done ? 'bg-brand-primary-soft text-brand-primary' : 'bg-brand-canvas text-brand-muted'
                  }`}
                >
                  {step === 'pending' ? '1. Diterima' : step === 'preparing' ? '2. Dimasak' : '3. Siap!'}
                </div>
              );
            })}
          </div>
        </div>

        {/* Driver & Delivery Status Placeholder Card */}
        {isDelivery && (
          <div className="rounded-2xl border border-brand-primary/30 bg-brand-primary-soft/35 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-extrabold text-brand-primary">
                <Bike className="h-4 w-4" /> Status Driver &amp; Pengantaran
              </p>
              {eta && !isDelivered && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-brand-primary shadow-sm">
                  <Clock className="h-3 w-3" /> Est. {eta} mnt
                </span>
              )}
            </div>

            {/* Delivery Timeline */}
            {isCancelled ? (
              <div className="rounded-xl border border-brand-accent/40 bg-brand-accent-soft px-3 py-2.5 text-[11px] font-bold text-brand-accent">
                Pengiriman kurir dibatalkan atau tidak ditemukan driver. Silakan hubungi outlet untuk pengantaran ulang.
                {order.delivery?.notes ? ` (${order.delivery.notes})` : ''}
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] font-bold">
                {DELIVERY_STEPS.map((s, idx) => {
                  const done = deliveryStepIdx >= idx;
                  return (
                    <div
                      key={s.id}
                      className={`rounded-lg px-1 py-2 transition ${
                        done
                          ? idx === deliveryStepIdx
                            ? 'bg-brand-primary text-white shadow-sm'
                            : 'bg-brand-primary-soft text-brand-primary'
                          : 'bg-white/80 text-brand-muted'
                      }`}
                    >
                      {s.label}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Driver Info Card */}
            <div className="flex items-center justify-between gap-3 rounded-xl bg-white p-3 border border-brand-border/80">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-canvas text-brand-primary font-extrabold">
                  <User className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-brand-ink">{driverName}</p>
                  <p className="truncate text-[11px] text-brand-muted">
                    {driverCourier} · Plat:{' '}
                    <span className="font-mono font-bold text-brand-ink">{driverPlate}</span>
                  </p>
                </div>
              </div>
              {driverPhone ? (
                <a
                  href={`tel:${driverPhone}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-primary text-white hover:bg-brand-primary-hover"
                  aria-label="Hubungi Driver"
                >
                  <Phone className="h-4 w-4" />
                </a>
              ) : (
                <span className="shrink-0 rounded-lg bg-brand-canvas px-2 py-1 text-[10px] font-bold text-brand-muted">
                  Standby
                </span>
              )}
            </div>
            {(order.delivery?.waybillId || order.delivery?.trackingUrl) && (
              <div className="flex items-center justify-between rounded-lg bg-white/80 px-2.5 py-1.5 text-[10px]">
                <span className="font-mono font-bold text-brand-ink truncate">
                  Resi / AWB: {order.delivery.waybillId || order.delivery.biteshipOrderId}
                  {order.delivery.bookingMode === 'mock' ? ' (preview)' : ''}
                </span>
                {order.delivery.trackingUrl && (
                  <a
                    href={order.delivery.trackingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 font-bold text-brand-primary hover:underline shrink-0"
                  >
                    Live Track <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}
          </div>
        )}

        {/* Branch & Customer Details Snapshot */}
        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <div className="rounded-2xl border border-brand-border bg-brand-canvas/60 p-3 space-y-1">
            <p className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-brand-primary">
              <Store className="h-3 w-3" /> Data Cabang ({branch.code})
            </p>
            <p className="font-bold text-brand-ink">{branch.name}</p>
            <p className="text-[11px] text-brand-muted">{branch.address}</p>
            <p className="font-mono text-[11px] text-brand-muted">
              {branch.phone} {branch.whatsapp ? `· WA ${branch.whatsapp}` : ''}
            </p>
          </div>

          <div className="rounded-2xl border border-brand-border bg-brand-canvas/60 p-3 space-y-1">
            <p className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-brand-accent">
              <MapPin className="h-3 w-3" /> Data Pemesan
            </p>
            <p className="font-bold text-brand-ink">{order.customerName || '—'}</p>
            <p className="font-mono text-[11px] text-brand-muted">{order.customerPhone || '—'}</p>
            {order.customerEmail && <p className="text-[11px] text-brand-muted">{order.customerEmail}</p>}
            {order.customerLocation ? (
              <p className="text-[11px] font-medium text-brand-ink">{order.customerLocation}</p>
            ) : order.tableNumber ? (
              <p className="text-[11px] font-bold text-brand-primary">Meja #{order.tableNumber}</p>
            ) : null}
          </div>
        </div>

        {/* Summary & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-brand-border/70 pt-3 text-xs">
          <div>
            <span className="font-mono font-extrabold text-brand-primary-dark">
              {formatRupiah(order.totals.grandTotal)}
            </span>
            <span className="ml-2 text-[11px] text-brand-muted">
              {order.paymentMethod} · {formatTime(order.createdAt)}
            </span>
          </div>
          {isDelivered && (
            <button
              onClick={onDismiss}
              className="rounded-xl bg-brand-primary px-4 py-2 text-xs font-extrabold text-white hover:bg-brand-primary-hover"
            >
              Pesanan Diterima · Tutup
            </button>
          )}
        </div>

        <p className="text-center text-[10px] text-brand-muted">
          <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-brand-primary" />
          Status pesanan tersimpan otomatis di perangkat ini hingga pengantaran selesai. Akun Member tetap auto-logout demi keamanan.
        </p>
      </div>
    </div>
  );
};
