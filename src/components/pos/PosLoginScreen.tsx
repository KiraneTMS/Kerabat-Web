import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Store, Delete, Home, ShieldCheck, ArrowRight } from 'lucide-react';
import { useEcosystem } from '../../context/EcosystemContext';
import { BrandMark } from '../BrandMark';
import { FirebaseStatusPill } from '../FirebaseStatusPill';
import type { StaffUser } from '../../types/schema';

export const PosLoginScreen: React.FC = () => {
  const { db, brand, outletId, loginPosOperator } = useEcosystem();
  const staffList = Object.values(brand.staff).filter((s) => s.isActive);
  const outlets = Object.values(db.outlets);

  const [selectedStaff, setSelectedStaff] = useState<StaffUser>(staffList[0]);
  const [selectedOutletId, setSelectedOutletId] = useState<string>(outletId);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const isCashier = selectedStaff?.role === 'CASHIER';

  const handleSelectStaff = (s: StaffUser) => {
    setSelectedStaff(s);
    setPin('');
    setError('');
    if (s.role === 'CASHIER' && db.outlets[s.outletId]) {
      setSelectedOutletId(s.outletId);
    }
  };

  const handleDigit = (d: string) => {
    setError('');
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 4) {
      if (selectedStaff && selectedStaff.pin === next) {
        loginPosOperator(selectedStaff, isCashier ? selectedStaff.outletId : selectedOutletId);
        return;
      }
      // Also allow typing any valid staff PIN directly
      const byPin = staffList.find((s) => s.pin === next);
      if (byPin) {
        loginPosOperator(byPin, byPin.role === 'CASHIER' ? byPin.outletId : selectedOutletId);
        return;
      }
      setError(`PIN salah untuk ${selectedStaff?.name}. (Demo PIN: ${selectedStaff?.pin})`);
      setTimeout(() => setPin(''), 450);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-brand-canvas">
      <div className="tricolor-stripe shrink-0" />
      <header className="flex items-center justify-between border-b border-brand-border bg-brand-surface px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <BrandMark size="sm" />
          <div>
            <h1 className="text-sm font-extrabold text-brand-ink">
              {brand.config.themeConfig.brandName} — POS Login
            </h1>
            <p className="text-[11px] text-brand-muted">Pilih Operator, Cabang &amp; masukkan PIN 4-digit</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <FirebaseStatusPill compact />
          <Link
            to="/"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-border bg-brand-canvas text-brand-muted hover:text-brand-ink"
          >
            <Home className="h-4 w-4" />
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-4 sm:p-6">
        <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-brand-border bg-brand-surface shadow-card md:grid-cols-12">
          {/* Left: Staff & Branch Picker */}
          <div className="flex flex-col justify-between bg-brand-canvas/60 p-6 md:col-span-6 border-b md:border-b-0 md:border-r border-brand-border space-y-5">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-brand-primary flex items-center gap-1.5">
                <Store className="h-4 w-4" /> 1. Pilih Cabang (Branch)
              </p>
              <select
                value={selectedOutletId}
                disabled={isCashier}
                onChange={(e) => setSelectedOutletId(e.target.value)}
                className="mt-2 w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-sm font-bold text-brand-ink outline-none focus:border-brand-primary disabled:opacity-70"
              >
                {outlets.map((o) => (
                  <option key={o.meta.id} value={o.meta.id}>
                    {o.meta.code} — {o.meta.name.replace(/^Outlet #\d+ — /, '')}
                  </option>
                ))}
              </select>
              {isCashier && (
                <p className="mt-1 text-[11px] text-brand-muted">
                  Kasir terkunci ke cabang penugasan ({db.outlets[selectedStaff.outletId]?.meta.code}).
                </p>
              )}
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-brand-ink">
                2. Pilih Operator
              </p>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {staffList.map((s) => {
                  const active = selectedStaff?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleSelectStaff(s)}
                      className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition ${
                        active
                          ? 'border-brand-primary bg-brand-primary text-white shadow-sm'
                          : 'border-brand-border bg-white text-brand-ink hover:border-brand-primary'
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                          active ? 'bg-white/20 text-white' : 'bg-brand-primary-soft text-brand-primary'
                        }`}
                      >
                        {s.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold">{s.name}</p>
                        <p className={`truncate font-mono text-[10px] font-bold ${active ? 'text-white/80' : 'text-brand-muted'}`}>
                          {s.role}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-brand-border bg-white p-3 text-[11px] text-brand-muted flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 text-brand-primary shrink-0 mt-0.5" />
              <span>
                <strong>Demo PIN:</strong> Superadmin <code className="font-mono font-bold text-brand-ink">1111</code> ·
                Manager <code className="font-mono font-bold text-brand-ink">2222</code> ·
                Cashier <code className="font-mono font-bold text-brand-ink">3333</code> ·
                Kitchen <code className="font-mono font-bold text-brand-ink">4444</code>
              </span>
            </div>
          </div>

          {/* Right: PIN Pad */}
          <div className="flex flex-col justify-center p-6 md:col-span-6">
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-muted">
                3. Masukkan PIN
              </p>
              <h2 className="mt-1 text-lg font-extrabold text-brand-ink">
                {selectedStaff?.name}
              </h2>
              <p className="font-mono text-[11px] font-bold text-brand-primary">
                {selectedStaff?.role} · {db.outlets[selectedOutletId]?.meta.code}
              </p>
            </div>

            <div className="mt-5 flex justify-center gap-3">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className={`flex h-12 w-12 items-center justify-center rounded-xl border-2 text-2xl font-bold transition ${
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
              <p className="mt-3 rounded-xl bg-brand-accent-soft px-3 py-2 text-center text-xs font-bold text-brand-accent">
                {error}
              </p>
            )}

            <div className="mx-auto mt-5 grid w-full max-w-xs grid-cols-3 gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleDigit(d)}
                  className="h-12 rounded-xl border border-brand-border bg-brand-surface text-lg font-extrabold text-brand-ink transition hover:border-brand-primary hover:bg-brand-primary-soft active:scale-95"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setPin('');
                  setError('');
                }}
                className="h-12 rounded-xl border border-brand-border bg-brand-canvas text-xs font-bold text-brand-muted hover:bg-brand-border/40"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="h-12 rounded-xl border border-brand-border bg-brand-surface text-lg font-extrabold text-brand-ink transition hover:border-brand-primary hover:bg-brand-primary-soft active:scale-95"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => setPin((p) => p.slice(0, -1))}
                className="flex h-12 items-center justify-center rounded-xl border border-brand-border bg-brand-canvas text-brand-muted hover:bg-brand-border/40"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                loginPosOperator(
                  selectedStaff,
                  isCashier ? selectedStaff.outletId : selectedOutletId
                )
              }
              className="mx-auto mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-brand-primary hover:underline"
            >
              Quick Demo Login ({selectedStaff?.name}) <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
