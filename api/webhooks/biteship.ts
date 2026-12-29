// Vercel Serverless Function: POST /api/webhooks/biteship
// Receives live Biteship order.status / order.waybill_id events and patches Firebase RTDB directly.

interface WebhookPayload {
  event?: string;
  order_id?: string;
  id?: string;
  reference_id?: string;
  status?: string;
  price?: number;
  courier_waybill_id?: string;
  courier_tracking_id?: string;
  courier_company?: string;
  courier_type?: string;
  courier_driver_name?: string;
  courier_driver_phone?: string;
  courier_driver_plate_number?: string;
  courier_link?: string;
  note?: string;
  order_note?: string;
  metadata?: { outletId?: string; orderId?: string };
  courier?: {
    waybill_id?: string;
    tracking_id?: string;
    company?: string;
    type?: string;
    driver_name?: string;
    driver_phone?: string;
    driver_plate_number?: string;
    link?: string;
  };
  data?: WebhookPayload;
}

interface Req {
  method?: string;
  headers?: Record<string, string | undefined>;
  body?: WebhookPayload;
}

interface Res {
  status: (code: number) => Res;
  json: (body: unknown) => void;
}

function mapBiteshipStatus(
  raw?: string
): 'WAITING_DRIVER' | 'PICKING_UP' | 'ON_THE_WAY' | 'DELIVERED' | 'CANCELLED' | undefined {
  if (!raw) return undefined;
  const s = raw.toLowerCase().replace(/[^a-z]/g, '');
  if (s === 'delivered') return 'DELIVERED';
  if (s === 'cancelled' || s === 'canceled' || s === 'rejected' || s === 'couriernotfound' || s === 'returned' || s === 'disposed') {
    return 'CANCELLED';
  }
  if (s === 'picked' || s === 'droppingoff' || s === 'intransit' || s === 'enroute' || s === 'onhold') {
    return 'ON_THE_WAY';
  }
  if (s === 'pickingup' || s === 'allocated') return 'PICKING_UP';
  return 'WAITING_DRIVER';
}

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const secret = (process.env.BITESHIP_WEBHOOK_SECRET || '').trim();
  if (secret) {
    const provided =
      req.headers?.['x-biteship-signature'] ||
      req.headers?.['x-webhook-secret'] ||
      req.headers?.['authorization'];
    if (provided !== secret && provided !== `Bearer ${secret}`) {
      return res.status(401).json({ error: 'Invalid webhook secret' });
    }
  }

  const root = req.body || {};
  const body = root.data ? { ...root, ...root.data } : root;
  const event = (body.event || root.event || 'order.status').toLowerCase();

  // Resolve outletId & orderId from metadata or note/order_note ("outletId:orderId")
  const noteStr = body.note || body.order_note || '';
  let outletId = body.metadata?.outletId;
  let orderId = body.metadata?.orderId;
  if ((!outletId || !orderId) && noteStr.includes(':')) {
    const parts = noteStr.split(':');
    outletId = outletId || parts[0]?.trim();
    orderId = orderId || parts[1]?.trim();
  }

  if (!outletId || !orderId) {
    // Still return 200 so Biteship dashboard test pings succeed cleanly
    return res.status(200).json({ ok: true, skipped: 'No outletId/orderId metadata attached.' });
  }

  const dbUrl = (process.env.FIREBASE_DATABASE_URL || process.env.VITE_FIREBASE_DATABASE_URL || '').replace(/\/$/, '');
  const dbSecret = (process.env.FIREBASE_DATABASE_SECRET || '').trim();

  if (!dbUrl) {
    return res.status(500).json({ error: 'FIREBASE_DATABASE_URL is not configured on Vercel.' });
  }

  const basePath = `outlets/${outletId}/orders/${orderId}/delivery`;
  const rtdbPatch: Record<string, unknown> = {
    [`${basePath}/updatedAt`]: Date.now(),
  };

  const mappedStatus = mapBiteshipStatus(body.status);
  if (mappedStatus && (event === 'order.status' || body.status)) {
    rtdbPatch[`${basePath}/status`] = mappedStatus;
  }

  const biteshipOrderId = body.order_id || body.id;
  if (biteshipOrderId) rtdbPatch[`${basePath}/biteshipOrderId`] = biteshipOrderId;

  const waybillId =
    body.courier_waybill_id ||
    body.courier?.waybill_id ||
    body.courier_tracking_id ||
    body.courier?.tracking_id;
  if (waybillId) rtdbPatch[`${basePath}/waybillId`] = waybillId;

  const courierCompany = body.courier_company || body.courier?.company;
  const courierType = body.courier_type || body.courier?.type;
  if (courierCompany || courierType) {
    rtdbPatch[`${basePath}/courier`] = [courierCompany, courierType].filter(Boolean).join(' ').toUpperCase();
  }

  const driverName = body.courier_driver_name || body.courier?.driver_name;
  const driverPhone = body.courier_driver_phone || body.courier?.driver_phone;
  const vehiclePlate = body.courier_driver_plate_number || body.courier?.driver_plate_number;
  const trackingUrl = body.courier_link || body.courier?.link;

  if (driverName) rtdbPatch[`${basePath}/driverName`] = driverName;
  if (driverPhone) rtdbPatch[`${basePath}/driverPhone`] = driverPhone;
  if (vehiclePlate) rtdbPatch[`${basePath}/vehiclePlate`] = vehiclePlate;
  if (trackingUrl) rtdbPatch[`${basePath}/trackingUrl`] = trackingUrl;
  if (typeof body.price === 'number' && Number.isFinite(body.price)) {
    rtdbPatch[`${basePath}/actualShippingPrice`] = body.price;
  }
  if (mappedStatus === 'CANCELLED') {
    rtdbPatch[`${basePath}/notes`] = `Biteship status: ${body.status}`;
  }
  if (mappedStatus === 'DELIVERED') {
    rtdbPatch[`outlets/${outletId}/orders/${orderId}/orderStatus`] = 'completed';
    rtdbPatch[`outlets/${outletId}/tickets/${orderId}`] = null;
  }

  try {
    const authQuery = dbSecret ? `?auth=${encodeURIComponent(dbSecret)}` : '';
    const r = await fetch(`${dbUrl}/.json${authQuery}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rtdbPatch),
    });

    if (!r.ok) {
      const txt = await r.text();
      return res.status(502).json({ error: 'RTDB PATCH failed', detail: txt });
    }

    return res.status(200).json({ ok: true, event, outletId, orderId, status: mappedStatus || body.status });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Internal webhook error',
    });
  }
}
