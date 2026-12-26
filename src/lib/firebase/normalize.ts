import type { BrandData, OutletData, RootDatabase, Member, Order, MenuItem } from '../../types/schema';

/**
 * Firebase Realtime Database strips empty objects `{}` and empty arrays `[]` on write.
 * These normalizers guarantee every expected collection exists when snapshots return from RTDB,
 * preventing `TypeError: Cannot convert undefined or null to object` across all stations.
 */
export function normalizeBrandData(raw: BrandData): BrandData {
  const members: Record<string, Member> = {};
  Object.entries(raw.members || {}).forEach(([id, m]) => {
    members[id] = {
      ...m,
      vouchers: Array.isArray(m.vouchers) ? m.vouchers : Object.values(m.vouchers || {}),
    };
  });

  const menuItems: Record<string, MenuItem> = {};
  Object.entries(raw.menuItems || {}).forEach(([id, item]) => {
    menuItems[id] = {
      ...item,
      bomRef: Array.isArray(item.bomRef) ? item.bomRef : Object.values(item.bomRef || {}),
      prepComponents: Array.isArray(item.prepComponents)
        ? item.prepComponents
        : Object.values(item.prepComponents || {}),
      modifiers: item.modifiers
        ? Array.isArray(item.modifiers)
          ? item.modifiers
          : Object.values(item.modifiers)
        : undefined,
    };
  });

  return {
    ...raw,
    categories: raw.categories || {},
    menuItems,
    discounts: raw.discounts || {},
    members,
    staff: raw.staff || {},
    priceOverrides: raw.priceOverrides || {},
  };
}

export function normalizeOutletData(raw: OutletData): OutletData {
  const orders: Record<string, Order> = {};
  Object.entries(raw.orders || {}).forEach(([id, o]) => {
    orders[id] = {
      ...o,
      items: Array.isArray(o.items) ? o.items : Object.values(o.items || {}),
      discounts: Array.isArray(o.discounts) ? o.discounts : Object.values(o.discounts || {}),
    };
  });

  const tickets: OutletData['tickets'] = {};
  Object.entries(raw.tickets || {}).forEach(([id, t]) => {
    tickets[id] = {
      ...t,
      checks: t.checks || {},
    };
  });

  const p = raw.purchasing || ({} as Partial<OutletData['purchasing']>);

  return {
    ...raw,
    stock: raw.stock || {},
    reservations: raw.reservations || {},
    batches: raw.batches || {},
    orders,
    tickets,
    shifts: raw.shifts || {},
    attendance: raw.attendance || {},
    deposits: raw.deposits || {},
    purchasing: {
      requests: p.requests || {},
      orders: p.orders || {},
      advances: p.advances || {},
      invoices: p.invoices || {},
      payments: p.payments || {},
      returns: p.returns || {},
      simple: p.simple || {},
    },
    assets: raw.assets || {},
    finance: raw.finance || {},
    wasteLogs: raw.wasteLogs || {},
    transfers: raw.transfers || {},
    opnameLogs: raw.opnameLogs || {},
    settlements: raw.settlements || {},
  };
}

export function normalizeRootDb(raw: RootDatabase): RootDatabase {
  const brands: Record<string, BrandData> = {};
  Object.entries(raw.brands || {}).forEach(([id, b]) => {
    brands[id] = normalizeBrandData(b);
  });

  const outlets: Record<string, OutletData> = {};
  Object.entries(raw.outlets || {}).forEach(([id, o]) => {
    outlets[id] = normalizeOutletData(o);
  });

  return {
    brands,
    outlets,
    auditLogs: raw.auditLogs || {},
  };
}
