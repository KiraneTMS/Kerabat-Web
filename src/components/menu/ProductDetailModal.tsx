import React, { useEffect, useState } from 'react';
import { X, Flame, Plus, Minus, Award, Heart, MessageSquare, CheckCircle2 } from 'lucide-react';
import type { MenuItem } from '../../types/schema';
import { MenuVisual } from './MenuVisual';
import { formatRupiah } from '../../lib/format';

const QUICK_NOTES = ['Pisah sambal', 'Ekstra renyah', 'Tanpa es / sedikit es', 'Sambal banyak'];

export const ProductDetailModal: React.FC<{
  item: MenuItem | null;
  stockLeft: number;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onClose: () => void;
  onConfirmAdd: (
    item: MenuItem,
    opts: { qty: number; modifierName?: string; modifierPrice: number; spice?: MenuItem['spiceLevel']; notes?: string }
  ) => void;
}> = ({ item, stockLeft, isFavorite, onToggleFavorite, onClose, onConfirmAdd }) => {
  const [qty, setQty] = useState(1);
  const [selectedModId, setSelectedModId] = useState<string>('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!item) return;
    setQty(1);
    setSelectedModId(item.modifiers?.[0]?.id || '');
    setNotes('');
  }, [item]);

  if (!item) return null;

  const soldOut = stockLeft <= 0;
  const activeMod = item.modifiers?.find((m) => m.id === selectedModId) || item.modifiers?.[0];
  const unitTotal = item.basePrice + (activeMod?.price || 0);
  const lineTotal = unitTotal * qty;

  const loyaltyHint =
    item.loyaltyCategory === 'MEAL_PACKAGE'
      ? '+1 Stamp Meal Package (10 = 1 Gratis)'
      : item.loyaltyCategory === 'ALACARTE'
        ? '+1 Stamp À La Carte (20 = 1 Gratis)'
        : null;

  const appendNote = (chip: string) => {
    setNotes((prev) => {
      if (prev.toLowerCase().includes(chip.toLowerCase())) return prev;
      return prev.trim() ? `${prev.trim()}, ${chip}` : chip;
    });
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-brand-surface shadow-2xl sm:rounded-3xl border border-brand-border"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Hero Image Area */}
        <div className="relative shrink-0">
          <MenuVisual item={item} aspect="hero" soldOut={soldOut} />
          <div className="absolute left-3 right-3 top-3 flex items-center justify-between">
            <span
              className={`rounded-full px-3 py-1 font-mono text-[11px] font-extrabold shadow-sm ${
                soldOut
                  ? 'bg-brand-accent text-white'
                  : stockLeft <= 5
                    ? 'bg-amber-400 text-amber-950'
                    : 'bg-white/95 text-brand-primary'
              }`}
            >
              {soldOut ? 'SOLD OUT' : `${stockLeft} tersisa`}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onToggleFavorite(item.id)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow-sm transition hover:scale-105"
                aria-label="Toggle favorite"
              >
                <Heart
                  className={`h-4 w-4 ${
                    isFavorite ? 'fill-brand-accent text-brand-accent' : 'text-brand-muted'
                  }`}
                />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-brand-ink shadow-sm transition hover:scale-105"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          {item.badge && !soldOut && (
            <span className="absolute bottom-3 left-3 rounded-full bg-brand-accent px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white shadow">
              {item.badge}
            </span>
          )}
        </div>

        {/* Body */}
        <div className="scroll-thin flex-1 overflow-y-auto p-5 space-y-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold leading-snug text-brand-ink sm:text-xl">
                  {item.name}
                </h2>
                <p className="mt-1 font-mono text-base font-extrabold text-brand-primary">
                  {formatRupiah(item.basePrice)}
                </p>
              </div>
              <span className="shrink-0 rounded-lg bg-brand-canvas px-2 py-1 font-mono text-[10px] font-bold text-brand-muted">
                {item.sku}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-brand-muted sm:text-sm">
              {item.description}
            </p>
            {loyaltyHint && (
              <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-brand-primary-soft px-3 py-1 text-[11px] font-bold text-brand-primary">
                <Award className="h-3.5 w-3.5" /> {loyaltyHint}
              </p>
            )}
          </div>

          {/* Combo / Included Components Preview */}
          {item.prepComponents.length > 1 && (
            <div className="rounded-2xl border border-brand-border bg-brand-canvas/50 p-3">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-brand-muted mb-2">
                Sudah Termasuk
              </p>
              <div className="flex flex-wrap gap-1.5">
                {item.prepComponents.map((pc) => (
                  <span
                    key={pc.label}
                    className="inline-flex items-center gap-1 rounded-full bg-white border border-brand-border px-2.5 py-1 text-[11px] font-semibold text-brand-ink"
                  >
                    <CheckCircle2 className="h-3 w-3 text-brand-primary" />
                    {pc.qty}× {pc.label}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Modifiers / Level Pedas */}
          {item.modifiers && item.modifiers.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand-ink">
                  Pilih Varian / Level Pedas
                </h3>
                <span className="rounded-full bg-brand-accent-soft px-2 py-0.5 text-[10px] font-bold text-brand-accent">
                  Wajib
                </span>
              </div>
              <div className="space-y-2">
                {item.modifiers.map((mod) => {
                  const selected = mod.id === (activeMod?.id || '');
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => setSelectedModId(mod.id)}
                      className={`flex w-full items-center justify-between rounded-2xl border-2 px-4 py-3 text-left transition ${
                        selected
                          ? 'border-brand-primary bg-brand-primary-soft/60'
                          : 'border-brand-border bg-white hover:border-brand-primary/40'
                      }`}
                    >
                      <span className="flex items-center gap-2 text-xs font-bold text-brand-ink sm:text-sm">
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded-full border-2 ${
                            selected ? 'border-brand-primary bg-brand-primary' : 'border-brand-border'
                          }`}
                        >
                          {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                        </span>
                        {mod.spice && mod.spice !== 'ORIGINAL' && (
                          <Flame className="h-3.5 w-3.5 text-brand-accent" />
                        )}
                        {mod.name}
                      </span>
                      <span className="font-mono text-xs font-extrabold text-brand-primary">
                        {mod.price > 0 ? `+${formatRupiah(mod.price)}` : 'Gratis'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Special Notes */}
          <div className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-brand-ink">
              <MessageSquare className="h-3.5 w-3.5 text-brand-muted" /> Catatan Dapur (Opsional)
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_NOTES.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => appendNote(chip)}
                  className="rounded-full border border-brand-border bg-brand-canvas px-2.5 py-1 text-[11px] font-semibold text-brand-ink transition hover:border-brand-primary hover:bg-brand-primary-soft hover:text-brand-primary"
                >
                  + {chip}
                </button>
              ))}
            </div>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Paha bawah kalau masih ada, sambal dipisah..."
              className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3.5 py-2.5 text-xs outline-none focus:border-brand-primary focus:bg-white"
            />
          </div>
        </div>

        {/* Sticky Bottom Quantity & CTA Bar */}
        <div className="shrink-0 border-t border-brand-border bg-brand-surface px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex items-center rounded-2xl border border-brand-border bg-brand-canvas p-1">
              <button
                type="button"
                disabled={qty <= 1}
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-brand-ink shadow-sm transition hover:bg-brand-accent-soft hover:text-brand-accent disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center font-mono text-base font-extrabold text-brand-ink">
                {qty}
              </span>
              <button
                type="button"
                disabled={soldOut || qty >= stockLeft}
                onClick={() => setQty((q) => Math.min(stockLeft, q + 1))}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-brand-ink shadow-sm transition hover:bg-brand-primary-soft hover:text-brand-primary disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={soldOut}
              onClick={() => {
                onConfirmAdd(item, {
                  qty,
                  modifierName: activeMod?.name,
                  modifierPrice: activeMod?.price || 0,
                  spice: activeMod?.spice || item.spiceLevel,
                  notes: notes.trim() || undefined,
                });
                onClose();
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-brand-primary px-4 py-3.5 text-sm font-extrabold text-white shadow-pos transition hover:bg-brand-primary-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-brand-border disabled:text-brand-muted"
            >
              {soldOut ? 'Stok Habis' : `Tambah · ${formatRupiah(lineTotal)}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
