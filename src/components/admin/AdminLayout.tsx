import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, Home, Menu, X, Lock, Store, Layers } from 'lucide-react';
import { useEcosystem } from '../../context/EcosystemContext';
import { BrandMark } from '../BrandMark';
import { FirebaseStatusPill } from '../FirebaseStatusPill';
import {
  ADMIN_NAV_GROUPS,
  isRouteAllowedForRole,
  type AdminNavGroup,
} from '../../config/adminNav';
import type { AdminRoleKey } from '../../types/schema';

export const AdminLayout: React.FC<{
  adminRole: AdminRoleKey;
  setAdminRole: (r: AdminRoleKey) => void;
  children: React.ReactNode;
}> = ({ adminRole, setAdminRole, children }) => {
  const { db, brand, brandId, setBrandId, outlet, outletId, setOutletId } = useEcosystem();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    sales: true,
    purchasing: true,
    inventory: true,
    production: false,
    catalog: false,
    loyalty: false,
    finance: false,
    people: false,
    settings: false,
  });

  // Auto-expand the group matching the active route
  useEffect(() => {
    ADMIN_NAV_GROUPS.forEach((g) => {
      if (g.children?.some((c) => location.pathname === c.path)) {
        setExpanded((prev) => ({ ...prev, [g.id]: true }));
      }
    });
  }, [location.pathname]);

  const toggleGroup = (id: string) =>
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  const canAccess = (path: string) =>
    isRouteAllowedForRole(path, adminRole, brand.config);

  const visibleGroups: AdminNavGroup[] = ADMIN_NAV_GROUPS.map((g) => {
    if (g.children) {
      const allowedChildren = g.children.filter(
        (c) => c.roles.includes(adminRole) && canAccess(c.path)
      );
      if (allowedChildren.length === 0) return null;
      return { ...g, children: allowedChildren };
    }
    if (!g.roles.includes(adminRole) || (g.path && !canAccess(g.path))) return null;
    return g;
  }).filter(Boolean) as AdminNavGroup[];

  const currentPathAllowed = canAccess(location.pathname);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-brand-surface">
      <div className="tricolor-stripe shrink-0" />
      <div className="flex items-center justify-between border-b border-brand-border px-4 py-3.5">
        <Link to="/admin/dashboard" className="flex items-center gap-2.5 min-w-0">
          <BrandMark size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-brand-ink">
              {brand.config.name}
            </p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-brand-primary">
              Management ERP
            </p>
          </div>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1 text-brand-muted lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="scroll-thin flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
        {visibleGroups.map((g) => {
          const Icon = g.icon;
          if (!g.children && g.path) {
            const active = location.pathname === g.path;
            return (
              <Link
                key={g.id}
                to={g.path}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-brand-primary text-white shadow-sm'
                    : 'text-brand-ink hover:bg-brand-canvas'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  {g.label}
                </span>
              </Link>
            );
          }

          const isOpen = Boolean(expanded[g.id]);
          const hasActiveChild = g.children?.some((c) => location.pathname === c.path);

          return (
            <div key={g.id}>
              <button
                onClick={() => toggleGroup(g.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-bold transition ${
                  hasActiveChild
                    ? 'bg-brand-primary-soft text-brand-primary'
                    : 'text-brand-ink hover:bg-brand-canvas'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  {g.label}
                </span>
                {isOpen ? (
                  <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 opacity-70" />
                )}
              </button>

              {isOpen && g.children && (
                <div className="ml-4 mt-1 space-y-0.5 border-l border-brand-border pl-2.5">
                  {g.children.map((child) => {
                    const active = location.pathname === child.path;
                    return (
                      <Link
                        key={child.path}
                        to={child.path}
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center justify-between gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                          active
                            ? 'bg-brand-primary text-white font-bold shadow-sm'
                            : 'text-brand-muted hover:bg-brand-canvas hover:text-brand-ink'
                        }`}
                      >
                        <span className="truncate">{child.label}</span>
                        {child.tier === 'v2+' && (
                          <span
                            className={`shrink-0 rounded px-1 py-0.2 text-[9px] font-bold ${
                              active
                                ? 'bg-white/25 text-white'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            v2+
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Bottom Role Info */}
      <div className="border-t border-brand-border bg-brand-canvas/60 px-3.5 py-3 text-[11px]">
        <div className="flex items-center justify-between">
          <span className="font-bold text-brand-muted">Active Scope</span>
          <span
            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
              adminRole === 'OUTLET_MANAGER'
                ? 'bg-brand-accent-soft text-brand-accent'
                : 'bg-brand-primary-soft text-brand-primary'
            }`}
          >
            {adminRole}
          </span>
        </div>
        <p className="mt-1 text-[10px] text-brand-muted">
          Driven by <code className="font-mono">/brands/{brandId}/config/enabledAdminRoutes</code>
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-brand-canvas">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-brand-border lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] border-r border-brand-border shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Right Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="tricolor-stripe shrink-0 lg:hidden" />

        {/* Top Bar */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-brand-border bg-brand-surface px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-border bg-brand-canvas text-brand-ink lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-brand-muted truncate">
              <span className="font-mono font-semibold text-brand-primary">
                {location.pathname}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FirebaseStatusPill compact />

            {/* Brand switcher (Owner / Super Admin only) */}
            {adminRole !== 'OUTLET_MANAGER' && (
              <label className="hidden items-center gap-1 rounded-xl border border-brand-border bg-brand-canvas px-2 py-1.5 text-[11px] xl:flex">
                <Layers className="h-3.5 w-3.5 text-brand-primary" />
                <select
                  value={brandId}
                  onChange={(e) => setBrandId(e.target.value)}
                  className="bg-transparent font-bold text-brand-ink outline-none"
                >
                  {Object.values(db.brands).map((b) => (
                    <option key={b.config.id} value={b.config.id}>
                      {b.config.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* Outlet switcher */}
            <label className="flex items-center gap-1 rounded-xl border border-brand-border bg-brand-canvas px-2 py-1.5 text-[11px]">
              <Store className="h-3.5 w-3.5 text-brand-accent" />
              <select
                value={outletId}
                onChange={(e) => setOutletId(e.target.value)}
                disabled={adminRole === 'OUTLET_MANAGER'}
                className="bg-transparent font-bold text-brand-ink outline-none disabled:opacity-80"
              >
                {Object.values(db.outlets).map((o) => (
                  <option key={o.meta.id} value={o.meta.id}>
                    {o.meta.code}
                  </option>
                ))}
              </select>
            </label>

            {/* RBAC Preview Switcher */}
            <div className="flex rounded-xl bg-brand-canvas p-0.5 text-[10px] font-bold">
              {(
                [
                  ['SUPERADMIN', 'Super'],
                  ['OWNER', 'Owner'],
                  ['OUTLET_MANAGER', 'Mgr'],
                ] as const
              ).map(([r, label]) => (
                <button
                  key={r}
                  onClick={() => setAdminRole(r)}
                  className={`rounded-lg px-2.5 py-1.5 transition ${
                    adminRole === r
                      ? r === 'OUTLET_MANAGER'
                        ? 'bg-brand-accent text-white shadow-sm'
                        : 'bg-brand-primary text-white shadow-sm'
                      : 'text-brand-muted hover:text-brand-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <Link
              to="/pos"
              className="hidden rounded-xl border border-brand-border bg-brand-canvas px-2.5 py-1.5 text-[11px] font-bold text-brand-ink hover:border-brand-primary sm:block"
            >
              POS →
            </Link>
            <Link
              to="/"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-brand-border bg-brand-canvas text-brand-muted hover:text-brand-ink"
              title="Back to Station Launcher"
            >
              <Home className="h-4 w-4" />
            </Link>
          </div>
        </header>

        {/* Scrollable Route Content */}
        <main className="scroll-thin flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-6xl space-y-5">
            {currentPathAllowed ? (
              children
            ) : (
              <div className="rounded-3xl border border-brand-accent/30 bg-brand-surface p-8 text-center shadow-soft">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-accent-soft text-brand-accent">
                  <Lock className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-lg font-extrabold text-brand-ink">
                  Akses Dibatasi untuk {adminRole}
                </h2>
                <p className="mx-auto mt-1 max-w-md text-xs text-brand-muted">
                  Route <code className="font-mono font-bold text-brand-accent">{location.pathname}</code>{' '}
                  tidak termasuk di dalam <code className="font-mono">enabledAdminRoutes</code> untuk role{' '}
                  <strong>{adminRole}</strong>. Beralih ke Owner / Super Admin untuk mengakses modul tenant-wide ini.
                </p>
                <div className="mt-5 flex justify-center gap-2">
                  <button
                    onClick={() => navigate('/admin/dashboard')}
                    className="rounded-xl border border-brand-border bg-brand-canvas px-4 py-2 text-xs font-bold text-brand-ink"
                  >
                    Kembali ke Dashboard
                  </button>
                  <button
                    onClick={() => setAdminRole('OWNER')}
                    className="rounded-xl bg-brand-primary px-4 py-2 text-xs font-bold text-white"
                  >
                    Preview sebagai Owner
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
