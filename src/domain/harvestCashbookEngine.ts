import type {
  CashbookEntry,
  CoffeeSpecies,
  HarvestLog,
  ProcessMethod,
} from '../types/coffee';

export interface CoffeeConversionInput {
  species: CoffeeSpecies;
  cherryKg: number;
  redCherryPercent: number;
  processMethod: ProcessMethod;
  defectPercent?: number;
  moisturePercent?: number;
  pricePerKgIdr: number;
  priceUnit: 'cherry' | 'green_bean';
}

export interface CoffeeConversionResult {
  parchmentHsKg: number;
  greenBeanKg: number;
  effectiveRendemenPercent: number;
  sniMoistureNormalizedFactor: number;
  qualityTier: 'Specialty / Petik Merah' | 'Mutu 1–2 (SNI)' | 'Asalan / Campur';
  grossRevenueIdr: number;
}

const BASE_GREEN_RENDEMEN: Record<CoffeeSpecies, number> = {
  arabika: 0.18, // ~5.5 : 1 cherry to green bean
  robusta: 0.225, // ~4.4 : 1 cherry to green bean
  liberika: 0.145, // ~6.9 : 1 due to thick skin
  tidak_diketahui: 0.2, // estimasi rata-rata kebun rakyat (~5 : 1)
};

const PROCESS_HS_FACTOR: Record<ProcessMethod, number> = {
  full_washed: 0.23, // cherry -> wet-hulled dry parchment HS (~23%)
  semi_washed: 0.24,
  honey: 0.26,
  natural: 0.35, // dried whole cherry (glondong kering) before hulling
};

/**
 * Converts harvested coffee cherry into Parchment (HS) and SNI 12.5% moisture Green Bean.
 */
export function convertCoffeeHarvest(input: CoffeeConversionInput): CoffeeConversionResult {
  const cherry = Math.max(0, input.cherryKg);
  const redPct = Math.max(0, Math.min(100, input.redCherryPercent));
  const defectPct = Math.max(0, Math.min(50, input.defectPercent ?? 4));
  const targetMoisture = 12.5;
  const actualMoisture = Math.max(8, Math.min(25, input.moisturePercent ?? 12.5));

  const baseRendemen = BASE_GREEN_RENDEMEN[input.species] ?? 0.18;
  // Ripe red cherries yield higher dry-matter bean weight than green/unripe cherries
  const ripenessFactor = 0.88 + (redPct / 100) * 0.15; // 0.88 at 0% red -> 1.03 at 100% red
  const defectFactor = 1 - defectPct / 200; // slight weight/sorting loss for defects
  const sniMoistureNormalizedFactor = Number(((100 - actualMoisture) / (100 - targetMoisture)).toFixed(4));

  const effectiveRendemen = baseRendemen * ripenessFactor * defectFactor * sniMoistureNormalizedFactor;
  const greenBeanKg = Number((cherry * effectiveRendemen).toFixed(1));
  const parchmentHsKg = Number((cherry * (PROCESS_HS_FACTOR[input.processMethod] ?? 0.23)).toFixed(1));

  let qualityTier: CoffeeConversionResult['qualityTier'] = 'Asalan / Campur';
  if (redPct >= 90 && defectPct <= 5) {
    qualityTier = 'Specialty / Petik Merah';
  } else if (redPct >= 75 && defectPct <= 12) {
    qualityTier = 'Mutu 1–2 (SNI)';
  }

  const grossRevenueIdr = Math.round(
    input.priceUnit === 'green_bean' ? greenBeanKg * input.pricePerKgIdr : cherry * input.pricePerKgIdr
  );

  return {
    parchmentHsKg,
    greenBeanKg,
    effectiveRendemenPercent: Number((effectiveRendemen * 100).toFixed(1)),
    sniMoistureNormalizedFactor,
    qualityTier,
    grossRevenueIdr,
  };
}

export interface MonthlySummaryPoint {
  monthKey: string; // YYYY-MM
  label: string;
  cherryKg: number;
  greenBeanKg: number;
  incomeIdr: number;
  expenseIdr: number;
  netProfitIdr: number;
  hppPerKgGreenBean: number;
}

export interface BlockFinancialSummary {
  totalCherryKg: number;
  totalGreenBeanKg: number;
  avgRedCherryPercent: number;
  yieldGreenBeanKgPerHa: number;
  totalIncomeIdr: number;
  totalExpenseIdr: number;
  netProfitIdr: number;
  hppPerKgGreenBean: number;
  hppByCategory: Array<{ category: string; totalIdr: number; perKgGreenBean: number; sharePercent: number }>;
  monthlySeries: MonthlySummaryPoint[];
  annualComparison: Array<{
    year: number;
    cherryKg: number;
    greenBeanKg: number;
    incomeIdr: number;
    expenseIdr: number;
    netProfitIdr: number;
  }>;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function summarizeBlockFinancials(
  areaHa: number,
  harvests: HarvestLog[],
  cashbook: CashbookEntry[]
): BlockFinancialSummary {
  const totalCherryKg = Number(harvests.reduce((s, h) => s + h.cherryKg, 0).toFixed(1));
  const totalGreenBeanKg = Number(harvests.reduce((s, h) => s + h.greenBeanKg, 0).toFixed(1));
  const avgRedCherryPercent =
    harvests.length > 0
      ? Number(
          (
            harvests.reduce((s, h) => s + h.redCherryPercent * h.cherryKg, 0) /
            Math.max(1, totalCherryKg)
          ).toFixed(1)
        )
      : 0;

  const yieldGreenBeanKgPerHa = areaHa > 0 ? Number((totalGreenBeanKg / areaHa).toFixed(1)) : 0;

  const totalIncomeIdr = Math.round(
    cashbook.filter((e) => e.type === 'income').reduce((s, e) => s + e.amountIdr, 0)
  );
  const totalExpenseIdr = Math.round(
    cashbook.filter((e) => e.type === 'expense').reduce((s, e) => s + e.amountIdr, 0)
  );
  const netProfitIdr = totalIncomeIdr - totalExpenseIdr;
  const hppPerKgGreenBean = totalGreenBeanKg > 0 ? Math.round(totalExpenseIdr / totalGreenBeanKg) : 0;

  // HPP by expense category
  const catMap = new Map<string, number>();
  for (const entry of cashbook) {
    if (entry.type !== 'expense') continue;
    catMap.set(entry.category, (catMap.get(entry.category) || 0) + entry.amountIdr);
  }
  const hppByCategory = [...catMap.entries()]
    .map(([category, totalIdr]) => ({
      category,
      totalIdr: Math.round(totalIdr),
      perKgGreenBean: totalGreenBeanKg > 0 ? Math.round(totalIdr / totalGreenBeanKg) : 0,
      sharePercent: totalExpenseIdr > 0 ? Number(((totalIdr / totalExpenseIdr) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.totalIdr - a.totalIdr);

  // Monthly series
  const monthMap = new Map<
    string,
    { cherryKg: number; greenBeanKg: number; incomeIdr: number; expenseIdr: number }
  >();
  for (const h of harvests) {
    const key = h.date.slice(0, 7);
    const cur = monthMap.get(key) || { cherryKg: 0, greenBeanKg: 0, incomeIdr: 0, expenseIdr: 0 };
    cur.cherryKg += h.cherryKg;
    cur.greenBeanKg += h.greenBeanKg;
    monthMap.set(key, cur);
  }
  for (const c of cashbook) {
    const key = c.date.slice(0, 7);
    const cur = monthMap.get(key) || { cherryKg: 0, greenBeanKg: 0, incomeIdr: 0, expenseIdr: 0 };
    if (c.type === 'income') cur.incomeIdr += c.amountIdr;
    else cur.expenseIdr += c.amountIdr;
    monthMap.set(key, cur);
  }

  const monthlySeries: MonthlySummaryPoint[] = [...monthMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, val]) => {
      const [y, m] = monthKey.split('-');
      const mIdx = Math.max(0, Math.min(11, Number(m) - 1));
      return {
        monthKey,
        label: `${MONTH_SHORT[mIdx]} ${y.slice(2)}`,
        cherryKg: Number(val.cherryKg.toFixed(1)),
        greenBeanKg: Number(val.greenBeanKg.toFixed(1)),
        incomeIdr: Math.round(val.incomeIdr),
        expenseIdr: Math.round(val.expenseIdr),
        netProfitIdr: Math.round(val.incomeIdr - val.expenseIdr),
        hppPerKgGreenBean: val.greenBeanKg > 0 ? Math.round(val.expenseIdr / val.greenBeanKg) : 0,
      };
    });

  // Annual comparison
  const yearMap = new Map<
    number,
    { cherryKg: number; greenBeanKg: number; incomeIdr: number; expenseIdr: number }
  >();
  for (const h of harvests) {
    const y = Number(h.date.slice(0, 4)) || new Date().getFullYear();
    const cur = yearMap.get(y) || { cherryKg: 0, greenBeanKg: 0, incomeIdr: 0, expenseIdr: 0 };
    cur.cherryKg += h.cherryKg;
    cur.greenBeanKg += h.greenBeanKg;
    yearMap.set(y, cur);
  }
  for (const c of cashbook) {
    const y = Number(c.date.slice(0, 4)) || new Date().getFullYear();
    const cur = yearMap.get(y) || { cherryKg: 0, greenBeanKg: 0, incomeIdr: 0, expenseIdr: 0 };
    if (c.type === 'income') cur.incomeIdr += c.amountIdr;
    else cur.expenseIdr += c.amountIdr;
    yearMap.set(y, cur);
  }
  const annualComparison = [...yearMap.entries()]
    .sort(([a], [b]) => b - a)
    .map(([year, val]) => ({
      year,
      cherryKg: Number(val.cherryKg.toFixed(1)),
      greenBeanKg: Number(val.greenBeanKg.toFixed(1)),
      incomeIdr: Math.round(val.incomeIdr),
      expenseIdr: Math.round(val.expenseIdr),
      netProfitIdr: Math.round(val.incomeIdr - val.expenseIdr),
    }));

  return {
    totalCherryKg,
    totalGreenBeanKg,
    avgRedCherryPercent,
    yieldGreenBeanKgPerHa,
    totalIncomeIdr,
    totalExpenseIdr,
    netProfitIdr,
    hppPerKgGreenBean,
    hppByCategory,
    monthlySeries,
    annualComparison,
  };
}
