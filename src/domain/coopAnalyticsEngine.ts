import type {
  CashbookEntry,
  CoffeeBlock,
  CoopDueRecord,
  FieldLog,
  HarvestLog,
  TreatmentProgram,
  UserProfile,
} from '../types/coffee';
import { summarizeBlockFinancials } from './harvestCashbookEngine';

export const MONTH_FULL_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export interface DueCellEval {
  month: number;
  monthShortLabel: string;
  monthFullLabel: string;
  state: 'paid' | 'overdue' | 'upcoming';
  amountIdr: number;
  paidAt?: string;
}

export interface MemberDuesEvaluation {
  memberUid: string;
  year: number;
  cells: DueCellEval[];
  paidMonthsCount: number;
  overdueMonths: number[];
  isArrears: boolean;
  totalPaidYearIdr: number;
}

export function evaluateMemberDues(
  memberUid: string,
  records: CoopDueRecord[],
  year: number,
  defaultAmountIdr: number,
  currentYear: number,
  currentMonth: number // 1..12
): MemberDuesEvaluation {
  const recMap = new Map<number, CoopDueRecord>();
  for (const r of records) {
    if (r.memberUid === memberUid && r.year === year) {
      recMap.set(r.month, r);
    }
  }

  const cells: DueCellEval[] = [];
  const overdueMonths: number[] = [];
  let paidMonthsCount = 0;
  let totalPaidYearIdr = 0;

  for (let m = 1; m <= 12; m++) {
    const rec = recMap.get(m);
    const amount = rec?.amountIdr ?? defaultAmountIdr;
    let state: DueCellEval['state'] = 'upcoming';

    if (rec?.status === 'paid' || rec?.status === 'waived') {
      state = 'paid';
      paidMonthsCount += 1;
      if (rec.status === 'paid') {
        totalPaidYearIdr += amount;
      }
    } else if (year < currentYear || (year === currentYear && m <= currentMonth)) {
      state = 'overdue';
      overdueMonths.push(m);
    }

    cells.push({
      month: m,
      monthShortLabel: MONTH_FULL_ID[m - 1].slice(0, 3),
      monthFullLabel: MONTH_FULL_ID[m - 1],
      state,
      amountIdr: amount,
      paidAt: rec?.paidAt,
    });
  }

  return {
    memberUid,
    year,
    cells,
    paidMonthsCount,
    overdueMonths,
    isArrears: overdueMonths.length > 0,
    totalPaidYearIdr,
  };
}

export interface BlockBenchmarkRow {
  block: CoffeeBlock;
  totalCherryKg: number;
  totalGreenBeanKg: number;
  yieldGreenBeanKgPerHa: number;
  avgRedCherryPercent: number;
  netProfitIdr: number;
  hppPerKgGreenBean: number;
  activeOptCount: number;
}

export function buildResearchBenchmark(
  blocks: CoffeeBlock[],
  harvestsByBlock: Record<string, HarvestLog[]>,
  cashbookByBlock: Record<string, CashbookEntry[]>,
  fieldLogsByBlock: Record<string, FieldLog[]>,
  yearFilter: number | 'all' = 'all'
): {
  rows: BlockBenchmarkRow[];
  treatmentSummary: Array<{
    program: TreatmentProgram;
    label: string;
    blockCount: number;
    totalAreaHa: number;
    avgYieldGreenBeanKgPerHa: number;
    avgRedCherryPercent: number;
    avgNetProfitPerHa: number;
  }>;
} {
  const yearPrefix = yearFilter === 'all' ? null : `${yearFilter}-`;
  const matchYear = (dateStr?: string) => !yearPrefix || (typeof dateStr === 'string' && dateStr.startsWith(yearPrefix));

  const rows: BlockBenchmarkRow[] = blocks.map((block) => {
    const harvests = (harvestsByBlock[block.id] || []).filter((h) => matchYear(h.date));
    const cashbook = (cashbookByBlock[block.id] || []).filter((c) => matchYear(c.date));
    const logs = (fieldLogsByBlock[block.id] || []).filter((l) => matchYear(l.date));
    const fin = summarizeBlockFinancials(block.areaHa, harvests, cashbook);
    const activeOptCount = logs.filter((l) => l.status !== 'resolved' && l.category === 'opt').length;
    return {
      block,
      totalCherryKg: fin.totalCherryKg,
      totalGreenBeanKg: fin.totalGreenBeanKg,
      yieldGreenBeanKgPerHa: fin.yieldGreenBeanKgPerHa,
      avgRedCherryPercent: fin.avgRedCherryPercent,
      netProfitIdr: fin.netProfitIdr,
      hppPerKgGreenBean: fin.hppPerKgGreenBean,
      activeOptCount,
    };
  });

  const programLabels: Record<TreatmentProgram, string> = {
    terpadu_puslitkoka: 'Paket Agronomi Terpadu Puslitkoka',
    demplot_naungan: 'Demplot Naungan & PHT Terarah',
    kontrol_swadaya: 'Petak Kontrol Swadaya Petani',
  };

  const programs: TreatmentProgram[] = ['terpadu_puslitkoka', 'demplot_naungan', 'kontrol_swadaya'];
  const treatmentSummary = programs.map((prog) => {
    const matching = rows.filter((r) => r.block.treatmentProgram === prog);
    const totalArea = matching.reduce((s, r) => s + r.block.areaHa, 0);
    const totalGreen = matching.reduce((s, r) => s + r.totalGreenBeanKg, 0);
    const totalProfit = matching.reduce((s, r) => s + r.netProfitIdr, 0);
    const avgRed =
      matching.length > 0
        ? Number((matching.reduce((s, r) => s + r.avgRedCherryPercent, 0) / matching.length).toFixed(1))
        : 0;
    return {
      program: prog,
      label: programLabels[prog],
      blockCount: matching.length,
      totalAreaHa: Number(totalArea.toFixed(2)),
      avgYieldGreenBeanKgPerHa: totalArea > 0 ? Number((totalGreen / totalArea).toFixed(1)) : 0,
      avgRedCherryPercent: avgRed,
      avgNetProfitPerHa: totalArea > 0 ? Math.round(totalProfit / totalArea) : 0,
    };
  });

  return { rows, treatmentSummary };
}

export function buildDuesCsv(
  members: UserProfile[],
  dues: CoopDueRecord[],
  year: number,
  defaultAmountIdr: number,
  currentYear: number,
  currentMonth: number
): string {
  const header = ['UID', 'Nama', 'Desa', 'Kelompok Tani', 'Status Akun', ...MONTH_FULL_ID, 'Total Dibayar (Rp)'];
  const lines = [header.join(',')];

  for (const m of members) {
    const evalRes = evaluateMemberDues(m.uid, dues, year, defaultAmountIdr, currentYear, currentMonth);
    const cols = [
      `"${m.uid}"`,
      `"${(m.fullName || m.displayName || '').replace(/"/g, '""')}"`,
      `"${(m.villageName || '').replace(/"/g, '""')}"`,
      `"${(m.farmerGroup || '').replace(/"/g, '""')}"`,
      `"${m.approvalStatus}"`,
      ...evalRes.cells.map((c) => (c.state === 'paid' ? 'Lunas' : c.state === 'overdue' ? 'Tunggak' : 'Belum')),
      String(evalRes.totalPaidYearIdr),
    ];
    lines.push(cols.join(','));
  }

  return lines.join('\n');
}
