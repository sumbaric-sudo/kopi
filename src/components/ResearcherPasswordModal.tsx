import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { safeFetchJson } from '../utils/safeFetchJson';

interface ResearcherPasswordModalProps {
  open: boolean;
  onClose: () => void;
  onUnlocked: (token: string) => void;
}

export const ResearcherPasswordModal: React.FC<ResearcherPasswordModalProps> = ({
  open,
  onClose,
  onUnlocked,
}) => {
  const [statusLoading, setStatusLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [isServerless, setIsServerless] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setStatusLoading(true);
    setErrorMsg(null);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);

    safeFetchJson<{ configured?: boolean; serverless?: boolean; error?: string }>('/api/researcher/status')
      .then((res) => {
        if (cancelled) return;
        if (!res.ok || !res.data) {
          setErrorMsg(res.errorMessage || 'Gagal memeriksa status password Mode Peneliti pada server.');
          return;
        }
        setNeedsSetup(!res.data.configured);
        setIsServerless(Boolean(res.data.serverless));
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMsg('Gagal memeriksa status password Mode Peneliti pada server.');
        }
      })
      .finally(() => {
        if (!cancelled) setStatusLoading(false);
      });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      cancelled = true;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = password.trim();
    if (!trimmed) {
      setErrorMsg('Masukkan password Mode Peneliti terlebih dahulu.');
      return;
    }

    if (needsSetup) {
      if (trimmed.length < 6) {
        setErrorMsg('Password minimal 6 karakter.');
        return;
      }
      if (trimmed !== confirmPassword.trim()) {
        setErrorMsg('Konfirmasi password belum cocok.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/researcher/setup' : '/api/researcher/verify';
      const res = await safeFetchJson<{ ok?: boolean; token?: string; error?: string; code?: string }>(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: trimmed }),
      });

      if (!res.ok || !res.data?.ok || !res.data?.token) {
        if (res.data?.code === 'SETUP_REQUIRED') {
          setNeedsSetup(true);
        }
        setErrorMsg(res.data?.error || res.errorMessage || 'Password Mode Peneliti tidak valid.');
        return;
      }

      onUnlocked(res.data.token);
    } catch {
      setErrorMsg('Koneksi ke server verifikasi gagal. Periksa jaringan atau ulangi beberapa saat lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="researcher-auth-title"
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/55 p-3 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-md my-auto max-h-[92dvh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#1B4332]/10 dark:bg-emerald-950/60 text-[#1B4332] dark:text-emerald-300 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 id="researcher-auth-title" className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {needsSetup ? 'Aktivasi Password Mode Peneliti' : 'Kunci Akses Mode Peneliti'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Dasbor Monitoring Riset &amp; Pengurus Koperasi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog password Mode Peneliti"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {statusLoading ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              Memeriksa status keamanan Mode Peneliti...
            </p>
          ) : (
            <>
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#1B4332] dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {needsSetup
                    ? isServerless
                      ? 'Di Vercel, sangat disarankan mengatur Environment Variable RESEARCHER_MODE_PASSWORD pada Dashboard Vercel → Settings → Environment Variables agar password permanen. Anda tetap dapat mengaktifkan sementara untuk sesi server aktif saat ini.'
                      : 'Belum ada password aktif di lingkungan pratinjau ini. Tetapkan password peneliti sekali jalan untuk mengaktifkan akses (atau atur variabel RESEARCHER_MODE_PASSWORD pada Settings → Secrets).'
                    : 'Mode Peneliti dilindungi password khusus. Masukkan password Peneliti / Admin untuk membuka data riset lintas desa, iuran koperasi, dan verifikasi anggota.'}
                </span>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs font-medium text-red-700 dark:text-red-300"
                >
                  {errorMsg}
                </div>
              )}

              <div>
                <label htmlFor="researcher-password-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  {needsSetup ? 'Password Mode Peneliti Baru' : 'Password Mode Peneliti'}
                </label>
                <div className="relative">
                  <input
                    id="researcher-password-input"
                    type={showPassword ? 'text' : 'password'}
                    autoFocus
                    autoComplete={needsSetup ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password peneliti..."
                    className="w-full min-h-[44px] pl-3.5 pr-11 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1B4332]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                  </button>
                </div>
              </div>

              {needsSetup && (
                <div>
                  <label htmlFor="researcher-password-confirm" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    Konfirmasi Password
                  </label>
                  <input
                    id="researcher-password-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi password peneliti..."
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1B4332]"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B4332] text-white text-xs font-bold hover:bg-[#143326] disabled:opacity-60 flex items-center gap-1.5"
                >
                  <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{submitting ? 'Memverifikasi...' : needsSetup ? 'Simpan & Masuk Mode Peneliti' : 'Buka Mode Peneliti'}</span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
