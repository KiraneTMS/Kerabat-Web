import React, { useState } from 'react';
import { Trash2, Plus, Lock } from 'lucide-react';
import { useEcosystem } from '../../context/EcosystemContext';
import { AdminPageHeader } from './AdminShared';
import { formatRupiah, generateId } from '../../lib/format';
import type { OrderChannel, PriceOverride } from '../../types/schema';

export const AdminCatalogSection: React.FC<{ sub: 'menu' | 'price-books' | 'discounts' }> = ({ sub }) => {
  const { brand, brandId, db, saveDiscountPreset, deleteDiscountPreset, mutateDb, pushToast } = useEcosystem();

  // Discount builder state
  const [discName, setDiscName] = useState('');
  const [discCode, setDiscCode] = useState('');
  const [discType, setDiscType] = useState<'PERCENT' | 'FIXED'>('PERCENT');
  const [discValue, setDiscValue] = useState('15');
  const [discMinSpend, setDiscMinSpend] = useState('50000');
  const [discReqPin, setDiscReqPin] = useState(false);

  // Price override state
  const [povMenuId, setPovMenuId] = useState('item_paket_1');
  const [povChannel, setPovChannel] = useState<'ALL' | OrderChannel>('GOFOOD');
  const [povPrice, setPovPrice] = useState('33000');
  const [povLabel, setPovLabel] = useState('Channel Markup');

  const handleSaveOverride = (e: React.FormEvent) => {
    e.preventDefault();
    const rec: PriceOverride = {
      id: generateId('pov'),
      menuItemId: povMenuId,
      channel: povChannel,
      overridePrice: Number(povPrice) || 0,
      label: povLabel.trim(),
      active: true,
    };
    mutateDb((draft) => {
      draft.brands[brandId].priceOverrides = draft.brands[brandId].priceOverrides || {};
      draft.brands[brandId].priceOverrides![rec.id] = rec;
    });
    pushToast('Override harga disimpan', 'success', formatRupiah(rec.overridePrice));
  };

  if (sub === 'price-books') {
    const overrides = Object.values(brand.priceOverrides || {});
    return (
      <div className="space-y-5">
        <AdminPageHeader
          title="Price Books & Channel Overrides"
          subtitle="Override harga per outlet atau markup channel delivery (GoFood, GrabFood, ShopeeFood)."
          tier="v2+"
        />
        <div className="grid gap-4 lg:grid-cols-3">
          <form onSubmit={handleSaveOverride} className="rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-soft space-y-3">
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-brand-ink">
              <Plus className="h-4 w-4 text-brand-primary" /> Tambah Override
            </h3>
            <select value={povMenuId} onChange={(e) => setPovMenuId(e.target.value)} className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs font-bold">
              {Object.values(brand.menuItems).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.shortName} (Base: {formatRupiah(m.basePrice)})
                </option>
              ))}
            </select>
            <select value={povChannel} onChange={(e) => setPovChannel(e.target.value as 'ALL' | OrderChannel)} className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs font-bold">
              <option value="ALL">ALL Channels</option>
              <option value="GOFOOD">GOFOOD</option>
              <option value="GRABFOOD">GRABFOOD</option>
              <option value="SHOPEEFOOD">SHOPEEFOOD</option>
              <option value="ONLINE">ONLINE</option>
            </select>
            <input type="number" value={povPrice} onChange={(e) => setPovPrice(e.target.value)} placeholder="Harga Override (Rp)" className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono text-xs font-bold" />
            <input value={povLabel} onChange={(e) => setPovLabel(e.target.value)} placeholder="Label (e.g. Markup +18%)" className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs" />
            <button type="submit" className="w-full rounded-xl bg-brand-primary py-2.5 text-xs font-bold text-white">
              Simpan Price Override
            </button>
          </form>

          <div className="lg:col-span-2 overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
            <table className="w-full text-left text-xs">
              <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
                <tr>
                  <th className="px-4 py-3">Menu</th>
                  <th className="px-4 py-3">Scope</th>
                  <th className="px-4 py-3 text-right">Base</th>
                  <th className="px-4 py-3 text-right">Override</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {overrides.map((p) => {
                  const menu = brand.menuItems[p.menuItemId];
                  const diff = menu ? p.overridePrice - menu.basePrice : 0;
                  return (
                    <tr key={p.id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-brand-ink">{menu?.shortName || p.menuItemId}</p>
                        <p className="text-[10px] text-brand-muted">{p.label}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] font-bold text-brand-primary">
                        {p.channel} {p.outletId ? `· ${db.outlets[p.outletId]?.meta.code || p.outletId}` : ''}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-brand-muted">
                        {menu ? formatRupiah(menu.basePrice) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-extrabold text-brand-ink">
                        {formatRupiah(p.overridePrice)}
                        {diff !== 0 && (
                          <span className={`ml-1 text-[10px] ${diff > 0 ? 'text-brand-primary' : 'text-brand-accent'}`}>
                            ({diff > 0 ? '+' : ''}{formatRupiah(diff)})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => {
                            mutateDb((draft) => {
                              delete draft.brands[brandId].priceOverrides?.[p.id];
                            });
                          }}
                          className="text-brand-accent hover:opacity-75"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (sub === 'discounts') {
    return (
      <div className="space-y-5">
        <AdminPageHeader
          title="POS Discount List Popup Builder"
          subtitle="Kelola preset promo resmi yang tampil di modal Apply Discount pada kasir POS."
          tier="v1"
        />
        <div className="grid gap-4 lg:grid-cols-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!discName.trim() || !discCode.trim()) return;
              saveDiscountPreset({
                id: generateId('disc'),
                name: discName.trim(),
                code: discCode.trim().toUpperCase(),
                description: `Min. belanja ${formatRupiah(Number(discMinSpend) || 0)}`,
                type: discType,
                value: Number(discValue) || 10,
                maxCap: discType === 'PERCENT' ? 30000 : Number(discValue) || 10000,
                scope: 'ORDER',
                minSpend: Number(discMinSpend) || 0,
                requiresPin: discReqPin,
                stackable: false,
                active: true,
              });
              setDiscName('');
              setDiscCode('');
            }}
            className="rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-soft space-y-3"
          >
            <h3 className="text-sm font-extrabold text-brand-ink">Tambah Preset Diskon</h3>
            <input required value={discName} onChange={(e) => setDiscName(e.target.value)} placeholder="Nama Promo" className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs" />
            <input required value={discCode} onChange={(e) => setDiscCode(e.target.value)} placeholder="Kode (e.g. JUMAT15)" className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <select value={discType} onChange={(e) => setDiscType(e.target.value as 'PERCENT' | 'FIXED')} className="rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs font-bold">
                <option value="PERCENT">Persen (%)</option>
                <option value="FIXED">Fixed (Rp)</option>
              </select>
              <input type="number" value={discValue} onChange={(e) => setDiscValue(e.target.value)} className="rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono text-xs font-bold" />
            </div>
            <input type="number" value={discMinSpend} onChange={(e) => setDiscMinSpend(e.target.value)} placeholder="Min Spend (Rp)" className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono text-xs" />
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={discReqPin} onChange={(e) => setDiscReqPin(e.target.checked)} />
              Wajib Manager PIN
            </label>
            <button type="submit" className="w-full rounded-xl bg-brand-primary py-2.5 text-xs font-bold text-white">
              Simpan Preset
            </button>
          </form>

          <div className="lg:col-span-2 grid gap-3 sm:grid-cols-2 content-start">
            {Object.values(brand.discounts).map((d) => (
              <div key={d.id} className="rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-soft">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-mono text-[10px] font-bold rounded bg-brand-canvas px-2 py-0.5 text-brand-muted">
                      {d.code}
                    </span>
                    {d.requiresPin && (
                      <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-brand-accent-soft px-2 py-0.5 text-[10px] font-bold text-brand-accent">
                        <Lock className="h-2.5 w-2.5" /> PIN
                      </span>
                    )}
                    <h4 className="mt-1.5 text-sm font-extrabold text-brand-ink">{d.name}</h4>
                  </div>
                  <button onClick={() => deleteDiscountPreset(d.id)} className="text-brand-accent">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-1 text-xs text-brand-muted">{d.description}</p>
                <p className="mt-2 font-mono text-base font-extrabold text-brand-primary">
                  {d.type === 'PERCENT' ? `${d.value}%` : formatRupiah(d.value)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Default: Menu, Combos & Modifiers
  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Menu, Combos & Modifiers"
        subtitle="Master katalog lintas outlet beserta kategori loyalitas (20 À La Carte / 10 Paket)."
        tier="v1"
      />
      <div className="overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
        <table className="w-full text-left text-xs">
          <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
            <tr>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Nama Menu</th>
              <th className="px-4 py-3">Tipe</th>
              <th className="px-4 py-3">Loyalitas</th>
              <th className="px-4 py-3 text-right">Harga</th>
              <th className="px-4 py-3 text-right">HPP</th>
              <th className="px-4 py-3 text-right">Aktif</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {Object.values(brand.menuItems).map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3 font-mono font-bold text-brand-muted">{m.sku}</td>
                <td className="px-4 py-3">
                  <p className="font-bold text-brand-ink">{m.name}</p>
                  <p className="text-[10px] text-brand-muted">
                    {m.modifiers?.length ? `${m.modifiers.length} modifiers` : 'No modifiers'}
                  </p>
                </td>
                <td className="px-4 py-3 font-bold">{m.itemType}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-brand-primary-soft px-2 py-0.5 text-[10px] font-bold text-brand-primary">
                    {m.loyaltyCategory}
                  </span>
                </td>
                <td className="px-4 py-3 text-right font-mono font-bold">{formatRupiah(m.basePrice)}</td>
                <td className="px-4 py-3 text-right font-mono text-brand-muted">{formatRupiah(m.costHpp)}</td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => {
                      mutateDb((draft) => {
                        const target = draft.brands[brandId].menuItems[m.id];
                        if (target) target.isActive = !target.isActive;
                      });
                    }}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      m.isActive ? 'bg-brand-primary text-white' : 'bg-brand-border text-brand-muted'
                    }`}
                  >
                    {m.isActive ? 'ON' : 'OFF'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
