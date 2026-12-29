// Vercel Serverless Function: POST /api/shipping/rates
// Keeps BITESHIP_API_KEY strictly on the server (never exposed to browser).

interface Req {
  method?: string;
  body?: {
    originLat?: number;
    originLng?: number;
    originPostalCode?: number;
    destinationLat?: number;
    destinationLng?: number;
    destinationPostalCode?: number;
    couriers?: string;
    items?: { name: string; value: number; quantity: number; weight?: number }[];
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

  const body = req.body || {};
  const apiKey = (process.env.BITESHIP_API_KEY || '').trim();
  const couriers = (body.couriers || 'gojek,grab,lalamove').trim();

  // Graceful mock mode when BITESHIP_API_KEY is not configured yet on Vercel
  if (!apiKey) {
    return res.status(200).json({
      mode: 'mock',
      message: 'BITESHIP_API_KEY not set — returning sandbox preview rates.',
      pricing: [
        {
          courier_name: 'GoSend',
          courier_code: 'gojek',
          courier_service_name: 'Instant',
          courier_service_code: 'instant',
          duration: '1 – 2 jam',
          price: 18000,
          type: 'instant',
        },
        {
          courier_name: 'GoSend',
          courier_code: 'gojek',
          courier_service_name: 'Same Day',
          courier_service_code: 'same_day',
          duration: '4 – 6 jam',
          price: 12000,
          type: 'same_day',
        },
        {
          courier_name: 'GrabExpress',
          courier_code: 'grab',
          courier_service_name: 'Instant',
          courier_service_code: 'instant',
          duration: '1 – 2 jam',
          price: 19500,
          type: 'instant',
        },
      ],
    });
  }

  const isValidCoord = (v: unknown): v is number =>
    typeof v === 'number' && Number.isFinite(v);
  const isValidPostal = (v: unknown): v is number => {
    const n = Number(v);
    return Number.isInteger(n) && n >= 10000 && n <= 99999;
  };

  const hasOriginCoords = isValidCoord(body.originLat) && isValidCoord(body.originLng);
  const hasDestCoords = isValidCoord(body.destinationLat) && isValidCoord(body.destinationLng);
  const hasOriginPostal = isValidPostal(body.originPostalCode);
  const hasDestPostal = isValidPostal(body.destinationPostalCode);

  const requestedCouriers = couriers.split(',').map((c) => c.trim().toLowerCase());
  const needsCoords = requestedCouriers.some((c) => c === 'gojek' || c === 'grab' || c === 'lalamove');

  if (!hasOriginCoords && !hasOriginPostal) {
    return res.status(400).json({ error: 'Koordinat atau kode pos outlet asal belum diatur.' });
  }
  if (!hasDestCoords && !hasDestPostal) {
    return res.status(400).json({ error: 'Pin koordinat atau kode pos tujuan wajib diisi.' });
  }
  if (needsCoords && (!hasOriginCoords || !hasDestCoords)) {
    const missing: string[] = [];
    if (!hasOriginCoords) {
      missing.push(
        `Asal/Outlet: lat=${body.originLat ?? 'kosong'}, lng=${body.originLng ?? 'kosong'} — isi di Admin > Settings > Outlet Branches`
      );
    }
    if (!hasDestCoords) {
      missing.push(
        `Tujuan/Pelanggan: lat=${body.destinationLat ?? 'kosong'}, lng=${body.destinationLng ?? 'kosong'} — klik Pakai GPS atau tempel link Google Maps`
      );
    }
    return res.status(400).json({
      error: `Koordinat kurang untuk cek ongkir instant: ${missing.join(' | ')}`,
      missingOriginCoords: !hasOriginCoords,
      missingDestinationCoords: !hasDestCoords,
    });
  }

  const environment = apiKey.startsWith('biteship_test') ? 'sandbox' : 'production';

  try {
    const payload: Record<string, unknown> = {
      couriers,
      items: (body.items?.length
        ? body.items
        : [{ name: 'Ayam Goreng Kerabat Order', value: 25000, quantity: 1, weight: 500 }]
      ).map((it) => ({
        name: it.name,
        description: 'Ayam Goreng Kerabat Order',
        value: Math.max(1000, Math.round(it.value || 10000)),
        quantity: Math.max(1, it.quantity || 1),
        weight: Math.max(100, Math.round(it.weight || 500)),
      })),
    };

    if (hasOriginCoords) {
      payload.origin_latitude = body.originLat;
      payload.origin_longitude = body.originLng;
    } else if (hasOriginPostal) {
      payload.origin_postal_code = Number(body.originPostalCode);
    }

    if (hasDestCoords) {
      payload.destination_latitude = body.destinationLat;
      payload.destination_longitude = body.destinationLng;
    } else if (hasDestPostal) {
      payload.destination_postal_code = Number(body.destinationPostalCode);
    }

    const r = await fetch('https://api.biteship.com/v1/rates/couriers', {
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
        error: data?.error || data?.message || 'Biteship rates request failed',
        raw: data,
      });
    }

    return res.status(200).json({
      mode: 'live',
      environment,
      pricing: data.pricing || [],
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Internal server error',
    });
  }
}
