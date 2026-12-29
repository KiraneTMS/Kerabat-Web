// Vercel Serverless Function: POST /api/shipping/book
// Books a GoSend / GrabExpress / Lalamove courier via Biteship Orders API.

interface Req {
  method?: string;
  body?: {
    referenceId: string;
    outletId: string;
    originContactName: string;
    originContactPhone: string;
    originAddress: string;
    originLat?: number;
    originLng?: number;
    originPostalCode?: number;
    destinationContactName: string;
    destinationContactPhone: string;
    destinationAddress: string;
    destinationLat?: number;
    destinationLng?: number;
    destinationPostalCode?: number;
    courierCompany: string; // e.g. "gojek"
    courierType: string; // e.g. "instant"
    items: { name: string; value: number; quantity: number; weight?: number }[];
    orderNote?: string;
  };
}

interface Res {
  status: (code: number) => Res;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export default async function handler(req: Req, res: Res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).json({ ok: true });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const b = req.body;
  if (!b?.referenceId || !b.destinationAddress || !b.destinationContactPhone) {
    return res.status(400).json({ error: 'Missing required booking fields.' });
  }

  const apiKey = (process.env.BITESHIP_API_KEY || '').trim();

  if (!apiKey) {
    const fakeId = `MOCK-BTS-${Date.now().toString(36).toUpperCase()}`;
    return res.status(200).json({
      mode: 'mock',
      biteshipOrderId: fakeId,
      waybillId: `GK-${Math.floor(100000 + Math.random() * 899999)}`,
      status: 'WAITING_DRIVER',
      courier: `${(b.courierCompany || 'gojek').toUpperCase()} ${(b.courierType || 'instant').toUpperCase()}`,
      trackingUrl: `https://biteship.com/track/${fakeId}`,
    });
  }

  const normalizePhone = (phone?: string) => (phone || '').replace(/[^\d+]/g, '');
  const isValidCoord = (v: unknown): v is number =>
    typeof v === 'number' && Number.isFinite(v);
  const isValidPostal = (v: unknown): v is number => {
    const n = Number(v);
    return Number.isInteger(n) && n >= 10000 && n <= 99999;
  };

  const courierCompany = (b.courierCompany || 'gojek').toLowerCase();
  const courierType = (b.courierType || 'instant').toLowerCase();
  const isInstant =
    courierCompany === 'gojek' ||
    courierCompany === 'grab' ||
    courierCompany === 'lalamove' ||
    courierType === 'instant' ||
    courierType === 'same_day';

  const hasOriginCoords = isValidCoord(b.originLat) && isValidCoord(b.originLng);
  const hasDestCoords = isValidCoord(b.destinationLat) && isValidCoord(b.destinationLng);

  if (isInstant && (!hasOriginCoords || !hasDestCoords)) {
    const missing: string[] = [];
    if (!hasOriginCoords) {
      missing.push(
        `Asal/Outlet (${b.outletId || 'outlet'}): lat=${b.originLat ?? 'kosong'}, lng=${b.originLng ?? 'kosong'} — isi di Admin > Settings > Outlet Branches`
      );
    }
    if (!hasDestCoords) {
      missing.push(
        `Tujuan/Pelanggan: lat=${b.destinationLat ?? 'kosong'}, lng=${b.destinationLng ?? 'kosong'} — isi pin GPS / link Google Maps saat checkout`
      );
    }
    return res.status(400).json({
      error: `Koordinat kurang untuk kurir instant: ${missing.join(' | ')}`,
      missingOriginCoords: !hasOriginCoords,
      missingDestinationCoords: !hasDestCoords,
    });
  }

  const environment = apiKey.startsWith('biteship_test') ? 'sandbox' : 'production';

  try {
    const payload: Record<string, unknown> = {
      reference_id: b.referenceId,
      shipper_contact_name: b.originContactName,
      shipper_contact_phone: normalizePhone(b.originContactPhone),
      origin_contact_name: b.originContactName,
      origin_contact_phone: normalizePhone(b.originContactPhone),
      origin_address: b.originAddress,
      destination_contact_name: b.destinationContactName,
      destination_contact_phone: normalizePhone(b.destinationContactPhone),
      destination_address: b.destinationAddress,
      courier_company: courierCompany,
      courier_type: courierType,
      delivery_type: 'now',
      order_note: b.orderNote || `${b.outletId}:${b.referenceId}`,
      metadata: {
        outletId: b.outletId,
        orderId: b.referenceId,
      },
      items: (b.items || []).map((it) => ({
        name: it.name,
        description: 'Ayam Goreng Kerabat',
        value: Math.max(1000, Math.round(it.value || 10000)),
        quantity: Math.max(1, it.quantity || 1),
        weight: Math.max(100, Math.round(it.weight || 500)),
      })),
    };

    if (hasOriginCoords) {
      payload.origin_coordinate = { latitude: b.originLat, longitude: b.originLng };
    }
    if (isValidPostal(b.originPostalCode)) {
      payload.origin_postal_code = Number(b.originPostalCode);
    }

    if (hasDestCoords) {
      payload.destination_coordinate = {
        latitude: b.destinationLat,
        longitude: b.destinationLng,
      };
    }
    if (isValidPostal(b.destinationPostalCode)) {
      payload.destination_postal_code = Number(b.destinationPostalCode);
    }

    const r = await fetch('https://api.biteship.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await r.json();
    if (!r.ok) {
      return res.status(r.status).json({
        error: data?.error || data?.message || 'Biteship booking failed',
        raw: data,
      });
    }

    return res.status(200).json({
      mode: 'live',
      environment,
      biteshipOrderId: data.id,
      waybillId: data.courier?.waybill_id || data.courier?.tracking_id || data.id,
      status: 'WAITING_DRIVER',
      courier: `${(data.courier?.company || courierCompany).toUpperCase()} ${(data.courier?.type || courierType).toUpperCase()}`,
      trackingUrl: data.courier?.link || '',
      driverName: data.courier?.driver_name || undefined,
      driverPhone: data.courier?.driver_phone || undefined,
      vehiclePlate: data.courier?.driver_plate_number || undefined,
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Internal server error',
    });
  }
}
