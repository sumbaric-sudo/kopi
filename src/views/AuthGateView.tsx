import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  LogOut,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Compass,
  CloudUpload,
} from 'lucide-react';
import { PWAInstallModalButton } from '../components/PWAInstallModal';
import type { UserProfile } from '../types/coffee';

interface AuthGateViewProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  authLoading: boolean;
  authError: string | null;
  pendingProfile: UserProfile | null;
  onGoogleLogin: (identity: { fullName: string; villageName: string; farmerGroup: string }) => Promise<void>;
  onRefreshApproval: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onEnterDemoMode: (role?: 'farmer_binaan' | 'researcher_admin') => void;
}

export const AuthGateView: React.FC<AuthGateViewProps> = ({
  theme,
  onToggleTheme,
  authLoading,
  authError,
  pendingProfile,
  onGoogleLogin,
  onRefreshApproval,
  onSignOut,
  onEnterDemoMode,
}) => {
  const [fullName, setFullName] = useState('');
  const [villageName, setVillageName] = useState('');
  const [farmerGroup, setFarmerGroup] = useState('');
  const [brandImgError, setBrandImgError] = useState(false);

  const handleSubmitGoogle = (e: React.FormEvent) => {
    e.preventDefault();
    void onGoogleLogin({ fullName, villageName, farmerGroup });
  };

  return (
    <div className="min-h-screen bg-[#FAFAF7] dark:bg-[#0B1117] text-[#0F172A] dark:text-[#F1F5F9] px-4 py-6 sm:py-10 transition-colors">
      <div className="max-w-xl mx-auto space-y-6">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <span>Terang</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-slate-600" aria-hidden="true" />
                <span>Gelap</span>
              </>
            )}
          </button>
        </div>

        <div className="text-center space-y-3">
          <div className="w-44 h-44 sm:w-48 sm:h-48 mx-auto rounded-3xl border border-[#E6DDD0] dark:border-slate-700 bg-[#F4EDE3] overflow-hidden flex items-center justify-center shadow-sm">
            {!brandImgError ? (
              <img
                src="/assets/aistudio/Gemini_Generated_Image_51f58b50a311c037_8bd1541f.jpeg"
                alt="Logo Buku Pakar Kopi"
                onError={() => setBrandImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-2xl font-extrabold text-[#3E2723]">BUKU PAKAR KOPI</span>
            )}
          </div>
          <h1 className="sr-only">Buku Pakar Kopi</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            Sistem Pendukung Keputusan &amp; Manajemen Kebun Kopi (Arabika, Robusta &amp; Liberika)
          </p>
        </div>

        {pendingProfile ? (
          <section
            aria-label="Status Persetujuan Anggota"
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#1B4332] dark:text-emerald-300">
                  Langkah 1 dari 2 · Verifikasi Keanggotaan
                </p>
                <h2 className="text-lg font-bold">
                  {pendingProfile.approvalStatus === 'suspended'
                    ? 'Akses Anggota Dibekukan Sementara'
                    : pendingProfile.approvalStatus === 'rejected'
                      ? 'Pendaftaran Belum Disetujui'
                      : 'Menunggu Verifikasi Owner/Admin'}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Akun <strong>{pendingProfile.email}</strong> telah tercatat atas nama{' '}
                  <strong>{pendingProfile.fullName || pendingProfile.displayName}</strong>.
                  {pendingProfile.rejectionReason
                    ? ` Catatan pengurus: ${pendingProfile.rejectionReason}`
                    : ' Pengurus koperasi atau peneliti sedang meninjau pengajuan akun Anda.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void onRefreshApproval()}
                disabled={authLoading}
                className="min-h-[44px] flex-1 px-4 py-2.5 rounded-lg bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#143326] disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
              >
                <RefreshCw className={`w-4 h-4 ${authLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                Periksa Status Persetujuan
              </button>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="min-h-[44px] px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                Keluar
              </button>
            </div>
          </section>
        ) : (
          <section
            aria-label="Daftar atau Masuk dengan Akun Google"
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
          >
            <div className="space-y-1.5 border-b border-slate-200 dark:border-slate-800 pb-4">
              <p className="text-xs font-semibold text-[#1B4332] dark:text-emerald-300">
                Langkah 1 dari 2 · Pendaftaran / Masuk Akun
              </p>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Daftar atau Masuk dengan Akun Google
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Masuk dengan akun Google Anda untuk mengakses aplikasi. Setiap akun baru maupun akun lama yang belum
                disetujui memerlukan persetujuan Owner/Admin terlebih dahulu.
              </p>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
              <li className="flex items-start gap-2.5">
                <CloudUpload className="w-4 h-4 text-[#1B4332] dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Otomatis mendaftarkan akun baru ke antrean persetujuan saat pertama kali masuk dengan Google.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#1B4332] dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Setelah disetujui Owner/Admin, tampilan otomatis lanjut ke Langkah 2 dari 2 tanpa login ulang.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#1B4332] dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Akun yang belum disetujui tetap dibatasi pada halaman ini demi keamanan data kebun kopi.</span>
              </li>
            </ul>

            {authError && (
              <div
                role="alert"
                className="p-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300"
              >
                {authError}
              </div>
            )}

            <form onSubmit={handleSubmitGoogle} className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 space-y-3">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Identitas Pendaftar Baru (Opsional sebelum Google Login)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Isi data berikut agar Owner/Admin lebih mudah mengenali kebun Anda saat verifikasi.
                  </p>
                </div>
                <div className="space-y-2.5">
                  <div>
                    <label htmlFor="reg-fullname" className="block text-xs font-medium mb-1">
                      Nama Lengkap
                    </label>
                    <input
                      id="reg-fullname"
                      type="text"
                      maxLength={120}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Contoh: Hendra Saputra"
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B4332]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="reg-village" className="block text-xs font-medium mb-1">
                        Asal Desa / Kecamatan Kebun
                      </label>
                      <input
                        id="reg-village"
                        type="text"
                        maxLength={120}
                        value={villageName}
                        onChange={(e) => setVillageName(e.target.value)}
                        placeholder="Contoh: Pegasing, Aceh Tengah"
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B4332]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-group" className="block text-xs font-medium mb-1">
                        Kelompok Tani / Koperasi
                      </label>
                      <input
                        id="reg-group"
                        type="text"
                        maxLength={120}
                        value={farmerGroup}
                        onChange={(e) => setFarmerGroup(e.target.value)}
                        placeholder="Contoh: Poktan Sinar Gayo"
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B4332]"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#1B4332] hover:bg-[#143326] text-white text-sm font-bold transition-colors disabled:opacity-60 flex items-center justify-center gap-2.5"
              >
                <span className="w-6 h-6 rounded-full bg-white text-[#1B4332] font-extrabold text-xs flex items-center justify-center">
                  G
                </span>
                <span>{authLoading ? 'Menghubungkan ke Google...' : 'Daftar / Masuk dengan Google'}</span>
              </button>
            </form>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                Ingin meninjau seluruh modul agronomi kopi, Dokter Kopi, dan dasbor riset terlebih dahulu?
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onEnterDemoMode('farmer_binaan')}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"
                >
                  <Compass className="w-4 h-4 text-[#1B4332] dark:text-emerald-400" aria-hidden="true" />
                  Pratinjau Mode Petani
                </button>
                <button
                  type="button"
                  onClick={() => onEnterDemoMode('researcher_admin')}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4 text-[#B58328]" aria-hidden="true" />
                  Pratinjau Mode Peneliti / Admin
                </button>
              </div>
            </div>
          </section>
        )}

        <PWAInstallModalButton variant="card" />

        <p className="text-center text-xs text-slate-500 dark:text-slate-400">
          Buku Pakar Kopi · Agronomi Presisi Puslitkoka &amp; Manajemen Koperasi Kopi
        </p>
      </div>
    </div>
  );
};
