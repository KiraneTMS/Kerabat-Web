import React, { useMemo, useState } from 'react';
import { useEcosystem } from '../../context/EcosystemContext';
import { AdminPageHeader } from './AdminShared';
import { formatDateTime } from '../../lib/format';

export const AdminAuditSection: React.FC = () => {
  const { db, brandId, outletId } = useEcosystem();
  const [typeFilter, setTypeFilter] = useState('ALL');

  const logs = useMemo(() => {
    const raw = db.auditLogs[brandId]?.[outletId] || {};
    return Object.values(raw)
      .filter((l) => typeFilter === 'ALL' || l.type === typeFilter)
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [db.auditLogs, brandId, outletId, typeFilter]);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Immutable Audit Logs"
        subtitle={`Path RTDB: /auditLogs/${brandId}/${outletId} — append-only, tidak dapat diubah atau dihapus.`}
        tier="v1"
        actions={
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl border border-brand-border bg-brand-surface px-3 py-2 text-xs font-bold"
          >
            <option value="ALL">Semua Tipe</option>
            <option value="discount">discount</option>
            <option value="void">void</option>
            <option value="loyalty_scan">loyalty_scan</option>
            <option value="loyalty_redeem">loyalty_redeem</option>
            <option value="shift_close">shift_close</option>
            <option value="stock_waste">stock_waste</option>
            <option value="purchasing">purchasing</option>
            <option value="deposit">deposit</option>
            <option value="sync">sync</option>
          </select>
        }
      />

      <div className="space-y-2">
        {logs.map((log) => (
          <div
            key={log.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand-border bg-brand-surface px-4 py-3 text-xs shadow-soft"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-brand-primary-soft px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-brand-primary">
                  {log.type}
                </span>
                <span className="font-bold text-brand-ink">{log.summary}</span>
              </div>
              <p className="mt-1 text-[10px] text-brand-muted">
                Actor: <strong className="text-brand-ink">{log.actorName}</strong>
                {log.approverName ? ` · Approved by: ${log.approverName}` : ''}
              </p>
            </div>
            <span className="font-mono text-[11px] text-brand-muted shrink-0">
              {formatDateTime(log.createdAt)}
            </span>
          </div>
        ))}
        {logs.length === 0 && (
          <div className="rounded-2xl border border-brand-border bg-brand-surface p-8 text-center text-xs text-brand-muted">
            Belum ada entri audit log untuk filter ini.
          </div>
        )}
      </div>
    </div>
  );
};
