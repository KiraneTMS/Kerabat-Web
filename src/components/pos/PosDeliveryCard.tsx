import React, { useState } from 'react';
import { Bike, Phone, MapPin, CheckCircle2, ChevronDown, ChevronUp, Save, ExternalLink } from 'lucide-react';
import type { DeliveryStatus, Order } from '../../types/schema';
import { useEcosystem } from '../../context/EcosystemContext';
import { bookBiteshipOrder } from '../../lib/shipping/biteship';

const STATUS_STEPS: { id: DeliveryStatus; label: string }[] = [
  { id: 'WAITING_DRIVER', label: 'Cari Driver' },
  { id: 'PICKING_UP', label: 'Ke Outlet' },
  { id: 'ON_THE_WAY', label: 'Diantar' },
  { id: 'DELIVERED', label: 'Terkirim' },
];

export const PosDeliveryCard: React.FC<{ order: Order }> = ({ order }) => {
  const { updateOrderDelivery, outlet, pushToast } = useEcosystem();
  const isDelivery = order.fulfillmentType === 'DELIVERY' || order.channel === 'ONLINE';
  const [expanded, setExpanded] = useState(isDelivery);
  const [booking, setBooking] = useState(false);

  const [driverName, setDriverName] = useState(order.delivery?.driverName || '');
  const [driverPhone, setDriverPhone] = useState(order.delivery?.driverPhone || '');
  const [vehiclePlate, setVehiclePlate] = useState(order.delivery?.vehiclePlate || '');
  const [courier, setCourier] = useState(order.delivery?.courier || 'Driver Internal');
  const [etaMinutes, setEtaMinutes] = useState(String(order.delivery?.etaMinutes ?? 15));
  const [status, setStatus] = useState<DeliveryStatus>(order.delivery?.status || 'WAITING_DRIVER');
  const [saving, setSaving] = useState(false);

  const handleSave = async (nextStatus?: DeliveryStatus) => {
    const finalStatus = nextStatus || status;
    setStatus(finalStatus);
    setSaving(true);
    try {
      await updateOrderDelivery(
        order.id,
        {
          status: finalStatus,
          driverName: driverName.trim() || undefined,
          driverPhone: driverPhone.trim() || undefined,
          vehiclePlate: vehiclePlate.trim() || undefined,
          courier: courier.trim() || 'Driver Internal',
          etaMinutes: Number(etaMinutes) || undefined,
          updatedAt: Date.now(),
        },
        order.outletId
      );
    } finally {
      setSaving(false);
    }
  };

  if (!isDelivery && !order.delivery) {
    return (
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-brand-primary hover:underline"
      >
        <Bike className="h-3.5 w-3.5" /> + Tambah Info Driver (Opsional)
      </button>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-brand-primary/25 bg-brand-canvas/60 p-3 text-xs space-y-2.5">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between font-extrabold text-brand-ink"
      >
        <span className="flex items-center gap-1.5 text-brand-primary">
          <Bike className="h-4 w-4" /> Driver &amp; Delivery Status
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              status === 'DELIVERED'
                ? 'bg-brand-primary text-white'
                : status === 'CANCELLED'
                  ? 'bg-brand-accent text-white'
                  : status === 'ON_THE_WAY'
                    ? 'bg-amber-400 text-amber-950'
                    : 'bg-brand-primary-soft text-brand-primary'
            }`}
          >
            {status === 'CANCELLED'
              ? 'Dibatalkan'
              : STATUS_STEPS.find((s) => s.id === status)?.label || status}
          </span>
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </span>
      </button>

      {order.customerLocation && (
        <p className="flex items-start gap-1.5 text-[11px] text-brand-muted">
          <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-brand-accent" />
          <span className="leading-snug text-brand-ink font-medium">{order.customerLocation}</span>
        </p>
      )}
      {order.customerPhone && (
        <p className="flex items-center gap-1.5 font-mono text-[11px] text-brand-muted">
          <Phone className="h-3 w-3 text-brand-primary" /> {order.customerPhone}
        </p>
      )}

      {expanded && (
        <div className="space-y-2.5 pt-1 border-t border-brand-border/60">
          {/* Quick Status Stepper */}
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {STATUS_STEPS.map((step) => {
              const active = status === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => handleSave(step.id)}
                  className={`rounded-lg py-1.5 px-1 text-[10px] font-bold transition ${
                    active
                      ? step.id === 'DELIVERED'
                        ? 'bg-brand-primary text-white shadow-sm'
                        : 'bg-brand-accent text-white shadow-sm'
                      : 'border border-brand-border bg-white text-brand-muted hover:border-brand-primary'
                  }`}
                >
                  {step.id === 'DELIVERED' && active && <CheckCircle2 className="mr-0.5 inline h-3 w-3" />}
                  {step.label}
                </button>
              );
            })}
          </div>

          {/* Driver Placeholder Inputs */}
          <div className="grid grid-cols-2 gap-2">
            <input
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
              placeholder="Nama Driver (placeholder)"
              className="col-span-2 rounded-lg border border-brand-border bg-white px-2.5 py-1.5 text-[11px] font-semibold outline-none focus:border-brand-primary"
            />
            <input
              value={driverPhone}
              onChange={(e) => setDriverPhone(e.target.value)}
              placeholder="No. HP Driver"
              className="rounded-lg border border-brand-border bg-white px-2.5 py-1.5 font-mono text-[11px] outline-none focus:border-brand-primary"
            />
            <input
              value={vehiclePlate}
              onChange={(e) => setVehiclePlate(e.target.value.toUpperCase())}
              placeholder="Plat (B 1234 XYZ)"
              className="rounded-lg border border-brand-border bg-white px-2.5 py-1.5 font-mono text-[11px] uppercase outline-none focus:border-brand-primary"
            />
            <select
              value={courier}
              onChange={(e) => setCourier(e.target.value)}
              className="rounded-lg border border-brand-border bg-white px-2 py-1.5 text-[11px] font-semibold outline-none focus:border-brand-primary"
            >
              <option>Driver Internal</option>
              <option>GoSend / GoFood</option>
              <option>GrabExpress</option>
              <option>ShopeeFood</option>
              <option>Lalamove</option>
            </select>
            <input
              type="number"
              min={1}
              value={etaMinutes}
              onChange={(e) => setEtaMinutes(e.target.value)}
              placeholder="ETA (menit)"
              className="rounded-lg border border-brand-border bg-white px-2.5 py-1.5 font-mono text-[11px] outline-none focus:border-brand-primary"
            />
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave()}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-primary py-2 text-[11px] font-extrabold text-white transition hover:bg-brand-primary-hover disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Menyimpan...' : 'Simpan Info Driver & Sync Customer'}
          </button>

          {!order.delivery?.waybillId && (
            <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
              <span
                className={`rounded-md px-2 py-0.5 ${
                  typeof outlet.meta.lat === 'number' && typeof outlet.meta.lng === 'number'
                    ? 'bg-brand-primary-soft text-brand-primary'
                    : 'bg-brand-accent-soft text-brand-accent'
                }`}
              >
                {typeof outlet.meta.lat === 'number' && typeof outlet.meta.lng === 'number'
                  ? `✓ Asal: ${outlet.meta.lat.toFixed(4)}, ${outlet.meta.lng.toFixed(4)}`
                  : '✕ Asal (Outlet): koordinat kosong'}
              </span>
              <span
                className={`rounded-md px-2 py-0.5 ${
                  typeof order.delivery?.destinationLat === 'number' &&
                  typeof order.delivery?.destinationLng === 'number'
                    ? 'bg-brand-primary-soft text-brand-primary'
                    : 'bg-brand-accent-soft text-brand-accent'
                }`}
              >
                {typeof order.delivery?.destinationLat === 'number' &&
                typeof order.delivery?.destinationLng === 'number'
                  ? `✓ Tujuan: ${order.delivery.destinationLat.toFixed(4)}, ${order.delivery.destinationLng.toFixed(4)}`
                  : '✕ Tujuan (Pelanggan): koordinat kosong'}
              </span>
            </div>
          )}
          {order.delivery?.bookingError && !order.delivery?.waybillId && (
            <p className="rounded-lg bg-brand-accent-soft px-2.5 py-1.5 text-[10px] font-semibold text-brand-accent">
              Booking gagal: {order.delivery.bookingError}
            </p>
          )}
          {order.delivery?.waybillId && order.delivery.status !== 'CANCELLED' ? (
            <div className="flex items-center justify-between rounded-lg bg-white border border-brand-border px-2.5 py-1.5 text-[10px]">
              <span className="font-mono font-bold text-brand-ink truncate">
                AWB: {order.delivery.waybillId}
                {order.delivery.bookingMode === 'mock'
                  ? ' (mock)'
                  : order.delivery.environment === 'sandbox'
                    ? ' (sandbox)'
                    : ''}
              </span>
              {order.delivery.trackingUrl && (
                <a
                  href={order.delivery.trackingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-0.5 font-bold text-brand-primary hover:underline shrink-0"
                >
                  Track <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled={booking}
              onClick={async () => {
                setBooking(true);
                try {
                  const courierCompany = order.delivery?.courierCode || 'gojek';
                  const courierType = order.delivery?.courierServiceCode || 'instant';
                  const res = await bookBiteshipOrder({
                    referenceId: order.id,
                    outletId: order.outletId,
                    originContactName: outlet.meta.name,
                    originContactPhone: outlet.meta.phone || '081100000000',
                    originAddress: outlet.meta.address,
                    originLat: outlet.meta.lat,
                    originLng: outlet.meta.lng,
                    originPostalCode: outlet.meta.postalCode ? Number(outlet.meta.postalCode) : undefined,
                    destinationContactName: order.customerName || 'Pelanggan',
                    destinationContactPhone: order.customerPhone || '081200000000',
                    destinationAddress: order.customerLocation || outlet.meta.address,
                    destinationLat: order.delivery?.destinationLat,
                    destinationLng: order.delivery?.destinationLng,
                    destinationPostalCode: order.delivery?.destinationPostalCode,
                    courierCompany,
                    courierType,
                    items: order.items.map((it) => ({
                      name: it.shortName,
                      value: it.originalPrice,
                      quantity: it.qty,
                      weight: 450,
                    })),
                  });
                  await updateOrderDelivery(
                    order.id,
                    {
                      ...order.delivery,
                      status: 'WAITING_DRIVER',
                      courier: res.courier,
                      courierCode: courierCompany,
                      courierServiceCode: courierType,
                      biteshipOrderId: res.biteshipOrderId,
                      waybillId: res.waybillId,
                      trackingUrl: res.trackingUrl,
                      bookingMode: res.mode,
                      environment: res.environment,
                      bookingError: undefined,
                      driverName: res.driverName,
                      driverPhone: res.driverPhone,
                      vehiclePlate: res.vehiclePlate,
                      updatedAt: Date.now(),
                    },
                    order.outletId
                  );
                  pushToast(
                    res.mode === 'live'
                      ? `${res.courier} dibooking (${res.environment || 'live'})!`
                      : 'Booking mock dibuat',
                    'success',
                    `AWB: ${res.waybillId}`
                  );
                } catch (err) {
                  const msg = err instanceof Error ? err.message : 'Gagal booking kurir Biteship';
                  pushToast('Booking Biteship gagal', 'error', msg);
                } finally {
                  setBooking(false);
                }
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-brand-primary bg-white py-2 text-[11px] font-extrabold text-brand-primary hover:bg-brand-primary-soft disabled:opacity-50"
            >
              <Bike className="h-3.5 w-3.5" />
              {booking ? 'Booking...' : order.delivery?.status === 'CANCELLED' ? 'Book Ulang (Biteship API)' : 'Book Kurir (Biteship API)'}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
