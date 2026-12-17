import React, { useEffect, useRef, useState } from 'react';
import { Check, MapPin, RefreshCw, X } from 'lucide-react';
import { COFFEE_REGION_PRESETS } from '../domain/locationUtils';
import { normalizeBmkgAdm4 } from '../domain/weatherHybrid';
import { safeFetchJson } from '../utils/safeFetchJson';

interface WilayahItem {
  code: string;
  name: string;
}

export interface Adm4SyncedCoords {
  lat: number;
  lng: number;
  mdpl?: number;
}

interface BmkgAdm4SelectorProps {
  adm4Code?: string;
  adm4Label?: string;
  onChange: (code: string | undefined, label: string | undefined, syncedCoords?: Adm4SyncedCoords) => void;
  compact?: boolean;
}

export const BmkgAdm4Selector: React.FC<BmkgAdm4SelectorProps> = ({
  adm4Code,
  adm4Label,
  onChange,
  compact = false,
}) => {
  const [provinces, setProvinces] = useState<WilayahItem[]>([]);
  const [regencies, setRegencies] = useState<WilayahItem[]>([]);
  const [districts, setDistricts] = useState<WilayahItem[]>([]);
  const [villages, setVillages] = useState<WilayahItem[]>([]);

  const initialParts = normalizeBmkgAdm4(adm4Code)?.split('.') || [];
  const [provCode, setProvCode] = useState(initialParts[0] || '');
  const [regCode, setRegCode] = useState(
    initialParts.length >= 2 ? `${initialParts[0]}.${initialParts[1]}` : ''
  );
  const [distCode, setDistCode] = useState(
    initialParts.length >= 3 ? `${initialParts[0]}.${initialParts[1]}.${initialParts[2]}` : ''
  );
  const [vilCode, setVilCode] = useState(normalizeBmkgAdm4(adm4Code) || '');
  const [manualInput, setManualInput] = useState(adm4Code || '');

  const [loadingLevel, setLoadingLevel] = useState<'prov' | 'reg' | 'dist' | 'vil' | 'coords' | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const pendingEnrichRef = useRef<string | null>(null);
  const centroidAbortRef = useRef<AbortController | null>(null);
  const prevPropAdm4Ref = useRef<string | undefined>(normalizeBmkgAdm4(adm4Code));

  useEffect(() => {
    return () => {
      centroidAbortRef.current?.abort();
    };
  }, []);

  // Sync dropdowns only when external adm4Code prop actually changes (e.g., preset click or reset)
  useEffect(() => {
    const clean = normalizeBmkgAdm4(adm4Code);
    if (clean === prevPropAdm4Ref.current) return;
    prevPropAdm4Ref.current = clean;
    setManualInput(clean || '');
    if (clean) {
      const p = clean.split('.');
      setProvCode(p[0]);
      setRegCode(`${p[0]}.${p[1]}`);
      setDistCode(`${p[0]}.${p[1]}.${p[2]}`);
      setVilCode(clean);
    } else {
      setVilCode('');
    }
  }, [adm4Code]);

  // 1. Load provinces once on mount (or reload)
  useEffect(() => {
    const controller = new AbortController();
    setLoadingLevel('prov');
    setLoadError(null);
    safeFetchJson<{ data?: WilayahItem[]; error?: string }>('/api/wilayah/provinces', { signal: controller.signal })
      .then((res) => {
        if (!res.ok || !res.data) throw new Error(res.errorMessage || 'Gagal memuat daftar provinsi.');
        setProvinces(res.data.data || []);
      })
      .catch((err) => {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setLoadError(err instanceof Error ? err.message : 'Gagal memuat provinsi.');
      })
      .finally(() => setLoadingLevel((cur) => (cur === 'prov' ? null : cur)));
    return () => controller.abort();
  }, [reloadNonce]);

  // 2. Load regencies when provCode changes
  useEffect(() => {
    if (!/^\d{2}$/.test(provCode)) {
      setRegencies([]);
      return;
    }
    const controller = new AbortController();
    setLoadingLevel('reg');
    setLoadError(null);
    safeFetchJson<{ data?: WilayahItem[]; error?: string }>(
      `/api/wilayah/regencies/${encodeURIComponent(provCode)}`,
      { signal: controller.signal }
    )
      .then((res) => {
        if (!res.ok || !res.data) throw new Error(res.errorMessage || 'Gagal memuat kabupaten/kota.');
        setRegencies(res.data.data || []);
      })
      .catch((err) => {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setLoadError(err instanceof Error ? err.message : 'Gagal memuat kabupaten/kota.');
      })
      .finally(() => setLoadingLevel((cur) => (cur === 'reg' ? null : cur)));
    return () => controller.abort();
  }, [provCode, reloadNonce]);

  // 3. Load districts when regCode changes
  useEffect(() => {
    if (!/^\d{2}\.\d{2}$/.test(regCode)) {
      setDistricts([]);
      return;
    }
    const controller = new AbortController();
    setLoadingLevel('dist');
    setLoadError(null);
    safeFetchJson<{ data?: WilayahItem[]; error?: string }>(
      `/api/wilayah/districts/${encodeURIComponent(regCode)}`,
      { signal: controller.signal }
    )
      .then((res) => {
        if (!res.ok || !res.data) throw new Error(res.errorMessage || 'Gagal memuat kecamatan.');
        setDistricts(res.data.data || []);
      })
      .catch((err) => {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setLoadError(err instanceof Error ? err.message : 'Gagal memuat kecamatan.');
      })
      .finally(() => setLoadingLevel((cur) => (cur === 'dist' ? null : cur)));
    return () => controller.abort();
  }, [regCode, reloadNonce]);

  // 4. Load villages when distCode changes
  useEffect(() => {
    if (!/^\d{2}\.\d{2}\.\d{2}$/.test(distCode)) {
      setVillages([]);
      return;
    }
    const controller = new AbortController();
    setLoadingLevel('vil');
    setLoadError(null);
    safeFetchJson<{ data?: WilayahItem[]; error?: string }>(
      `/api/wilayah/villages/${encodeURIComponent(distCode)}`,
      { signal: controller.signal }
    )
      .then((res) => {
        if (!res.ok || !res.data) throw new Error(res.errorMessage || 'Gagal memuat desa/kelurahan.');
        setVillages(res.data.data || []);
      })
      .catch((err) => {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setLoadError(err instanceof Error ? err.message : 'Gagal memuat desa/kelurahan.');
      })
      .finally(() => setLoadingLevel((cur) => (cur === 'vil' ? null : cur)));
    return () => controller.abort();
  }, [distCode, reloadNonce]);

  useEffect(() => {
    const target = pendingEnrichRef.current;
    if (!target || target !== vilCode) return;
    const vil = villages.find((v) => v.code === target);
    const dist = districts.find((d) => d.code === distCode);
    const reg = regencies.find((r) => r.code === regCode);
    const prov = provinces.find((p) => p.code === provCode);
    if (vil && dist && reg && prov) {
      pendingEnrichRef.current = null;
      const fullLabel = [vil.name, dist.name, reg.name, prov.name].join(', ').slice(0, 160);
      if (fullLabel !== adm4Label) {
        onChange(target, fullLabel);
      }
    }
  }, [vilCode, villages, districts, regencies, provinces, distCode, regCode, provCode, adm4Label, onChange]);

  const syncVillageCoordsFromBmkg = (code: string, fallbackLabel: string) => {
    centroidAbortRef.current?.abort();
    const controller = new AbortController();
    centroidAbortRef.current = controller;
    setLoadingLevel('coords');
    safeFetchJson<{
      lokasiLabel?: string;
      lat?: number | null;
      lng?: number | null;
    }>(`/api/wilayah/bmkg-lokasi/${encodeURIComponent(code)}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok || !res.data) return;
        const json = res.data;
        const resolvedLabel = (json.lokasiLabel || fallbackLabel || code).slice(0, 160);
        if (typeof json.lat === 'number' && typeof json.lng === 'number') {
          onChange(code, resolvedLabel, { lat: json.lat, lng: json.lng });
        } else if (json.lokasiLabel) {
          onChange(code, resolvedLabel);
        }
      })
      .catch(() => {
        // fallback label already applied synchronously
      })
      .finally(() => setLoadingLevel((cur) => (cur === 'coords' ? null : cur)));
  };

  const handleSelectVillage = (code: string) => {
    setVilCode(code);
    setManualInput(code);
    setLoadError(null);
    if (!normalizeBmkgAdm4(code)) return;

    const vil = villages.find((v) => v.code === code);
    const dist = districts.find((d) => d.code === distCode);
    const reg = regencies.find((r) => r.code === regCode);
    const prov = provinces.find((p) => p.code === provCode);
    const fullLabel = [vil?.name, dist?.name, reg?.name, prov?.name].filter(Boolean).join(', ');
    pendingEnrichRef.current = vil && dist && reg && prov ? null : code;
    prevPropAdm4Ref.current = code;
    onChange(code, (fullLabel || code).slice(0, 160));
    syncVillageCoordsFromBmkg(code, fullLabel || code);
  };

  const handleApplyManualCode = () => {
    const clean = normalizeBmkgAdm4(manualInput);
    if (!clean) {
      setLoadError('Format kode adm4 BMKG harus 10 digit bertitik, contoh: 11.04.07.2001');
      return;
    }
    setLoadError(null);
    const parts = clean.split('.');
    setProvCode(parts[0]);
    setRegCode(`${parts[0]}.${parts[1]}`);
    setDistCode(`${parts[0]}.${parts[1]}.${parts[2]}`);
    setVilCode(clean);
    pendingEnrichRef.current = clean;
    prevPropAdm4Ref.current = clean;
    onChange(clean, `Kode Desa BMKG ${clean}`);
    syncVillageCoordsFromBmkg(clean, `Kode Desa BMKG ${clean}`);
  };

  const isSelectingPartialRegion = Boolean(provCode) && !vilCode;

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 sm:p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#1B4332] dark:text-emerald-400" aria-hidden="true" />
            Desa / Kelurahan Resmi BMKG (Kode adm4)
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Otomatis memadukan BMKG (Hari 1–3) + Open-Meteo (Hari 4–5) dan menyelaraskan titik koordinat desa.
          </p>
        </div>
        {adm4Code && (
          <button
            type="button"
            onClick={() => {
              centroidAbortRef.current?.abort();
              prevPropAdm4Ref.current = undefined;
              setProvCode('');
              setRegCode('');
              setDistCode('');
              setVilCode('');
              setManualInput('');
              onChange(undefined, undefined);
            }}
            className="min-h-[30px] px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-medium hover:bg-white dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap"
          >
            <X className="w-3 h-3" aria-hidden="true" />
            Hapus Desa
          </button>
        )}
      </div>

      {adm4Code && (
        <div className="px-2.5 py-2 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-emerald-900 dark:text-emerald-200">
            {loadingLevel === 'coords' ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              Aktif: <strong>{adm4Label || adm4Code}</strong>
            </span>
          </div>
          <span className="font-mono tabular-nums text-[11px] text-emerald-800 dark:text-emerald-300">
            adm4: {adm4Code}
          </span>
        </div>
      )}

      {!compact && (
        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Sentra Kopi Cepat (Set Koordinat + Desa BMKG):
          </p>
          <div className="flex flex-wrap gap-1">
            {COFFEE_REGION_PRESETS.map((p) => (
              <button
                key={p.adm4Code}
                type="button"
                onClick={() => {
                  setLoadError(null);
                  prevPropAdm4Ref.current = p.adm4Code;
                  const parts = p.adm4Code.split('.');
                  setProvCode(parts[0]);
                  setRegCode(`${parts[0]}.${parts[1]}`);
                  setDistCode(`${parts[0]}.${parts[1]}.${parts[2]}`);
                  setVilCode(p.adm4Code);
                  setManualInput(p.adm4Code);
                  onChange(p.adm4Code, p.adm4Label, { lat: p.lat, lng: p.lng, mdpl: p.mdpl });
                }}
                className={`px-2 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                  adm4Code === p.adm4Code
                    ? 'border-[#1B4332] bg-[#1B4332] text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-[#1B4332]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {loadError && (
        <div role="alert" className="p-2.5 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-[11px] text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="px-2 py-1 rounded border border-amber-300 dark:border-amber-700 font-semibold shrink-0 hover:bg-amber-100 dark:hover:bg-amber-900/40"
          >
            Muat Ulang
          </button>
        </div>
      )}

      {isSelectingPartialRegion && (
        <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
          Lanjutkan memilih hingga langkah <strong>4. Desa / Kelurahan</strong> untuk menerapkan kode desa baru.
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label htmlFor="adm4-prov" className="block text-[11px] font-semibold mb-1 text-slate-700 dark:text-slate-300">
            1. Provinsi {loadingLevel === 'prov' && <RefreshCw className="inline w-3 h-3 animate-spin ml-1" />}
          </label>
          <select
            id="adm4-prov"
            value={provCode}
            onChange={(e) => {
              const val = e.target.value;
              setProvCode(val);
              setRegCode('');
              setDistCode('');
              setVilCode('');
            }}
            className="w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          >
            <option value="">-- Pilih Provinsi --</option>
            {provinces.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="adm4-reg" className="block text-[11px] font-semibold mb-1 text-slate-700 dark:text-slate-300">
            2. Kabupaten / Kota {loadingLevel === 'reg' && <RefreshCw className="inline w-3 h-3 animate-spin ml-1" />}
          </label>
          <select
            id="adm4-reg"
            value={regCode}
            disabled={!provCode || regencies.length === 0}
            onChange={(e) => {
              const val = e.target.value;
              setRegCode(val);
              setDistCode('');
              setVilCode('');
            }}
            className="w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs disabled:opacity-60"
          >
            <option value="">-- Pilih Kab / Kota --</option>
            {regencies.map((r) => (
              <option key={r.code} value={r.code}>
                {r.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="adm4-dist" className="block text-[11px] font-semibold mb-1 text-slate-700 dark:text-slate-300">
            3. Kecamatan {loadingLevel === 'dist' && <RefreshCw className="inline w-3 h-3 animate-spin ml-1" />}
          </label>
          <select
            id="adm4-dist"
            value={distCode}
            disabled={!regCode || districts.length === 0}
            onChange={(e) => {
              const val = e.target.value;
              setDistCode(val);
              setVilCode('');
            }}
            className="w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs disabled:opacity-60"
          >
            <option value="">-- Pilih Kecamatan --</option>
            {districts.map((d) => (
              <option key={d.code} value={d.code}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="adm4-vil" className="block text-[11px] font-semibold mb-1 text-slate-700 dark:text-slate-300">
            4. Desa / Kelurahan {loadingLevel === 'vil' && <RefreshCw className="inline w-3 h-3 animate-spin ml-1" />}
          </label>
          <select
            id="adm4-vil"
            value={vilCode}
            disabled={!distCode || villages.length === 0}
            onChange={(e) => handleSelectVillage(e.target.value)}
            className="w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs disabled:opacity-60"
          >
            <option value="">-- Pilih Desa / Kelurahan --</option>
            {villages.map((v) => (
              <option key={v.code} value={v.code}>
                {v.name} ({v.code})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Optional direct adm4 code entry */}
      <div className="pt-0.5 flex flex-wrap items-end gap-2">
        <div className="flex-1 min-w-[180px]">
          <label htmlFor="adm4-manual" className="block text-[11px] font-semibold mb-1 text-slate-600 dark:text-slate-400">
            Atau masukkan kode adm4 Kemendagri langsung:
          </label>
          <input
            id="adm4-manual"
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="Contoh: 11.04.07.2001"
            className="w-full min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
          />
        </div>
        <button
          type="button"
          onClick={handleApplyManualCode}
          className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:border-[#1B4332] whitespace-nowrap"
        >
          Pakai Kode
        </button>
      </div>
    </div>
  );
};
