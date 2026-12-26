import React from 'react';
import { Palette } from 'lucide-react';
import { useEcosystem } from '../../context/EcosystemContext';
import { AdminPageHeader } from './AdminShared';
import { AdminOutletsManager } from './AdminOutletsManager';
import { DEFAULT_ENABLED_ADMIN_ROUTES } from '../../config/adminNav';
import type { ActiveModules } from '../../types/schema';

export const AdminSettingsSection: React.FC<{ sub: 'brands' | 'outlets' }> = ({ sub }) => {
  const {
    brand,
    brandId,
    updateBrandTheme,
    updateBrandModules,
    updateLoyaltyConfig,
    mutateDb,
    pushToast,
  } = useEcosystem();

  if (sub === 'outlets') {
    return <AdminOutletsManager />;
  }

  const mgrRoutes =
    brand.config.enabledAdminRoutes?.OUTLET_MANAGER ||
    DEFAULT_ENABLED_ADMIN_ROUTES.OUTLET_MANAGER;

  const toggleManagerRoute = (pattern: string) => {
    const exists = mgrRoutes.includes(pattern);
    const next = exists ? mgrRoutes.filter((r) => r !== pattern) : [...mgrRoutes, pattern];
    mutateDb((draft) => {
      draft.brands[brandId].config.enabledAdminRoutes = {
        ...DEFAULT_ENABLED_ADMIN_ROUTES,
        ...(draft.brands[brandId].config.enabledAdminRoutes || {}),
        OUTLET_MANAGER: next,
      };
    });
    pushToast('enabledAdminRoutes diperbarui', 'success', pattern);
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Brand Themes, Tax, Loyalty & Route Maps"
        subtitle={`White-label SaaS config di /brands/${brandId}/config — khusus Owner / Super Admin.`}
        tier="v1"
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-brand-border bg-brand-surface p-5 shadow-soft space-y-4">
          <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-brand-ink">
            <Palette className="h-4 w-4 text-brand-primary" /> Palette &amp; Brand Theme JSON
          </h3>
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'Kerabat Classic', p: '#007A59', a: '#C9241B' },
              { label: 'Deep Emerald', p: '#065F46', a: '#B91C1C' },
              { label: 'Forest Crimson', p: '#14532D', a: '#DC2626' },
            ].map((sw) => (
              <button
                key={sw.label}
                onClick={() => updateBrandTheme({ primary: sw.p, accent: sw.a })}
                className="flex items-center gap-1.5 rounded-xl border border-brand-border px-3 py-2 text-xs font-bold hover:border-brand-primary"
              >
                <span className="h-3.5 w-3.5 rounded-full" style={{ background: sw.p }} />
                <span className="h-3.5 w-3.5 rounded-full" style={{ background: sw.a }} />
                {sw.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-brand-border">
            <label className="space-y-1">
              <span className="font-bold text-brand-muted">À La Carte Threshold</span>
              <input
                type="number"
                value={brand.config.loyaltyConfig.alaCarteThreshold}
                onChange={(e) => updateLoyaltyConfig({ alaCarteThreshold: Math.max(1, Number(e.target.value) || 20) })}
                className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono font-bold"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-brand-muted">Meal Pkg Threshold</span>
              <input
                type="number"
                value={brand.config.loyaltyConfig.mealPkgThreshold}
                onChange={(e) => updateLoyaltyConfig({ mealPkgThreshold: Math.max(1, Number(e.target.value) || 10) })}
                className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono font-bold"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-brand-muted">Tax / PB1 (%)</span>
              <input
                type="number"
                value={Math.round(brand.config.taxRate * 100)}
                onChange={(e) => {
                  mutateDb((draft) => {
                    draft.brands[brandId].config.taxRate = Math.max(0, Number(e.target.value) || 0) / 100;
                  });
                }}
                className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono font-bold"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-brand-muted">Daily Scan Cap</span>
              <input
                type="number"
                value={brand.config.loyaltyConfig.dailyScanLimit}
                onChange={(e) => updateLoyaltyConfig({ dailyScanLimit: Math.max(1, Number(e.target.value) || 3) })}
                className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono font-bold"
              />
            </label>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-brand-border bg-brand-surface p-5 shadow-soft space-y-3">
            <h3 className="text-sm font-extrabold text-brand-ink">Active Station Modules</h3>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(brand.config.activeModules) as (keyof ActiveModules)[]).map((k) => {
                const on = brand.config.activeModules[k];
                return (
                  <button
                    key={k}
                    onClick={() => updateBrandModules({ [k]: !on })}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                      on ? 'bg-brand-primary text-white' : 'bg-brand-canvas text-brand-muted'
                    }`}
                  >
                    {k}: {on ? 'ON' : 'OFF'}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-brand-border bg-brand-surface p-5 shadow-soft space-y-3">
            <h3 className="text-sm font-extrabold text-brand-ink">
              RTDB Route Map: OUTLET_MANAGER
            </h3>
            <p className="text-[11px] text-brand-muted">
              Uji toggle visibilitas sidebar &amp; akses URL langsung untuk akun Outlet Manager.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[
                '/admin/sales/reconciliation',
                '/admin/inventory/recipes',
                '/admin/catalog/*',
                '/admin/loyalty/deposits',
                '/admin/finance/pnl',
                '/admin/settings/brands',
              ].map((pat) => {
                const on = mgrRoutes.includes(pat);
                return (
                  <button
                    key={pat}
                    onClick={() => toggleManagerRoute(pat)}
                    className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] font-bold ${
                      on
                        ? 'border-brand-primary bg-brand-primary-soft text-brand-primary'
                        : 'border-brand-border bg-brand-canvas text-brand-muted'
                    }`}
                  >
                    {on ? 'ALLOW' : 'HIDE'} {pat.replace('/admin', '')}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
