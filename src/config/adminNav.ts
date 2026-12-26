import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  ShoppingBag,
  Flame,
  ShoppingCart,
  Boxes,
  BookOpen,
  Award,
  Wrench,
  Wallet,
  Users,
  ShieldCheck,
  Settings,
} from 'lucide-react';
import type { AdminRoleKey, BrandConfig } from '../types/schema';

export type FeatureTier = 'v1' | 'v2+';

export interface AdminNavChild {
  path: string;
  label: string;
  tier: FeatureTier;
  roles: AdminRoleKey[];
  hint?: string;
}

export interface AdminNavGroup {
  id: string;
  label: string;
  icon: LucideIcon;
  path?: string;
  tier?: FeatureTier;
  roles: AdminRoleKey[];
  children?: AdminNavChild[];
}

export const DEFAULT_ENABLED_ADMIN_ROUTES: Record<AdminRoleKey, string[]> = {
  SUPERADMIN: ['*'],
  OWNER: [
    '/admin/dashboard',
    '/admin/sales/*',
    '/admin/production/*',
    '/admin/purchasing/*',
    '/admin/inventory/*',
    '/admin/catalog/*',
    '/admin/loyalty/*',
    '/admin/assets',
    '/admin/finance/*',
    '/admin/people/*',
    '/admin/audit-logs',
    '/admin/settings/*',
  ],
  OUTLET_MANAGER: [
    '/admin/dashboard',
    '/admin/sales/orders',
    '/admin/sales/shifts',
    '/admin/production/*',
    '/admin/purchasing/*',
    '/admin/inventory/stock',
    '/admin/inventory/opname',
    '/admin/inventory/transfers',
    '/admin/loyalty/members',
    '/admin/assets',
    '/admin/people/attendance',
    '/admin/audit-logs',
    '/admin/settings/outlets',
  ],
};

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    path: '/admin/dashboard',
    tier: 'v1',
    roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'],
  },
  {
    id: 'sales',
    label: 'Sales',
    icon: ShoppingBag,
    roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'],
    children: [
      { path: '/admin/sales/orders', label: 'Orders & Receipts', tier: 'v1', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
      { path: '/admin/sales/shifts', label: 'X/Z Shifts & Cash', tier: 'v1', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
      { path: '/admin/sales/reconciliation', label: 'Payout Reconciliation', tier: 'v1', roles: ['SUPERADMIN', 'OWNER'] },
    ],
  },
  {
    id: 'production',
    label: 'Production',
    icon: Flame,
    roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'],
    children: [
      { path: '/admin/production/batches', label: 'Fryer Batches & Yield', tier: 'v1', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
      { path: '/admin/production/waste', label: 'Waste, Oil & Comps', tier: 'v1', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
    ],
  },
  {
    id: 'purchasing',
    label: 'Purchasing',
    icon: ShoppingCart,
    roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'],
    children: [
      { path: '/admin/purchasing/requests', label: 'Purchase Request (PR)', tier: 'v1', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
      { path: '/admin/purchasing/request-items', label: 'Request Item List', tier: 'v1', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
      { path: '/admin/purchasing/orders', label: 'Purchase Order (PO)', tier: 'v1', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
      { path: '/admin/purchasing/central-po', label: 'Central / Goods PO', tier: 'v2+', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
      { path: '/admin/purchasing/advances', label: 'Advance Purchase', tier: 'v2+', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
      { path: '/admin/purchasing/invoices', label: 'Purchase Invoice', tier: 'v1', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
      { path: '/admin/purchasing/payments', label: 'Purchase Payment', tier: 'v1', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
      { path: '/admin/purchasing/returns', label: 'Purchase Return', tier: 'v2+', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
      { path: '/admin/purchasing/simple', label: 'Simple Purchase', tier: 'v1', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
      { path: '/admin/purchasing/import', label: 'Import Document', tier: 'v2+', roles: ['SUPERADMIN', 'OWNER'] },
    ],
  },
  {
    id: 'inventory',
    label: 'Inventory',
    icon: Boxes,
    roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'],
    children: [
      { path: '/admin/inventory/stock', label: 'Live Stock & Warmer', tier: 'v1', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
      { path: '/admin/inventory/transfers', label: 'Outlet Transfers', tier: 'v2+', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
      { path: '/admin/inventory/opname', label: 'Stock Opname', tier: 'v1', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
      { path: '/admin/inventory/recipes', label: 'Multi-Level BOM', tier: 'v1', roles: ['SUPERADMIN', 'OWNER'] },
    ],
  },
  {
    id: 'catalog',
    label: 'Catalog',
    icon: BookOpen,
    roles: ['SUPERADMIN', 'OWNER'],
    children: [
      { path: '/admin/catalog/menu', label: 'Menu, Combos & Mod.', tier: 'v1', roles: ['SUPERADMIN', 'OWNER'] },
      { path: '/admin/catalog/price-books', label: 'Price Books & Overrides', tier: 'v2+', roles: ['SUPERADMIN', 'OWNER'] },
      { path: '/admin/catalog/discounts', label: 'POS Discount Builder', tier: 'v1', roles: ['SUPERADMIN', 'OWNER'] },
    ],
  },
  {
    id: 'loyalty',
    label: 'Loyalty',
    icon: Award,
    roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'],
    children: [
      { path: '/admin/loyalty/members', label: 'Members & Stamps', tier: 'v1', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
      { path: '/admin/loyalty/deposits', label: 'Deposits & Liability', tier: 'v1', roles: ['SUPERADMIN', 'OWNER'] },
    ],
  },
  {
    id: 'assets',
    label: 'Fixed Assets',
    icon: Wrench,
    path: '/admin/assets',
    tier: 'v1',
    roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'],
  },
  {
    id: 'finance',
    label: 'Finance',
    icon: Wallet,
    roles: ['SUPERADMIN', 'OWNER'],
    children: [
      { path: '/admin/finance/ledger', label: 'Cash Flow & Ledger', tier: 'v1', roles: ['SUPERADMIN', 'OWNER'] },
      { path: '/admin/finance/ap-ar', label: 'AP / AR & Aging', tier: 'v1', roles: ['SUPERADMIN', 'OWNER'] },
      { path: '/admin/finance/pnl', label: 'Branch & Total P&L', tier: 'v1', roles: ['SUPERADMIN', 'OWNER'] },
    ],
  },
  {
    id: 'people',
    label: 'People',
    icon: Users,
    roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'],
    children: [
      { path: '/admin/people/staff', label: 'Staff Roles & PINs', tier: 'v1', roles: ['SUPERADMIN', 'OWNER'] },
      { path: '/admin/people/attendance', label: 'Attendance (Absen)', tier: 'v1', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
    ],
  },
  {
    id: 'audit-logs',
    label: 'Audit Logs',
    icon: ShieldCheck,
    path: '/admin/audit-logs',
    tier: 'v1',
    roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'],
    children: [
      { path: '/admin/settings/brands', label: 'Brand Themes & Rules', tier: 'v1', roles: ['SUPERADMIN', 'OWNER'] },
      { path: '/admin/settings/outlets', label: 'Outlet Branches', tier: 'v1', roles: ['SUPERADMIN', 'OWNER', 'OUTLET_MANAGER'] },
    ],
  },
];

export function isRouteAllowedForRole(
  routePath: string,
  role: AdminRoleKey,
  brandConfig: BrandConfig
): boolean {
  const patterns =
    brandConfig.enabledAdminRoutes?.[role] || DEFAULT_ENABLED_ADMIN_ROUTES[role] || [];
  return patterns.some((pat) => {
    if (pat === '*') return true;
    if (pat.endsWith('/*')) {
      const prefix = pat.slice(0, -1); // keep trailing slash
      return routePath.startsWith(prefix) || routePath === pat.slice(0, -2);
    }
    return routePath === pat;
  });
}
