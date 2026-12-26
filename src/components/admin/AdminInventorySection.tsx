import React, { useMemo, useState } from 'react';
import { Plus, Truck, ClipboardCheck, Layers } from 'lucide-react';
import { useEcosystem } from '../../context/EcosystemContext';
import { AdminPageHeader, StatCard } from './AdminShared';
import { formatRupiah, formatDateTime, generateId } from '../../lib/format';
import type { OpnameRecord, StockTransfer } from '../../types/schema';

export const AdminInventorySection: React.FC<{
  sub: 'stock' | 'transfers' | 'opname' | 'recipes';
}> = ({ sub }) => {
  const { db, brand, outlet, outletId, activeOperator, adjustStock, mutateDb, pushToast } = useEcosystem();

  // Transfer form
  const [toOutletId, setToOutletId] = useState('agk-bdg-02');
  const [trfItem, setTrfItem] = useState('Tepung Bumbu Kerabat');
  const [trfQty, setTrfQty] = useState('5');
  const [trfUnit, setTrfUnit] = useState('kg');

  // Opname form
  const [opnItemId, setOpnItemId] = useState('stk_dada');
  const [opnPhysical, setOpnPhysical] = useState('14');
  const [opnNotes, setOpnNotes] = useState('');

  const stockList = useMemo(() => Object.values(outlet.stock), [outlet.stock]);
  const transfers = useMemo(
    () => Object.values(outlet.transfers || {}).sort((a, b) => b.createdAt - a.createdAt),
    [outlet.transfers]
  );
  const opnameLogs = useMemo(
    () => Object.values(outlet.opnameLogs || {}).sort((a, b) => b.createdAt - a.createdAt),
    [outlet.opnameLogs]
  );

  const handleCreateTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    const rec: StockTransfer = {
      id: generateId('trf'),
      docNumber: `TRF-2612-${String(transfers.length + 5).padStart(3, '0')}`,
      fromOutletId: outletId,
      toOutletId,
      itemName: trfItem.trim(),
      qty: Number(trfQty) || 1,
      unit: trfUnit.trim() || 'pcs',
      status: 'IN_TRANSIT',
      createdAt: Date.now(),
    };
    mutateDb((draft) => {
      draft.outlets[outletId].transfers = draft.outlets[outletId].transfers || {};
      draft.outlets[outletId].transfers![rec.id] = rec;
    });
    pushToast(`Transfer ${rec.docNumber} dikirim`, 'success');
  };

  const handleRecordOpname = (e: React.FormEvent) => {
    e.preventDefault();
    const stk = outlet.stock[opnItemId];
    if (!stk) return;
    const physical = Math.max(0, Number(opnPhysical) || 0);
    const variance = physical - stk.onHandQty;
    const rec: OpnameRecord = {
      id: generateId('opn'),
      invItemId: stk.id,
      itemName: stk.name,
      unit: stk.unit,
      systemQty: stk.onHandQty,
      physicalQty: physical,
      variance,
      varianceCost: variance * stk.unitCost,
      actorName: activeOperator.name,
      notes: opnNotes.trim() || 'Stock opname rutin',
      createdAt: Date.now(),
    };
    mutateDb((draft) => {
      const o = draft.outlets[outletId];
      o.opnameLogs = o.opnameLogs || {};
      o.opnameLogs[rec.id] = rec;
      if (o.stock[stk.id]) {
        o.stock[stk.id].onHandQty = physical;
        o.stock[stk.id].warmerReadyQty = Math.min(o.stock[stk.id].warmerReadyQty, physical);
        o.stock[stk.id].updatedAt = Date.now();
      }
    });
    setOpnNotes('');
    pushToast('Stock opname diterapkan', 'success', `Selisih: ${variance} ${stk.unit}`);
  };

  if (sub === 'transfers') {
    return (
      <div className="space-y-5">
        <AdminPageHeader
          title="Inter-Outlet Transfers & Dispatch"
          subtitle="Pengiriman stok antar cabang dan tracking status transit."
          tier="v2+"
        />
        <div className="grid gap-4 lg:grid-cols-3">
          <form onSubmit={handleCreateTransfer} className="rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-soft space-y-3">
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-brand-ink">
              <Truck className="h-4 w-4 text-brand-primary" /> Buat Transfer Stok
            </h3>
            <select
              value={toOutletId}
              onChange={(e) => setToOutletId(e.target.value)}
              className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs font-bold"
            >
              {Object.values(db.outlets)
                .filter((o) => o.meta.id !== outletId)
                .map((o) => (
                  <option key={o.meta.id} value={o.meta.id}>
                    Ke: {o.meta.name}
                  </option>
                ))}
            </select>
            <input value={trfItem} onChange={(e) => setTrfItem(e.target.value)} placeholder="Nama item" className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" value={trfQty} onChange={(e) => setTrfQty(e.target.value)} className="rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono text-xs font-bold" />
              <input value={trfUnit} onChange={(e) => setTrfUnit(e.target.value)} className="rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs" />
            </div>
            <button type="submit" className="w-full rounded-xl bg-brand-primary py-2.5 text-xs font-bold text-white">
              Kirim Transfer
            </button>
          </form>

          <div className="lg:col-span-2 overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
            <table className="w-full text-left text-xs">
              <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
                <tr>
                  <th className="px-4 py-3">Dokumen</th>
                  <th className="px-4 py-3">Rute</th>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {transfers.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-3 font-mono font-bold">{t.docNumber}</td>
                    <td className="px-4 py-3 text-brand-muted">
                      {t.fromOutletId} → {t.toOutletId}
                    </td>
                    <td className="px-4 py-3 font-semibold">{t.itemName}</td>
                    <td className="px-4 py-3 text-right font-mono">{t.qty} {t.unit}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        {t.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {t.status === 'IN_TRANSIT' && (
                        <button
                          onClick={() => {
                            mutateDb((draft) => {
                              if (draft.outlets[outletId].transfers?.[t.id]) {
                                draft.outlets[outletId].transfers![t.id].status = 'RECEIVED';
                              }
                            });
                            pushToast(`${t.docNumber} diterima`, 'success');
                          }}
                          className="rounded-lg bg-brand-primary px-2.5 py-1 text-[10px] font-bold text-white"
                        >
                          Mark Received
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (sub === 'opname') {
    const selectedStk = outlet.stock[opnItemId];
    return (
      <div className="space-y-5">
        <AdminPageHeader
          title="Stock Opname & Variance Review"
          subtitle="Bandingkan stok sistem dengan hitungan fisik untuk auto-adjust & audit nilai selisih."
          tier="v1"
        />
        <div className="grid gap-4 lg:grid-cols-3">
          <form onSubmit={handleRecordOpname} className="rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-soft space-y-3">
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-brand-ink">
              <ClipboardCheck className="h-4 w-4 text-brand-primary" /> Input Hitungan Fisik
            </h3>
            <select
              value={opnItemId}
              onChange={(e) => {
                setOpnItemId(e.target.value);
                setOpnPhysical(String(outlet.stock[e.target.value]?.onHandQty ?? 0));
              }}
              className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs font-bold"
            >
              {stockList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (Sistem: {s.onHandQty} {s.unit})
                </option>
              ))}
            </select>
            <div>
              <label className="text-[11px] font-bold text-brand-muted">
                Stok Fisik ({selectedStk?.unit})
              </label>
              <input
                type="number"
                value={opnPhysical}
                onChange={(e) => setOpnPhysical(e.target.value)}
                className="mt-1 w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono text-sm font-bold"
              />
            </div>
            <input
              value={opnNotes}
              onChange={(e) => setOpnNotes(e.target.value)}
              placeholder="Catatan penyebab selisih"
              className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs"
            />
            <button type="submit" className="w-full rounded-xl bg-brand-primary py-2.5 text-xs font-bold text-white">
              Simpan &amp; Adjust Stok
            </button>
          </form>

          <div className="lg:col-span-2 overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
            <table className="w-full text-left text-xs">
              <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
                <tr>
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3 text-right">Sistem</th>
                  <th className="px-4 py-3 text-right">Fisik</th>
                  <th className="px-4 py-3 text-right">Variance</th>
                  <th className="px-4 py-3 text-right">Nilai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {opnameLogs.map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-3 text-brand-muted">{formatDateTime(o.createdAt)}</td>
                    <td className="px-4 py-3">
                      <p className="font-bold">{o.itemName}</p>
                      <p className="text-[10px] text-brand-muted">{o.notes} · {o.actorName}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{o.systemQty}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold">{o.physicalQty}</td>
                    <td className={`px-4 py-3 text-right font-mono font-bold ${o.variance < 0 ? 'text-brand-accent' : 'text-brand-primary'}`}>
                      {o.variance > 0 ? `+${o.variance}` : o.variance} {o.unit}
                    </td>
                    <td className={`px-4 py-3 text-right font-mono font-bold ${o.varianceCost < 0 ? 'text-brand-accent' : 'text-brand-primary'}`}>
                      {formatRupiah(o.varianceCost, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (sub === 'recipes') {
    const subRecipes = stockList.filter((s) => s.kind === 'SUB_RECIPE');
    const menus = Object.values(brand.menuItems);
    return (
      <div className="space-y-5">
        <AdminPageHeader
          title="Multi-Level BOM & Sub-Recipes"
          subtitle="Komposisi resep otomatis untuk pemotongan stok saat pembayaran (termasuk Rp 0 loyalty items)."
          tier="v1"
        />
        <div className="grid gap-3 md:grid-cols-2">
          {subRecipes.map((sr) => (
            <div key={sr.id} className="rounded-2xl border border-brand-primary/30 bg-brand-primary-soft/40 p-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 rounded-md bg-brand-primary px-2 py-0.5 text-[10px] font-bold text-white">
                  <Layers className="h-3 w-3" /> SUB-RECIPE
                </span>
                <span className="font-mono text-xs font-bold text-brand-primary">
                  {formatRupiah(sr.unitCost)} / {sr.unit}
                </span>
              </div>
              <h4 className="mt-2 text-sm font-extrabold text-brand-ink">{sr.name}</h4>
              <p className="mt-1 text-xs text-brand-muted">{sr.recipeSummary}</p>
            </div>
          ))}
        </div>

        <div className="overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
          <table className="w-full text-left text-xs">
            <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
              <tr>
                <th className="px-4 py-3">Menu Item</th>
                <th className="px-4 py-3">BOM Deduction</th>
                <th className="px-4 py-3 text-right">HPP</th>
                <th className="px-4 py-3 text-right">Harga Jual</th>
                <th className="px-4 py-3 text-right">Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {menus.map((m) => {
                const margin = Math.round(((m.basePrice - m.costHpp) / m.basePrice) * 100);
                return (
                  <tr key={m.id}>
                    <td className="px-4 py-3 font-bold text-brand-ink">{m.name}</td>
                    <td className="px-4 py-3 text-[11px] text-brand-muted">
                      {m.bomRef
                        .map((b) => `${b.qty}x ${outlet.stock[b.invItemId]?.name.replace(' (Finished)', '') || b.invItemId}`)
                        .join(' · ')}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{formatRupiah(m.costHpp)}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold">{formatRupiah(m.basePrice)}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-brand-primary">{margin}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Default: Live Stock & Warmer
  const lowCount = stockList.filter((s) => s.onHandQty <= s.minAlertQty).length;
  const totalReserved = stockList.reduce((a, s) => a + s.reservedQty, 0);
  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Live Stock Balances & Warmer Readiness"
        subtitle="Pantau stok siap jual, reservasi keranjang Kiosk/Web (3–5m), dan penyesuaian cepat."
        tier="v1"
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Tracked SKUs" value={String(stockList.length)} />
        <StatCard label="Low / Out of Stock" value={String(lowCount)} tone={lowCount > 0 ? 'accent' : 'primary'} />
        <StatCard label="Soft-Reserved (Active Carts)" value={`${totalReserved} pcs`} tone="amber" />
      </div>
      <div className="overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
        <table className="w-full text-left text-xs">
          <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
            <tr>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Kind</th>
              <th className="px-4 py-3 text-right">On Hand</th>
              <th className="px-4 py-3 text-right">Warmer</th>
              <th className="px-4 py-3 text-right">Reserved</th>
              <th className="px-4 py-3 text-right">Quick Adjust</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {stockList.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3 font-bold text-brand-ink">{s.name}</td>
                <td className="px-4 py-3 font-mono text-[10px] font-bold text-brand-muted">{s.kind}</td>
                <td className={`px-4 py-3 text-right font-mono font-extrabold ${s.onHandQty <= s.minAlertQty ? 'text-brand-accent' : 'text-brand-primary'}`}>
                  {s.onHandQty} {s.unit}
                </td>
                <td className="px-4 py-3 text-right font-mono">{s.warmerReadyQty}</td>
                <td className="px-4 py-3 text-right font-mono text-amber-700">{s.reservedQty}</td>
                <td className="px-4 py-3 text-right space-x-1">
                  <button
                    onClick={() => adjustStock(s.id, 10, 'Quick restock +10')}
                    className="rounded-lg bg-brand-primary-soft px-2 py-1 font-bold text-brand-primary hover:bg-brand-primary hover:text-white"
                  >
                    +10
                  </button>
                  <button
                    onClick={() => adjustStock(s.id, -1, 'Shrinkage -1')}
                    className="rounded-lg bg-brand-accent-soft px-2 py-1 font-bold text-brand-accent hover:bg-brand-accent hover:text-white"
                  >
                    -1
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
