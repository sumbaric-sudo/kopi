import React, { useState } from 'react';
import { CloudRain, ExternalLink, LocateFixed, LogOut, MapPin, RefreshCw, Save, Sun, ThermometerSun, X } from 'lucide-react';
import { BmkgAdm4Selector } from '../components/BmkgAdm4Selector';
import { COFFEE_CULTIVARS, assessElevationSuitability, getCultivarsBySpecies } from '../domain/coffeeCultivars';
import { estimateCoffeeRab } from '../domain/fertilizerEngine';
import { COFFEE_REGION_PRESETS } from '../domain/locationUtils';
import { normalizeBmkgAdm4 } from '../domain/weatherHybrid';
import { formatIdr, formatNumber } from '../utils/formatters';
import { fetchIpLocationSafe, fetchWeatherHybridSafe } from '../utils/locationWeatherClient';
import { formatDecimalDraft, parseFlexibleDecimal, sanitizeDecimalDraft } from '../utils/numberInput';
import type {
  CoffeeBlock,
  CoffeeSpecies,
  SeedQuality,
  SoilType,
  Topography,
  TreatmentProgram,
  WeatherRegime,
  WeatherSummary,
} from '../types/coffee';

interface OnboardingBlockViewProps {
  ownerUid: string;
  initialBlock?: CoffeeBlock | null;
  defaultFarmerName?: string;
  defaultVillage?: string;
  defaultFarmerGroup?: string;
  userEmail?: string;
  isModal?: boolean;
  onCancel?: () => void;
  onSignOut?: () => Promise<void>;
  onEnterDemoMode?: () => void;
  onSaveBlock: (block: CoffeeBlock, isNew: boolean) => Promise<void>;
}

export const OnboardingBlockView: React.FC<OnboardingBlockViewProps> = ({
  ownerUid,
  initialBlock,
  defaultFarmerName = '',
  defaultVillage = '',
  defaultFarmerGroup = '',
  userEmail,
  isModal = false,
  onCancel,
  onSignOut,
  onEnterDemoMode,
  onSaveBlock,
}) => {
  const isNew = !initialBlock;

  const [farmerName, setFarmerName] = useState(initialBlock?.farmerName || defaultFarmerName || 'Petani Kopi');
  const [blockName, setBlockName] = useState(initialBlock?.blockName || '');
  const [villageName, setVillageName] = useState(initialBlock?.villageName || defaultVillage);
  const [farmerGroup, setFarmerGroup] = useState(initialBlock?.farmerGroup || defaultFarmerGroup);
  const [species, setSpecies] = useState<CoffeeSpecies>(initialBlock?.species || 'arabika');
  const [cultivarId, setCultivarId] = useState(initialBlock?.cultivarId || 'arabika_s795');
  const [areaHa, setAreaHa] = useState(formatDecimalDraft(initialBlock?.areaHa ?? 1.0));
  const [treeCount, setTreeCount] = useState(String(initialBlock?.treeCount ?? 1600));
  const [spacingLabel, setSpacingLabel] = useState(initialBlock?.spacingLabel || '2,5 × 2,5 m');
  const [shadeType, setShadeType] = useState(initialBlock?.shadeType || 'Lamtoro (Leucaena)');
  const [shadePercent, setShadePercent] = useState(formatDecimalDraft(initialBlock?.shadePercent ?? 35));
  const [elevationMdpl, setElevationMdpl] = useState(formatDecimalDraft(initialBlock?.elevationMdpl ?? 1300));
  const [plantYear, setPlantYear] = useState(String(initialBlock?.plantYear ?? 2020));
  const [soilType, setSoilType] = useState<SoilType>(initialBlock?.soilType || 'andisol');
  const [soilPh, setSoilPh] = useState(formatDecimalDraft(initialBlock?.soilPh ?? 5.6));
  const [topography, setTopography] = useState<Topography>(initialBlock?.topography || 'bergelombang');
  const [seedQuality, setSeedQuality] = useState<SeedQuality>(initialBlock?.seedQuality || 'unggul_puslitkoka');
  const [treatmentProgram, setTreatmentProgram] = useState<TreatmentProgram>(
    initialBlock?.treatmentProgram || 'terpadu_puslitkoka'
  );
  const [latitude, setLatitude] = useState(formatDecimalDraft(initialBlock?.latitude ?? 4.5972));
  const [longitude, setLongitude] = useState(formatDecimalDraft(initialBlock?.longitude ?? 96.8195));
  const [bmkgAdm4Code, setBmkgAdm4Code] = useState<string | undefined>(initialBlock?.bmkgAdm4Code);
  const [bmkgAdm4Label, setBmkgAdm4Label] = useState<string | undefined>(initialBlock?.bmkgAdm4Label);
  const [weatherRegime, setWeatherRegime] = useState<WeatherRegime>(initialBlock?.weatherRegime || 'optimal');

  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherInfo, setWeatherInfo] = useState<WeatherSummary | null>(null);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const availableCultivars = getCultivarsBySpecies(species);
  const activeCultivar =
    availableCultivars.find((c) => c.id === cultivarId) || availableCultivars[0] || COFFEE_CULTIVARS[0];
  const parsedElevation = parseFlexibleDecimal(elevationMdpl);
  const elevationNum = Number.isFinite(parsedElevation) ? parsedElevation : 0;
  const elevationCheck = assessElevationSuitability(activeCultivar, elevationNum);
  const parsedAreaDraft = parseFlexibleDecimal(areaHa);
  const areaNum = Number.isFinite(parsedAreaDraft) ? Math.max(0.05, parsedAreaDraft) : 1;
  const rabEstimate = estimateCoffeeRab(areaNum, activeCultivar.treesPerHa);

  const handleSpeciesChange = (nextSpecies: CoffeeSpecies) => {
    setSpecies(nextSpecies);
    const list = getCultivarsBySpecies(nextSpecies);
    if (list.length > 0) {
      setCultivarId(list[0].id);
      setSpacingLabel(list[0].recommendedSpacing.split('(')[0].trim());
      setTreeCount(String(Math.round(areaNum * list[0].treesPerHa)));
    }
  };

  const handleDetectWeather = async () => {
    const lat = parseFlexibleDecimal(latitude);
    const lng = parseFlexibleDecimal(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setWeatherError('Koordinat lintang/bujur belum valid.');
      return;
    }
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const data = await fetchWeatherHybridSafe({
        lat,
        lng,
        adm4Code: bmkgAdm4Code,
      });
      setWeatherInfo(data);
      setWeatherRegime(data.recommendedRegime);
    } catch (err) {
      setWeatherError(err instanceof Error ? err.message : 'Gagal mendeteksi cuaca.');
    } finally {
      setWeatherLoading(false);
    }
  };

  const [ipLocLoading, setIpLocLoading] = useState(false);
  const isEmbeddedIframe = typeof window !== 'undefined' && window.self !== window.top;

  const handleUseGps = async () => {
    setWeatherError(null);
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setWeatherError('GPS memerlukan HTTPS. Gunakan Perkiraan Lokasi (IP), preset wilayah, atau isi koordinat manual.');
      return;
    }
    if (!navigator.geolocation) {
      setWeatherError('Browser tidak mendukung GPS langsung. Gunakan Perkiraan Lokasi (IP), preset wilayah, atau isi koordinat manual.');
      return;
    }
    try {
      if (navigator.permissions?.query) {
        const perm = await navigator.permissions.query({ name: 'geolocation' });
        if (perm.state === 'denied') {
          setWeatherError(
            isEmbeddedIframe
              ? 'Jendela pratinjau (iframe) memblokir izin GPS. Buka aplikasi di Tab Baru untuk GPS akurat, atau klik Perkiraan Lokasi (IP) / Pilih Desa BMKG.'
              : 'Izin lokasi GPS diblokir browser. Aktifkan izin lokasi di bilah URL atau gunakan Perkiraan Lokasi (IP) / Pilih Desa BMKG.'
          );
          return;
        }
      }
    } catch {
      // Optional Permissions API
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(formatDecimalDraft(Number(pos.coords.latitude.toFixed(4))));
        setLongitude(formatDecimalDraft(Number(pos.coords.longitude.toFixed(4))));
        setWeatherInfo(null);
        setWeatherError(null);
        if (pos.coords.altitude && pos.coords.altitude > 0) {
          setElevationMdpl(String(Math.round(pos.coords.altitude)));
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setWeatherError(
            isEmbeddedIframe
              ? 'Izin GPS ditolak pembatasan iframe pratinjau. Buka di Tab Baru untuk GPS akurat, atau gunakan Perkiraan Lokasi (IP) / preset wilayah.'
              : 'Izin lokasi GPS ditolak browser. Aktifkan izin lokasi situs atau gunakan Perkiraan Lokasi (IP) / preset wilayah.'
          );
        } else {
          setWeatherError('Sinyal GPS belum tersedia. Gunakan Perkiraan Lokasi (IP), preset wilayah, atau isi koordinat manual.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleUseIpLocation = async () => {
    setWeatherError(null);
    setIpLocLoading(true);
    try {
      const json = await fetchIpLocationSafe();
      setLatitude(formatDecimalDraft(Number(json.lat.toFixed(4))));
      setLongitude(formatDecimalDraft(Number(json.lng.toFixed(4))));
      setWeatherInfo(null);
      const place = [json.city, json.region].filter(Boolean).join(', ');
      setWeatherError(
        `Perkiraan lokasi jaringan diterapkan${place ? ` (${place})` : ''}. Sesuaikan koordinat atau pilih Desa BMKG di bawah bila perlu.`
      );
    } catch (err) {
      setWeatherError(err instanceof Error ? err.message : 'Gagal mengambil lokasi jaringan.');
    } finally {
      setIpLocLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (farmerName.trim().length < 2) {
      setFormError('Nama petani wajib diisi minimal 2 karakter.');
      return;
    }
    if (blockName.trim().length < 2) {
      setFormError('Nama blok kebun kopi wajib diisi.');
      return;
    }
    const parsedArea = parseFlexibleDecimal(areaHa);
    const parsedTreesRaw = parseFlexibleDecimal(treeCount);
    const parsedTrees = Number.isFinite(parsedTreesRaw) ? Math.round(parsedTreesRaw) : NaN;
    const parsedYearRaw = parseFlexibleDecimal(plantYear);
    const parsedYear = Number.isFinite(parsedYearRaw) ? Math.round(parsedYearRaw) : NaN;
    const parsedLat = parseFlexibleDecimal(latitude);
    const parsedLng = parseFlexibleDecimal(longitude);
    const parsedPh = parseFlexibleDecimal(soilPh);
    const parsedShade = parseFlexibleDecimal(shadePercent);

    if (!Number.isFinite(parsedArea) || parsedArea <= 0) {
      setFormError('Luas lahan harus lebih dari 0 hektar.');
      return;
    }
    if (!Number.isFinite(parsedTrees) || parsedTrees < 1) {
      setFormError('Jumlah pokok kopi harus minimal 1 pohon.');
      return;
    }

    setSaving(true);
    try {
      const clampedElevation = Number.isFinite(elevationNum) ? Math.max(0, Math.min(3500, elevationNum)) : 1200;
      const clampedYear = Number.isFinite(parsedYear) ? Math.max(1950, Math.min(2100, parsedYear)) : 2020;
      const clampedPh = Number.isFinite(parsedPh) ? Math.max(3.0, Math.min(9.0, parsedPh)) : 5.6;
      const clampedShade = Number.isFinite(parsedShade) ? Math.max(0, Math.min(100, parsedShade)) : 30;
      const clampedLat = Number.isFinite(parsedLat) ? Math.max(-90, Math.min(90, parsedLat)) : 4.5972;
      const clampedLng = Number.isFinite(parsedLng) ? Math.max(-180, Math.min(180, parsedLng)) : 96.8195;

      const cleanAdm4 = normalizeBmkgAdm4(bmkgAdm4Code);
      const cleanAdm4Label = cleanAdm4 && bmkgAdm4Label ? bmkgAdm4Label.trim().slice(0, 160) : undefined;

      const block: CoffeeBlock = {
        ...(initialBlock || {}),
        id: initialBlock?.id || `block_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        ownerUid: initialBlock?.ownerUid || ownerUid,
        farmerName: farmerName.trim().slice(0, 120),
        blockName: blockName.trim().slice(0, 120),
        villageName: (villageName.trim() || 'Desa Sentra Kopi').slice(0, 120),
        farmerGroup: (farmerGroup.trim() || 'Poktan Kopi Nusantara').slice(0, 120),
        species,
        cultivarId: activeCultivar.id,
        areaHa: Math.max(0.05, Math.min(10000, Number(parsedArea.toFixed(2)))),
        treeCount: Math.max(1, Math.min(5000000, parsedTrees)),
        spacingLabel: (spacingLabel.trim() || '2,5 × 2,5 m').slice(0, 60),
        shadeType: (shadeType.trim() || 'Lamtoro').slice(0, 60),
        shadePercent: clampedShade,
        elevationMdpl: clampedElevation,
        plantYear: clampedYear,
        soilType,
        soilPh: clampedPh,
        topography,
        seedQuality,
        treatmentProgram,
        latitude: clampedLat,
        longitude: clampedLng,
        bmkgAdm4Code: cleanAdm4,
        bmkgAdm4Label: cleanAdm4Label,
        weatherRegime,
      };
      await onSaveBlock(block, isNew);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan blok kebun. Periksa kembali isian Anda.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={isModal ? 'space-y-5' : 'min-h-screen bg-[#FAFAF7] dark:bg-[#0B1117] px-4 py-8 space-y-4'}>
      {!isModal && (onSignOut || onEnterDemoMode) && (
        <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs">
          <span className="text-slate-600 dark:text-slate-300 truncate">
            Masuk sebagai <strong>{userEmail || defaultFarmerName || 'Petani Binaan'}</strong>
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {onEnterDemoMode && (
              <button
                type="button"
                onClick={onEnterDemoMode}
                className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Mode Pratinjau
              </button>
            )}
            {onSignOut && (
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="min-h-[34px] px-3 py-1 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 font-semibold flex items-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Keluar
              </button>
            )}
          </div>
        </div>
      )}
      <form
        onSubmit={handleSubmit}
        className={`${isModal ? '' : 'max-w-3xl mx-auto'} rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <p className="text-xs font-semibold text-[#1B4332] dark:text-emerald-300">
              {isNew ? 'Langkah 2 dari 2 · Registrasi Blok Kebun Kopi' : 'Edit Profil & Agronomi Blok Kopi'}
            </p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              {isNew ? 'Daftarkan Blok Kebun & Data Agronomi Kopi' : `Edit ${initialBlock?.blockName}`}
            </h2>
          </div>
          {isModal && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Tutup formulir blok"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {formError && (
          <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {formError}
          </div>
        )}

        {/* Identitas Blok */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="blk-farmer" className="block text-xs font-semibold mb-1">
              Nama Petani / Pemilik Kebun
            </label>
            <input
              id="blk-farmer"
              type="text"
              required
              value={farmerName}
              onChange={(e) => setFarmerName(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label htmlFor="blk-name" className="block text-xs font-semibold mb-1">
              Nama Blok / Kebun Kopi
            </label>
            <input
              id="blk-name"
              type="text"
              required
              value={blockName}
              onChange={(e) => setBlockName(e.target.value)}
              placeholder="Contoh: Blok A — Lereng Pegasing"
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label htmlFor="blk-village" className="block text-xs font-semibold mb-1">
              Desa / Kecamatan Lahan
            </label>
            <input
              id="blk-village"
              type="text"
              value={villageName}
              onChange={(e) => setVillageName(e.target.value)}
              placeholder="Contoh: Pegasing, Aceh Tengah"
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label htmlFor="blk-group" className="block text-xs font-semibold mb-1">
              Kelompok Tani / Poktan
            </label>
            <input
              id="blk-group"
              type="text"
              value={farmerGroup}
              onChange={(e) => setFarmerGroup(e.target.value)}
              placeholder="Contoh: Poktan Sinar Gayo"
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
        </div>

        {/* Spesies & Kultivar */}
        <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Spesies, Kultivar &amp; Kesesuaian Elevasi (mdpl)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="blk-species" className="block text-xs font-semibold mb-1">
                Spesies Kopi
              </label>
              <select
                id="blk-species"
                value={species}
                onChange={(e) => handleSpeciesChange(e.target.value as CoffeeSpecies)}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="arabika">Arabika (Coffea arabica)</option>
                <option value="robusta">Robusta (Coffea canephora)</option>
                <option value="liberika">Liberika (Coffea liberica)</option>
                <option value="tidak_diketahui">Tidak Diketahui / Campuran Kebun</option>
              </select>
            </div>
            <div>
              <label htmlFor="blk-cultivar" className="block text-xs font-semibold mb-1">
                Kultivar / Klon Unggul
              </label>
              <select
                id="blk-cultivar"
                value={activeCultivar.id}
                onChange={(e) => setCultivarId(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {availableCultivars.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="blk-mdpl" className="block text-xs font-semibold mb-1">
                Ketinggian Lahan (mdpl)
              </label>
              <input
                id="blk-mdpl"
                type="text"
                inputMode="decimal"
                value={elevationMdpl}
                onChange={(e) => setElevationMdpl(sanitizeDecimalDraft(e.target.value))}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          {/* Cultivar profile card (inspired by Jagung Pintar) */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-900 dark:text-white">{activeCultivar.name}</span>
              <span className="text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                Potensi {activeCultivar.potentialGreenBeanTonHa} ton GB/ha · Cupping {activeCultivar.cuppingScoreRange} · Karat Daun: {activeCultivar.rustResistance}
              </span>
            </div>
            <p
              className={`font-medium ${
                elevationCheck.status === 'optimal'
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : elevationCheck.status === 'marginal'
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-red-700 dark:text-red-300'
              }`}
            >
              {elevationCheck.message}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200">Keunggulan Varietas:</p>
                <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-300 mt-1">
                  {activeCultivar.strengths.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200">Kelemahan &amp; Catatan Lapangan:</p>
                <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-300 mt-1">
                  {activeCultivar.fieldCautions.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Populasi, Naungan & Tanah */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
          <div>
            <label htmlFor="blk-area" className="block text-xs font-semibold mb-1">
              Luas Lahan (Ha)
            </label>
            <input
              id="blk-area"
              type="text"
              inputMode="decimal"
              value={areaHa}
              onChange={(e) => setAreaHa(sanitizeDecimalDraft(e.target.value))}
              placeholder="Contoh: 1,5"
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="blk-trees" className="block text-xs font-semibold mb-1">
              Jumlah Pokok (Pohon)
            </label>
            <input
              id="blk-trees"
              type="text"
              inputMode="numeric"
              value={treeCount}
              onChange={(e) => setTreeCount(sanitizeDecimalDraft(e.target.value))}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="blk-year" className="block text-xs font-semibold mb-1">
              Tahun Tanam
            </label>
            <input
              id="blk-year"
              type="text"
              inputMode="numeric"
              value={plantYear}
              onChange={(e) => setPlantYear(sanitizeDecimalDraft(e.target.value))}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="blk-shade" className="block text-xs font-semibold mb-1">
              Naungan (%)
            </label>
            <input
              id="blk-shade"
              type="text"
              inputMode="decimal"
              value={shadePercent}
              onChange={(e) => setShadePercent(sanitizeDecimalDraft(e.target.value))}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="blk-soil" className="block text-xs font-semibold mb-1">
              Jenis Tanah
            </label>
            <select
              id="blk-soil"
              value={soilType}
              onChange={(e) => setSoilType(e.target.value as SoilType)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="andisol">Andisol (Vulkanik Subur)</option>
              <option value="latosol">Latosol / Inceptisol</option>
              <option value="podsolik">PMK / Podsolik Merah Kuning</option>
              <option value="alluvial">Alluvial / Gambut Terkelola</option>
            </select>
          </div>
          <div>
            <label htmlFor="blk-topo" className="block text-xs font-semibold mb-1">
              Topografi Lahan
            </label>
            <select
              id="blk-topo"
              value={topography}
              onChange={(e) => setTopography(e.target.value as Topography)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="datar">Datar (&lt;8°)</option>
              <option value="bergelombang">Bergelombang (8–15°)</option>
              <option value="berbukit">Berbukit / Teras (&gt;15°)</option>
            </select>
          </div>
          <div>
            <label htmlFor="blk-ph" className="block text-xs font-semibold mb-1">
              pH Tanah (Opsional)
            </label>
            <input
              id="blk-ph"
              type="text"
              inputMode="decimal"
              value={soilPh}
              onChange={(e) => setSoilPh(sanitizeDecimalDraft(e.target.value))}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="blk-shadetype" className="block text-xs font-semibold mb-1">
              Pohon Penaung Utama
            </label>
            <input
              id="blk-shadetype"
              type="text"
              value={shadeType}
              onChange={(e) => setShadeType(e.target.value)}
              placeholder="Lamtoro / Dadap / Sengon"
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label htmlFor="blk-seed" className="block text-xs font-semibold mb-1">
              Asal &amp; Mutu Bibit
            </label>
            <select
              id="blk-seed"
              value={seedQuality}
              onChange={(e) => setSeedQuality(e.target.value as SeedQuality)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="unggul_puslitkoka">Bibit Unggul Bersertifikat (Puslitkoka)</option>
              <option value="lokal_seleksi">Bibit Seleksi Kebun Lokal (Kalibrasi 85%)</option>
            </select>
          </div>
          <div>
            <label htmlFor="blk-prog" className="block text-xs font-semibold mb-1">
              Program Pendampingan
            </label>
            <select
              id="blk-prog"
              value={treatmentProgram}
              onChange={(e) => setTreatmentProgram(e.target.value as TreatmentProgram)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="terpadu_puslitkoka">Paket Agronomi Terpadu Puslitkoka</option>
              <option value="demplot_naungan">Demplot Naungan &amp; PHT Terarah</option>
              <option value="kontrol_swadaya">Petak Kontrol Swadaya Petani</option>
            </select>
          </div>
        </div>

        {/* RAB Pra-Tanam Singkat */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70 text-xs flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              Estimasi Kebutuhan Sulam / Tanam Baru ({formatNumber(areaNum, 2)} ha)
            </p>
            <p className="text-slate-600 dark:text-slate-300 font-mono tabular-nums mt-0.5">
              Bibit Kopi (+10% sulam): {formatNumber(rabEstimate.seedlingsNeeded, 0)} bibit · Pohon Penaung: {formatNumber(rabEstimate.shadeTreesNeeded, 0)} pokok
            </p>
          </div>
          <p className="font-mono tabular-nums font-bold text-[#1B4332] dark:text-emerald-300">
            RAB Tahun-1: {formatIdr(rabEstimate.totalEstimatedCapexIdr)}
          </p>
        </div>

        {/* Lokasi & Weather Gatekeeper */}
        <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#1B4332] dark:text-emerald-400" aria-hidden="true" />
              Lokasi Kebun &amp; Weather Gatekeeper
            </h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleUseGps()}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
              >
                <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
                Ambil Koordinat GPS
              </button>
              <button
                type="button"
                onClick={() => void handleUseIpLocation()}
                disabled={ipLocLoading}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${ipLocLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                {ipLocLoading ? 'Mendeteksi...' : 'Perkiraan Lokasi (IP)'}
              </button>
              {isEmbeddedIframe && typeof window !== 'undefined' && (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  Tab Baru (GPS)
                </a>
              )}
              <button
                type="button"
                onClick={() => void handleDetectWeather()}
                disabled={weatherLoading}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1B4332] text-white text-xs font-semibold hover:bg-[#143326] disabled:opacity-60 flex items-center gap-1.5"
              >
                <CloudRain className="w-3.5 h-3.5" aria-hidden="true" />
                {weatherLoading ? 'Mendeteksi Cuaca...' : 'Cek Cuaca Setempat (5 Hari)'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {COFFEE_REGION_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setLatitude(String(p.lat));
                  setLongitude(String(p.lng));
                  setElevationMdpl(String(p.mdpl));
                  setBmkgAdm4Code(p.adm4Code);
                  setBmkgAdm4Label(p.adm4Label);
                  setWeatherInfo(null);
                  setWeatherError(null);
                }}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 ${
                  bmkgAdm4Code === p.adm4Code
                    ? 'border-[#1B4332] bg-emerald-50 dark:bg-emerald-950/40 text-[#1B4332] dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="blk-lat" className="block text-xs font-semibold mb-1">
                Latitude (Lintang)
              </label>
              <input
                id="blk-lat"
                type="text"
                inputMode="decimal"
                value={latitude}
                onChange={(e) => {
                  setLatitude(sanitizeDecimalDraft(e.target.value, true));
                  setWeatherInfo(null);
                }}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="blk-lng" className="block text-xs font-semibold mb-1">
                Longitude (Bujur)
              </label>
              <input
                id="blk-lng"
                type="text"
                inputMode="decimal"
                value={longitude}
                onChange={(e) => {
                  setLongitude(sanitizeDecimalDraft(e.target.value, true));
                  setWeatherInfo(null);
                }}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <BmkgAdm4Selector
            compact
            adm4Code={bmkgAdm4Code}
            adm4Label={bmkgAdm4Label}
            onChange={(code, label, syncedCoords) => {
              setBmkgAdm4Code(code);
              setBmkgAdm4Label(label);
              setWeatherInfo(null);
              setWeatherError(null);
              if (syncedCoords) {
                setLatitude(formatDecimalDraft(syncedCoords.lat));
                setLongitude(formatDecimalDraft(syncedCoords.lng));
                if (typeof syncedCoords.mdpl === 'number') {
                  setElevationMdpl(String(syncedCoords.mdpl));
                }
              }
            }}
          />

          {weatherError && (
            <p className="text-xs text-amber-700 dark:text-amber-300">{weatherError}</p>
          )}
          {weatherInfo && (
            <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs space-y-1">
              <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                Prakiraan 5 Hari ({weatherInfo.sourceMode === 'bmkg_hybrid' ? 'BMKG + Open-Meteo' : 'Open-Meteo'}): Total Hujan {weatherInfo.total5DayRainMm} mm
              </p>
              <p className="text-emerald-800 dark:text-emerald-300">{weatherInfo.advisory}</p>
            </div>
          )}

          <div>
            <p className="text-xs font-semibold mb-1.5">Regime Cuaca Aktif (Weather Gatekeeper):</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setWeatherRegime('optimal')}
                className={`min-h-[42px] px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  weatherRegime === 'optimal'
                    ? 'bg-[#1B4332] text-white border-[#1B4332]'
                    : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Sun className="w-4 h-4" aria-hidden="true" />
                Lembap / Optimal
              </button>
              <button
                type="button"
                onClick={() => setWeatherRegime('hujan_lebat')}
                className={`min-h-[42px] px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  weatherRegime === 'hujan_lebat'
                    ? 'bg-[#1B4332] text-white border-[#1B4332]'
                    : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <CloudRain className="w-4 h-4" aria-hidden="true" />
                Hujan Lebat (&gt;120 mm)
              </button>
              <button
                type="button"
                onClick={() => setWeatherRegime('kemarau')}
                className={`min-h-[42px] px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  weatherRegime === 'kemarau'
                    ? 'bg-[#1B4332] text-white border-[#1B4332]'
                    : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <ThermometerSun className="w-4 h-4" aria-hidden="true" />
                Kemarau / Kering
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          {isModal && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Batal
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#143326] text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            {saving ? 'Menyimpan...' : isNew ? 'Simpan Blok & Mulai Aplikasi' : 'Simpan Perubahan Blok'}
          </button>
        </div>
      </form>
    </div>
  );
};
