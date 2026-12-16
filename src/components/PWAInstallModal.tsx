import React, { useEffect, useState } from 'react';
import { Smartphone, X, Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallModalButton: React.FC<{ variant?: 'card' | 'compact' }> = ({ variant = 'card' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [openGuide, setOpenGuide] = useState(false);

  useEffect(() => {
    if (!openGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenGuide(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [openGuide]);

  if (isInstalled && variant === 'compact') {
    return null;
  }

  return (
    <>
      {variant === 'card' ? (
        <div className="border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1B4332]/10 dark:bg-emerald-900/30 flex items-center justify-center shrink-0 text-[#1B4332] dark:text-emerald-300">
              <Smartphone className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Instal Aplikasi di Smartphone (PWA)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {isInstalled
                  ? 'Aplikasi Buku Pakar Kopi sudah terpasang di layar utama (Mode Offline PWA aktif).'
                  : 'Pasang Buku Pakar Kopi langsung ke layar utama HP Android atau iPhone agar siap dipakai di kebun saat sinyal lemah.'}
              </p>
            </div>
          </div>
          {!isInstalled && (
            <div className="flex flex-wrap gap-2">
              {isInstallable && (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#1B4332] text-white text-xs font-semibold hover:bg-[#143326] transition-colors flex items-center gap-2"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  Instal Sekarang ke Layar Utama
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpenGuide(true)}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Lihat Cara Instal di Android / iPhone
              </button>
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => (isInstallable ? void install() : setOpenGuide(true))}
          className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          {isIOS ? 'Instal iOS' : 'Instal App'}
        </button>
      )}

      {openGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/50 p-3 sm:p-4 overflow-y-auto"
        >
          <div className="w-full max-w-md my-auto max-h-[92dvh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 id="pwa-guide-title" className="text-base font-bold text-slate-900 dark:text-slate-100">
                Instal Buku Pakar Kopi di HP
              </h3>
              <button
                type="button"
                onClick={() => setOpenGuide(false)}
                aria-label="Tutup panduan instalasi"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tanpa Play Store / App Store · Langsung dari Browser
            </p>
            <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-1">
                <p className="font-semibold text-slate-900 dark:text-white">Chrome (Android)</p>
                <p className="text-xs leading-relaxed">
                  Buka alamat aplikasi ini di Chrome, ketuk menu titik tiga di kanan atas, lalu pilih{' '}
                  <strong>Tambahkan ke layar utama</strong> atau <strong>Instal aplikasi</strong>.
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-1">
                <p className="font-semibold text-slate-900 dark:text-white">Safari (iPhone / iPad)</p>
                <p className="text-xs leading-relaxed">
                  Buka di Safari, ketuk tombol <strong>Bagikan (Share)</strong> di bawah layar, gulir ke bawah, lalu
                  pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpenGuide(false)}
              className="w-full min-h-[44px] rounded-lg bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#143326] transition-colors"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
