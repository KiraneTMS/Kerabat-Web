import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Flame,
  Clock,
  Check,
  Lock,
  AlertTriangle,
  Trash2,
  Plus,
  Home,
  CheckCircle2,
  Timer,
  Gift,
} from 'lucide-react';
import { useEcosystem } from '../context/EcosystemContext';
import { formatDuration, formatTime } from '../lib/format';
import type { FryerBatch } from '../types/schema';

export const KitchenPage: React.FC = () => {
  const {
    outlet,
    toggleTicketCheck,
    bumpTicket,
    dropBatch,
    finishBatchCooking,
    markBatchExpiredWaste,
  } = useEcosystem();

  const [now, setNow] = useState(() => Date.now());
  const [dropModalCut, setDropModalCut] = useState<string | null>(null);
  const [dropQty, setDropQty] = useState(12);
  const [dropSlot, setDropSlot] = useState('Fryer #2');
  const [yieldBatch, setYieldBatch] = useState<FryerBatch | null>(null);
  const [cookedInput, setCookedInput] = useState(12);
  const [wasteInput, setWasteInput] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const tickets = useMemo(
    () => Object.values(outlet.tickets).sort((a, b) => a.startedAt - b.startedAt),
    [outlet.tickets]
  );

  // Aggregate total needed cuts/items across all active unchecked CO checks
  const aggregatedNeeds = useMemo(() => {
    const map: Record<string, number> = {};
    tickets.forEach((t) => {
      Object.values(t.checks).forEach((chk) => {
        if (chk.checked) return;
        const key = chk.label.split(' (')[0].replace(/^Paket \d+ — /, '');
        map[key] = (map[key] || 0) + chk.qty;
      });
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [tickets]);

  const activeBatches = useMemo(
    () =>
      Object.values(outlet.batches)
        .filter((b) => b.status !== 'EXPIRED' && b.status !== 'DEPLETED')
        .sort((a, b) => a.warmerExpiresAt - b.warmerExpiresAt),
    [outlet.batches]
  );

  const trackedCuts = useMemo(
    () => Object.values(outlet.stock).filter((s) => s.kind === 'FINISHED_CUT'),
    [outlet.stock]
  );

  const getIncomingDemand = (cutName: string) => {
    const clean = cutName.replace(' (Finished)', '').replace('Ayam ', '').toLowerCase();
    return aggregatedNeeds
      .filter(([label]) => label.toLowerCase().includes(clean.split(' ')[0]))
      .reduce((acc, [, qty]) => acc + qty, 0);
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0C1210] text-slate-100">
      {/* Tricolor hairline */}
      <div className="tricolor-stripe shrink-0" />

      {/* Top Bar + Live Item Aggregation Strip */}
      <header className="shrink-0 border-b border-white/10 bg-[#121A17] px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-primary text-white shadow-lg">
              <Flame className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-white">
                Production &amp; Kitchen CO Checklist
              </h1>
              <p className="text-xs text-emerald-300/80">
                {outlet.meta.name} · Live SLA &amp; Batch Fryer Monitor
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-xl bg-white/5 px-3 py-2 font-mono text-sm font-bold text-white sm:flex">
              <Clock className="h-4 w-4 text-emerald-400" />
              {formatTime(now)}
            </div>
            <Link
              to="/pos"
              className="flex min-h-[44px] items-center rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-bold text-white hover:bg-white/10"
            >
              POS →
            </Link>
            <Link
              to="/"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
              aria-label="Home"
            >
              <Home className="h-5 w-5" />
            </Link>
          </div>
        </div>

        {/* Item Aggregation Strip */}
        <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-0.5">
          <span className="shrink-0 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
            Total Needed:
          </span>
          {aggregatedNeeds.length === 0 ? (
            <span className="text-xs text-slate-400">Semua item checklist sudah terpenuhi</span>
          ) : (
            aggregatedNeeds.map(([label, qty]) => (
              <div
                key={label}
                className="flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-950/60 px-3 py-1.5 text-sm font-extrabold"
              >
                <span className="font-mono text-base text-amber-300">{qty}</span>
                <span className="text-white">{label}</span>
              </div>
            ))
          )}
        </div>
      </header>

      {/* Split Screen Workspace */}
      <div className="flex flex-1 flex-col overflow-hidden lg:flex-row">
        {/* LEFT: Batch Fryer & Warmer Tracking */}
        <aside className="kitchen-scroll scroll-thin flex w-full shrink-0 flex-col overflow-y-auto border-b border-white/10 bg-[#101714] p-4 lg:w-[360px] lg:border-b-0 lg:border-r">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-emerald-300">
              Batch Fryer / Warmer
            </h2>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-white">
              {activeBatches.length} Active
            </span>
          </div>

          {/* Demand-driven Drop Batch alerts */}
          <div className="space-y-2.5 mb-4">
            {trackedCuts.map((stk) => {
              const demand = getIncomingDemand(stk.name);
              const needsDrop = stk.warmerReadyQty < Math.max(4, demand);
              return (
                <div
                  key={stk.id}
                  className={`rounded-2xl border p-3 ${
                    needsDrop
                      ? 'border-red-500/60 bg-red-950/35'
                      : 'border-white/10 bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-extrabold text-white">
                        {stk.name.replace(' (Finished)', '')}
                      </p>
                      <p className="text-xs text-slate-300">
                        Warmer:{' '}
                        <span className="font-mono font-bold text-emerald-300">
                          {stk.warmerReadyQty}
                        </span>{' '}
                        · Needed:{' '}
                        <span className="font-mono font-bold text-amber-300">{demand}</span>
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setDropModalCut(stk.id);
                        setDropQty(12);
                      }}
                      className={`flex min-h-[48px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold text-white transition active:scale-95 ${
                        needsDrop
                          ? 'bg-brand-accent hover:bg-red-600'
                          : 'bg-brand-primary hover:bg-emerald-600'
                      }`}
                    >
                      <Plus className="h-4 w-4" />
                      {needsDrop ? 'DROP!' : 'Batch'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Active Fryer & Warmer Timers */}
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
            Active Timers &amp; Holding Alerts
          </h3>
          <div className="space-y-3">
            {activeBatches.map((b) => {
              const elapsedSec = Math.floor((now - b.droppedAt) / 1000);
              const fryLeft = b.cookDurationSec - elapsedSec;
              const warmerLeft = Math.floor((b.warmerExpiresAt - now) / 1000);
              const isFrying = b.status === 'FRYING';
              const isExpiring = !isFrying && warmerLeft <= 10 * 60;

              return (
                <div
                  key={b.id}
                  className={`rounded-2xl border p-3.5 ${
                    isFrying
                      ? 'border-amber-400/50 bg-amber-950/30'
                      : isExpiring
                        ? 'border-red-500/70 bg-red-950/40 animate-pulse-urgent'
                        : 'border-emerald-500/30 bg-emerald-950/20'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                          isFrying
                            ? 'bg-amber-400 text-black'
                            : isExpiring
                              ? 'bg-red-500 text-white'
                              : 'bg-emerald-600 text-white'
                        }`}
                      >
                        <Timer className="h-3 w-3" />
                        {isFrying ? 'FRYING' : isExpiring ? 'WARMER ALERT' : 'WARMER READY'}
                      </span>
                      <p className="mt-1.5 text-sm font-extrabold text-white">
                        {b.cutName} ({b.fryerSlot})
                      </p>
                      <p className="text-xs text-slate-300">
                        Raw: {b.rawDropped} · Yield: {b.cookedYield || '-'} · Waste: {b.wasteQty}
                      </p>
                    </div>
                    <p
                      className={`font-mono text-2xl font-extrabold ${
                        isFrying
                          ? 'text-amber-300'
                          : isExpiring
                            ? 'text-red-400'
                            : 'text-emerald-300'
                      }`}
                    >
                      {isFrying ? formatDuration(Math.max(0, fryLeft)) : `${Math.max(0, Math.ceil(warmerLeft / 60))}m`}
                    </p>
                  </div>

                  <div className="mt-3 flex gap-2">
                    {isFrying ? (
                      <button
                        onClick={() => {
                          setYieldBatch(b);
                          setCookedInput(b.rawDropped);
                          setWasteInput(0);
                        }}
                        className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-xs font-extrabold text-white hover:bg-emerald-500 active:scale-95"
                      >
                        <CheckCircle2 className="h-4 w-4" /> Angkat &amp; Log Yield
                      </button>
                    ) : (
                      <button
                        onClick={() =>
                          markBatchExpiredWaste(b.id, 'Melewati batas holding warmer (60m)')
                        }
                        className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-400/50 bg-red-600/20 text-xs font-extrabold text-red-200 hover:bg-red-600 hover:text-white active:scale-95"
                      >
                        <Trash2 className="h-4 w-4" /> Mark Expired / Waste
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* RIGHT: Incoming CO Checklist Cards */}
        <main className="kitchen-scroll scroll-thin flex-1 overflow-y-auto p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-200">
              Incoming Customer Orders (CO Checklist)
            </h2>
            <div className="flex items-center gap-2 text-[11px] font-bold">
              <span className="rounded-md bg-emerald-600/30 px-2 py-1 text-emerald-300">0–3m Green</span>
              <span className="rounded-md bg-amber-500/30 px-2 py-1 text-amber-300">3–6m Yellow</span>
              <span className="rounded-md bg-red-600/30 px-2 py-1 text-red-300">6+m Red</span>
            </div>
          </div>

          {tickets.length === 0 ? (
            <div className="flex h-72 flex-col items-center justify-center rounded-3xl border border-dashed border-white/15 bg-white/[0.02] text-center">
              <CheckCircle2 className="h-12 w-12 text-emerald-400/60" />
              <p className="mt-3 text-lg font-extrabold text-white">Semua Pesanan Siap!</p>
              <p className="text-xs text-slate-400">
                Tiket baru dari POS / Kiosk / Online akan muncul otomatis di sini.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {tickets.map((t) => {
                const elapsedSec = Math.floor((now - t.startedAt) / 1000);
                const elapsedMin = elapsedSec / 60;
                const sla = elapsedMin >= 6 ? 'red' : elapsedMin >= 3 ? 'yellow' : 'green';
                const checksList = Object.values(t.checks);
                const remaining = checksList.filter((c) => !c.checked).length;
                const allDone = remaining === 0;

                const headerCls =
                  sla === 'red'
                    ? 'bg-red-700 text-white'
                    : sla === 'yellow'
                      ? 'bg-amber-500 text-black'
                      : 'bg-brand-primary text-white';

                return (
                  <div
                    key={t.orderId}
                    className={`flex flex-col overflow-hidden rounded-2xl border-2 bg-[#16201C] shadow-xl ${
                      sla === 'red'
                        ? 'border-red-500 animate-pulse-urgent'
                        : sla === 'yellow'
                          ? 'border-amber-400'
                          : 'border-emerald-600/70'
                    }`}
                  >
                    {/* SLA Ticket Header */}
                    <div className={`flex items-center justify-between px-4 py-3 ${headerCls}`}>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-2xl font-black leading-none">
                            #{t.queueNumber}
                          </span>
                          <span className="rounded bg-black/20 px-2 py-0.5 text-[11px] font-bold uppercase">
                            {t.channel.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-bold opacity-90">
                          {t.orderNumber} · {t.fulfillmentType}
                          {t.tableNumber ? ` (Meja ${t.tableNumber})` : ''}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-xl font-black">{formatDuration(elapsedSec)}</p>
                        <p className="text-[10px] font-black uppercase tracking-wider">
                          {sla === 'red' ? 'RED - URGENT' : sla === 'yellow' ? 'YELLOW' : 'ON TIME'}
                        </p>
                      </div>
                    </div>

                    {/* Oversized >= 48px Checkboxes */}
                    <div className="flex-1 space-y-2 p-3">
                      {checksList.map((chk) => (
                        <button
                          key={chk.id}
                          onClick={() => toggleTicketCheck(t.orderId, chk.id)}
                          className={`flex min-h-[52px] w-full items-center gap-3 rounded-xl border-2 px-3.5 py-2.5 text-left transition active:scale-[0.98] ${
                            chk.checked
                              ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-200 line-through opacity-75'
                              : chk.isReward
                                ? 'border-amber-400/70 bg-amber-950/35 text-white hover:bg-amber-950/55'
                                : 'border-white/15 bg-white/[0.06] text-white hover:bg-white/10'
                          }`}
                        >
                          <div
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 ${
                              chk.checked
                                ? 'border-emerald-400 bg-emerald-500 text-black'
                                : 'border-white/40 bg-transparent'
                            }`}
                          >
                            {chk.checked && <Check className="h-5 w-5 stroke-[3]" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <span className="text-sm font-extrabold">
                              <span className="font-mono text-amber-300 mr-1.5">{chk.qty}x</span>
                              {chk.label}
                            </span>
                            {chk.isReward && (
                              <span className="ml-2 inline-flex items-center gap-1 rounded bg-brand-accent px-1.5 py-0.5 text-[10px] font-black text-white">
                                <Gift className="h-3 w-3" /> REWARD
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>

                    {/* Locked Bump / Ready Button */}
                    <div className="border-t border-white/10 p-3">
                      <button
                        disabled={!allDone}
                        onClick={() => bumpTicket(t.orderId)}
                        className={`flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl text-sm font-black uppercase tracking-wide transition ${
                          allDone
                            ? 'bg-emerald-500 text-black shadow-lg hover:bg-emerald-400 active:scale-95'
                            : 'cursor-not-allowed border border-white/15 bg-white/5 text-slate-400'
                        }`}
                      >
                        {allDone ? (
                          <>
                            <CheckCircle2 className="h-5 w-5" /> ORDER READY / BUMP
                          </>
                        ) : (
                          <>
                            <Lock className="h-4 w-4" /> LOCKED: {remaining} LEFT
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* Drop Batch Modal */}
      {dropModalCut && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#16201C] p-5 text-white shadow-2xl">
            <h3 className="text-lg font-extrabold">Drop Batch Baru</h3>
            <p className="text-xs text-slate-300">
              {outlet.stock[dropModalCut]?.name}
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-300">
                  Jumlah Potongan (Raw pcs)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[8, 12, 16].map((n) => (
                    <button
                      key={n}
                      onClick={() => setDropQty(n)}
                      className={`min-h-[48px] rounded-xl font-mono text-sm font-extrabold ${
                        dropQty === n ? 'bg-brand-primary text-white' : 'bg-white/10 text-slate-200'
                      }`}
                    >
                      {n} pcs
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-300">Slot Fryer</label>
                <select
                  value={dropSlot}
                  onChange={(e) => setDropSlot(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-white/20 bg-black/40 px-3 text-sm font-bold text-white"
                >
                  <option>Fryer #1</option>
                  <option>Fryer #2</option>
                  <option>Fryer #3</option>
                </select>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => setDropModalCut(null)}
                  className="min-h-[48px] flex-1 rounded-xl bg-white/10 text-sm font-bold"
                >
                  Batal
                </button>
                <button
                  onClick={() => {
                    dropBatch(dropModalCut, dropQty, dropSlot);
                    setDropModalCut(null);
                  }}
                  className="min-h-[48px] flex-1 rounded-xl bg-brand-accent text-sm font-extrabold text-white"
                >
                  Mulai Goreng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Yield & Waste Logging Modal */}
      {yieldBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#16201C] p-5 text-white shadow-2xl">
            <h3 className="text-lg font-extrabold">Angkat &amp; Log Yield</h3>
            <p className="text-xs text-slate-300">
              {yieldBatch.cutName} — Raw masuk: {yieldBatch.rawDropped} pcs
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-emerald-300">
                  Cooked Yield (Layak Jual)
                </label>
                <input
                  type="number"
                  min={0}
                  max={yieldBatch.rawDropped}
                  value={cookedInput}
                  onChange={(e) => {
                    const v = Math.max(0, Math.min(yieldBatch.rawDropped, Number(e.target.value) || 0));
                    setCookedInput(v);
                    setWasteInput(yieldBatch.rawDropped - v);
                  }}
                  className="w-full min-h-[48px] rounded-xl border border-white/20 bg-black/40 px-3 font-mono text-lg font-extrabold text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-red-300">
                  Waste / Gagal Goreng (pcs)
                </label>
                <input
                  type="number"
                  min={0}
                  value={wasteInput}
                  onChange={(e) => setWasteInput(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full min-h-[48px] rounded-xl border border-white/20 bg-black/40 px-3 font-mono text-lg font-extrabold text-white"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => setYieldBatch(null)}
                  className="min-h-[48px] flex-1 rounded-xl bg-white/10 text-sm font-bold"
                >
                  Batal
                </button>
                <button
                  onClick={() => {
                    finishBatchCooking(yieldBatch.id, cookedInput, wasteInput);
                    setYieldBatch(null);
                  }}
                  className="min-h-[48px] flex-1 rounded-xl bg-emerald-600 text-sm font-extrabold text-white"
                >
                  Simpan ke Warmer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
