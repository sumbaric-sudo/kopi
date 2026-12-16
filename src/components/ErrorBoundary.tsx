import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Terjadi gangguan pada tampilan aplikasi.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#FAFAF7] dark:bg-[#0B1117] text-[#0F172A] dark:text-[#F1F5F9]">
          <div className="max-w-lg w-full border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 p-6 space-y-4">
            <h2 className="text-lg font-bold">Gangguan Koneksi / Izin Data</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Aplikasi mendeteksi kendala saat memuat atau menyimpan data. Anda dapat memuat ulang halaman atau masuk ke mode pratinjau lokal.
            </p>
            <pre className="text-xs font-mono bg-slate-100 dark:bg-slate-800 p-3 rounded-lg overflow-x-auto text-slate-700 dark:text-slate-200">
              {this.state.message}
            </pre>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#143326] transition-colors"
              >
                Muat Ulang Aplikasi
              </button>
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Coba Lanjutkan
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
