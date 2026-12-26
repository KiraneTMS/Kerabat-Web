import React, { useState } from 'react';
import { Cloud, CloudOff, X, UploadCloud, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useEcosystem } from '../context/EcosystemContext';

export const FirebaseStatusPill: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { firebaseState, firebaseError, pushSeedToFirebaseNow } = useEcosystem();
  const [open, setOpen] = useState(false);

  const isConnected = firebaseState === 'connected';
  const isError = firebaseState === 'error';

  const pillCls = isConnected
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
    : isError
      ? 'border-brand-accent/40 bg-brand-accent-soft text-brand-accent'
      : 'border-amber-200 bg-amber-50 text-amber-800';

  const label = isConnected
    ? compact
      ? 'Firebase Live'
      : 'Firebase RTDB Connected'
    : firebaseState === 'connecting'
      ? 'Connecting Firebase...'
      : isError
        ? 'Firebase Error'
        : compact
          ? 'Local Mode'
          : 'Local Mirror (No .env.local)';

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition hover:opacity-90 ${pillCls}`}
        title="Klik untuk melihat status & panduan koneksi Firebase RTDB"
      >
        {isConnected ? (
          <Cloud className="h-3.5 w-3.5" />
        ) : (
          <CloudOff className="h-3.5 w-3.5" />
        )}
        <span>{label}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-brand-border bg-brand-surface shadow-2xl">
            <div className="tricolor-stripe" />
            <div className="flex items-center justify-between border-b border-brand-border px-5 py-4">
              <div className="flex items-center gap-2.5">
                {isConnected ? (
                  <CheckCircle2 className="h-5 w-5 text-brand-primary" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-amber-600" />
                )}
                <h3 className="text-base font-extrabold text-brand-ink">Status Koneksi Firebase</h3>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-brand-muted hover:bg-brand-canvas"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs text-brand-ink">
              {isConnected ? (
                <div className="rounded-xl bg-brand-primary-soft p-3 text-brand-primary">
                  <p className="font-bold">Terhubung langsung ke Firebase Realtime Database!</p>
                  <p className="mt-1 opacity-90">
                    Semua pesanan POS, Kiosk, Online Menu, checklist dapur, dan loyalti disinkronkan
                    secara realtime lintas perangkat.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-amber-900">
                  <p className="font-bold">
                    Saat ini masih berjalan di Local Mirror Mode (BroadcastChannel + localStorage).
                  </p>
                  <p className="mt-1">
                    {firebaseError
                      ? `Error: ${firebaseError}`
                      : 'File .env.local belum diisi kredensial proyek Firebase Anda, jadi data belum tersambung ke server cloud Firebase.'}
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <p className="font-bold text-brand-ink">Cara menghubungkan ke Firebase RTDB:</p>
                <ol className="list-decimal pl-4 space-y-1 text-brand-muted">
                  <li>
                    Salin <code className="font-mono font-bold text-brand-ink">.env.example</code>{' '}
                    menjadi <code className="font-mono font-bold text-brand-ink">.env.local</code>
                  </li>
                  <li>
                    Isi <code className="font-mono text-brand-ink">VITE_FIREBASE_API_KEY</code>,{' '}
                    <code className="font-mono text-brand-ink">VITE_FIREBASE_DATABASE_URL</code>,{' '}
                    <code className="font-mono text-brand-ink">VITE_FIREBASE_PROJECT_ID</code>, dll.
                    dari Firebase Console
                  </li>
                  <li>
                    Deploy rules:{' '}
                    <code className="font-mono text-brand-ink">firebase deploy --only database</code>
                  </li>
                  <li>
                    Restart <code className="font-mono text-brand-ink">npm run dev</code> — data seed
                    akan otomatis dibuat jika RTDB masih kosong.
                  </li>
                </ol>
              </div>

              {isConnected && (
                <button
                  onClick={() => pushSeedToFirebaseNow()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-primary py-2.5 text-xs font-bold text-white hover:bg-brand-primary-hover"
                >
                  <UploadCloud className="h-4 w-4" /> Push / Sinkronkan Seed ke Firebase
                </button>
              )}

              <button
                onClick={() => setOpen(false)}
                className="w-full rounded-xl border border-brand-border bg-brand-canvas py-2 text-xs font-bold text-brand-ink hover:bg-brand-border/40"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
