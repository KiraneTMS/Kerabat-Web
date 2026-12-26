import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useEcosystem } from '../../context/EcosystemContext';
import { AdminPageHeader, StatCard } from './AdminShared';
import { formatRupiah } from '../../lib/format';
import type { FixedAsset } from '../../types/schema';

export const AdminAssetsSection: React.FC = () => {
  const { outlet, addFixedAsset } = useEcosystem();
  const [name, setName] = useState('');
  const [serial, setSerial] = useState('');
  const [cost, setCost] = useState('');
  const [category, setCategory] = useState<FixedAsset['category']>('FRYER');

  const assets = Object.values(outlet.assets);
  const totalValue = assets.reduce((a, x) => a + x.cost, 0);
  const serviceDue = assets.filter((x) => x.condition !== 'GOOD').length;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Fixed Assets Register"
        subtitle="Daftar peralatan cabang (deep fryer, warmer, tablet POS, chiller) dengan nilai perolehan & status kondisi."
        tier="v1"
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Registered Assets" value={String(assets.length)} />
        <StatCard label="Total Asset Value" value={formatRupiah(totalValue)} tone="primary" />
        <StatCard label="Service Due / Maintenance" value={String(serviceDue)} tone={serviceDue > 0 ? 'amber' : 'primary'} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim() || !Number(cost)) return;
            addFixedAsset({
              name: name.trim(),
              category,
              serialNo: serial.trim() || `SN-${Date.now().toString().slice(-4)}`,
              purchaseDate: new Date().toISOString().slice(0, 10),
              cost: Number(cost),
              condition: 'GOOD',
              notes: 'Registrasi aset baru',
            });
            setName('');
            setSerial('');
            setCost('');
          }}
          className="rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-soft space-y-3"
        >
          <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-brand-ink">
            <Plus className="h-4 w-4 text-brand-primary" /> Tambah Aset Tetap
          </h3>
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama peralatan" className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs" />
          <select value={category} onChange={(e) => setCategory(e.target.value as FixedAsset['category'])} className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs font-bold">
            <option value="FRYER">FRYER</option>
            <option value="WARMER">WARMER</option>
            <option value="POS">POS</option>
            <option value="COLD_STORAGE">COLD_STORAGE</option>
            <option value="PREP">PREP</option>
            <option value="FACILITY">FACILITY</option>
          </select>
          <input value={serial} onChange={(e) => setSerial(e.target.value)} placeholder="Serial Number" className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono text-xs" />
          <input required type="number" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="Harga Perolehan (Rp)" className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono text-xs font-bold" />
          <button type="submit" className="w-full rounded-xl bg-brand-primary py-2.5 text-xs font-bold text-white">
            Simpan Aset
          </button>
        </form>

        <div className="lg:col-span-2 grid gap-3 sm:grid-cols-2 content-start">
          {assets.map((a) => (
            <div key={a.id} className="rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-soft">
              <div className="flex items-start justify-between">
                <span className="rounded-md bg-brand-canvas px-2 py-0.5 font-mono text-[10px] font-bold text-brand-muted">
                  {a.category}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    a.condition === 'GOOD'
                      ? 'bg-brand-primary-soft text-brand-primary'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {a.condition}
                </span>
              </div>
              <h4 className="mt-2 text-sm font-extrabold text-brand-ink">{a.name}</h4>
              <p className="font-mono text-[11px] text-brand-muted">SN: {a.serialNo}</p>
              <p className="mt-2 font-mono text-sm font-extrabold text-brand-primary">{formatRupiah(a.cost)}</p>
              <p className="mt-1 text-[11px] text-brand-muted">{a.notes}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
