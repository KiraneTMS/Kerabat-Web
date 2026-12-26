import React, { useMemo, useState } from 'react';
import { Tag, Search, Lock, X, CheckCircle2, AlertCircle, Percent, Banknote } from 'lucide-react';
import { useEcosystem } from '../../context/EcosystemContext';
import type { AppliedDiscount, DiscountPreset } from '../../types/schema';
import { formatRupiah } from '../../lib/format';
import { ManagerPinModal } from '../ManagerPinModal';

export const DiscountModal: React.FC<{
  open: boolean;
  eligibleSubtotal: number;
  applied: AppliedDiscount[];
  onClose: () => void;
  onApply: (discount: AppliedDiscount) => void;
}> = ({ open, eligibleSubtotal, applied, onClose, onApply }) => {
  const { brand } = useEcosystem();
  const [tab, setTab] = useState<'PRESETS' | 'CUSTOM'>('PRESETS');
  const [query, setQuery] = useState('');
  const [customType, setCustomType] = useState<'PERCENT' | 'FIXED'>('PERCENT');
  const [customValue, setCustomValue] = useState('');
  const [customReason, setCustomReason] = useState('');
  const [error, setError] = useState('');
  const [pendingPinDiscount, setPendingPinDiscount] = useState<AppliedDiscount | null>(null);

  const presets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(brand.discounts)
      .filter((d) => d.active)
      .filter(
        (d) =>
          !q ||
          d.name.toLowerCase().includes(q) ||
          d.code.toLowerCase().includes(q) ||
          d.description.toLowerCase().includes(q)
      );
  }, [brand.discounts, query]);

  if (!open) return null;

  const computePresetAmount = (p: DiscountPreset) => {
    const raw =
      p.type === 'PERCENT' ? Math.round((eligibleSubtotal * p.value) / 100) : p.value;
    return Math.min(raw, p.maxCap || raw, eligibleSubtotal);
  };

  const handleSelectPreset = (p: DiscountPreset) => {
    setError('');
    if (eligibleSubtotal < p.minSpend) {
      setError(`Belum memenuhi min. belanja ${formatRupiah(p.minSpend)}.`);
      return;
    }
    const amt = computePresetAmount(p);
    const disc: AppliedDiscount = {
      kind: 'PRESET',
      presetId: p.id,
      code: p.code,
      name: p.name,
      type: p.type,
      value: p.value,
      amount: amt,
    };
    if (p.requiresPin) {
      setPendingPinDiscount(disc);
      return;
    }
    onApply(disc);
    onClose();
  };

  const handleApplyCustom = () => {
    setError('');
    const num = Number(customValue);
    if (!num || num <= 0) {
      setError('Masukkan nilai diskon yang valid.');
      return;
    }
    if (customType === 'PERCENT' && num > 100) {
      setError('Persentase maksimal 100%.');
      return;
    }
    if (customReason.trim().length < 4) {
      setError('Alasan wajib diisi (min. 4 karakter) untuk audit trail.');
      return;
    }
    const raw =
      customType === 'PERCENT' ? Math.round((eligibleSubtotal * num) / 100) : Math.round(num);
    const amt = Math.min(raw, eligibleSubtotal);
    const disc: AppliedDiscount = {
      kind: 'MANUAL',
      name: customType === 'PERCENT' ? `Manual ${num}%` : `Manual ${formatRupiah(num)}`,
      type: customType,
      value: num,
      amount: amt,
      reason: customReason.trim(),
    };
    // High-value or manual discounts always require Manager PIN
    setPendingPinDiscount(disc);
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
        <div className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-brand-border bg-brand-surface shadow-2xl">
          <div className="tricolor-stripe" />

          {/* Header */}
          <div className="flex items-center justify-between border-b border-brand-border px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-primary-soft text-brand-primary">
                <Tag className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-brand-ink">Apply Discount</h2>
                <p className="text-xs text-brand-muted">
                  Subtotal eligible:{' '}
                  <span className="font-mono font-bold text-brand-ink">
                    {formatRupiah(eligibleSubtotal)}
                  </span>
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-brand-muted hover:bg-brand-canvas"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Two Tabs */}
          <div className="grid grid-cols-2 gap-1.5 bg-brand-canvas p-2">
            <button
              onClick={() => {
                setTab('PRESETS');
                setError('');
              }}
              className={`rounded-xl py-2.5 text-xs font-bold transition ${
                tab === 'PRESETS'
                  ? 'bg-brand-surface text-brand-primary shadow-sm'
                  : 'text-brand-muted hover:text-brand-ink'
              }`}
            >
              Approved Presets
            </button>
            <button
              onClick={() => {
                setTab('CUSTOM');
                setError('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                tab === 'CUSTOM'
                  ? 'bg-brand-surface text-brand-accent shadow-sm'
                  : 'text-brand-muted hover:text-brand-ink'
              }`}
            >
              <Lock className="h-3.5 w-3.5" />
              Custom Manual Input
            </button>
          </div>

          <div className="scroll-thin flex-1 overflow-y-auto p-5">
            {error && (
              <div className="mb-3 flex items-center gap-2 rounded-xl border border-brand-accent/30 bg-brand-accent-soft px-3 py-2.5 text-xs font-semibold text-brand-accent">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            {tab === 'PRESETS' ? (
              <div>
                <div className="relative mb-3">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari nama atau kode promo..."
                    className="w-full rounded-xl border border-brand-border bg-brand-canvas py-2.5 pl-9 pr-3 text-sm outline-none focus:border-brand-primary focus:bg-white"
                  />
                </div>

                <div className="space-y-2.5">
                  {presets.map((p) => {
                    const eligible = eligibleSubtotal >= p.minSpend;
                    const shortfall = Math.max(0, p.minSpend - eligibleSubtotal);
                    const estAmount = computePresetAmount(p);
                    const isApplied = applied.some((a) => a.presetId === p.id);

                    return (
                      <button
                        key={p.id}
                        disabled={!eligible}
                        onClick={() => handleSelectPreset(p)}
                        className={`w-full rounded-2xl border p-3.5 text-left transition ${
                          isApplied
                            ? 'border-brand-primary bg-brand-primary-soft'
                            : eligible
                              ? 'border-brand-border bg-brand-surface hover:border-brand-primary hover:shadow-soft'
                              : 'cursor-not-allowed border-dashed border-brand-border bg-brand-canvas/60 opacity-75'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-extrabold text-brand-ink">{p.name}</span>
                              <span className="rounded-md bg-brand-canvas px-1.5 py-0.5 font-mono text-[10px] font-bold text-brand-muted">
                                {p.code}
                              </span>
                              {p.requiresPin && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-brand-accent-soft px-2 py-0.5 text-[10px] font-bold text-brand-accent">
                                  <Lock className="h-2.5 w-2.5" /> PIN
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-brand-muted">{p.description}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono text-sm font-extrabold text-brand-primary">
                              {p.type === 'PERCENT' ? `${p.value}%` : formatRupiah(p.value)}
                            </p>
                            {eligible && (
                              <p className="text-[11px] font-semibold text-brand-muted">
                                -{formatRupiah(estAmount)}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between text-[11px]">
                          {eligible ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-brand-primary">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {isApplied ? 'Sedang diterapkan' : 'Siap digunakan'}
                            </span>
                          ) : (
                            <span className="font-semibold text-amber-700">
                              Tambah {formatRupiah(shortfall)} lagi untuk membuka promo ini
                            </span>
                          )}
                          <span className="text-brand-muted">Min. {formatRupiah(p.minSpend)}</span>
                        </div>
                      </button>
                    );
                  })}
                  {presets.length === 0 && (
                    <p className="py-6 text-center text-xs text-brand-muted">
                      Tidak ada preset promo yang cocok.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
                  Diskon manual akan tercatat di <strong>Audit Log</strong> dan selalu memerlukan
                  persetujuan <strong>Manager PIN</strong>.
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-brand-ink">Tipe Diskon</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setCustomType('PERCENT')}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-bold transition ${
                        customType === 'PERCENT'
                          ? 'border-brand-primary bg-brand-primary-soft text-brand-primary'
                          : 'border-brand-border bg-brand-surface text-brand-muted'
                      }`}
                    >
                      <Percent className="h-4 w-4" /> Persen (%)
                    </button>
                    <button
                      onClick={() => setCustomType('FIXED')}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-bold transition ${
                        customType === 'FIXED'
                          ? 'border-brand-primary bg-brand-primary-soft text-brand-primary'
                          : 'border-brand-border bg-brand-surface text-brand-muted'
                      }`}
                    >
                      <Banknote className="h-4 w-4" /> Nominal (Rp)
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-brand-ink">
                    Nilai Potongan ({customType === 'PERCENT' ? '%' : 'Rp'})
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={customValue}
                    onChange={(e) => setCustomValue(e.target.value)}
                    placeholder={customType === 'PERCENT' ? 'Contoh: 15' : 'Contoh: 10000'}
                    className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3.5 py-2.5 font-mono text-base font-bold outline-none focus:border-brand-primary focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-brand-ink">
                    Alasan Wajib <span className="text-brand-accent">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                    placeholder="Contoh: Kompensasi tunggu lama / Kerabat owner..."
                    className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3.5 py-2.5 text-sm outline-none focus:border-brand-primary focus:bg-white"
                  />
                </div>

                <button
                  onClick={handleApplyCustom}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-accent py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-accent-hover"
                >
                  <Lock className="h-4 w-4" />
                  Minta Approval Manager PIN &amp; Terapkan
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <ManagerPinModal
        open={Boolean(pendingPinDiscount)}
        title="Approval Diskon"
        subtitle={`Konfirmasi diskon ${pendingPinDiscount?.name} senilai ${formatRupiah(pendingPinDiscount?.amount || 0)}.`}
        onClose={() => setPendingPinDiscount(null)}
        onApproved={(approver) => {
          if (pendingPinDiscount) {
            onApply({ ...pendingPinDiscount, approvedBy: approver.name });
          }
          setPendingPinDiscount(null);
          onClose();
        }}
      />
    </>
  );
};
