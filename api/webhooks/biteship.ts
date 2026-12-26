// Vercel Serverless Function: POST /api/webhooks/biteship
// Receives live Biteship order.status / order.waybill_id events and patches Firebase RTDB directly.

interface Req {
  method?: string;
  headers?: Record<string, string | undefined>;
  body?: {
    event?: string;
    order_id?: string;
    status?: string;
    courier_waybill_id?: string;
    courier_tracking_id?: string;
    courier_company?: string;
    courier_type?: string;
    courier_driver_name?: string;
    courier_driver_phone?: string;
    courier_driver_plate_number?: string;
    courier_link?: string;
    note?: string;
    metadata?: { outletId?: string; orderId?: string };
  };
}

interface Res {
  status: (code: number) => Res;
  json: (body: unknown) => void;
}

function mapBiteshipStatus(raw?: string): 'WAITING_DRIVER' | 'PICKING_UP' | 'ON_THE_WAY' | 'DELIVERED' {
  const s = (raw || '').toLowerCase();
  if (s === 'delivered') return 'DELIVERED';
  if (s === 'picked' || s === 'dropping_off' || s === 'in_transit' || s === 'en_route') {
    return 'ON_THE_WAY';
  }
  if (s === 'picking_up' || s === 'allocated') return 'PICKING_UP';
  return 'WAITING_DRIVER';
}

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const secret = process.env.BITESHIP_WEBHOOK_SECRET;
  if (secret) {
    const provided = req.headers?.['x-biteship-signature'] || req.headers?.['authorization'];
    if (provided !== secret && provided !== `Bearer ${secret}`) {
      return res.status(401).json({ error: 'Invalid webhook secret' });
    }
  }

  const body = req.body || {};
  // Resolve outletId & orderId from metadata or order_note ("outletId:orderId")
  let outletId = body.metadata?.outletId;
  let orderId = body.metadata?.orderId;
  if ((!outletId || !orderId) && body.note?.includes(':')) {
    const parts = body.note.split(':');
    outletId = outletId || parts[0]?.trim();
    orderId = orderId || parts[1]?.trim();
  }

  if (!outletId || !orderId) {
    // Still return 200 so Biteship dashboard test pings succeed cleanly
    return res.status(200).json({ ok: true, skipped: 'No outletId/orderId metadata attached.' });
  }

  const dbUrl = (process.env.FIREBASE_DATABASE_URL || process.env.VITE_FIREBASE_DATABASE_URL || '').replace(/\/$/, '');
  const dbSecret = process.env.FIREBASE_DATABASE_SECRET;

  if (!dbUrl) {
    return res.status(500).json({ error: 'FIREBASE_DATABASE_URL is not configured on Vercel.' });
  }

  const mappedStatus = mapBiteshipStatus(body.status);
  const deliveryPatch: Record<string, unknown> = {
    status: mappedStatus,
    biteshipOrderId: body.order_id,
    waybillId: body.courier_waybill_id || body.courier_tracking_id,
    courier: [body.courier_company, body.courier_type].filter(Boolean).join(' ').toUpperCase() || 'GOSEND',
    driverName: body.courier_driver_name || undefined,
    driverPhone: body.courier_driver_phone || undefined,
    vehiclePlate: body.courier_driver_plate_number || undefined,
    trackingUrl: body.courier_link || undefined,
    updatedAt: Date.now(),
  };

  // Strip undefined keys before sending to RTDB REST API
  Object.keys(deliveryPatch).forEach((k) => {
    if (deliveryPatch[k] === undefined) delete deliveryPatch[k];
  });

  try {
    const authQuery = dbSecret ? `?auth=${encodeURIComponent(dbSecret)}` : '';
    const rtdbPatch: Record<string, unknown> = {
      [`outlets/${outletId}/orders/${orderId}/delivery`]: deliveryPatch,
    };
    if (mappedStatus === 'DELIVERED') {
      rtdbPatch[`outlets/${outletId}/orders/${orderId}/orderStatus`] = 'completed';
      rtdbPatch[`outlets/${outletId}/tickets/${orderId}`] = null;
    }

    const r = await fetch(`${dbUrl}/.json${authQuery}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rtdbPatch),
    });

    if (!r.ok) {
      const txt = await r.text();
      return res.status(502).json({ error: 'RTDB PATCH failed', detail: txt });
    }

    return res.status(200).json({ ok: true, outletId, orderId, status: mappedStatus });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Internal webhook error',
    });
  }
}
