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
  const apiKey = process.env.BITESHIP_API_KEY;
  const couriers = body.couriers || 'gojek,grab,lalamove';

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

  try {
    const payload: Record<string, unknown> = {
      couriers,
      items: (body.items || []).map((it) => ({
        name: it.name,
        description: 'Ayam Goreng Kerabat Order',
        value: Math.max(1000, Math.round(it.value || 10000)),
        quantity: Math.max(1, it.quantity || 1),
        weight: Math.max(100, it.weight || 500),
      })),
    };

    if (body.originLat && body.originLng) {
      payload.origin_latitude = body.originLat;
      payload.origin_longitude = body.originLng;
    } else if (body.originPostalCode) {
      payload.origin_postal_code = Number(body.originPostalCode);
    }

    if (body.destinationLat && body.destinationLng) {
      payload.destination_latitude = body.destinationLat;
      payload.destination_longitude = body.destinationLng;
    } else if (body.destinationPostalCode) {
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
      return res.status(r.status).json({ error: data?.error || 'Biteship rates request failed', raw: data });
    }

    return res.status(200).json({
      mode: 'live',
      pricing: data.pricing || [],
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Internal server error',
    });
  }
}
