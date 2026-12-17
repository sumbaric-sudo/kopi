import type {
  CoffeeBlock,
  FertilizationLog,
  KioskFertilizerKey,
  KioskPricesMap,
} from '../types/coffee';

export interface CoffeeAgeClass {
  code: string;
  label: string;
  minAgeYears: number;
  maxAgeYears: number;
  isProductive: boolean;
  /** Base annual recommendation in gram per tree (Puslitkoka Jember reference) */
  baseGramPerTree: {
    urea: number;
    sp36: number;
    kcl: number;
    dolomit: number;
    borate: number;
    komposKg: number;
  };
}

export const COFFEE_AGE_CLASSES: CoffeeAgeClass[] = [
  {
    code: 'TBM_1',
    label: 'TBM 1 (Umur 0–1 Tahun · Pembentukan Akar & Batang)',
    minAgeYears: 0,
    maxAgeYears: 1,
    isProductive: false,
    baseGramPerTree: { urea: 50, sp36: 40, kcl: 35, dolomit: 150, borate: 5, komposKg: 5 },
  },
  {
    code: 'TBM_2',
    label: 'TBM 2 (Umur 2 Tahun · Pembentukan Cabang Primer)',
    minAgeYears: 2,
    maxAgeYears: 2,
    isProductive: false,
    baseGramPerTree: { urea: 100, sp36: 75, kcl: 75, dolomit: 200, borate: 8, komposKg: 8 },
  },
  {
    code: 'TBM_3',
    label: 'TBM 3 (Umur 3 Tahun · Persiapan Pembungaan Perdana)',
    minAgeYears: 3,
    maxAgeYears: 3,
    isProductive: false,
    baseGramPerTree: { urea: 150, sp36: 100, kcl: 120, dolomit: 250, borate: 10, komposKg: 10 },
  },
  {
    code: 'TM_MUDA',
    label: 'TM Muda (Umur 4–6 Tahun · Produksi Meningkat)',
    minAgeYears: 4,
    maxAgeYears: 6,
    isProductive: true,
    baseGramPerTree: { urea: 220, sp36: 140, kcl: 180, dolomit: 300, borate: 12, komposKg: 12 },
  },
  {
    code: 'TM_PRIMA',
    label: 'TM Prima (Umur 7–14 Tahun · Puncak Produktivitas)',
    minAgeYears: 7,
    maxAgeYears: 14,
    isProductive: true,
    baseGramPerTree: { urea: 280, sp36: 160, kcl: 250, dolomit: 350, borate: 15, komposKg: 15 },
  },
  {
    code: 'TM_TUA',
    label: 'TM Tua (Umur ≥ 15 Tahun · Pemeliharaan / Rejuvenasi)',
    minAgeYears: 15,
    maxAgeYears: 99,
    isProductive: true,
    baseGramPerTree: { urea: 240, sp36: 140, kcl: 220, dolomit: 350, borate: 15, komposKg: 15 },
  },
];

export interface FertilizerSplitStage {
  stageCode: string;
  title: string;
  windowLabel: string;
  ureaShare: number;
  sp36Share: number;
  kclShare: number;
  dolomitShare: number;
  borateShare: number;
  komposShare: number;
  notes: string;
}

export const COFFEE_SPLIT_STAGES: FertilizerSplitStage[] = [
  {
    stageCode: 'AWAL_HUJAN',
    title: 'Tahap 1 — Awal Musim Hujan (Inisiasi Tunas & Bunga)',
    windowLabel: 'Oktober – November',
    ureaShare: 0.4,
    sp36Share: 0.5,
    kclShare: 0.35,
    dolomitShare: 1.0,
    borateShare: 0.5,
    komposShare: 1.0,
    notes:
      'Aplikasi kompos + Dolomit dilakukan 21 hari sebelum Urea/SP-36 pada piringan 40–60 cm dari batang agar tidak terjadi penguapan N atau fiksasi P.',
  },
  {
    stageCode: 'TENGAH_HUJAN',
    title: 'Tahap 2 — Pertengahan Musim Hujan (Pembesaran Buah)',
    windowLabel: 'Januari – Februari',
    ureaShare: 0.35,
    sp36Share: 0.5,
    kclShare: 0.35,
    dolomitShare: 0,
    borateShare: 0.5,
    komposShare: 0,
    notes:
      'Fokus pengisian endosperm biji kopi dan pemeliharaan cabang produktif; hindari tabur pupuk saat hujan deras (>120 mm/5 hari) di lereng curam.',
  },
  {
    stageCode: 'AKHIR_HUJAN',
    title: 'Tahap 3 — Akhir Musim Hujan (Pemasakan & Pemulihan Pasca-Panen)',
    windowLabel: 'Maret – April',
    ureaShare: 0.25,
    sp36Share: 0,
    kclShare: 0.3,
    dolomitShare: 0,
    borateShare: 0,
    komposShare: 0,
    notes:
      'KCl mendominasi untuk bobot biji dan daya tahan kekeringan menuju kemarau; benamkan dangkal lalu tutup mulsa serasah.',
  },
];

export interface KioskProductSpec {
  key: KioskFertilizerKey;
  label: string;
  defaultPrice50kg: number;
  bagWeightKg?: number;
  nPct: number;
  p2o5Pct: number;
  k2oPct: number;
  mgoPct: number;
  b2o3Pct: number;
}

export const KIOSK_PRODUCTS: KioskProductSpec[] = [
  { key: 'urea', label: 'Urea (46% N)', defaultPrice50kg: 135000, bagWeightKg: 50, nPct: 46, p2o5Pct: 0, k2oPct: 0, mgoPct: 0, b2o3Pct: 0 },
  { key: 'za', label: 'ZA (21% N + 24% S)', defaultPrice50kg: 115000, bagWeightKg: 50, nPct: 21, p2o5Pct: 0, k2oPct: 0, mgoPct: 0, b2o3Pct: 0 },
  { key: 'sp36', label: 'SP-36 (36% P₂O₅)', defaultPrice50kg: 145000, bagWeightKg: 50, nPct: 0, p2o5Pct: 36, k2oPct: 0, mgoPct: 0, b2o3Pct: 0 },
  { key: 'kcl', label: 'KCl / MOP (60% K₂O)', defaultPrice50kg: 265000, bagWeightKg: 50, nPct: 0, p2o5Pct: 0, k2oPct: 60, mgoPct: 0, b2o3Pct: 0 },
  { key: 'npk_phonska', label: 'NPK Phonska (15-10-12)', defaultPrice50kg: 140000, bagWeightKg: 50, nPct: 15, p2o5Pct: 10, k2oPct: 12, mgoPct: 0, b2o3Pct: 0 },
  { key: 'npk_mutiara', label: 'NPK Mutiara (16-16-16)', defaultPrice50kg: 680000, bagWeightKg: 50, nPct: 16, p2o5Pct: 16, k2oPct: 16, mgoPct: 0, b2o3Pct: 0 },
  { key: 'dolomit', label: 'Dolomit (18% MgO + 30% CaO)', defaultPrice50kg: 55000, bagWeightKg: 50, nPct: 0, p2o5Pct: 0, k2oPct: 0, mgoPct: 18, b2o3Pct: 0 },
  { key: 'kieserite', label: 'Kieserite (27% MgO + 22% S)', defaultPrice50kg: 195000, bagWeightKg: 50, nPct: 0, p2o5Pct: 0, k2oPct: 0, mgoPct: 27, b2o3Pct: 0 },
  { key: 'borate', label: 'Borate / HGFB (46% B₂O₃ · 25 kg/sak)', defaultPrice50kg: 450000, bagWeightKg: 25, nPct: 0, p2o5Pct: 0, k2oPct: 0, mgoPct: 0, b2o3Pct: 46 },
  { key: 'kompos', label: 'Kompos Kulit Kopi / Organik (50 kg)', defaultPrice50kg: 45000, bagWeightKg: 50, nPct: 1.5, p2o5Pct: 0.8, k2oPct: 2.0, mgoPct: 0.4, b2o3Pct: 0 },
];

export function getFertilizerBagWeightKg(fertilizerTypeOrKey: string): number {
  const norm = fertilizerTypeOrKey.toLowerCase();
  if (norm.includes('borate') || norm.includes('hgfb')) return 25;
  return 50;
}

export function inferKioskKeyFromFertilizerName(fertilizerType: string): KioskFertilizerKey | null {
  const norm = fertilizerType.toLowerCase();
  if (norm.includes('urea')) return 'urea';
  if (norm.includes('za')) return 'za';
  if (norm.includes('sp-36') || norm.includes('sp36')) return 'sp36';
  if (norm.includes('kcl') || norm.includes('mop')) return 'kcl';
  if (norm.includes('phonska')) return 'npk_phonska';
  if (norm.includes('mutiara')) return 'npk_mutiara';
  if (norm.includes('dolomit')) return 'dolomit';
  if (norm.includes('kieserite')) return 'kieserite';
  if (norm.includes('borate') || norm.includes('hgfb')) return 'borate';
  if (norm.includes('kompos')) return 'kompos';
  return null;
}

export function calculateFertilizerCostFromSackPrice(
  totalKg: number,
  sackPriceIdr: number,
  fertilizerTypeOrKey: string
): { bagWeightKg: number; sacks: number; totalCostIdr: number } {
  const bagWeightKg = getFertilizerBagWeightKg(fertilizerTypeOrKey);
  const safeKg = Number.isFinite(totalKg) && totalKg > 0 ? totalKg : 0;
  const safePrice = Number.isFinite(sackPriceIdr) && sackPriceIdr > 0 ? sackPriceIdr : 0;
  const sacks = safeKg > 0 ? Number((safeKg / bagWeightKg).toFixed(2)) : 0;
  const totalCostIdr = safeKg > 0 && safePrice > 0 ? Math.round((safeKg / bagWeightKg) * safePrice) : 0;
  return { bagWeightKg, sacks, totalCostIdr };
}

export interface PrecisionDoseResult {
  ageYears: number;
  ageClass: CoffeeAgeClass;
  splitsPerYear: number;
  annualPerTreeGram: {
    urea: number;
    sp36: number;
    kcl: number;
    dolomit: number;
    borate: number;
    komposKg: number;
  };
  annualTotalBlockKg: {
    urea: number;
    sp36: number;
    kcl: number;
    dolomit: number;
    borate: number;
    komposKg: number;
  };
  grandTotalChemicalKg: number;
  grandTotalSacks50kg: number;
  estimatedAnnualCostIdr: number;
  calibrationNotes: string[];
  stageBreakdown: Array<{
    stageCode: string;
    title: string;
    windowLabel: string;
    notes: string;
    ureaKg: number;
    sp36Kg: number;
    kclKg: number;
    dolomitKg: number;
    borateKg: number;
    komposKg: number;
  }>;
}

export function getCoffeeAgeYears(plantYear: number, referenceYear = new Date().getFullYear()): number {
  return Math.max(0, referenceYear - plantYear);
}

export function getCoffeeAgeClass(ageYears: number): CoffeeAgeClass {
  return (
    COFFEE_AGE_CLASSES.find((c) => ageYears >= c.minAgeYears && ageYears <= c.maxAgeYears) ||
    COFFEE_AGE_CLASSES[COFFEE_AGE_CLASSES.length - 1]
  );
}

export function calculatePrecisionCoffeeDose(
  block: CoffeeBlock,
  referenceYear = new Date().getFullYear()
): PrecisionDoseResult {
  const ageYears = getCoffeeAgeYears(block.plantYear, referenceYear);
  const ageClass = getCoffeeAgeClass(ageYears);
  const notes: string[] = [];

  let nFactor = 1.0;
  let pFactor = 1.0;
  let kFactor = 1.0;
  let mgFactor = 1.0;

  // Species calibration (Robusta slightly higher biomass/yield demand; Liberika lower chemical intensity)
  if (block.species === 'robusta') {
    nFactor *= 1.08;
    kFactor *= 1.1;
    notes.push('Kalibrasi Robusta: +8% N & +10% K untuk mendukung bobot buah klonal.');
  } else if (block.species === 'liberika') {
    nFactor *= 0.9;
    pFactor *= 0.95;
    kFactor *= 0.95;
    notes.push('Kalibrasi Liberika: efisiensi dosis -10% N untuk pertumbuhan vegetatif seimbang.');
  }

  // Soil type & pH calibration
  if (block.soilType === 'podsolik') {
    pFactor *= 1.15;
    mgFactor *= 1.25;
    notes.push('Tanah Podsolik/Masam: +15% SP-36 & +25% Dolomit untuk mengatasi fiksasi Al/Fe.');
  } else if (block.soilType === 'andisol') {
    pFactor *= 1.15;
    notes.push('Tanah Andisol vulkanik: +15% SP-36 karena retensi P alofan tinggi.');
  } else if (block.soilType === 'alluvial') {
    mgFactor *= 1.1;
  }

  if (typeof block.soilPh === 'number' && block.soilPh > 0) {
    if (block.soilPh < 5.0) {
      mgFactor *= 1.35;
      notes.push(`pH tanah sangat masam (${block.soilPh.toFixed(1)} < 5,0): dosis Dolomit dinaikkan +35%.`);
    } else if (block.soilPh > 6.6) {
      mgFactor *= 0.6;
      notes.push(`pH tanah netral-tinggi (${block.soilPh.toFixed(1)}): kurangi Dolomit -40%.`);
    }
  }

  // Shade & Topography calibration
  if (typeof block.shadePercent === 'number' && block.shadePercent > 45) {
    nFactor *= 0.9;
    notes.push(`Naungan rapat (${block.shadePercent}% > 45%): kurangi N -10% agar tidak memicu etiolasi & karat daun; jadwalkan pangkas penaung.`);
  }
  if (block.topography === 'berbukit') {
    notes.push('Lahan berbukit (>15°): aplikasikan pupuk sistem tugal/benam + rorak mulsa untuk cegah pencucian.');
  }

  // Seed/Clone quality calibration
  if (block.seedQuality === 'lokal_seleksi') {
    nFactor *= 0.85;
    pFactor *= 0.85;
    kFactor *= 0.85;
    notes.push('Bibit seleksi lokal: kalibrasi daya serap hara 85% dibanding klon unggul Puslitkoka.');
  }

  // Leaf Sampling (Pasangan daun ke-3/4) Lab Calibration (Mode Profesional)
  if (typeof block.leafN === 'number' && block.leafN > 0) {
    if (block.leafN < 2.5) {
      nFactor *= 1.2;
      notes.push(`Uji Daun N rendah (${block.leafN}% < 2,5%): tambah Urea +20%.`);
    } else if (block.leafN > 3.2) {
      nFactor *= 0.85;
      notes.push(`Uji Daun N berlebih (${block.leafN}% > 3,2%): hemat Urea -15%.`);
    }
  }
  if (typeof block.leafP === 'number' && block.leafP > 0) {
    if (block.leafP < 0.14) {
      pFactor *= 1.2;
      notes.push(`Uji Daun P rendah (${block.leafP}% < 0,14%): tambah SP-36 +20%.`);
    }
  }
  if (typeof block.leafK === 'number' && block.leafK > 0) {
    if (block.leafK < 1.8) {
      kFactor *= 1.2;
      notes.push(`Uji Daun K rendah (${block.leafK}% < 1,8%): tambah KCl +20% untuk pengisian biji.`);
    } else if (block.leafK > 2.6) {
      kFactor *= 0.85;
    }
  }
  if (typeof block.leafMg === 'number' && block.leafMg > 0 && block.leafMg < 0.25) {
    mgFactor *= 1.25;
    notes.push(`Uji Daun Mg rendah (${block.leafMg}% < 0,25%): tambah Dolomit/Kieserite +25%.`);
  }

  // Weather Regime Gatekeeper
  if (block.weatherRegime === 'hujan_lebat') {
    notes.push('Gerbang Cuaca Hujan Lebat: tunda tabur pupuk permukaan, pecah aplikasi lebih kecil dan wajib dibenamkan.');
  } else if (block.weatherRegime === 'kemarau') {
    notes.push('Gerbang Cuaca Kemarau: hentikan pupuk kimia granul kering sementara; fokus mulsa kulit kopi dan penyiraman kritis.');
  }

  const perTree = {
    urea: Math.round(ageClass.baseGramPerTree.urea * nFactor),
    sp36: Math.round(ageClass.baseGramPerTree.sp36 * pFactor),
    kcl: Math.round(ageClass.baseGramPerTree.kcl * kFactor),
    dolomit: Math.round(ageClass.baseGramPerTree.dolomit * mgFactor),
    borate: ageClass.baseGramPerTree.borate,
    komposKg: ageClass.baseGramPerTree.komposKg,
  };

  const trees = Math.max(1, block.treeCount);
  const totalBlock = {
    urea: Number(((perTree.urea * trees) / 1000).toFixed(1)),
    sp36: Number(((perTree.sp36 * trees) / 1000).toFixed(1)),
    kcl: Number(((perTree.kcl * trees) / 1000).toFixed(1)),
    dolomit: Number(((perTree.dolomit * trees) / 1000).toFixed(1)),
    borate: Number(((perTree.borate * trees) / 1000).toFixed(1)),
    komposKg: Number((perTree.komposKg * trees).toFixed(0)),
  };

  const grandTotalChemicalKg = Number(
    (totalBlock.urea + totalBlock.sp36 + totalBlock.kcl + totalBlock.dolomit + totalBlock.borate).toFixed(1)
  );
  const grandTotalSacks50kg = Number((grandTotalChemicalKg / 50).toFixed(1));

  const prices: KioskPricesMap = block.kioskPrices || {};
  const priceOf = (k: KioskFertilizerKey): number => {
    const spec = KIOSK_PRODUCTS.find((p) => p.key === k);
    const bagKg = spec?.bagWeightKg ?? getFertilizerBagWeightKg(k);
    return (prices[k] ?? spec?.defaultPrice50kg ?? 150000) / bagKg;
  };

  const estimatedAnnualCostIdr = Math.round(
    totalBlock.urea * priceOf('urea') +
      totalBlock.sp36 * priceOf('sp36') +
      totalBlock.kcl * priceOf('kcl') +
      totalBlock.dolomit * priceOf('dolomit') +
      totalBlock.borate * priceOf('borate')
  );

  const stageBreakdown = COFFEE_SPLIT_STAGES.map((st) => ({
    stageCode: st.stageCode,
    title: st.title,
    windowLabel: st.windowLabel,
    notes: st.notes,
    ureaKg: Number((totalBlock.urea * st.ureaShare).toFixed(1)),
    sp36Kg: Number((totalBlock.sp36 * st.sp36Share).toFixed(1)),
    kclKg: Number((totalBlock.kcl * st.kclShare).toFixed(1)),
    dolomitKg: Number((totalBlock.dolomit * st.dolomitShare).toFixed(1)),
    borateKg: Number((totalBlock.borate * st.borateShare).toFixed(1)),
    komposKg: Number((totalBlock.komposKg * st.komposShare).toFixed(0)),
  }));

  return {
    ageYears,
    ageClass,
    splitsPerYear: COFFEE_SPLIT_STAGES.length,
    annualPerTreeGram: perTree,
    annualTotalBlockKg: totalBlock,
    grandTotalChemicalKg,
    grandTotalSacks50kg,
    estimatedAnnualCostIdr,
    calibrationNotes: notes,
    stageBreakdown,
  };
}

export interface IncompatibilityAlert {
  hasConflict: boolean;
  daysSinceConflict: number | null;
  requiredGapDays: number;
  conflictingLog?: FertilizationLog;
  message: string;
}

/**
 * Guards against applying Dolomit/Kapur within 21 days of Urea/ZA/NPK (ammonia volatilization)
 * or within 14 days of SP-36/TSP (phosphate fixation).
 */
export function checkFertilizerIncompatibility(
  candidateFertilizerType: string,
  candidateDateIso: string,
  existingLogs: FertilizationLog[]
): IncompatibilityAlert {
  const norm = candidateFertilizerType.toLowerCase();
  const isLiming = norm.includes('dolomit') || norm.includes('kapur') || norm.includes('kalsit');
  const isNitrogen = norm.includes('urea') || norm.includes('za') || norm.includes('npk');
  const isPhosphate = norm.includes('sp-36') || norm.includes('sp36') || norm.includes('tsp') || norm.includes('rp');

  const candidateTs = new Date(candidateDateIso).getTime();
  if (Number.isNaN(candidateTs)) {
    return { hasConflict: false, daysSinceConflict: null, requiredGapDays: 0, message: '' };
  }

  for (const log of existingLogs) {
    const logTs = new Date(log.date).getTime();
    if (Number.isNaN(logTs)) continue;
    const diffDays = Math.abs(Math.round((candidateTs - logTs) / (1000 * 60 * 60 * 24)));
    const logNorm = log.fertilizerType.toLowerCase();
    const logIsLiming = logNorm.includes('dolomit') || logNorm.includes('kapur') || logNorm.includes('kalsit');
    const logIsNitrogen = logNorm.includes('urea') || logNorm.includes('za') || logNorm.includes('npk');
    const logIsPhosphate = logNorm.includes('sp-36') || logNorm.includes('sp36') || logNorm.includes('tsp') || logNorm.includes('rp');

    if ((isLiming && logIsNitrogen) || (isNitrogen && logIsLiming)) {
      if (diffDays < 21) {
        return {
          hasConflict: true,
          daysSinceConflict: diffDays,
          requiredGapDays: 21,
          conflictingLog: log,
          message: `Peringatan Inkompatibilitas Pupuk: Jarak dengan aplikasi ${log.fertilizerType} (${log.date}) baru ${diffDays} hari. Wajib jeda minimal 21 hari antara Dolomit dan Urea/ZA/NPK untuk mencegah penguapan amonia (NH₃).`,
        };
      }
    }

    if ((isLiming && logIsPhosphate) || (isPhosphate && logIsLiming)) {
      if (diffDays < 14) {
        return {
          hasConflict: true,
          daysSinceConflict: diffDays,
          requiredGapDays: 14,
          conflictingLog: log,
          message: `Peringatan Inkompatibilitas Pupuk: Jarak dengan aplikasi ${log.fertilizerType} (${log.date}) baru ${diffDays} hari. Wajib jeda minimal 14 hari antara Dolomit dan SP-36 untuk mencegah fiksasi fosfat.`,
        };
      }
    }
  }

  return { hasConflict: false, daysSinceConflict: null, requiredGapDays: 0, message: '' };
}

export interface KioskConversionResult {
  productLabel: string;
  requiredKg: number;
  requiredSacks50kg: number;
  bagWeightKg: number;
  requiredSacks: number;
  estimatedCostIdr: number;
}

export function convertNutrientToKioskProduct(
  nutrientType: 'N' | 'P2O5' | 'K2O' | 'MgO' | 'B2O3',
  targetNutrientKg: number,
  productKey: KioskFertilizerKey,
  kioskPrices?: KioskPricesMap
): KioskConversionResult {
  const spec = KIOSK_PRODUCTS.find((p) => p.key === productKey) || KIOSK_PRODUCTS[0];
  let pct = 0;
  if (nutrientType === 'N') pct = spec.nPct;
  if (nutrientType === 'P2O5') pct = spec.p2o5Pct;
  if (nutrientType === 'K2O') pct = spec.k2oPct;
  if (nutrientType === 'MgO') pct = spec.mgoPct;
  if (nutrientType === 'B2O3') pct = spec.b2o3Pct;

  const bagWeightKg = spec.bagWeightKg ?? getFertilizerBagWeightKg(spec.key);
  const requiredKg = pct > 0 && targetNutrientKg > 0 ? Number(((targetNutrientKg * 100) / pct).toFixed(1)) : 0;
  const requiredSacks = Number((requiredKg / bagWeightKg).toFixed(2));
  const requiredSacks50kg = Number((requiredKg / 50).toFixed(2));
  const sackPrice = kioskPrices?.[spec.key] ?? spec.defaultPrice50kg;
  const estimatedCostIdr = Math.round(requiredSacks * sackPrice);

  return {
    productLabel: spec.label,
    requiredKg,
    requiredSacks50kg,
    bagWeightKg,
    requiredSacks,
    estimatedCostIdr,
  };
}

export interface CoffeeRabEstimate {
  seedlingsNeeded: number;
  shadeTreesNeeded: number;
  seedlingCostIdr: number;
  shadeCostIdr: number;
  landPrepAndHoleCostIdr: number;
  firstYearFertilizerCostIdr: number;
  totalEstimatedCapexIdr: number;
}

export function estimateCoffeeRab(
  areaHa: number,
  treesPerHa: number,
  seedlingPriceIdr = 12000
): CoffeeRabEstimate {
  const baseTrees = Math.round(areaHa * treesPerHa);
  const seedlingsNeeded = Math.round(baseTrees * 1.1); // +10% sulam cadangan
  const shadeTreesNeeded = Math.round(areaHa * 250); // ~250 pohon penaung Lamtoro/Dadap per ha
  const seedlingCostIdr = seedlingsNeeded * seedlingPriceIdr;
  const shadeCostIdr = shadeTreesNeeded * 8000;
  const landPrepAndHoleCostIdr = Math.round(baseTrees * 7500); // ajir, lubang tanam 60x60x60, tanam
  const firstYearFertilizerCostIdr = Math.round(areaHa * 4200000);
  const totalEstimatedCapexIdr =
    seedlingCostIdr + shadeCostIdr + landPrepAndHoleCostIdr + firstYearFertilizerCostIdr;

  return {
    seedlingsNeeded,
    shadeTreesNeeded,
    seedlingCostIdr,
    shadeCostIdr,
    landPrepAndHoleCostIdr,
    firstYearFertilizerCostIdr,
    totalEstimatedCapexIdr,
  };
}
