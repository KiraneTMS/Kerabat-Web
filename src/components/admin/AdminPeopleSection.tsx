import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useEcosystem } from '../../context/EcosystemContext';
import { AdminPageHeader } from './AdminShared';
import { formatDateTime, formatTime, generateId } from '../../lib/format';
import type { StaffUser, UserRole } from '../../types/schema';

export const AdminPeopleSection: React.FC<{ sub: 'staff' | 'attendance' }> = ({ sub }) => {
  const { brand, brandId, outlet, db, clockInOut, mutateDb, pushToast } = useEcosystem();
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('CASHIER');
  const [pin, setPin] = useState('5555');
  const [assignedOutlet, setAssignedOutlet] = useState(outlet.meta.id);

  if (sub === 'attendance') {
    const logs = Object.values(outlet.attendance).sort((a, b) => b.clockInAt - a.clockInAt);
    return (
      <div className="space-y-5">
        <AdminPageHeader
          title="Attendance Review (Absen)"
          subtitle="Pantau clock-in/clock-out PIN & QR dari terminal POS cabang."
          tier="v1"
        />
        <div className="overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
          <table className="w-full text-left text-xs">
            <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
              <tr>
                <th className="px-4 py-3">Staf</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Shift</th>
                <th className="px-4 py-3">Metode</th>
                <th className="px-4 py-3">Masuk</th>
                <th className="px-4 py-3">Pulang</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {logs.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3 font-bold text-brand-ink">{a.userName}</td>
                  <td className="px-4 py-3 font-mono text-[10px] font-bold text-brand-primary">{a.role}</td>
                  <td className="px-4 py-3">{a.shiftLabel}</td>
                  <td className="px-4 py-3 font-mono text-[11px]">{a.method}</td>
                  <td className="px-4 py-3 font-mono text-brand-muted">{formatDateTime(a.clockInAt)}</td>
                  <td className="px-4 py-3 font-mono">{a.clockOutAt ? formatTime(a.clockOutAt) : <span className="text-brand-primary font-bold">Aktif</span>}</td>
                  <td className="px-4 py-3 text-right">
                    {!a.clockOutAt && (
                      <button
                        onClick={() => clockInOut(a.userId, a.method)}
                        className="rounded-lg bg-brand-accent-soft px-2.5 py-1 text-[10px] font-bold text-brand-accent hover:bg-brand-accent hover:text-white"
                      >
                        Clock Out
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Staff Roles, PINs & Outlet Assignments"
        subtitle="Atur hak akses RBAC dan PIN 4-digit untuk login cepat POS & override Manager."
        tier="v1"
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim() || pin.length !== 4) return;
            const user: StaffUser = {
              id: generateId('stf'),
              name: name.trim(),
              role,
              outletId: assignedOutlet,
              pin,
              qrBadge: `EMP:AGK:${name.trim().slice(0, 5).toUpperCase()}`,
              shiftLabel: 'Pagi',
              isActive: true,
            };
            mutateDb((draft) => {
              draft.brands[brandId].staff[user.id] = user;
            });
            setName('');
            pushToast(`Staf ${user.name} ditambahkan`, 'success', user.role);
          }}
          className="rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-soft space-y-3"
        >
          <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-brand-ink">
            <Plus className="h-4 w-4 text-brand-primary" /> Tambah Staf
          </h3>
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama Lengkap" className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs" />
          <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs font-bold">
            <option value="CASHIER">CASHIER</option>
            <option value="KITCHEN">KITCHEN</option>
            <option value="OUTLET_MANAGER">OUTLET_MANAGER</option>
            <option value="OWNER">OWNER</option>
            <option value="SUPERADMIN">SUPERADMIN</option>
          </select>
          <select value={assignedOutlet} onChange={(e) => setAssignedOutlet(e.target.value)} className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 text-xs font-bold">
            {Object.values(db.outlets).map((o) => (
              <option key={o.meta.id} value={o.meta.id}>{o.meta.name}</option>
            ))}
          </select>
          <input required maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} placeholder="PIN 4-digit" className="w-full rounded-xl border border-brand-border bg-brand-canvas px-3 py-2 font-mono text-xs font-bold" />
          <button type="submit" className="w-full rounded-xl bg-brand-primary py-2.5 text-xs font-bold text-white">
            Simpan Staf
          </button>
        </form>

        <div className="lg:col-span-2 overflow-x-auto rounded-2xl border border-brand-border bg-brand-surface shadow-soft">
          <table className="w-full text-left text-xs">
            <thead className="bg-brand-canvas text-[11px] font-bold uppercase text-brand-muted">
              <tr>
                <th className="px-4 py-3">Nama</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Outlet</th>
                <th className="px-4 py-3">PIN</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {Object.values(brand.staff).map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-bold text-brand-ink">{s.name}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-brand-primary-soft px-2 py-0.5 font-mono text-[10px] font-bold text-brand-primary">
                      {s.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px]">{db.outlets[s.outletId]?.meta.code || s.outletId}</td>
                  <td className="px-4 py-3 font-mono font-bold">•••• ({s.pin})</td>
                  <td className="px-4 py-3">
                    <span className="text-[10px] font-bold text-brand-primary">{s.isActive ? 'ACTIVE' : 'OFF'}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
