import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';
import { useEcosystem } from '../context/EcosystemContext';

export const ToastBar: React.FC = () => {
  const { toasts, dismissToast } = useEcosystem();
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[90] flex flex-col gap-2 max-w-sm w-full px-3">
      {toasts.map((t) => {
        const icon =
          t.tone === 'success' ? (
            <CheckCircle2 className="h-5 w-5 text-brand-primary shrink-0" />
          ) : t.tone === 'warning' ? (
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
          ) : t.tone === 'error' ? (
            <XCircle className="h-5 w-5 text-brand-accent shrink-0" />
          ) : (
            <Info className="h-5 w-5 text-sky-600 shrink-0" />
          );

        const border =
          t.tone === 'success'
            ? 'border-l-brand-primary'
            : t.tone === 'warning'
              ? 'border-l-amber-500'
              : t.tone === 'error'
                ? 'border-l-brand-accent'
                : 'border-l-sky-500';

        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border border-brand-border border-l-4 ${border} bg-brand-surface p-3 shadow-card`}
          >
            {icon}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-brand-ink">{t.title}</p>
              {t.subtitle && <p className="text-xs text-brand-muted">{t.subtitle}</p>}
            </div>
            <button
              onClick={() => dismissToast(t.id)}
              className="rounded p-0.5 text-brand-muted hover:bg-brand-canvas"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
