import React, { useMemo, useState } from 'react';
import { X, Printer, CheckCircle2, Calculator } from 'lucide-react';
import { useEcosystem } from '../../context/EcosystemContext';
import { formatRupiah, formatDateTime } from '../../lib/format';
import type { ShiftRecord } from '../../types/schema';

const DENOMINATIONS = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500];

export const ShiftCloseModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { outlet, getActiveShift, closeShift } = useEcosystem();
  const [reportType, setReportType] = useState<'X' | 'Z'>('X');
  const [counts, setCounts] = useState<Record<string, number>>({
    '100000': 4,
    '50000': 2,
  });
  const [completedShift, setCompletedShift] = useState<ShiftRecord | null>(null);

  const activeShift = getActiveShift();

  const cashSales = useMemo(() => {
    return Object.values(outlet.orders)
      .filter((o) => o.paymentStatus === 'paid' && o.paymentMethod === 'CASH')
      .reduce((acc, o) => acc + o.totals.grandTotal, 0);
  }, [outlet.orders]);

  const expectedCash = activeShift.openingFloat + cashSales;
  const countedCash = useMemo(
    () => DENOMINATIONS.reduce((acc, d) => acc + d * (counts[String(d)] || 0), 0),
    [counts]
  );
  const variance = countedCash - expectedCash;

  if (!open) return null;

  const handleClose = () => {
    setCompletedShift(null);
    onClose();
  };

  const handleSubmit = () => {
    const rec = closeShift(reportType, countedCash, counts);
    setCompletedShift(rec);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-brand-border bg-brand-surface shadow-2xl">
        <div className="tricolor-stripe" />

        <div className="flex items-center justify-between border-b border-brand-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-primary-soft text-brand-primary">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-brand-ink">Ganti Shift / Hari (X/Z Report)</h2>
              <p className="text-xs text-brand-muted">
                Blind cash count per pecahan &amp; hitung Over / Short otomatis
              </p>
            </div>
          </div>
          <button onClick={handleClose} className="rounded-lg p-1.5 text-brand-muted hover:bg-brand-canvas">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="scroll-thin flex-1 overflow-y-auto p-5">
          {completedShift ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-2xl bg-brand-primary-soft p-4">
                <CheckCircle2 className="h-8 w-8 text-brand-primary shrink-0" />
                <div>
                  <h3 className="text-base font-extrabold text-brand-ink">
                    {completedShift.type}-Report Tersimpan &amp; Disinkronkan ke Admin
                  </h3>
                  <p className="text-xs text-brand-muted">
                    {formatDateTime(Date.now())} · Operator: {completedShift.userName}
                  </p>
                </div>
              </div>

              {/* Thermal slip preview */}
              <div className="mx-auto max-w-sm rounded-xl border border-dashed border-brand-border bg-white p-4 font-mono text-xs text-brand-ink shadow-soft">
                <div className="text-center border-b border-dashed border-brand-border pb-2 mb-2">
                  <p className="font-bold text-sm">AYAM GORENG KERABAT</p>
                  <p>{outlet.meta.name}</p>
                  <p className="font-bold mt-1">*** {completedShift.type}-CLOSING REPORT ***</p>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between"><span>Total Orders</span><span>{completedShift.summary?.orderCount}</span></div>
                  <div className="flex justify-between"><span>Gross Sales</span><span>{formatRupiah(completedShift.summary?.grossSales || 0)}</span></div>
                  <div className="flex justify-between"><span>Manual/Preset Disc.</span><span>-{formatRupiah(completedShift.summary?.manualDiscounts || 0)}</span></div>
                  <div className="flex justify-between"><span>Loyalty Rewards ({completedShift.summary?.loyaltyRewardsCount})</span><span>-{formatRupiah(completedShift.summary?.loyaltyRewardsValue || 0)}</span></div>
                  <div className="flex justify-between font-bold border-t border-dashed border-brand-border pt-1">
                    <span>Net Sales</span><span>{formatRupiah(completedShift.summary?.netSales || 0)}</span>
                  </div>
                  <div className="border-t border-dashed border-brand-border my-1.5" />
                  <div className="flex justify-between"><span>Opening Float</span><span>{formatRupiah(completedShift.openingFloat)}</span></div>
                  <div className="flex justify-between"><span>Cash Sales</span><span>{formatRupiah(completedShift.summary?.cashSales || 0)}</span></div>
                  <div className="flex justify-between"><span>QRIS / E-Wallet</span><span>{formatRupiah((completedShift.summary?.qrisSales || 0) + (completedShift.summary?.ewalletSales || 0))}</span></div>
                  <div className="flex justify-between"><span>Member Deposit</span><span>{formatRupiah(completedShift.summary?.depositSales || 0)}</span></div>
                  <div className="flex justify-between"><span>Online Aggregators</span><span>{formatRupiah(completedShift.summary?.aggregatorSales || 0)}</span></div>
                  <div className="border-t border-dashed border-brand-border my-1.5" />
                  <div className="flex justify-between font-bold"><span>Expected Cash</span><span>{formatRupiah(completedShift.expectedCash)}</span></div>
                  <div className="flex justify-between font-bold"><span>Counted Cash</span><span>{formatRupiah(completedShift.countedCash || 0)}</span></div>
                  <div className={`flex justify-between font-bold ${(completedShift.variance || 0) < 0 ? 'text-brand-accent' : 'text-brand-primary'}`}>
                    <span>OVER / SHORT</span><span>{formatRupiah(completedShift.variance || 0, true)}</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-2.5">
                <button
                  onClick={() => window.print()}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-brand-border bg-brand-surface py-2.5 text-sm font-bold text-brand-ink hover:bg-brand-canvas"
                >
                  <Printer className="h-4 w-4" /> Cetak Thermal Slip
                </button>
                <button
                  onClick={handleClose}
                  className="flex-1 rounded-xl bg-brand-primary py-2.5 text-sm font-bold text-white hover:bg-brand-primary-hover"
                >
                  Selesai
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-brand-canvas p-1.5">
                <button
                  onClick={() => setReportType('X')}
                  className={`rounded-lg py-2 text-xs font-bold transition ${
                    reportType === 'X' ? 'bg-brand-surface text-brand-primary shadow-sm' : 'text-brand-muted'
                  }`}
                >
                  X-Report (Cek Tengah Shift)
                </button>
                <button
                  onClick={() => setReportType('Z')}
                  className={`rounded-lg py-2 text-xs font-bold transition ${
                    reportType === 'Z' ? 'bg-brand-surface text-brand-accent shadow-sm' : 'text-brand-muted'
                  }`}
                >
                  Z-Report (Tutup Shift / Hari)
                </button>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-brand-muted">
                  Hitung Fisik Uang Tunai (Blind Count)
                </h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  {DENOMINATIONS.map((denom) => {
                    const qty = counts[String(denom)] || 0;
                    return (
                      <div
                        key={denom}
                        className="flex items-center justify-between gap-2 rounded-xl border border-brand-border bg-brand-canvas/50 px-3 py-2"
                      >
                        <span className="font-mono text-xs font-bold text-brand-ink">
                          {formatRupiah(denom)}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-brand-muted">×</span>
                          <input
                            type="number"
                            min={0}
                            value={qty || ''}
                            placeholder="0"
                            onChange={(e) =>
                              setCounts((prev) => ({
                                ...prev,
                                [String(denom)]: Math.max(0, parseInt(e.target.value || '0', 10)),
                              }))
                            }
                            className="w-16 rounded-lg border border-brand-border bg-white px-2 py-1 text-center font-mono text-xs font-bold outline-none focus:border-brand-primary"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-2.5 rounded-2xl border border-brand-border bg-brand-canvas p-4 sm:grid-cols-3">
                <div>
                  <p className="text-[11px] font-semibold text-brand-muted">Expected Cash</p>
                  <p className="font-mono text-base font-extrabold text-brand-ink">
                    {reportType === 'Z' ? 'Hidden (Blind)' : formatRupiah(expectedCash)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-brand-muted">Total Dihitung</p>
                  <p className="font-mono text-base font-extrabold text-brand-primary">
                    {formatRupiah(countedCash)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-brand-muted">Over / Short</p>
                  <p
                    className={`font-mono text-base font-extrabold ${
                      reportType === 'Z'
                        ? 'text-brand-muted'
                        : variance < 0
                          ? 'text-brand-accent'
                          : 'text-brand-primary'
                    }`}
                  >
                    {reportType === 'Z' ? 'Tampil saat tutup' : formatRupiah(variance, true)}
                  </p>
                </div>
              </div>

              <button
                onClick={handleSubmit}
                className={`w-full rounded-xl py-3 text-sm font-bold text-white shadow-sm transition ${
                  reportType === 'Z'
                    ? 'bg-brand-accent hover:bg-brand-accent-hover'
                    : 'bg-brand-primary hover:bg-brand-primary-hover'
                }`}
              >
                {reportType === 'Z'
                  ? 'Konfirmasi & Tutup Shift (Z-Report)'
                  : 'Cetak & Simpan X-Report'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
