import React from 'react';
import type { FeatureTier } from '../../config/adminNav';

export const TierBadge: React.FC<{ tier: FeatureTier }> = ({ tier }) =>
  tier === 'v1' ? (
    <span className="inline-flex items-center rounded-full bg-brand-primary-soft px-2 py-0.5 text-[10px] font-bold text-brand-primary">
      v1 MVP
    </span>
  ) : (
    <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
      v2+
    </span>
  );

export const AdminPageHeader: React.FC<{
  title: string;
  subtitle: string;
  tier?: FeatureTier;
  actions?: React.ReactNode;
}> = ({ title, subtitle, tier, actions }) => (
  <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-extrabold tracking-tight text-brand-ink sm:text-xl">
          {title}
        </h2>
        {tier && <TierBadge tier={tier} />}
      </div>
      <p className="mt-0.5 text-xs text-brand-muted">{subtitle}</p>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const StatCard: React.FC<{
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'primary' | 'accent' | 'amber';
}> = ({ label, value, hint, tone = 'default' }) => {
  const cls =
    tone === 'primary'
      ? 'text-brand-primary'
      : tone === 'accent'
        ? 'text-brand-accent'
        : tone === 'amber'
          ? 'text-amber-700'
          : 'text-brand-ink';

  return (
    <div className="rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-soft">
      <p className="text-xs font-semibold text-brand-muted">{label}</p>
      <p className={`mt-1 font-mono text-2xl font-extrabold ${cls}`}>{value}</p>
      {hint && <p className="mt-1 text-[11px] text-brand-muted">{hint}</p>}
    </div>
  );
};
