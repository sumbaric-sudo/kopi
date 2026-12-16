import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Coins,
  ExternalLink,
  FlaskConical,
  Layers,
  MapPin,
  Megaphone,
  Plus,
  RefreshCw,
  Stethoscope,
  Sun,
  ThermometerSun,
} from 'lucide-react';
import { LocationPickerModal, type LocationPickerTab } from '../components/LocationPickerModal';
import { DualBarChart } from '../components/SimpleCharts';
import { getCultivarById } from '../domain/coffeeCultivars';
import { COFFEE_PHENOLOGY_STAGES } from '../domain/coffeeDoctorEngine';
import { evaluateMemberDues } from '../domain/coopAnalyticsEngine';
import { calculatePrecisionCoffeeDose } from '../domain/fertilizerEngine';
import { summarizeBlockFinancials } from '../domain/harvestCashbookEngine';
import { buildGoogleMapsExternalUrl } from '../domain/locationUtils';
import { normalizeBmkgAdm4 } from '../domain/weatherHybrid';
import { formatIdr, formatNumber, formatShortDate } from '../utils/formatters';
import type {
  CashbookEntry,
  CoffeeBlock,
  CoopAnnouncement,
  CoopDueRecord,
  CoopSettings,
  DetailMode,
  FertilizationLog,
  FieldLog,
  HarvestLog,
  MainTabId,
  WeatherSummary,
} from '../types/coffee';

interface BerandaViewProps {
  block: CoffeeBlock;
  userUid: string;
  detailMode: DetailMode;
  coopSettings: CoopSettings;
  announcements: CoopAnnouncement[];
  dues: CoopDueRecord[];
  fertilizations: FertilizationLog[];
  harvests: HarvestLog[];
  cashbook: CashbookEntry[];
  fieldLogs: FieldLog[];
  onNavigateTab: (tab: MainTabId) => void;
  onQuickHarvest: () => void;
  onEditBlock: () => void;
  onUpdateBlock: (updated: CoffeeBlock) => Promise<void>;
}

export const BerandaView: React.FC<BerandaViewProps> = ({
  block,
  userUid,
  detailMode,
  coopSettings,
  announcements,
  dues,
  fertilizations,
  harvests,
  cashbook,
  fieldLogs,
  onNavigateTab,
  onQuickHarvest,
  onEditBlock,
  onUpdateBlock,
}) => {
  const [heroImgError, setHeroImgError] = useState(false);
  const [showAllAnn, setShowAllAnn] = useState(false);
  const [showAllDuesMonths, setShowAllDuesMonths] = useState(false);
  const [weather, setWeather] = useState<WeatherSummary | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherSyncedAt, setWeatherSyncedAt] = useState<string | null>(null);
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [pickerInitialTab, setPickerInitialTab] = useState<LocationPickerTab>('gps');
  const [pickerMapView, setPickerMapView] = useState<'osm' | 'google_sat'>('osm');
  const [isQuickActionsOpen, setIsQuickActionsOpen] = useState(true);
  const [isWeatherOpen, setIsWeatherOpen] = useState(false);

  const openLocationModal = (tab: LocationPickerTab, mapView: 'osm' | 'google_sat' = 'osm') => {
    setPickerInitialTab(tab);
    setPickerMapView(mapView);
    setShowLocationPicker(true);
  };

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const defaultPhenologyId = useMemo(() => {
    const matched = COFFEE_PHENOLOGY_STAGES.find((st) => st.activeMonths.includes(currentMonth));
    return matched?.id || COFFEE_PHENOLOGY_STAGES[0].id;
  }, [currentMonth]);

  const [selectedPhenologyId, setSelectedPhenologyId] = useState<string>(defaultPhenologyId);
  const [showAllPhenology, setShowAllPhenology] = useState(false);

  const activePhenologyStage =
    COFFEE_PHENOLOGY_STAGES.find((st) => st.id === selectedPhenologyId) || COFFEE_PHENOLOGY_STAGES[0];

  const cultivar = getCultivarById(block.cultivarId);
  const precision = calculatePrecisionCoffeeDose(block, currentYear);
  const financials = summarizeBlockFinancials(block.areaHa, harvests, cashbook);
  const duesEval = evaluateMemberDues(
    userUid,
    dues,
    currentYear,
    coopSettings.defaultMonthlyAmountIdr,
    currentYear,
    currentMonth
  );

  const realizedChemKg = fertilizations.reduce((s, f) => s + f.totalKg, 0);
  const fertilizerProgressPct =
    precision.grandTotalChemicalKg > 0
      ? Math.min(100, Math.round((realizedChemKg / precision.grandTotalChemicalKg) * 100))
      : 0;

  const activeFieldLogs = fieldLogs
    .filter((l) => l.status !== 'resolved')
    .sort((a, b) => b.date.localeCompare(a.date));
  const displayedAnnouncements = showAllAnn ? announcements : announcements.slice(0, 2);
  const weatherRegimeLabel =
    block.weatherRegime === 'hujan_lebat'
      ? 'Hujan Lebat (>120 mm)'
      : block.weatherRegime === 'kemarau'
        ? 'Kemarau / Kering'
        : 'Optimal / Lembap';

  const fetchWeather = useCallback(
    async (
      lat: number,
      lng: number,
      adm4Code?: string,
      forceRefresh = false,
      signal?: AbortSignal
    ) => {
      setWeatherLoading(true);
      setWeatherError(null);
      try {
        const cleanAdm4 = normalizeBmkgAdm4(adm4Code);
        const query = new URLSearchParams({
          lat: String(lat),
          lng: String(lng),
          t: String(Date.now()),
        });
        if (cleanAdm4) query.set('adm4', cleanAdm4);
        if (forceRefresh) query.set('refresh', '1');
        const resp = await fetch(`/api/weather?${query.toString()}`, { signal });
        const json = await resp.json();
        if (!resp.ok) throw new Error(json.error || 'Cuaca tidak tersedia');
        setWeather(json as WeatherSummary);
        const nowTime = new Date();
        setWeatherSyncedAt(
          `${String(nowTime.getHours()).padStart(2, '0')}:${String(nowTime.getMinutes()).padStart(2, '0')}`
        );
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setWeatherError(err instanceof Error ? err.message : 'Cuaca offline');
      } finally {
        setWeatherLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchWeather(block.latitude, block.longitude, block.bmkgAdm4Code, false, controller.signal);
    return () => controller.abort();
  }, [block.latitude, block.longitude, block.bmkgAdm4Code, fetchWeather]);

  const handleApplyBlockCoordinates = async (
    lat: number,
    lng: number,
    adm4Code?: string,
    adm4Label?: string
  ) => {
    const cleanAdm4 = normalizeBmkgAdm4(adm4Code);
    const cleanLabel = cleanAdm4 && adm4Label ? adm4Label.trim().slice(0, 160) : undefined;
    let detectedRegime = block.weatherRegime;
    setWeatherError(null);
    try {
      const query = new URLSearchParams({
        lat: String(lat),
        lng: String(lng),
        refresh: '1',
        t: String(Date.now()),
      });
      if (cleanAdm4) query.set('adm4', cleanAdm4);
      const resp = await fetch(`/api/weather?${query.toString()}`);
      if (resp.ok) {
        const json = (await resp.json()) as WeatherSummary;
        setWeather(json);
        setWeatherError(null);
        detectedRegime = json.recommendedRegime;
        const t = new Date();
        setWeatherSyncedAt(`${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`);
      } else {
        const errJson = (await resp.json().catch(() => ({}))) as { error?: string };
        setWeatherError(errJson.error || 'Prakiraan cuaca sementara tidak merespons');
      }
    } catch {
      setWeatherError('Koneksi cuaca offline saat menyimpan lokasi');
    }
    await onUpdateBlock({
      ...block,
      latitude: lat,
      longitude: lng,
      bmkgAdm4Code: cleanAdm4,
      bmkgAdm4Label: cleanLabel,
      weatherRegime: detectedRegime,
    });
  };

  return (
    <div className="space-y-4">
      {/* Hero Banner with Single Dominant Action */}
      <section className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#1B4332] text-white">
        {!heroImgError && (
          <img
            src="/src/assets/images/coffee_hero_plantation_1797351340493.jpg"
            alt="Hamparan kebun kopi arabika di bawah naungan pohon lamtoro"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        )}
        <div className="relative z-10 bg-gradient-to-r from-[#0F291E]/95 via-[#1B4332]/85 to-[#1B4332]/65 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-medium text-emerald-200">
              {block.villageName || 'Kebun Kopi Binaan'} · {block.farmerGroup || coopSettings.coopName}
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white [text-wrap:balance]">
              {block.blockName}
            </h1>
            <p className="text-xs text-emerald-100/90 font-mono tabular-nums">
              {cultivar.name} · {formatNumber(block.areaHa, 2)} ha · {formatNumber(block.treeCount, 0)} pokok ·{' '}
              {block.elevationMdpl} mdpl · Naungan {block.shadePercent ?? 30}%
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onQuickHarvest}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-white text-[#1B4332] text-xs sm:text-sm font-bold hover:bg-emerald-50 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Catat Panen Cepat (&lt;30 Detik)
            </button>
            <button
              type="button"
              onClick={onEditBlock}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-white/40 text-white text-xs sm:text-sm font-semibold hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              Profil Blok
            </button>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip directly below Hero */}
      <section aria-label="Ringkasan Kinerja Blok" className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-3.5 space-y-0.5">
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Green Bean (12,5% KA)</p>
          <p className="text-base sm:text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatNumber(financials.totalGreenBeanKg, 1)} kg
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Cherry: {formatNumber(financials.totalCherryKg, 0)} kg · Petik Merah {financials.avgRedCherryPercent}%
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-3.5 space-y-0.5">
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Produktivitas Lahan</p>
          <p className="text-base sm:text-xl font-extrabold font-mono tabular-nums text-[#1B4332] dark:text-emerald-300">
            {formatNumber(financials.yieldGreenBeanKgPerHa, 0)} kg/ha
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Potensi kultivar: {formatNumber(cultivar.potentialGreenBeanTonHa * 1000, 0)} kg/ha
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-3.5 space-y-0.5">
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Keuntungan Bersih</p>
          <p
            className={`text-base sm:text-xl font-extrabold font-mono tabular-nums ${
              financials.netProfitIdr >= 0
                ? 'text-emerald-700 dark:text-emerald-300'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatIdr(financials.netProfitIdr)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            HPP: {formatIdr(financials.hppPerKgGreenBean)} / kg GB
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-3.5 space-y-0.5">
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Realisasi Pemupukan</p>
          <p className="text-base sm:text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
            {fertilizerProgressPct}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {formatNumber(realizedChemKg, 0)} / {formatNumber(precision.grandTotalChemicalKg, 0)} kg target/thn
          </p>
        </div>
      </section>

      {/* Quick Action Grid + Weather Gatekeeper (Collapsible for compact vertical flow) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsQuickActionsOpen((o) => !o)}
              aria-expanded={isQuickActionsOpen}
              className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left group"
            >
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Aksi Cepat Lapangan &amp; Agenda Minggu Ini
                </h2>
                {!isQuickActionsOpen && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    3 pintasan cepat lapangan · {activeFieldLogs.length} kasus dipantau
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isQuickActionsOpen && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {activeFieldLogs.length} kasus dipantau
                  </span>
                )}
                <span className="min-h-[30px] min-w-[30px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 group-hover:bg-slate-50 dark:group-hover:bg-slate-800">
                  {isQuickActionsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </span>
              </div>
            </button>
          </div>

          {isQuickActionsOpen && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={onQuickHarvest}
                  className="min-h-[56px] p-2.5 sm:p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#1B4332] dark:hover:border-emerald-500 text-left flex items-center gap-2.5 transition-colors"
                >
                  <span className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-[#1B4332] dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Coins className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                      Catat Panen Cherry
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      Konversi otomatis ke Green Bean 12,5% KA
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigateTab('kebun')}
                  className="min-h-[56px] p-2.5 sm:p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#1B4332] dark:hover:border-emerald-500 text-left flex items-center gap-2.5 transition-colors"
                >
                  <span className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-[#B58328] flex items-center justify-center shrink-0">
                    <FlaskConical className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                      Catat Pemupukan Blok
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      Penjaga jeda 14–21 hari Dolomit vs Urea/SP-36
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigateTab('dokter')}
                  className="min-h-[56px] p-2.5 sm:p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#1B4332] dark:hover:border-emerald-500 text-left flex items-center gap-2.5 transition-colors"
                >
                  <span className="w-9 h-9 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-[#9B2226] dark:text-rose-400 flex items-center justify-center shrink-0">
                    <Stethoscope className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                      Buka Dokter Kopi
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      Skrining hara, PBKo/Karat Daun &amp; Peta Hotspot
                    </p>
                  </div>
                </button>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-2.5 space-y-1.5">
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#1B4332] dark:text-emerald-400" aria-hidden="true" />
                  Agenda &amp; Pengingat Minggu Ini
                </h3>
                {activeFieldLogs.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Semua agenda pengawasan OPT &amp; hara terkendali. Lanjutkan pemantauan fenologi rutin.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {activeFieldLogs.slice(0, 3).map((log) => (
                      <li
                        key={log.id}
                        className="flex items-center justify-between gap-3 text-xs py-1 border-b last:border-b-0 border-slate-100 dark:border-slate-800"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">{log.targetName}</span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {' '}
                            · Skor bukti {log.evidenceScore}% · {log.affectedTreesCount ?? 0} pohon
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-[11px] text-amber-700 dark:text-amber-300 shrink-0">
                          Cek ulang: {formatShortDate(log.recheckDate || log.date)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </section>

        {/* Weather Gatekeeper Panel (Collapsible) */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsWeatherOpen((o) => !o)}
              aria-expanded={isWeatherOpen}
              className="flex-1 min-w-[170px] text-left group"
            >
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                {block.weatherRegime === 'hujan_lebat' ? (
                  <CloudRain className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
                ) : block.weatherRegime === 'kemarau' ? (
                  <ThermometerSun className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                ) : (
                  <Sun className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                )}
                <span>Weather Gatekeeper (5 Hari)</span>
              </h2>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {Number(block.latitude || 0).toFixed(4)}, {Number(block.longitude || 0).toFixed(4)}
                {weather ? ` · Hujan 5h: ${weather.total5DayRainMm} mm` : ''}
                {weatherSyncedAt ? ` · ${weatherSyncedAt}` : ''}
              </p>
            </button>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => openLocationModal('gps')}
                className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 text-[#1B4332] dark:text-emerald-400" aria-hidden="true" />
                Lokasi Lahan
              </button>
              <button
                type="button"
                onClick={() => void fetchWeather(block.latitude, block.longitude, block.bmkgAdm4Code, true)}
                disabled={weatherLoading}
                aria-label="Segarkan prakiraan cuaca real-time"
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#1B4332] text-white text-[11px] font-semibold hover:bg-[#143326] disabled:opacity-60 flex items-center gap-1 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${weatherLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                Segarkan
              </button>
              <button
                type="button"
                onClick={() => setIsWeatherOpen((o) => !o)}
                aria-expanded={isWeatherOpen}
                aria-label={isWeatherOpen ? 'Tutup detail Weather Gatekeeper' : 'Buka detail Weather Gatekeeper'}
                className="min-h-[32px] min-w-[32px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {isWeatherOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {!isWeatherOpen && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-100 dark:border-slate-800">
              <span className="truncate">
                Regime: <strong>{weatherRegimeLabel}</strong>
                {block.bmkgAdm4Label || weather?.adm4Label
                  ? ` · ${block.bmkgAdm4Label || weather?.adm4Label}`
                  : ''}
              </span>
              <button
                type="button"
                onClick={() => setIsWeatherOpen(true)}
                className="text-[#1B4332] dark:text-emerald-300 font-semibold hover:underline shrink-0"
              >
                Lihat 5 Hari &amp; Desa BMKG
              </button>
            </div>
          )}

          {isWeatherOpen && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Regime blok: {weatherRegimeLabel}</span>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openLocationModal('map', 'google_sat')}
                    className="text-[#1B4332] dark:text-emerald-300 font-semibold hover:underline flex items-center gap-1 whitespace-nowrap"
                  >
                    <Layers className="w-3 h-3" aria-hidden="true" />
                    Satelit Maps
                  </button>
                  <a
                    href={buildGoogleMapsExternalUrl(block.latitude, block.longitude)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-600 dark:text-slate-300 font-medium hover:underline flex items-center gap-1 whitespace-nowrap"
                  >
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    Buka Maps
                  </a>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] py-1.5 border-y border-slate-100 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-300 truncate">
                  Desa BMKG:{' '}
                  <strong className="text-slate-800 dark:text-slate-100">
                    {block.bmkgAdm4Code
                      ? `${block.bmkgAdm4Label || weather?.adm4Label || block.bmkgAdm4Code}`
                      : 'Belum dipilih (Open-Meteo)'}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => openLocationModal('bmkg')}
                  className="text-[#1B4332] dark:text-emerald-300 font-semibold hover:underline shrink-0"
                >
                  {block.bmkgAdm4Code ? 'Ubah Desa adm4' : 'Pilih Desa BMKG'}
                </button>
              </div>

              {weatherLoading && !weather && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Menyelaraskan prakiraan cuaca BMKG &amp; Open-Meteo...
                </p>
              )}
              {weatherError && (
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  Menggunakan mode manual kebun ({weatherRegimeLabel}). Catatan: {weatherError}
                </p>
              )}
              {weather && (
                <>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Sumber:{' '}
                    <strong className="text-slate-700 dark:text-slate-200">
                      {weather.sourceMode === 'bmkg_hybrid'
                        ? 'Hibrida BMKG Resmi (Hari 1–3) + Open-Meteo (Hari 4–5)'
                        : weather.sourceMode === 'bmkg_only'
                          ? 'BMKG Data Terbuka Resmi'
                          : 'Open-Meteo (Koordinat Lahan)'}
                    </strong>
                    {weather.bmkgNote ? ` · ${weather.bmkgNote}` : ''}
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    Total curah hujan 5 hari: <strong className="font-mono tabular-nums">{weather.total5DayRainMm} mm</strong>.{' '}
                    {weather.advisory}
                  </p>
                  <div className="grid grid-cols-5 gap-1 sm:gap-1.5 pt-1">
                    {weather.days.map((d) => (
                      <div
                        key={d.date}
                        title={d.weatherDesc || undefined}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-1 py-1.5 sm:p-2 text-center space-y-0.5"
                      >
                        <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">{d.date.slice(5)}</p>
                        <p className="text-[11px] sm:text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                          {d.precipitationMm} mm
                        </p>
                        <p className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {Math.round(d.tempMin)}–{Math.round(d.tempMax)}°
                        </p>
                        <p
                          className={`text-[9px] font-bold tracking-tight uppercase ${
                            d.source === 'bmkg'
                              ? 'text-[#1B4332] dark:text-emerald-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {d.source === 'bmkg' ? 'BMKG' : 'OM'}
                        </p>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </section>
      </div>

      {/* Announcements & Cooperative Dues */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section
          aria-label="Papan Pengumuman dan Jadwal Kelompok Tani"
          className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
        >
          <div className="flex items-start sm:items-center justify-between gap-2.5">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Megaphone className="w-4 h-4 shrink-0 text-[#1B4332] dark:text-emerald-400" aria-hidden="true" />
                <span>Papan Pengumuman &amp; Jadwal Kelompok Tani</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Informasi resmi pengurus {coopSettings.coopName}
              </p>
            </div>
            {announcements.length > 2 && (
              <button
                type="button"
                onClick={() => setShowAllAnn((v) => !v)}
                className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 whitespace-nowrap"
              >
                {showAllAnn ? 'Ringkas' : `Lihat Semua (${announcements.length})`}
              </button>
            )}
          </div>

          {displayedAnnouncements.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">Belum ada pengumuman terbaru.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {displayedAnnouncements.map((ann) => (
                <article key={ann.id} className="py-2 first:pt-0 last:pb-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span
                      className={`font-bold ${
                        ann.category === 'penting'
                          ? 'text-red-600 dark:text-rose-400'
                          : ann.category === 'jadwal'
                            ? 'text-[#B58328]'
                            : 'text-[#1B4332] dark:text-emerald-400'
                      }`}
                    >
                      {ann.category === 'penting' ? 'Penting' : ann.category === 'jadwal' ? 'Jadwal' : 'Info'}
                    </span>
                    {ann.targetGroup && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{ann.targetGroup}</span>
                      </>
                    )}
                    {ann.eventDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{formatShortDate(ann.eventDate)}</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{ann.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{ann.body}</p>
                  {ann.location && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Lokasi: {ann.location}</p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <section
          aria-label="Status Iuran Kas Bulanan Saya"
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Status Iuran Kas Bulanan Saya ({currentYear})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Nominal standar {formatIdr(coopSettings.defaultMonthlyAmountIdr)}/bln · Jatuh tempo tgl{' '}
                {coopSettings.dueDayOfMonth}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAllDuesMonths((v) => !v)}
              className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
            >
              {showAllDuesMonths ? 'Tutup' : 'Lihat Bulan'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Bulan Lunas</p>
              <p className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                {duesEval.paidMonthsCount} / 12
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Total Dibayar</p>
              <p className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-[#1B4332] dark:text-emerald-300">
                {formatIdr(duesEval.totalPaidYearIdr)}
              </p>
            </div>
          </div>

          {duesEval.isArrears ? (
            <p className="text-xs text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {duesEval.overdueMonths.length} bulan belum tercatat lunas hingga bulan berjalan.
              </span>
            </p>
          ) : (
            <p className="text-xs text-emerald-700 dark:text-emerald-300">
              Tidak ada tunggakan hingga bulan berjalan.
            </p>
          )}

          {showAllDuesMonths && (
            <div className="grid grid-cols-4 gap-1.5 pt-0.5">
              {duesEval.cells.map((cell) => (
                <div
                  key={cell.month}
                  className={`p-1.5 rounded-lg border text-center text-[11px] ${
                    cell.state === 'paid'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : cell.state === 'overdue'
                        ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                        : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400'
                  }`}
                >
                  <p className="font-bold">{cell.monthShortLabel}</p>
                  <p>{cell.state === 'paid' ? 'Lunas' : cell.state === 'overdue' ? 'Tunggak' : 'Belum'}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            Grafik Tonase Bulanan (Cherry vs Green Bean 12,5% KA)
          </h2>
          <DualBarChart
            data={financials.monthlySeries.map((m) => ({
              label: m.label,
              primary: m.cherryKg,
              secondary: m.greenBeanKg,
            }))}
            primaryLabel="Cherry Segar (kg)"
            secondaryLabel="Green Bean 12,5% (kg)"
            primaryColor="#9B2226"
            secondaryColor="#1B4332"
            unit="kg"
          />
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            Pendapatan vs Pengeluaran Kebun
          </h2>
          <DualBarChart
            data={financials.monthlySeries.map((m) => ({
              label: m.label,
              primary: m.incomeIdr,
              secondary: m.expenseIdr,
            }))}
            primaryLabel="Pemasukan (Rp)"
            secondaryLabel="Pengeluaran (Rp)"
            primaryColor="#1B4332"
            secondaryColor="#B58328"
            isCurrency
          />
        </div>
      </section>

      {/* Compact Professional Agronomy & Phenology Summary */}
      {detailMode === 'profesional' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Ringkasan Agronomi Profesional &amp; Fenologi Kopi
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {block.blockName} · Umur {precision.ageYears} thn ({precision.ageClass.label.split(' (')[0]}) · pH{' '}
                {formatNumber(block.soilPh ?? 5.6, 1)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAllPhenology((v) => !v)}
              className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {showAllPhenology ? 'Tampilan Ringkas' : 'Lihat Semua 4 Fase'}
            </button>
          </div>

          {!showAllPhenology ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {COFFEE_PHENOLOGY_STAGES.map((stage, idx) => {
                  const isCurrent = stage.activeMonths.includes(currentMonth);
                  const isSelected = activePhenologyStage.id === stage.id;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => setSelectedPhenologyId(stage.id)}
                      className={`px-2.5 py-2 rounded-xl border text-left transition-colors ${
                        isSelected
                          ? 'bg-[#1B4332] text-white border-[#1B4332]'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-[#1B4332]'
                      }`}
                    >
                      <p className="text-[11px] font-bold truncate">
                        Fase {idx + 1} · {stage.monthWindow}
                      </p>
                      <p
                        className={`text-[10px] truncate ${
                          isSelected ? 'text-emerald-200' : isCurrent ? 'text-[#1B4332] dark:text-emerald-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {isCurrent ? 'Aktif Bulan Ini' : stage.phaseLabel.replace(/^\d+\.\s*/, '')}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="font-bold text-[#1B4332] dark:text-emerald-300">
                    {activePhenologyStage.phaseLabel} ({activePhenologyStage.monthWindow})
                  </p>
                  <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    {activePhenologyStage.physiologicalFocus}
                  </p>
                </div>
                <div className="md:border-l md:border-slate-200 md:dark:border-slate-800 md:pl-3">
                  <p className="font-bold text-slate-900 dark:text-white">Tindakan Lapangan Disarankan:</p>
                  <p className="text-slate-700 dark:text-slate-200 mt-1 leading-relaxed">
                    {activePhenologyStage.recommendedAction}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {COFFEE_PHENOLOGY_STAGES.map((stage) => (
                <div
                  key={stage.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1"
                >
                  <p className="text-xs font-bold text-[#1B4332] dark:text-emerald-300">{stage.phaseLabel}</p>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{stage.monthWindow}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{stage.physiologicalFocus}</p>
                  <p className="text-xs text-slate-800 dark:text-slate-100 font-medium pt-0.5">{stage.recommendedAction}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {showLocationPicker && (
        <LocationPickerModal
          initialLat={block.latitude}
          initialLng={block.longitude}
          initialAdm4Code={block.bmkgAdm4Code}
          initialAdm4Label={block.bmkgAdm4Label}
          initialTab={pickerInitialTab}
          initialMapView={pickerMapView}
          blockName={block.blockName}
          onClose={() => setShowLocationPicker(false)}
          onApplyCoordinates={handleApplyBlockCoordinates}
        />
      )}
    </div>
  );
};
