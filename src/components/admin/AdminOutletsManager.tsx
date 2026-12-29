import React, { useState } from 'react';
import {
  Store,
  Plus,
  Pencil,
  Trash2,
  MapPin,
  Phone,
  Mail,
  Clock,
  User,
  ExternalLink,
  X,
  MessageCircle,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { useEcosystem } from '../../context/EcosystemContext';
import { AdminPageHeader, StatCard } from './AdminShared';
import { parseCoordsFromMapUrl } from '../../lib/shipping/biteship';
import type { OutletMeta } from '../../types/schema';

type BranchForm = {
  id?: string;
  name: string;
  code: string;
  address: string;
  city: string;
  district: string;
  postalCode: string;
  mapUrl: string;
  lat: string;
  lng: string;
  phone: string;
  whatsapp: string;
  email: string;
  managerName: string;
  openingHours: string;
  isOnlineOrderOpen: boolean;
  pinThresholdAmount: number;
  pinThresholdPercent: number;
  receiptHeader: string;
  notes: string;
};

const EMPTY_FORM: BranchForm = {
  name: '',
  code: '',
  address: '',
  city: '',
  district: '',
  postalCode: '',
  mapUrl: '',
  lat: '',
  lng: '',
  phone: '',
  whatsapp: '',
  email: '',
  managerName: '',
  openingHours: '09:00 – 22:00 WIB',
  isOnlineOrderOpen: true,
  pinThresholdAmount: 20000,
  pinThresholdPercent: 15,
  receiptHeader: '',
  notes: '',
};

export const AdminOutletsManager: React.FC = () => {
  const {
    db,
    outletId,
    setOutletId,
    toggleOutletOnlineOpen,
    createOutlet,
    updateOutletMeta,
    deleteOutlet,
    pushToast,
  } = useEcosystem();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<BranchForm>(EMPTY_FORM);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const outlets = Object.values(db.outlets);
  const openCount = outlets.filter((o) => o.meta.isOnlineOrderOpen).length;
  const citiesCount = new Set(outlets.map((o) => o.meta.city || o.meta.address.split(',').pop()?.trim()).filter(Boolean)).size;

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (meta: OutletMeta) => {
    setEditingId(meta.id);
    setForm({
      id: meta.id,
      name: meta.name || '',
      code: meta.code || '',
      address: meta.address || '',
      city: meta.city || '',
      district: meta.district || '',
      postalCode: meta.postalCode || '',
      mapUrl: meta.mapUrl || '',
      lat: typeof meta.lat === 'number' && Number.isFinite(meta.lat) ? String(meta.lat) : '',
      lng: typeof meta.lng === 'number' && Number.isFinite(meta.lng) ? String(meta.lng) : '',
      phone: meta.phone || '',
      whatsapp: meta.whatsapp || '',
      email: meta.email || '',
      managerName: meta.managerName || '',
      openingHours: meta.openingHours || '09:00 – 22:00 WIB',
      isOnlineOrderOpen: meta.isOnlineOrderOpen,
      pinThresholdAmount: meta.pinThresholdAmount ?? 20000,
      pinThresholdPercent: meta.pinThresholdPercent ?? 15,
      receiptHeader: meta.receiptHeader || '',
      notes: meta.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.code.trim() || !form.address.trim()) {
      pushToast('Lengkapi nama, kode & alamat cabang', 'warning');
      return;
    }

    const parsedLat = form.lat.trim() !== '' ? Number(form.lat) : undefined;
    const parsedLng = form.lng.trim() !== '' ? Number(form.lng) : undefined;

    const payload = {
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      address: form.address.trim(),
      city: form.city.trim(),
      district: form.district.trim(),
      postalCode: form.postalCode.trim(),
      mapUrl: form.mapUrl.trim(),
      lat: parsedLat !== undefined && Number.isFinite(parsedLat) ? parsedLat : undefined,
      lng: parsedLng !== undefined && Number.isFinite(parsedLng) ? parsedLng : undefined,
      phone: form.phone.trim(),
      whatsapp: form.whatsapp.trim(),
      email: form.email.trim(),
      managerName: form.managerName.trim(),
      openingHours: form.openingHours.trim() || '09:00 – 22:00 WIB',
      isOnlineOrderOpen: form.isOnlineOrderOpen,
      pinThresholdAmount: Number(form.pinThresholdAmount) || 0,
      pinThresholdPercent: Number(form.pinThresholdPercent) || 0,
      receiptHeader: form.receiptHeader.trim(),
      notes: form.notes.trim(),
    };

    if (editingId) {
      updateOutletMeta(editingId, payload);
    } else {
      createOutlet(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Outlet Branches & Location Management"
        subtitle="Tambah, edit, dan kelola alamat, kontak, jam operasional, header struk, serta aturan PIN tiap cabang."
        tier="v1"
        actions={
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-brand-primary-hover"
          >
            <Plus className="h-4 w-4" /> Add Branch
          </button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Total Branches" value={String(outlets.length)} tone="primary" />
        <StatCard label="Online Orders Open" value={`${openCount} / ${outlets.length}`} tone={openCount > 0 ? 'primary' : 'accent'} />
        <StatCard label="Cities / Areas Covered" value={String(citiesCount || 1)} />
      </div>

      {/* Branch Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {outlets.map((o) => {
          const m = o.meta;
          const isCurrent = m.id === outletId;
          const mapLink =
            m.mapUrl || `https://maps.google.com/?q=${encodeURIComponent(`${m.address} ${m.city || ''}`)}`;

          return (
            <div
              key={m.id}
              className={`flex flex-col justify-between rounded-2xl border bg-brand-surface p-5 shadow-soft transition ${
                isCurrent ? 'border-brand-primary ring-1 ring-brand-primary/20' : 'border-brand-border'
              }`}
            >
              <div className="space-y-3">
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-primary-soft text-brand-primary">
                      <Store className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate text-sm font-extrabold text-brand-ink">{m.name}</h3>
                        {isCurrent && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-brand-primary-soft px-2 py-0.5 text-[9px] font-bold text-brand-primary">
                            <CheckCircle2 className="h-2.5 w-2.5" /> ACTIVE
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-[11px] font-bold text-brand-muted">
                        {m.code} · {m.id}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => toggleOutletOnlineOpen(m.id)}
                    className={`shrink-0 rounded-full px-3 py-1 text-[10px] font-bold transition ${
                      m.isOnlineOrderOpen
                        ? 'bg-brand-primary text-white hover:bg-brand-primary-hover'
                        : 'bg-brand-accent-soft text-brand-accent hover:bg-brand-accent hover:text-white'
                    }`}
                  >
                    {m.isOnlineOrderOpen ? 'ONLINE OPEN' : 'PAUSED'}
                  </button>
                </div>

                {/* Location Block */}
                <div className="rounded-xl bg-brand-canvas/70 p-3 text-xs space-y-1.5">
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-accent" />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-brand-ink leading-snug">{m.address}</p>
                      {(m.district || m.city || m.postalCode) && (
                        <p className="text-[11px] text-brand-muted">
                          {[m.district, m.city, m.postalCode].filter(Boolean).join(', ')}
                        </p>
                      )}
                      <a
                        href={mapLink}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-brand-primary hover:underline"
                      >
                        Buka di Google Maps <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <p className="flex items-center gap-1.5 text-brand-muted">
                    <Clock className="h-3.5 w-3.5 text-brand-primary shrink-0" />
                    <span className="truncate font-semibold text-brand-ink">{m.openingHours}</span>
                  </p>
                  <p className="flex items-center gap-1.5 text-brand-muted">
                    <Phone className="h-3.5 w-3.5 text-brand-primary shrink-0" />
                    <span className="truncate font-mono font-semibold text-brand-ink">{m.phone || '—'}</span>
                  </p>
                  <p className="flex items-center gap-1.5 text-brand-muted">
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    <span className="truncate font-mono text-brand-ink">{m.whatsapp || '—'}</span>
                  </p>
                  <p className="flex items-center gap-1.5 text-brand-muted">
                    <Mail className="h-3.5 w-3.5 text-brand-accent shrink-0" />
                    <span className="truncate text-brand-ink">{m.email || '—'}</span>
                  </p>
                  <p className="flex items-center gap-1.5 text-brand-muted">
                    <User className="h-3.5 w-3.5 text-brand-primary shrink-0" />
                    <span className="truncate font-semibold text-brand-ink">{m.managerName || '—'}</span>
                  </p>
                  <p className="flex items-center gap-1.5 text-brand-muted">
                    <ShieldCheck className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                    <span className="truncate font-mono text-brand-ink">
                      PIN: Rp {(m.pinThresholdAmount ?? 20000).toLocaleString('id-ID')} / {m.pinThresholdPercent ?? 15}%
                    </span>
                  </p>
                </div>

                {m.notes && (
                  <p className="text-[11px] italic text-brand-muted border-t border-brand-border/60 pt-2">
                    {m.notes}
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-brand-border/70 pt-3">
                <button
                  onClick={() => setOutletId(m.id)}
                  disabled={isCurrent}
                  className="rounded-lg border border-brand-border bg-brand-canvas px-3 py-1.5 text-[11px] font-bold text-brand-ink hover:border-brand-primary disabled:opacity-50"
                >
                  {isCurrent ? 'Cabang Aktif' : 'Switch ke Cabang Ini'}
                </button>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openEditModal(m)}
                    className="inline-flex items-center gap-1 rounded-lg bg-brand-primary-soft px-3 py-1.5 text-[11px] font-bold text-brand-primary hover:bg-brand-primary hover:text-white transition"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => setConfirmDeleteId(m.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-brand-accent-soft px-2.5 py-1.5 text-[11px] font-bold text-brand-accent hover:bg-brand-accent hover:text-white transition"
                    title="Hapus Cabang"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Branch Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-brand-border bg-brand-surface shadow-2xl">
            <div className="tricolor-stripe shrink-0" />
            <div className="flex items-center justify-between border-b border-brand-border px-5 py-4">
              <div>
                <h3 className="text-base font-extrabold text-brand-ink">
                  {editingId ? 'Edit Outlet Branch' : 'Tambah Cabang Baru'}
                </h3>
                <p className="text-xs text-brand-muted">
                  Tersinkronisasi otomatis ke POS, Online Menu &amp; Firebase RTDB
                </p>
              </div>
              <button onClick={() => setModalOpen(false)} className="rounded-lg p-1.5 text-brand-muted hover:bg-brand-canvas">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="scroll-thin flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="sm:col-span-2 space-y-1">
                  <span className="font-bold text-brand-ink">Nama Cabang *</span>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Contoh: Outlet #03 — Bintaro Sektor 9"
                    className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 outline-none focus:border-brand-primary focus:bg-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-brand-ink">Kode Cabang *</span>
                  <input
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    placeholder="TGR-03"
                    className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono font-bold uppercase outline-none focus:border-brand-primary focus:bg-white"
                  />
                </label>
              </div>

              <div className="space-y-3 rounded-2xl border border-brand-border bg-brand-canvas/40 p-3.5">
                <p className="flex items-center gap-1.5 font-extrabold text-brand-ink">
                  <MapPin className="h-3.5 w-3.5 text-brand-accent" /> Lokasi &amp; Alamat Cabang
                </p>
                <label className="block space-y-1">
                  <span className="font-bold text-brand-muted">Alamat Lengkap *</span>
                  <textarea
                    required
                    rows={2}
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Jl. Boulevard Bintaro Jaya Blok B7 No. 12..."
                    className="w-full rounded-xl border border-brand-border bg-white px-3 py-2 outline-none focus:border-brand-primary"
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="space-y-1">
                    <span className="font-bold text-brand-muted">Kota</span>
                    <input
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      placeholder="Tangerang Selatan"
                      className="w-full rounded-xl border border-brand-border bg-white px-3 py-2 outline-none focus:border-brand-primary"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-brand-muted">Kecamatan / Area</span>
                    <input
                      value={form.district}
                      onChange={(e) => setForm({ ...form, district: e.target.value })}
                      placeholder="Pondok Aren"
                      className="w-full rounded-xl border border-brand-border bg-white px-3 py-2 outline-none focus:border-brand-primary"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-brand-muted">Kode Pos</span>
                    <input
                      value={form.postalCode}
                      onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                      placeholder="15224"
                      className="w-full rounded-xl border border-brand-border bg-white px-3 py-2 font-mono outline-none focus:border-brand-primary"
                    />
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="font-bold text-brand-muted">Google Maps URL (auto-isi koordinat)</span>
                  <input
                    value={form.mapUrl}
                    onChange={(e) => {
                      const val = e.target.value;
                      const parsed = parseCoordsFromMapUrl(val);
                      setForm({
                        ...form,
                        mapUrl: val,
                        ...(parsed ? { lat: String(parsed.lat), lng: String(parsed.lng) } : {}),
                      });
                    }}
                    placeholder="https://maps.google.com/?q=-6.2615,106.8106"
                    className="w-full rounded-xl border border-brand-border bg-white px-3 py-2 outline-none focus:border-brand-primary"
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className="font-bold text-brand-muted">Latitude (Biteship Instant)</span>
                    <input
                      type="number"
                      step="any"
                      value={form.lat}
                      onChange={(e) => setForm({ ...form, lat: e.target.value })}
                      placeholder="-6.2615"
                      className="w-full rounded-xl border border-brand-border bg-white px-3 py-2 font-mono outline-none focus:border-brand-primary"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-brand-muted">Longitude (Biteship Instant)</span>
                    <input
                      type="number"
                      step="any"
                      value={form.lng}
                      onChange={(e) => setForm({ ...form, lng: e.target.value })}
                      placeholder="106.8106"
                      className="w-full rounded-xl border border-brand-border bg-white px-3 py-2 font-mono outline-none focus:border-brand-primary"
                    />
                  </label>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-bold text-brand-muted">Telepon Outlet</span>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="021-7451234"
                    className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono outline-none focus:border-brand-primary focus:bg-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-brand-muted">WhatsApp CS</span>
                  <input
                    value={form.whatsapp}
                    onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                    placeholder="0812-3456-7890"
                    className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono outline-none focus:border-brand-primary focus:bg-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-brand-muted">Email Cabang</span>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="bintaro@ayamgorengkerabat.id"
                    className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 outline-none focus:border-brand-primary focus:bg-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-brand-muted">Branch Manager</span>
                  <input
                    value={form.managerName}
                    onChange={(e) => setForm({ ...form, managerName: e.target.value })}
                    placeholder="Nama PIC / Manager"
                    className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 outline-none focus:border-brand-primary focus:bg-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-brand-muted">Jam Operasional</span>
                  <input
                    value={form.openingHours}
                    onChange={(e) => setForm({ ...form, openingHours: e.target.value })}
                    placeholder="09:00 – 22:00 WIB"
                    className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 outline-none focus:border-brand-primary focus:bg-white"
                  />
                </label>
                <label className="flex items-center gap-2 pt-5 font-bold text-brand-ink">
                  <input
                    type="checkbox"
                    checked={form.isOnlineOrderOpen}
                    onChange={(e) => setForm({ ...form, isOnlineOrderOpen: e.target.checked })}
                  />
                  Terima Pesanan Online Menu
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-bold text-brand-muted">PIN Threshold (Rp)</span>
                  <input
                    type="number"
                    value={form.pinThresholdAmount}
                    onChange={(e) => setForm({ ...form, pinThresholdAmount: Number(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono font-bold"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-brand-muted">PIN Threshold (%)</span>
                  <input
                    type="number"
                    value={form.pinThresholdPercent}
                    onChange={(e) => setForm({ ...form, pinThresholdPercent: Number(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono font-bold"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-bold text-brand-muted">Header Struk Thermal</span>
                <textarea
                  rows={2}
                  value={form.receiptHeader}
                  onChange={(e) => setForm({ ...form, receiptHeader: e.target.value })}
                  placeholder="AYAM GORENG KERABAT&#10;Cabang Bintaro"
                  className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono outline-none focus:border-brand-primary focus:bg-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-bold text-brand-muted">Catatan Tambahan (Parkir, Patokan, dll.)</span>
                <input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Seberang Taman Jajan, tersedia drive-thru"
                  className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 outline-none focus:border-brand-primary focus:bg-white"
                />
              </label>

              <div className="flex justify-end gap-2 border-t border-brand-border pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-brand-border bg-brand-canvas px-4 py-2.5 font-bold text-brand-ink"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-brand-primary px-5 py-2.5 font-extrabold text-white hover:bg-brand-primary-hover"
                >
                  {editingId ? 'Simpan Perubahan' : 'Buat Cabang'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-brand-border bg-brand-surface p-5 shadow-2xl space-y-3">
            <h3 className="text-base font-extrabold text-brand-ink">Hapus Cabang Ini?</h3>
            <p className="text-xs text-brand-muted">
              Cabang <strong>{db.outlets[confirmDeleteId]?.meta.name}</strong> akan dihapus permanen
              dari daftar outlet dan Firebase RTDB.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setConfirmDeleteId(null)}
                className="rounded-xl border border-brand-border px-4 py-2 text-xs font-bold"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  deleteOutlet(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="rounded-xl bg-brand-accent px-4 py-2 text-xs font-bold text-white hover:bg-brand-accent-hover"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
