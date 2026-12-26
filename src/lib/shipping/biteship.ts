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
  pricing: ShippingRateQuote[];
  message?: string;
}

export interface BookShipmentResponse {
  mode: 'live' | 'mock';
  biteshipOrderId: string;
  waybillId: string;
  status: 'WAITING_DRIVER';
  courier: string;
  trackingUrl?: string;
  driverName?: string;
  driverPhone?: string;
  vehiclePlate?: string;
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
 * Automatically falls back to sandbox mock quotes during plain `vite dev`.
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
  try {
    const res = await fetch('/api/shipping/rates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) throw new Error('Non-JSON response (local dev)');
    const data = (await res.json()) as RatesResponse;
    return {
      mode: data.mode || 'live',
      pricing: data.pricing?.length ? data.pricing : FALLBACK_MOCK_RATES,
      message: data.message,
    };
  } catch {
    return {
      mode: 'mock',
      pricing: FALLBACK_MOCK_RATES,
      message: 'Preview mode (no live /api/shipping/rates endpoint reachable).',
    };
  }
}

/**
 * Calls Vercel serverless endpoint POST /api/shipping/book after order is paid.
 * Falls back to a mock booking ID in plain local `vite dev`.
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
  try {
    const res = await fetch('/api/shipping/book', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) throw new Error('Non-JSON response (local dev)');
    return (await res.json()) as BookShipmentResponse;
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
}
