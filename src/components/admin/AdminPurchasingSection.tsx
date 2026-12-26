import React, { useMemo, useState } from 'react';
import { Plus, Upload, CheckCircle2 } from 'lucide-react';
import { useEcosystem } from '../../context/EcosystemContext';
import { AdminPageHeader } from './AdminShared';
import { formatRupiah, formatDateTime } from '../../lib/format';
import type { OutletData, PurchasingDocType } from '../../types/schema';

export type PurchasingSubRoute =
  | 'requests'
  | 'request-items'
  | 'orders'
  | 'central-po'
  | 'advances'
  | 'invoices'
  | 'payments'
  | 'returns'
  | 'simple'
  | 'import';

const META: Record<
  PurchasingSubRoute,
  { title: string; subtitle: string; tier: 'v1' | 'v2+'; bucket?: keyof OutletData['purchasing']; docType?: PurchasingDocType }
> = {
  requests: {
    title: 'Purchase Request (PR)',
    subtitle: 'Permintaan pembelian bahan dari cabang sebelum dikonversi ke PO.',
    tier: 'v1',
    bucket: 'requests',
    docType: 'REQUEST',
  },
  'request-items': {
    title: 'Request Item List (Consolidated Queue)',
    subtitle: 'Agregasi item dari seluruh Purchase Request aktif untuk pembelian gabungan.',
    tier: 'v1',
  },
  orders: {
    title: 'Purchase Order (PO)',
    subtitle: 'Pesanan resmi ke supplier eksternal.',
    tier: 'v1',
    bucket: 'orders',
    docType: 'ORDER',
  },
  'central-po': {
    title: 'Central / Goods PO',
    subtitle: 'Permintaan pasokan langsung ke Central Kitchen / gudang pusat.',
    tier: 'v2+',
    bucket: 'orders',
    docType: 'CENTRAL_PO',
  },
  advances: {
    title: 'Advance Purchase (DP Supplier)',
    subtitle: 'Uang muka pembayaran supplier & rekonsiliasi saldo.',
    tier: 'v2+',
    bucket: 'advances',
    docType: 'ADVANCE',
  },
  invoices: {
    title: 'Purchase Invoice',
    subtitle: 'Tagihan masuk dari supplier & tracking pelunasan.',
    tier: 'v1',
    bucket: 'invoices',
    docType: 'INVOICE',
  },
  payments: {
    title: 'Purchase Payment',
    subtitle: 'Bukti pembayaran hutang supplier yang otomatis masuk ke buku kas.',
    tier: 'v1',
    bucket: 'payments',
    docType: 'PAYMENT',
  },
  returns: {
    title: 'Purchase Return',
    subtitle: 'Retur barang rusak/tidak segar & nota kredit supplier.',
    tier: 'v2+',
    bucket: 'returns',
    docType: 'RETURN',
  },
  simple: {
    title: 'Simple Purchase (Cash Cost & Notes)',
    subtitle: 'Pembelian tunai cepat di pasar/toko terdekat lengkap dengan catatan biaya.',
    tier: 'v1',
    bucket: 'simple',
    docType: 'SIMPLE',
  },
  import: {
    title: 'Import Document',
    subtitle: 'Bulk parser CSV / XLSX untuk unggah massal PR/PO/Invoice supplier.',
    tier: 'v2+',
  },
};

export const AdminPurchasingSection: React.FC<{ sub: PurchasingSubRoute }> = ({ sub }) => {
  const { outlet, addPurchasingDoc, updatePurchasingStatus, pushToast } = useEcosystem();
  const cfg = META[sub];

  const [supplierName, setSupplierName] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [notes, setNotes] = useState('');

  // Consolidated item queue across all PRs
  const consolidatedItems = useMemo(() => {
    const map: Record<string, { name: string; unit: string; qty: number; estCost: number; sources: string[] }> = {};
    Object.values(outlet.purchasing.requests).forEach((pr) => {
      (pr.items || []).forEach((it) => {
        const key = `${it.name}|${it.unit}`;
        if (!map[key]) map[key] = { name: it.name, unit: it.unit, qty: 0, estCost: 0, sources: [] };
        map[key].qty += it.qty;
        map[key].estCost += it.qty * it.unitCost;
        map[key].sources.push(pr.docNumber);
      });
    });
    return Object.values(map);
  }, [outlet.purchasing.requests]);

  if (sub === 'import') {
    return (
      <div className="space-y-5">
        <AdminPageHeader title={cfg.title} subtitle={cfg.subtitle} tier={cfg.tier} />
        <div className="rounded-2xl border-2 border-dashed border-brand-border bg-brand-surface p-10 text-center">
          <Upload className="mx-auto h-10 w-10 text-brand-primary" />
          <h3 className="mt-3 text-base font-extrabold text-brand-ink">Unggah Template CSV / XLSX</h3>
          <p className="mt-1 text-xs text-brand-muted">
            Fitur v2+ bulk parser untuk memproses ratusan baris PR, PO, atau invoice supplier sekaligus.
          </p>
          <button
            onClick={() => pushToast('Parser CSV dijadwalkan di rilis v2+', 'info')}
            className="mt-4 rounded-xl bg-brand-primary px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-primary-hover"
          >
            Pilih File Dokumen
          </button>
        </div>
      </div>
    );
  }

  if (sub === 'request-items') {
    return (
      <div className="space-y-5">
        <AdminPageHeader
          title={cfg.title}
          subtitle={cfg.subtitle}
          tier={cfg.tier}
          actions={
            <button
              onClick={() => {
                if (consolidatedItems.length === 0) return;
                const total = consolidatedItems.reduce((a, i) => a + i.estCost, 0);
                addPurchasingDoc('ORDER', {
                  supplierName: 'Consolidated Multi-PR Supplier',
                  totalAmount: total,
                  notes: `Generated dari ${consolidatedItems.length} item PR`,
                });
              }}
              className="rounded-xl bg-brand-primary px-4 py-2 text-xs font-bold text-white hover:bg-brand-primary-hover"
            >
              Convert Queue → PO
            </button>
          }
        />
        <div className="overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
          <table className="w-full text-left text-xs">
            <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
              <tr>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3 text-right">Total Qty</th>
                <th className="px-4 py-3">Sumber PR</th>
                <th className="px-4 py-3 text-right">Est. Biaya</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {consolidatedItems.map((it) => (
                <tr key={it.name}>
                  <td className="px-4 py-3 font-bold text-brand-ink">{it.name}</td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-brand-primary">
                    {it.qty} {it.unit}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-brand-muted">
                    {it.sources.join(', ')}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold">{formatRupiah(it.estCost)}</td>
                </tr>
              ))}
              {consolidatedItems.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-brand-muted">
                    Belum ada item dari Purchase Request aktif.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const bucket = cfg.bucket!;
  const docType = cfg.docType!;
  const records = Object.values(outlet.purchasing[bucket])
    .filter((r) => {
      if (sub === 'orders') return r.docType === 'ORDER';
      if (sub === 'central-po') return r.docType === 'CENTRAL_PO';
      return true;
    })
    .sort((a, b) => b.createdAt - a.createdAt);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierName.trim() || !Number(totalAmount)) return;
    addPurchasingDoc(docType, {
      supplierName: supplierName.trim(),
      totalAmount: Number(totalAmount),
      notes: notes.trim() || undefined,
    });
    setSupplierName('');
    setTotalAmount('');
    setNotes('');
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader title={cfg.title} subtitle={cfg.subtitle} tier={cfg.tier} />

      <div className="grid gap-4 lg:grid-cols-3">
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-soft space-y-3"
        >
          <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-brand-ink">
            <Plus className="h-4 w-4 text-brand-primary" /> Tambah {cfg.title.split(' (')[0]}
          </h3>
          <input
            required
            value={supplierName}
            onChange={(e) => setSupplierName(e.target.value)}
            placeholder={sub === 'simple' ? 'Toko / Pasar (Cash)' : sub === 'central-po' ? 'Central Kitchen Kerabat' : 'Nama Supplier'}
            className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs"
          />
          <input
            required
            type="number"
            value={totalAmount}
            onChange={(e) => setTotalAmount(e.target.value)}
            placeholder="Total Nilai (Rp)"
            className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono text-xs font-bold"
          />
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Catatan barang / keterangan"
            className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-brand-primary py-2.5 text-xs font-bold text-white hover:bg-brand-primary-hover"
          >
            Simpan Dokumen
          </button>
        </form>

        <div className="lg:col-span-2 overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
          <table className="w-full text-left text-xs">
            <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
              <tr>
                <th className="px-4 py-3">No. Dok</th>
                <th className="px-4 py-3">Supplier / Catatan</th>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3 text-right">Nilai</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {records.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-mono font-bold text-brand-ink">{r.docNumber}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-brand-ink">{r.supplierName}</p>
                    {r.notes && <p className="text-[10px] text-brand-muted">{r.notes}</p>}
                  </td>
                  <td className="px-4 py-3 text-brand-muted">{formatDateTime(r.createdAt)}</td>
                  <td className="px-4 py-3 text-right font-mono font-bold">{formatRupiah(r.totalAmount)}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-primary-soft px-2 py-0.5 text-[10px] font-bold text-brand-primary">
                      {r.status === 'APPROVED' || r.status === 'PAID' ? <CheckCircle2 className="h-3 w-3" /> : null}
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {r.status === 'PENDING' && (
                      <button
                        onClick={() => updatePurchasingStatus(bucket, r.id, 'APPROVED')}
                        className="rounded-lg bg-brand-primary px-2.5 py-1 text-[10px] font-bold text-white"
                      >
                        Approve
                      </button>
                    )}
                    {r.status === 'PARTIAL' && (
                      <button
                        onClick={() => updatePurchasingStatus(bucket, r.id, 'PAID')}
                        className="rounded-lg bg-brand-primary px-2.5 py-1 text-[10px] font-bold text-white"
                      >
                        Mark Paid
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {records.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-brand-muted">
                    Belum ada dokumen pada modul ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
