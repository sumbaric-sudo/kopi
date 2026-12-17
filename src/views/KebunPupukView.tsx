import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  KIOSK_PRODUCTS,
  calculateFertilizerCostFromSackPrice,
  calculatePrecisionCoffeeDose,
  checkFertilizerIncompatibility,
  convertNutrientToKioskProduct,
  getFertilizerBagWeightKg,
  inferKioskKeyFromFertilizerName,
} from '../domain/fertilizerEngine';
import { assessElevationSuitability, getCultivarById } from '../domain/coffeeCultivars';
import { formatIdr, formatNumber, formatShortDate, todayIsoDate } from '../utils/formatters';
import { formatDecimalDraft, parseFlexibleDecimal, sanitizeDecimalDraft } from '../utils/numberInput';
import type {
  CoffeeBlock,
  DetailMode,
  FertilizationLog,
  KioskFertilizerKey,
  KioskPricesMap,
} from '../types/coffee';

interface KebunPupukViewProps {
  block: CoffeeBlock;
  ownerUid: string;
  detailMode: DetailMode;
  fertilizations: FertilizationLog[];
  onUpdateBlock: (updated: CoffeeBlock) => Promise<void>;
  onOpenNewBlockModal: () => void;
  onOpenEditBlockModal: () => void;
  onSaveFertilization: (log: FertilizationLog, isNew: boolean) => Promise<void>;
  onDeleteFertilization: (logId: string) => Promise<void>;
}

const STAGE_LABELS: Record<string, string> = {
  AWAL_HUJAN: 'Tahap 1 — Awal Hujan',
  TENGAH_HUJAN: 'Tahap 2 — Tengah Hujan',
  AKHIR_HUJAN: 'Tahap 3 — Akhir Hujan',
};

const NUTRIENT_DEFAULT_PRODUCT: Record<'N' | 'P2O5' | 'K2O' | 'MgO' | 'B2O3', KioskFertilizerKey> = {
  N: 'urea',
  P2O5: 'sp36',
  K2O: 'kcl',
  MgO: 'dolomit',
  B2O3: 'borate',
};

const PRIMARY_KIOSK_KEYS: KioskFertilizerKey[] = ['urea', 'sp36', 'kcl', 'dolomit', 'borate'];

export const KebunPupukView: React.FC<KebunPupukViewProps> = ({
  block,
  ownerUid,
  detailMode,
  fertilizations,
  onUpdateBlock,
  onOpenNewBlockModal,
  onOpenEditBlockModal,
  onSaveFertilization,
  onDeleteFertilization,
}) => {
  const currentYear = new Date().getFullYear();
  const precision = calculatePrecisionCoffeeDose(block, currentYear);
  const cultivar = getCultivarById(block.cultivarId);
  const elevSuitability = assessElevationSuitability(cultivar, block.elevationMdpl);

  // Compact display states
  const [showCalibrationNotes, setShowCalibrationNotes] = useState(false);
  const [mobileStageIdx, setMobileStageIdx] = useState(0);
  const [mobileShowAllStages, setMobileShowAllStages] = useState(false);
  const [showAllKioskPrices, setShowAllKioskPrices] = useState(false);
  const [isConverterOpen, setIsConverterOpen] = useState(false);
  const [isKioskPricesOpen, setIsKioskPricesOpen] = useState(false);

  const buildKioskDrafts = (pricesMap: KioskPricesMap): Record<string, string> => {
    const drafts: Record<string, string> = {};
    for (const p of KIOSK_PRODUCTS) {
      drafts[p.key] = formatDecimalDraft(pricesMap[p.key] ?? p.defaultPrice50kg);
    }
    return drafts;
  };

  // Leaf & Soil Lab Calibration (Mode Profesional)
  const [soilPh, setSoilPh] = useState(formatDecimalDraft(block.soilPh ?? 5.6));
  const [leafN, setLeafN] = useState(formatDecimalDraft(block.leafN ?? 2.75));
  const [leafP, setLeafP] = useState(formatDecimalDraft(block.leafP ?? 0.16));
  const [leafK, setLeafK] = useState(formatDecimalDraft(block.leafK ?? 2.1));
  const [leafMg, setLeafMg] = useState(formatDecimalDraft(block.leafMg ?? 0.29));
  const [labSavedNotice, setLabSavedNotice] = useState(false);
  const [labError, setLabError] = useState<string | null>(null);
  const [labSaving, setLabSaving] = useState(false);

  // Kiosk Prices
  const [kioskPrices, setKioskPrices] = useState<KioskPricesMap>(block.kioskPrices || {});
  const [kioskPriceDrafts, setKioskPriceDrafts] = useState<Record<string, string>>(() =>
    buildKioskDrafts(block.kioskPrices || {})
  );
  const [pricesSavedNotice, setPricesSavedNotice] = useState(false);
  const [pricesError, setPricesError] = useState<string | null>(null);
  const [pricesSaving, setPricesSaving] = useState(false);

  useEffect(() => {
    setSoilPh(formatDecimalDraft(block.soilPh ?? 5.6));
    setLeafN(formatDecimalDraft(block.leafN ?? 2.75));
    setLeafP(formatDecimalDraft(block.leafP ?? 0.16));
    setLeafK(formatDecimalDraft(block.leafK ?? 2.1));
    setLeafMg(formatDecimalDraft(block.leafMg ?? 0.29));
    const nextPrices = block.kioskPrices || {};
    setKioskPrices(nextPrices);
    setKioskPriceDrafts(buildKioskDrafts(nextPrices));
  }, [block.id, block.soilPh, block.leafN, block.leafP, block.leafK, block.leafMg, block.kioskPrices]);

  // Kiosk Converter
  const [convNutrient, setConvNutrient] = useState<'N' | 'P2O5' | 'K2O' | 'MgO' | 'B2O3'>('N');
  const [convTargetKg, setConvTargetKg] = useState('50');
  const [convProduct, setConvProduct] = useState<KioskFertilizerKey>('urea');
  const parsedConvTargetKg = parseFlexibleDecimal(convTargetKg);
  const convResult = convertNutrientToKioskProduct(
    convNutrient,
    Number.isFinite(parsedConvTargetKg) ? Math.max(0, parsedConvTargetKg) : 0,
    convProduct,
    kioskPrices
  );

  // Log Fertilization Modal/Form
  const [showFertForm, setShowFertForm] = useState(false);
  const [editingFert, setEditingFert] = useState<FertilizationLog | null>(null);
  const [fertDate, setFertDate] = useState(todayIsoDate());
  const [fertStage, setFertStage] = useState('AWAL_HUJAN');
  const [fertType, setFertType] = useState('Urea (46% N)');
  const [fertBrand, setFertBrand] = useState('');
  const [fertKg, setFertKg] = useState('100');
  const [fertCostMode, setFertCostMode] = useState<'total' | 'per_sack'>('total');
  const [fertCost, setFertCost] = useState('270000');
  const [fertSackPrice, setFertSackPrice] = useState('135000');
  const [fertNotes, setFertNotes] = useState('');
  const [fertError, setFertError] = useState<string | null>(null);
  const [fertSaving, setFertSaving] = useState(false);

  const getDefaultSackPriceForType = (typeName: string): number => {
    const key = inferKioskKeyFromFertilizerName(typeName);
    if (!key) return 135000;
    const spec = KIOSK_PRODUCTS.find((p) => p.key === key);
    return kioskPrices[key] ?? spec?.defaultPrice50kg ?? 135000;
  };

  useEffect(() => {
    if (!showFertForm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowFertForm(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [showFertForm]);

  const conflictCheck = checkFertilizerIncompatibility(
    fertType,
    fertDate,
    fertilizations.filter((f) => f.id !== editingFert?.id)
  );

  const parsedFertKgPreview = parseFlexibleDecimal(fertKg);
  const parsedFertSackPricePreview = parseFlexibleDecimal(fertSackPrice);
  const fertSackCalc = calculateFertilizerCostFromSackPrice(
    Number.isFinite(parsedFertKgPreview) ? parsedFertKgPreview : 0,
    Number.isFinite(parsedFertSackPricePreview) ? parsedFertSackPricePreview : 0,
    fertType
  );

  const realizedTotalKg = fertilizations.reduce((s, f) => s + f.totalKg, 0);

  const primaryKioskProducts = KIOSK_PRODUCTS.filter((p) => PRIMARY_KIOSK_KEYS.includes(p.key));
  const secondaryKioskProducts = KIOSK_PRODUCTS.filter((p) => !PRIMARY_KIOSK_KEYS.includes(p.key));
  const displayedKioskProducts = showAllKioskPrices ? KIOSK_PRODUCTS : primaryKioskProducts;

  const activeMobileStage = precision.stageBreakdown[mobileStageIdx] || precision.stageBreakdown[0];

  const handleApplyLabCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    setLabError(null);
    const parseBound = (raw: string, min: number, max: number, fallback: number | undefined) => {
      const n = parseFlexibleDecimal(raw);
      if (!Number.isFinite(n)) return fallback;
      return Math.max(min, Math.min(max, n));
    };

    setLabSaving(true);
    try {
      await onUpdateBlock({
        ...block,
        soilPh: parseBound(soilPh, 3.0, 9.0, block.soilPh ?? 5.6),
        leafN: parseBound(leafN, 0, 10, block.leafN),
        leafP: parseBound(leafP, 0, 5, block.leafP),
        leafK: parseBound(leafK, 0, 10, block.leafK),
        leafMg: parseBound(leafMg, 0, 5, block.leafMg),
      });
      setLabSavedNotice(true);
      setTimeout(() => setLabSavedNotice(false), 2500);
    } catch (err) {
      setLabError(err instanceof Error ? err.message : 'Gagal menerapkan koreksi uji lab.');
    } finally {
      setLabSaving(false);
    }
  };

  const handleSaveKioskPrices = async () => {
    setPricesError(null);
    setPricesSaving(true);
    try {
      const cleanedPrices: KioskPricesMap = {};
      for (const p of KIOSK_PRODUCTS) {
        const draftVal = kioskPriceDrafts[p.key];
        const parsedVal = draftVal !== undefined ? parseFlexibleDecimal(draftVal) : kioskPrices[p.key];
        if (parsedVal !== undefined && Number.isFinite(parsedVal)) {
          cleanedPrices[p.key] = Math.max(0, Math.min(50000000, Math.round(parsedVal)));
        }
      }
      await onUpdateBlock({
        ...block,
        kioskPrices: cleanedPrices,
      });
      setKioskPrices(cleanedPrices);
      setKioskPriceDrafts(buildKioskDrafts(cleanedPrices));
      setPricesSavedNotice(true);
      setTimeout(() => setPricesSavedNotice(false), 2500);
    } catch (err) {
      setPricesError(err instanceof Error ? err.message : 'Gagal menyimpan harga pupuk kios.');
    } finally {
      setPricesSaving(false);
    }
  };

  const openNewFert = () => {
    setEditingFert(null);
    setFertDate(todayIsoDate());
    setFertStage('AWAL_HUJAN');
    const initType = 'Urea (46% N)';
    setFertType(initType);
    setFertBrand('');
    setFertKg('100');
    setFertCostMode('total');
    const defSack = getDefaultSackPriceForType(initType);
    setFertSackPrice(formatDecimalDraft(defSack));
    setFertCost(formatDecimalDraft(defSack * 2));
    setFertNotes('');
    setFertError(null);
    setShowFertForm(true);
  };

  const openEditFert = (log: FertilizationLog) => {
    setEditingFert(log);
    setFertDate(log.date);
    setFertStage(log.stageCode);
    setFertType(log.fertilizerType);
    setFertBrand(log.brandName || '');
    setFertKg(formatDecimalDraft(log.totalKg));
    setFertCostMode('total');
    setFertCost(formatDecimalDraft(log.totalCostIdr));
    const bagKg = getFertilizerBagWeightKg(log.fertilizerType);
    const estSack =
      log.totalKg > 0 && log.totalCostIdr > 0
        ? Math.round((log.totalCostIdr / log.totalKg) * bagKg)
        : getDefaultSackPriceForType(log.fertilizerType);
    setFertSackPrice(formatDecimalDraft(estSack));
    setFertNotes(log.notes || '');
    setFertError(null);
    setShowFertForm(true);
  };

  const handleFertTypeChange = (nextType: string) => {
    setFertType(nextType);
    const defaultSack = getDefaultSackPriceForType(nextType);
    setFertSackPrice(formatDecimalDraft(defaultSack));
    if (fertCostMode === 'per_sack') {
      const kgNum = parseFlexibleDecimal(fertKg);
      if (Number.isFinite(kgNum) && kgNum > 0) {
        const calc = calculateFertilizerCostFromSackPrice(kgNum, defaultSack, nextType);
        setFertCost(formatDecimalDraft(calc.totalCostIdr));
      }
    }
  };

  const handleSaveFertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFertError(null);
    const parsedKg = parseFlexibleDecimal(fertKg);
    if (!Number.isFinite(parsedKg) || parsedKg <= 0) {
      setFertError('Total berat pupuk harus lebih dari 0 kg.');
      return;
    }
    const totalKg = Math.max(0.1, Math.min(1000000, Number(parsedKg.toFixed(2))));
    const bagWeightKg = getFertilizerBagWeightKg(fertType);

    let totalCostIdr = 0;
    if (fertCostMode === 'per_sack') {
      const parsedSackPrice = parseFlexibleDecimal(fertSackPrice);
      if (!Number.isFinite(parsedSackPrice) || parsedSackPrice < 0) {
        setFertError('Harga per sak tidak valid. Gunakan angka seperti 135000 atau 135000,5.');
        return;
      }
      totalCostIdr = Math.min(
        5000000000,
        calculateFertilizerCostFromSackPrice(totalKg, parsedSackPrice, fertType).totalCostIdr
      );
    } else {
      const parsedCost = parseFlexibleDecimal(fertCost);
      if (!Number.isFinite(parsedCost) || parsedCost < 0) {
        setFertError('Total biaya tidak valid. Gunakan angka seperti 270000 atau 270000,5.');
        return;
      }
      totalCostIdr = Math.max(0, Math.min(5000000000, Math.round(parsedCost)));
    }

    const cleanBrand = fertBrand.trim().slice(0, 100);
    const cleanNotes = fertNotes.trim().slice(0, 500);

    const log: FertilizationLog = {
      id: editingFert?.id || `fert_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ownerUid: editingFert?.ownerUid || ownerUid,
      blockId: block.id,
      date: fertDate,
      stageCode: fertStage,
      fertilizerType: fertType,
      ...(editingFert || cleanBrand ? { brandName: cleanBrand } : {}),
      totalKg,
      sacks50kg: Number((totalKg / bagWeightKg).toFixed(2)),
      totalCostIdr,
      ...(editingFert || cleanNotes ? { notes: cleanNotes } : {}),
    };
    setFertSaving(true);
    try {
      await onSaveFertilization(log, !editingFert);
      setShowFertForm(false);
    } catch (err) {
      setFertError(err instanceof Error ? err.message : 'Gagal menyimpan catatan pemupukan.');
    } finally {
      setFertSaving(false);
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Header & Block Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
            Kebun &amp; Dosis Presisi Pupuk Kopi
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {block.blockName} · {cultivar.name} · {precision.ageClass.label}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onOpenEditBlockModal}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
          >
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            Edit Profil Kebun
          </button>
          <button
            type="button"
            onClick={onOpenNewBlockModal}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#1B4332] text-white text-xs font-semibold hover:bg-[#143326] flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Daftarkan Blok Baru
          </button>
        </div>
      </div>

      {/* Elevation Suitability Note */}
      <div
        className={`p-3 rounded-xl border text-xs ${
          elevSuitability.status === 'optimal'
            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200'
            : elevSuitability.status === 'marginal'
              ? 'border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200'
              : 'border-red-200 bg-red-50/70 text-red-900 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200'
        }`}
      >
        <strong>Kesesuaian Kultivar &amp; Elevasi:</strong> {elevSuitability.message}
      </div>

      {/* Annual Precision Dose Summary (Compact Mobile & Desktop) */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Rekomendasi Dosis Tahunan (Standar Puslitkoka Jember)
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {formatNumber(block.treeCount, 0)} pokok aktif · Kebutuhan kalibrasi otomatis blok
            </p>
          </div>
          <button
            type="button"
            onClick={openNewFert}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1B4332] text-white text-xs font-bold hover:bg-[#143326] flex items-center gap-1.5 whitespace-nowrap"
          >
            <FlaskConical className="w-4 h-4" aria-hidden="true" />
            Catat Realisasi
          </button>
        </div>

        {/* Compact 3-Metric Strip */}
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5 text-center sm:text-left">
          <div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">Pupuk Kimia</p>
            <p className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
              {formatNumber(precision.grandTotalChemicalKg, 1)} kg
            </p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">Kebutuhan Sak</p>
            <p className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-[#1B4332] dark:text-emerald-300">
              {formatNumber(precision.grandTotalSacks50kg, 1)} sak
            </p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">Estimasi Biaya</p>
            <p className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
              {formatIdr(precision.estimatedAnnualCostIdr)}
            </p>
          </div>
        </div>

        {/* 6 Compact Nutrient Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {[
            { name: 'Urea (46% N)', perTree: `${precision.annualPerTreeGram.urea} g`, total: `${precision.annualTotalBlockKg.urea} kg` },
            { name: 'SP-36 (36% P)', perTree: `${precision.annualPerTreeGram.sp36} g`, total: `${precision.annualTotalBlockKg.sp36} kg` },
            { name: 'KCl (60% K)', perTree: `${precision.annualPerTreeGram.kcl} g`, total: `${precision.annualTotalBlockKg.kcl} kg` },
            { name: 'Dolomit (MgO)', perTree: `${precision.annualPerTreeGram.dolomit} g`, total: `${precision.annualTotalBlockKg.dolomit} kg` },
            { name: 'Borate (B₂O₃)', perTree: `${precision.annualPerTreeGram.borate} g`, total: `${precision.annualTotalBlockKg.borate} kg` },
            { name: 'Kompos Kopi', perTree: `${precision.annualPerTreeGram.komposKg} kg`, total: `${formatNumber(precision.annualTotalBlockKg.komposKg, 0)} kg` },
          ].map((item) => (
            <div
              key={item.name}
              className="px-2.5 py-2 sm:p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col justify-between"
            >
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">{item.name}</p>
              <p className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {item.total}
              </p>
              <p className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {item.perTree} / pokok
              </p>
            </div>
          ))}
        </div>

        {precision.calibrationNotes.length > 0 && (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70">
            <button
              type="button"
              onClick={() => setShowCalibrationNotes((v) => !v)}
              className="w-full px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-bold text-slate-800 dark:text-slate-100"
            >
              <span>Faktor Kalibrasi Aktif ({precision.calibrationNotes.length} penyesuaian)</span>
              {showCalibrationNotes ? (
                <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
            </button>
            {showCalibrationNotes && (
              <ul className="list-disc pl-8 pr-4 pb-3 space-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                {precision.calibrationNotes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Split Matrix 3x/Year — Responsive: Mobile Interactive Stage Switcher + Desktop Full Table */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Matriks Rekomendasi Dosis Presisi ({precision.splitsPerYear}× Aplikasi / Tahun)
          </h2>
          <button
            type="button"
            onClick={() => setMobileShowAllStages((v) => !v)}
            className="md:hidden min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold"
          >
            {mobileShowAllStages ? 'Mode Per Tahap' : 'Lihat 3 Tahap'}
          </button>
        </div>

        {/* Mobile Compact View */}
        <div className="md:hidden space-y-2.5">
          {!mobileShowAllStages ? (
            <>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px]">
                {precision.stageBreakdown.map((st, idx) => (
                  <button
                    key={st.stageCode}
                    type="button"
                    onClick={() => setMobileStageIdx(idx)}
                    className={`min-h-[36px] px-2 py-1 rounded-lg font-bold transition-colors ${
                      mobileStageIdx === idx
                        ? 'bg-[#1B4332] text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Tahap {idx + 1}
                    <span className="block text-[9px] font-normal opacity-80 truncate">{st.windowLabel}</span>
                  </button>
                ))}
              </div>

              {activeMobileStage && (
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{activeMobileStage.title}</p>
                      <p className="text-[11px] text-[#1B4332] dark:text-emerald-300 font-medium">
                        Waktu: {activeMobileStage.windowLabel}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-center">
                    {[
                      { label: 'Urea', val: `${activeMobileStage.ureaKg} kg` },
                      { label: 'SP-36', val: `${activeMobileStage.sp36Kg} kg` },
                      { label: 'KCl', val: `${activeMobileStage.kclKg} kg` },
                      { label: 'Dolomit', val: `${activeMobileStage.dolomitKg} kg` },
                      { label: 'Borate', val: `${activeMobileStage.borateKg} kg` },
                      { label: 'Kompos', val: `${formatNumber(activeMobileStage.komposKg, 0)} kg` },
                    ].map((cell) => (
                      <div
                        key={cell.label}
                        className="px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      >
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">{cell.label}</p>
                        <p className="text-xs font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                          {cell.val}
                        </p>
                      </div>
                    ))}
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {activeMobileStage.notes}
                  </p>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-2.5">
              {precision.stageBreakdown.map((st) => (
                <div
                  key={st.stageCode}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{st.title}</p>
                    <span className="text-[11px] font-mono text-[#1B4332] dark:text-emerald-300">{st.windowLabel}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
                    <span className="p-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono">Urea {st.ureaKg} kg</span>
                    <span className="p-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono">SP-36 {st.sp36Kg} kg</span>
                    <span className="p-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono">KCl {st.kclKg} kg</span>
                    <span className="p-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono">Dolomit {st.dolomitKg} kg</span>
                    <span className="p-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono">Borate {st.borateKg} kg</span>
                    <span className="p-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono">Kompos {formatNumber(st.komposKg, 0)} kg</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{st.notes}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Desktop Full Matrix Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3 font-semibold">Tahap &amp; Waktu</th>
                <th className="py-2.5 px-2 text-right font-semibold">Urea</th>
                <th className="py-2.5 px-2 text-right font-semibold">SP-36</th>
                <th className="py-2.5 px-2 text-right font-semibold">KCl</th>
                <th className="py-2.5 px-2 text-right font-semibold">Dolomit</th>
                <th className="py-2.5 px-2 text-right font-semibold">Borate</th>
                <th className="py-2.5 pl-2 text-right font-semibold">Kompos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {precision.stageBreakdown.map((st) => (
                <tr key={st.stageCode} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 pr-3">
                    <p className="font-bold text-slate-900 dark:text-slate-100">{st.title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{st.windowLabel} · {st.notes}</p>
                  </td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums font-semibold whitespace-nowrap">{st.ureaKg} kg</td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums font-semibold whitespace-nowrap">{st.sp36Kg} kg</td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums font-semibold whitespace-nowrap">{st.kclKg} kg</td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums font-semibold whitespace-nowrap">{st.dolomitKg} kg</td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums font-semibold whitespace-nowrap">{st.borateKg} kg</td>
                  <td className="py-3 pl-2 text-right font-mono tabular-nums font-semibold whitespace-nowrap">{formatNumber(st.komposKg, 0)} kg</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Mode Profesional: Leaf Sampling (Daun Pasangan ke-3/4) & Soil pH Calibration */}
      {detailMode === 'profesional' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Koreksi Uji Lab Daun Pasangan ke-3/4 (LSU) &amp; Tanah (SSU)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Standar kopi: N 2,5–3,2% · P 0,14–0,20% · K 1,8–2,6% · Mg 0,25–0,45% · pH 5,5–6,5
              </p>
            </div>
            {labSavedNotice && (
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                <Check className="w-4 h-4" aria-hidden="true" />
                Koreksi lab diterapkan
              </span>
            )}
          </div>
          <form onSubmit={handleApplyLabCorrection} className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
            <div>
              <label htmlFor="lab-ph" className="block text-[11px] font-semibold mb-1">pH Tanah</label>
              <input id="lab-ph" type="text" inputMode="decimal" value={soilPh} onChange={(e) => setSoilPh(sanitizeDecimalDraft(e.target.value))} className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono tabular-nums" />
            </div>
            <div>
              <label htmlFor="lab-n" className="block text-[11px] font-semibold mb-1">Daun N (%)</label>
              <input id="lab-n" type="text" inputMode="decimal" value={leafN} onChange={(e) => setLeafN(sanitizeDecimalDraft(e.target.value))} className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono tabular-nums" />
            </div>
            <div>
              <label htmlFor="lab-p" className="block text-[11px] font-semibold mb-1">Daun P (%)</label>
              <input id="lab-p" type="text" inputMode="decimal" value={leafP} onChange={(e) => setLeafP(sanitizeDecimalDraft(e.target.value))} className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono tabular-nums" />
            </div>
            <div>
              <label htmlFor="lab-k" className="block text-[11px] font-semibold mb-1">Daun K (%)</label>
              <input id="lab-k" type="text" inputMode="decimal" value={leafK} onChange={(e) => setLeafK(sanitizeDecimalDraft(e.target.value))} className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono tabular-nums" />
            </div>
            <div>
              <label htmlFor="lab-mg" className="block text-[11px] font-semibold mb-1">Daun Mg (%)</label>
              <input id="lab-mg" type="text" inputMode="decimal" value={leafMg} onChange={(e) => setLeafMg(sanitizeDecimalDraft(e.target.value))} className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono tabular-nums" />
            </div>
            <button type="submit" disabled={labSaving} className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1B4332] text-white text-xs font-bold hover:bg-[#143326] disabled:opacity-60">
              {labSaving ? 'Menyimpan...' : 'Terapkan'}
            </button>
          </form>
          {labError && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400">{labError}</p>
          )}
        </section>
      )}

      {/* Kiosk Converter & Compact Local Kiosk Prices (Buka-Tutup) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-start">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <button
            type="button"
            onClick={() => setIsConverterOpen((o) => !o)}
            aria-expanded={isConverterOpen}
            className="w-full p-3.5 sm:p-4 flex items-center justify-between gap-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
          >
            <div className="min-w-0 flex-1">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Calculator className="w-4 h-4 text-[#1B4332] dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <span>Kalkulator Konversi Pupuk Kios</span>
              </h2>
              {!isConverterOpen && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate font-mono tabular-nums">
                  {convResult.requiredKg} kg {convResult.productLabel.split('(')[0].trim()} · {formatIdr(convResult.estimatedCostIdr)}
                </p>
              )}
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B4332] dark:text-emerald-300 shrink-0">
              {isConverterOpen ? 'Tutup' : 'Buka'}
              {isConverterOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </span>
          </button>

          {isConverterOpen && (
            <div className="px-3.5 sm:px-4 pb-3.5 sm:pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="conv-nut" className="block text-[11px] font-semibold mb-1">Unsur Hara</label>
                  <select
                    id="conv-nut"
                    value={convNutrient}
                    onChange={(e) => {
                      const nextNut = e.target.value as typeof convNutrient;
                      setConvNutrient(nextNut);
                      setConvProduct(NUTRIENT_DEFAULT_PRODUCT[nextNut]);
                    }}
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  >
                    <option value="N">Nitrogen (N)</option>
                    <option value="P2O5">Fosfat (P₂O₅)</option>
                    <option value="K2O">Kalium (K₂O)</option>
                    <option value="MgO">Magnesium (MgO)</option>
                    <option value="B2O3">Boron (B₂O₃)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="conv-kg" className="block text-[11px] font-semibold mb-1">Target Hara Murni (kg)</label>
                  <input
                    id="conv-kg"
                    type="text"
                    inputMode="decimal"
                    value={convTargetKg}
                    onChange={(e) => setConvTargetKg(sanitizeDecimalDraft(e.target.value))}
                    placeholder="Contoh: 50 atau 12,5"
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="conv-prod" className="block text-[11px] font-semibold mb-1">Produk di Kios</label>
                  <select
                    id="conv-prod"
                    value={convProduct}
                    onChange={(e) => setConvProduct(e.target.value as KioskFertilizerKey)}
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  >
                    {KIOSK_PRODUCTS.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {convResult.requiredKg === 0 && (Number.isFinite(parsedConvTargetKg) ? parsedConvTargetKg : 0) > 0 ? (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
                  Produk <strong>{convResult.productLabel}</strong> tidak mengandung unsur hara <strong>{convNutrient}</strong> (0%). Pilih produk pupuk lain yang sesuai.
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span>
                    Kebutuhan <strong>{convResult.productLabel}</strong>:
                  </span>
                  <span className="font-mono tabular-nums font-bold text-[#1B4332] dark:text-emerald-300">
                    {convResult.requiredKg} kg ({convResult.requiredSacks} sak {convResult.bagWeightKg} kg) · {formatIdr(convResult.estimatedCostIdr)}
                  </span>
                </div>
              )}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <button
            type="button"
            onClick={() => setIsKioskPricesOpen((o) => !o)}
            aria-expanded={isKioskPricesOpen}
            className="w-full p-3.5 sm:p-4 flex items-center justify-between gap-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
          >
            <div className="min-w-0 flex-1">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Harga Pupuk Kios Lokal (Rp / Sak 50 kg)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {isKioskPricesOpen
                  ? 'Ubah harga satuan sak setempat untuk kalkulasi RAB otomatis.'
                  : `${KIOSK_PRODUCTS.length} jenis pupuk kios · Klik untuk ubah harga sak & RAB`}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B4332] dark:text-emerald-300 shrink-0">
              {isKioskPricesOpen ? 'Tutup' : 'Buka'}
              {isKioskPricesOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </span>
          </button>

          {isKioskPricesOpen && (
            <div className="px-3.5 sm:px-4 pb-3.5 sm:pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Harga berlaku untuk kalkulasi RAB blok ini.
                </span>
                <button
                  type="button"
                  disabled={pricesSaving}
                  onClick={() => void handleSaveKioskPrices()}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1B4332] text-white text-xs font-semibold hover:bg-[#143326] disabled:opacity-60 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  {pricesSaving ? 'Menyimpan...' : pricesSavedNotice ? 'Tersimpan' : 'Simpan Harga'}
                </button>
              </div>
              {pricesError && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400">{pricesError}</p>
              )}

              {/* Compact Inline List / 2-Column Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {displayedKioskProducts.map((p) => {
                  const bagKg = p.bagWeightKg ?? 50;
                  return (
                    <div
                      key={p.key}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                    >
                      <label
                        htmlFor={`kp-${p.key}`}
                        className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate"
                        title={p.label}
                      >
                        {p.label.split('(')[0].trim()}
                        <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                          {' '}({bagKg} kg/sak)
                        </span>
                      </label>
                      <input
                        id={`kp-${p.key}`}
                        type="text"
                        inputMode="decimal"
                        value={kioskPriceDrafts[p.key] ?? formatDecimalDraft(kioskPrices[p.key] ?? p.defaultPrice50kg)}
                        onChange={(e) => {
                          const nextDraft = sanitizeDecimalDraft(e.target.value);
                          setKioskPriceDrafts((prev) => ({ ...prev, [p.key]: nextDraft }));
                          const parsed = parseFlexibleDecimal(nextDraft);
                          if (Number.isFinite(parsed) && parsed >= 0) {
                            setKioskPrices((prev) => ({ ...prev, [p.key]: Math.max(0, parsed) }));
                          }
                        }}
                        placeholder="0"
                        className="w-28 min-h-[32px] px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums text-right"
                      />
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowAllKioskPrices((v) => !v)}
                className="w-full min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1"
              >
                {showAllKioskPrices ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    Ringkas Pupuk Pelengkap
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    Tampilkan {secondaryKioskProducts.length} Pupuk Pelengkap (ZA, NPK, Kieserite, Kompos)
                  </>
                )}
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Target vs Realization & Fertilization Log History */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Target vs Realisasi &amp; Riwayat Pemupukan Blok ({currentYear})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              Terealisasi: {formatNumber(realizedTotalKg, 1)} kg dari target {formatNumber(precision.grandTotalChemicalKg, 1)} kg
            </p>
          </div>
          <button
            type="button"
            onClick={openNewFert}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Tambah Catatan Pupuk
          </button>
        </div>

        <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-[#1B4332] dark:bg-emerald-500 transition-all duration-300"
            style={{
              width: `${Math.min(100, Math.round((realizedTotalKg / Math.max(1, precision.grandTotalChemicalKg)) * 100))}%`,
            }}
          />
        </div>

        {fertilizations.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Belum ada catatan realisasi pemupukan pada blok ini.
          </p>
        ) : (
          <div className="overflow-x-auto max-h-[290px] overflow-y-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-semibold">Tanggal</th>
                  <th className="py-2 px-2 font-semibold">Tahap</th>
                  <th className="py-2 px-2 font-semibold">Jenis Pupuk</th>
                  <th className="py-2 px-2 text-right font-semibold">Jumlah</th>
                  <th className="py-2 px-2 text-right font-semibold">Biaya</th>
                  <th className="py-2 pl-2 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {fertilizations.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pr-3 font-mono tabular-nums whitespace-nowrap">{formatShortDate(log.date)}</td>
                    <td className="py-2.5 px-2">{STAGE_LABELS[log.stageCode] || log.stageCode}</td>
                    <td className="py-2.5 px-2 font-semibold text-slate-900 dark:text-slate-100">
                      {log.fertilizerType}
                      {log.notes && <p className="text-[11px] font-normal text-slate-500 dark:text-slate-400">{log.notes}</p>}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatNumber(log.totalKg, 1)} kg
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatIdr(log.totalCostIdr)}
                    </td>
                    <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditFert(log)}
                        aria-label={`Edit pemupukan ${log.fertilizerType}`}
                        className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 mr-1"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteFertilization(log.id)}
                        aria-label={`Hapus pemupukan ${log.fertilizerType}`}
                        className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Catat / Edit Realisasi Pemupukan (Top-safe & Scrollable) */}
      {showFertForm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fert-modal-title"
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/50 p-2.5 sm:p-4 overflow-y-auto"
        >
          <form
            onSubmit={handleSaveFertSubmit}
            className="w-full max-w-lg my-auto max-h-[92dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xl"
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <h3 id="fert-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                {editingFert ? 'Edit Catatan Realisasi Pemupukan' : 'Catat Realisasi Pemupukan Blok'}
              </h3>
              <button
                type="button"
                onClick={() => setShowFertForm(false)}
                aria-label="Tutup form pemupukan"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {fertError && (
                <div role="alert" className="p-3 rounded-xl border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
                  {fertError}
                </div>
              )}

              {conflictCheck.hasConflict && (
                <div
                  role="alert"
                  className="p-3 rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{conflictCheck.message}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fert-date" className="block text-xs font-semibold mb-1">Tanggal Aplikasi</label>
                  <input id="fert-date" type="date" required value={fertDate} onChange={(e) => setFertDate(e.target.value)} className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
                </div>
                <div>
                  <label htmlFor="fert-stage" className="block text-xs font-semibold mb-1">Tahap Musim</label>
                  <select id="fert-stage" value={fertStage} onChange={(e) => setFertStage(e.target.value)} className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                    <option value="AWAL_HUJAN">Tahap 1 — Awal Musim Hujan</option>
                    <option value="TENGAH_HUJAN">Tahap 2 — Tengah Musim Hujan</option>
                    <option value="AKHIR_HUJAN">Tahap 3 — Akhir Musim Hujan</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="fert-type" className="block text-xs font-semibold mb-1">Jenis Pupuk</label>
                  <select id="fert-type" value={fertType} onChange={(e) => handleFertTypeChange(e.target.value)} className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                    <option value="Urea (46% N)">Urea (46% N)</option>
                    <option value="ZA (21% N + 24% S)">ZA (21% N + 24% S)</option>
                    <option value="SP-36 (36% P2O5)">SP-36 (36% P₂O₅)</option>
                    <option value="KCl (60% K2O)">KCl (60% K₂O)</option>
                    <option value="NPK Phonska (15-10-12)">NPK Phonska (15-10-12)</option>
                    <option value="NPK Mutiara (16-16-16)">NPK Mutiara (16-16-16)</option>
                    <option value="Dolomit (18% MgO)">Dolomit (18% MgO)</option>
                    <option value="Kieserite (27% MgO)">Kieserite (27% MgO)</option>
                    <option value="Borate (46% B2O3)">Borate / HGFB (46% B₂O₃ · 25 kg/sak)</option>
                    <option value="Kompos Kulit Kopi">Kompos Kulit Kopi</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="fert-brand" className="block text-xs font-semibold mb-1">Merek / Keterangan (Opsional)</label>
                  <input id="fert-brand" type="text" maxLength={100} value={fertBrand} onChange={(e) => setFertBrand(e.target.value)} className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
                </div>
                <div>
                  <label htmlFor="fert-kg" className="block text-xs font-semibold mb-1">Total Berat (kg)</label>
                  <input
                    id="fert-kg"
                    type="text"
                    inputMode="decimal"
                    required
                    value={fertKg}
                    onChange={(e) => setFertKg(sanitizeDecimalDraft(e.target.value))}
                    placeholder="Contoh: 100 atau 12,5"
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Metode Input Biaya</label>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        if (fertCostMode === 'per_sack') {
                          setFertCost(formatDecimalDraft(fertSackCalc.totalCostIdr));
                        }
                        setFertCostMode('total');
                      }}
                      className={`min-h-[32px] px-2 py-1 rounded-md font-bold transition-colors ${
                        fertCostMode === 'total'
                          ? 'bg-[#1B4332] text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700'
                      }`}
                    >
                      Total Langsung
                    </button>
                    <button
                      type="button"
                      onClick={() => setFertCostMode('per_sack')}
                      className={`min-h-[32px] px-2 py-1 rounded-md font-bold transition-colors ${
                        fertCostMode === 'per_sack'
                          ? 'bg-[#1B4332] text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700'
                      }`}
                    >
                      Harga per Sak
                    </button>
                  </div>
                </div>
                {fertCostMode === 'total' ? (
                  <div className="sm:col-span-2">
                    <label htmlFor="fert-cost" className="block text-xs font-semibold mb-1">Total Biaya (Rp)</label>
                    <input
                      id="fert-cost"
                      type="text"
                      inputMode="decimal"
                      required
                      value={fertCost}
                      onChange={(e) => setFertCost(sanitizeDecimalDraft(e.target.value))}
                      placeholder="Contoh: 270000 atau 270000,5"
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
                    />
                  </div>
                ) : (
                  <div className="sm:col-span-2 space-y-2">
                    <div>
                      <label htmlFor="fert-sack-price" className="block text-xs font-semibold mb-1">
                        Harga per Sak (Rp / {fertSackCalc.bagWeightKg} kg{fertSackCalc.bagWeightKg === 25 ? ' · Khusus Borate/HGFB' : ''})
                      </label>
                      <input
                        id="fert-sack-price"
                        type="text"
                        inputMode="decimal"
                        required
                        value={fertSackPrice}
                        onChange={(e) => setFertSackPrice(sanitizeDecimalDraft(e.target.value))}
                        placeholder="Contoh: 135000 atau 135000,5"
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
                      />
                    </div>
                    <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-700 dark:text-slate-200 font-mono tabular-nums">
                        {formatNumber(fertSackCalc.sacks, 2)} sak ({fertSackCalc.bagWeightKg} kg/sak)
                      </span>
                      <span className="font-mono tabular-nums font-bold text-[#1B4332] dark:text-emerald-300">
                        Total Biaya Otomatis: {formatIdr(fertSackCalc.totalCostIdr)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="fert-notes" className="block text-xs font-semibold mb-1">Catatan Lapangan</label>
                <textarea id="fert-notes" rows={2} maxLength={500} value={fertNotes} onChange={(e) => setFertNotes(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 shrink-0 bg-white dark:bg-slate-900">
              <button type="button" onClick={() => setShowFertForm(false)} className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">
                Batal
              </button>
              <button type="submit" disabled={fertSaving} className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1B4332] text-white text-xs font-bold hover:bg-[#143326] disabled:opacity-60">
                {fertSaving ? 'Menyimpan...' : 'Simpan Pemupukan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
