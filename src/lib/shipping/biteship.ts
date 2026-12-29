export interface ShippingRateQuote {
  courier_name: string;
  courier_code: string;
  courier_service_name: string;
  courier_service_code: string;
  duration: string;
  price: number;
  type: string;
}

export interface RatesResponse {
  mode: 'live' | 'mock';
  environment?: 'sandbox' | 'production';
  pricing: ShippingRateQuote[];
  message?: string;
}

export interface BookShipmentResponse {
  mode: 'live' | 'mock';
  environment?: 'sandbox' | 'production';
  biteshipOrderId: string;
  waybillId: string;
  status: 'WAITING_DRIVER';
  courier: string;
  trackingUrl?: string;
  driverName?: string;
  driverPhone?: string;
  vehiclePlate?: string;
}

/**
 * Extracts latitude/longitude from common Google Maps URLs or raw "lat, lng" text.
 */
export function parseCoordsFromMapUrl(input: string): { lat: number; lng: number } | null {
  const s = (input || '').trim();
  if (!s) return null;

  const patterns = [
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|destination|center|query)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/,
  ];

  for (const re of patterns) {
    const m = s.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        return { lat, lng };
      }
    }
  }
  return null;
}

const FALLBACK_MOCK_RATES: ShippingRateQuote[] = [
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
];

/**
 * Calls Vercel serverless endpoint POST /api/shipping/rates.
 * Throws real Biteship API errors when endpoint responds with JSON error.
 * Falls back to preview mock quotes only when /api/shipping/rates is unreachable (plain `vite dev`).
 */
export async function fetchBiteshipRates(params: {
  originLat?: number;
  originLng?: number;
  originPostalCode?: number;
  destinationLat?: number;
  destinationLng?: number;
  destinationPostalCode?: number;
  couriers?: string;
  items: { name: string; value: number; quantity: number; weight?: number }[];
}): Promise<RatesResponse> {
  let res: Response;
  try {
    res = await fetch('/api/shipping/rates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
  } catch {
    return {
      mode: 'mock',
      pricing: FALLBACK_MOCK_RATES,
      message: 'Preview mode (no live /api/shipping/rates endpoint reachable).',
    };
  }

  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    return {
      mode: 'mock',
      pricing: FALLBACK_MOCK_RATES,
      message: 'Preview mode (plain local dev without serverless API).',
    };
  }

  const data = (await res.json()) as RatesResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data?.error || `Biteship rates HTTP ${res.status}`);
  }
  return {
    mode: data.mode || 'live',
    environment: data.environment,
    pricing: data.pricing || [],
    message: data.message,
  };
}

/**
 * Calls Vercel serverless endpoint POST /api/shipping/book after order is created.
 * Throws real Biteship API errors when endpoint responds with JSON error.
 * Falls back to a mock booking ID only in plain local `vite dev`.
 */
export async function bookBiteshipOrder(params: {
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
  courierCompany: string;
  courierType: string;
  items: { name: string; value: number; quantity: number; weight?: number }[];
  orderNote?: string;
}): Promise<BookShipmentResponse> {
  let res: Response;
  try {
    res = await fetch('/api/shipping/book', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
  } catch {
    const fakeId = `MOCK-BTS-${Date.now().toString(36).toUpperCase()}`;
    return {
      mode: 'mock',
      biteshipOrderId: fakeId,
      waybillId: `GK-${Math.floor(100000 + Math.random() * 899999)}`,
      status: 'WAITING_DRIVER',
      courier: `${params.courierCompany.toUpperCase()} ${params.courierType.toUpperCase()}`,
      trackingUrl: `https://biteship.com/track/${fakeId}`,
    };
  }

  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    const fakeId = `MOCK-BTS-${Date.now().toString(36).toUpperCase()}`;
    return {
      mode: 'mock',
      biteshipOrderId: fakeId,
      waybillId: `GK-${Math.floor(100000 + Math.random() * 899999)}`,
      status: 'WAITING_DRIVER',
      courier: `${params.courierCompany.toUpperCase()} ${params.courierType.toUpperCase()}`,
      trackingUrl: `https://biteship.com/track/${fakeId}`,
    };
  }

  const data = (await res.json()) as BookShipmentResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data?.error || `Biteship booking HTTP ${res.status}`);
  }
  return data;
}
