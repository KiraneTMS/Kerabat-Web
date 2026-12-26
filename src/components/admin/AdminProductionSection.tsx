import React, { useMemo, useState } from 'react';
import { Plus, Flame, Trash2 } from 'lucide-react';
import { useEcosystem } from '../../context/EcosystemContext';
import { AdminPageHeader, StatCard } from './AdminShared';
import { formatRupiah, formatDateTime, generateId } from '../../lib/format';
import type { WasteLog } from '../../types/schema';

export const AdminProductionSection: React.FC<{ sub: 'batches' | 'waste' }> = ({ sub }) => {
  const { outlet, outletId, activeOperator, mutateDb, pushToast } = useEcosystem();

  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<WasteLog['category']>('SPOILAGE');
  const [qty, setQty] = useState('1');
  const [unit, setUnit] = useState('pcs');
  const [cost, setCost] = useState('10000');
  const [reason, setReason] = useState('');

  const batches = useMemo(
    () => Object.values(outlet.batches).sort((a, b) => b.droppedAt - a.droppedAt),
    [outlet.batches]
  );

  const wasteLogs = useMemo(
    () => Object.values(outlet.wasteLogs || {}).sort((a, b) => b.createdAt - a.createdAt),
    [outlet.wasteLogs]
  );

  const handleAddWaste = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;
    const entry: WasteLog = {
      id: generateId('wst'),
      itemName: itemName.trim(),
      category,
      qty: Number(qty) || 1,
      unit: unit.trim() || 'pcs',
      estimatedCost: Number(cost) || 0,
      reason: reason.trim() || 'Pencatatan operasional',
      actorName: activeOperator.name,
      createdAt: Date.now(),
    };
    mutateDb((draft) => {
      draft.outlets[outletId].wasteLogs = draft.outlets[outletId].wasteLogs || {};
      draft.outlets[outletId].wasteLogs![entry.id] = entry;
    });
    setItemName('');
    setReason('');
    pushToast('Log waste tersimpan', 'success', formatRupiah(entry.estimatedCost));
  };

  if (sub === 'batches') {
    const totalRaw = batches.reduce((a, b) => a + b.rawDropped, 0);
    const totalYield = batches.reduce((a, b) => a + b.cookedYield, 0);
    const totalWaste = batches.reduce((a, b) => a + b.wasteQty, 0);
    const yieldRate = totalRaw > 0 ? Math.round((totalYield / totalRaw) * 100) : 100;

    return (
      <div className="space-y-5">
        <AdminPageHeader
          title="Fryer Batch History, Warmer Alerts & Yield"
          subtitle="Pantau produktivitas penggorengan, rasio raw-to-cooked yield, dan status warmer holding."
          tier="v1"
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label="Avg. Yield Rate" value={`${yieldRate}%`} tone="primary" hint={`${totalYield}/${totalRaw} pcs layak jual`} />
          <StatCard label="Active / Logged Batches" value={String(batches.length)} />
          <StatCard label="Total Batch Waste" value={`${totalWaste} pcs`} tone={totalWaste > 0 ? 'accent' : 'primary'} />
        </div>
        <div className="overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
          <table className="w-full text-left text-xs">
            <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
              <tr>
                <th className="px-4 py-3">Potongan</th>
                <th className="px-4 py-3">Slot</th>
                <th className="px-4 py-3">Waktu Drop</th>
                <th className="px-4 py-3 text-right">Raw</th>
                <th className="px-4 py-3 text-right">Yield</th>
                <th className="px-4 py-3 text-right">Waste</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {batches.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3 font-bold text-brand-ink flex items-center gap-1.5">
                    <Flame className="h-3.5 w-3.5 text-brand-accent" /> {b.cutName}
                  </td>
                  <td className="px-4 py-3 font-mono">{b.fryerSlot}</td>
                  <td className="px-4 py-3 text-brand-muted">{formatDateTime(b.droppedAt)}</td>
                  <td className="px-4 py-3 text-right font-mono">{b.rawDropped}</td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-brand-primary">{b.cookedYield}</td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-brand-accent">{b.wasteQty}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      b.status === 'EXPIRING' || b.status === 'EXPIRED'
                        ? 'bg-brand-accent-soft text-brand-accent'
                        : b.status === 'FRYING'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-brand-primary-soft text-brand-primary'
                    }`}>
                      {b.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const totalCost = wasteLogs.reduce((a, w) => a + w.estimatedCost, 0);
  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Spoilage, Fryer-Oil Discard, Comps & Staff Meals"
        subtitle="Catat setiap penyusutan bahan, ganti minyak goreng, dan jatah makan karyawan."
        tier="v1"
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Total Entries" value={String(wasteLogs.length)} />
        <StatCard label="Estimated Waste Cost" value={formatRupiah(totalCost)} tone="accent" />
        <StatCard
          label="Oil Discards Logged"
          value={String(wasteLogs.filter((w) => w.category === 'OIL_DISCARD').length)}
          tone="amber"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <form
          onSubmit={handleAddWaste}
          className="rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-soft space-y-3"
        >
          <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-brand-ink">
            <Plus className="h-4 w-4 text-brand-accent" /> Catat Waste / Oil Discard
          </h3>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as WasteLog['category'])}
            className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs font-bold"
          >
            <option value="SPOILAGE">Spoilage / Rusak</option>
            <option value="OIL_DISCARD">Fryer Oil Discard</option>
            <option value="FRY_DEFECT">Gagal Goreng (Defect)</option>
            <option value="COMP">Customer Comp</option>
            <option value="STAFF_MEAL">Staff Meal</option>
          </select>
          <input
            required
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            placeholder="Nama item / bahan"
            className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              placeholder="Qty"
              className="rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono text-xs font-bold"
            />
            <input
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="Unit (pcs/liter)"
              className="rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs"
            />
          </div>
          <input
            type="number"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            placeholder="Estimasi Nilai (Rp)"
            className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono text-xs font-bold"
          />
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Alasan singkat"
            className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs"
          />
          <button type="submit" className="w-full rounded-xl bg-brand-accent py-2.5 text-xs font-bold text-white hover:bg-brand-accent-hover">
            Simpan Log Waste
          </button>
        </form>

        <div className="lg:col-span-2 overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
          <table className="w-full text-left text-xs">
            <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
              <tr>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Item &amp; Alasan</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Est. Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {wasteLogs.map((w) => (
                <tr key={w.id}>
                  <td className="px-4 py-3 text-brand-muted">{formatDateTime(w.createdAt)}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-accent-soft px-2 py-0.5 text-[10px] font-bold text-brand-accent">
                      <Trash2 className="h-3 w-3" /> {w.category}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-brand-ink">{w.itemName}</p>
                    <p className="text-[10px] text-brand-muted">{w.reason} · {w.actorName}</p>
                  </td>
                  <td className="px-4 py-3 text-right font-mono">{w.qty} {w.unit}</td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-brand-accent">{formatRupiah(w.estimatedCost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
