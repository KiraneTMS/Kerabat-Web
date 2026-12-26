import React, { useState } from 'react';
import { ShieldCheck, X, Delete } from 'lucide-react';
import { useEcosystem } from '../context/EcosystemContext';
import type { StaffUser } from '../types/schema';

export const ManagerPinModal: React.FC<{
  open: boolean;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onApproved: (approver: StaffUser) => void;
}> = ({
  open,
  title = 'Persetujuan Manager PIN',
  subtitle = 'Masukkan PIN 4-digit Super Admin / Outlet Manager untuk melanjutkan.',
  onClose,
  onApproved,
}) => {
  const { verifyManagerPin } = useEcosystem();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleDigit = (d: string) => {
    setError('');
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 4) {
      const approver = verifyManagerPin(next);
      if (approver) {
        setPin('');
        onApproved(approver);
      } else {
        setError('PIN salah atau tidak memiliki akses Manager. (Demo: 1111 / 2222)');
        setTimeout(() => setPin(''), 400);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl bg-brand-surface shadow-2xl border border-brand-border">
        <div className="tricolor-stripe" />
        <div className="p-5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-accent-soft text-brand-accent">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-brand-ink">{title}</h3>
                <p className="text-xs text-brand-muted">{subtitle}</p>
              </div>
            </div>
            <button
              onClick={() => {
                setPin('');
                setError('');
                onClose();
              }}
              className="rounded-lg p-1.5 text-brand-muted hover:bg-brand-canvas"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 flex justify-center gap-3">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`flex h-12 w-12 items-center justify-center rounded-xl border-2 text-xl font-bold transition ${
                  pin.length > idx
                    ? 'border-brand-primary bg-brand-primary-soft text-brand-primary'
                    : 'border-brand-border bg-brand-canvas text-transparent'
                }`}
              >
                •
              </div>
            ))}
          </div>

          {error && (
            <p className="mt-3 rounded-lg bg-brand-accent-soft px-3 py-2 text-center text-xs font-medium text-brand-accent">
              {error}
            </p>
          )}

          <div className="mt-5 grid grid-cols-3 gap-2.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                onClick={() => handleDigit(d)}
                className="h-12 rounded-xl border border-brand-border bg-brand-surface text-lg font-bold text-brand-ink transition hover:bg-brand-primary-soft hover:border-brand-primary active:scale-95"
              >
                {d}
              </button>
            ))}
            <button
              onClick={() => {
                setPin('');
                setError('');
              }}
              className="h-12 rounded-xl border border-brand-border bg-brand-canvas text-xs font-semibold text-brand-muted hover:bg-brand-border/40"
            >
              Clear
            </button>
            <button
              onClick={() => handleDigit('0')}
              className="h-12 rounded-xl border border-brand-border bg-brand-surface text-lg font-bold text-brand-ink transition hover:bg-brand-primary-soft hover:border-brand-primary active:scale-95"
            >
              0
            </button>
            <button
              onClick={() => setPin((p) => p.slice(0, -1))}
              className="flex h-12 items-center justify-center rounded-xl border border-brand-border bg-brand-canvas text-brand-muted hover:bg-brand-border/40"
            >
              <Delete className="h-5 w-5" />
            </button>
          </div>

          <p className="mt-3 text-center text-[11px] text-brand-muted">
            Demo Manager PIN: <span className="font-mono font-bold text-brand-ink">1111</span> (Superadmin) ·{' '}
            <span className="font-mono font-bold text-brand-ink">2222</span> (Outlet Manager)
          </p>
        </div>
      </div>
    </div>
  );
};
