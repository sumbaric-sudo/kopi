import React, { useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Plus, Printer, Search, Trash2, X } from 'lucide-react';
import { DualBarChart } from '../components/SimpleCharts';
import { convertCoffeeHarvest, summarizeBlockFinancials } from '../domain/harvestCashbookEngine';
import { downloadTextFile, formatIdr, formatNumber, formatShortDate, todayIsoDate } from '../utils/formatters';
import { parseFlexibleDecimal, sanitizeDecimalDraft } from '../utils/numberInput';
import type {
  CashbookEntry,
  CoffeeBlock,
  DetailMode,
  HarvestLog,
  ProcessMethod,
} from '../types/coffee';

interface PanenKasViewProps {
  block: CoffeeBlock;
  ownerUid: string;
  detailMode: DetailMode;
  harvests: HarvestLog[];
  cashbook: CashbookEntry[];
  openQuickHarvestSignal?: number;
  onConsumeQuickHarvestSignal?: () => void;
  onSaveHarvest: (harvest: HarvestLog, linkedCashbook: CashbookEntry | null, isNew: boolean) => Promise<void>;
  onDeleteHarvest: (harvestId: string) => Promise<void>;
  onSaveCashbook: (entry: CashbookEntry, isNew: boolean) => Promise<void>;
  onDeleteCashbook: (entryId: string) => Promise<void>;
}

const PROCESS_LABELS: Record<ProcessMethod, string> = {
  full_washed: 'Full Washed (Cuci Penuh)',
  semi_washed: 'Semi Washed / Giling Basah',
  honey: 'Honey Process',
  natural: 'Natural (Jemur Gelondong)',
};

const INITIAL_PAGE_LIMIT = 8;

export const PanenKasView: React.FC<PanenKasViewProps> = ({
  block,
  ownerUid,
  detailMode,
  harvests,
  cashbook,
  openQuickHarvestSignal = 0,
  onConsumeQuickHarvestSignal,
  onSaveHarvest,
  onDeleteHarvest,
  onSaveCashbook,
  onDeleteCashbook,
}) => {
  const financials = summarizeBlockFinancials(block.areaHa, harvests, cashbook);
  const [dryingImgError, setDryingImgError] = useState(false);

  // Multi-year filtering & pagination for Riwayat Panen & Buku Kas
  const [harvestYearFilter, setHarvestYearFilter] = useState<string>('all');
  const [harvestProcessFilter, setHarvestProcessFilter] = useState<'all' | ProcessMethod>('all');
  const [showAllHarvests, setShowAllHarvests] = useState(false);

  const [cashYearFilter, setCashYearFilter] = useState<string>('all');
  const [cashTypeFilter, setCashTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [cashSearch, setCashSearch] = useState('');
  const [showAllCash, setShowAllCash] = useState(false);

  // Harvest Form Modal
  const [showHarvestModal, setShowHarvestModal] = useState(openQuickHarvestSignal > 0);
  const [editingHarvest, setEditingHarvest] = useState<HarvestLog | null>(null);
  const [hDate, setHDate] = useState(todayIsoDate());
  const [hCherryKg, setHCherryKg] = useState('500');
  const [hRedPct, setHRedPct] = useState('95');
  const [hProcess, setHProcess] = useState<ProcessMethod>('full_washed');
  const [hDefectPct, setHDefectPct] = useState('3');
  const [hMoisturePct, setHMoisturePct] = useState('12.5');
  const [hPriceUnit, setHPriceUnit] = useState<'cherry' | 'green_bean'>('green_bean');
  const [hPrice, setHPrice] = useState('105000');
  const [hNotes, setHNotes] = useState('');
  const [harvestError, setHarvestError] = useState<string | null>(null);
  const [savingHarvest, setSavingHarvest] = useState(false);

  // Manual Cashbook Modal
  const [showCashModal, setShowCashModal] = useState(false);
  const [editingCash, setEditingCash] = useState<CashbookEntry | null>(null);
  const [cDate, setCDate] = useState(todayIsoDate());
  const [cType, setCType] = useState<'income' | 'expense'>('expense');
  const [cCategory, setCCategory] = useState('Tenaga Petik & Pangkas');
  const [cDesc, setCDesc] = useState('');
  const [cAmount, setCAmount] = useState('300000');
  const [cashError, setCashError] = useState<string | null>(null);
  const [savingCash, setSavingCash] = useState(false);

  const openNewHarvestModal = () => {
    setEditingHarvest(null);
    setHDate(todayIsoDate());
    setHCherryKg('500');
    setHRedPct('95');
    setHProcess('full_washed');
    setHDefectPct('3');
    setHMoisturePct('12.5');
    setHPriceUnit('green_bean');
    setHPrice('105000');
    setHNotes('');
    setHarvestError(null);
    setShowHarvestModal(true);
  };

  useEffect(() => {
    if (openQuickHarvestSignal > 0) {
      openNewHarvestModal();
      onConsumeQuickHarvestSignal?.();
    }
  }, [openQuickHarvestSignal, onConsumeQuickHarvestSignal]);

  useEffect(() => {
    if (!showHarvestModal && !showCashModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowHarvestModal(false);
        setShowCashModal(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [showHarvestModal, showCashModal]);

  const availableHarvestYears = useMemo(() => {
    const years = new Set<string>();
    for (const h of harvests) {
      if (h.date && h.date.length >= 4) years.add(h.date.slice(0, 4));
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [harvests]);

  const availableCashYears = useMemo(() => {
    const years = new Set<string>();
    for (const c of cashbook) {
      if (c.date && c.date.length >= 4) years.add(c.date.slice(0, 4));
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [cashbook]);

  const filteredHarvests = useMemo(() => {
    return [...harvests]
      .filter((h) => (harvestYearFilter === 'all' ? true : h.date.startsWith(`${harvestYearFilter}-`)))
      .filter((h) => (harvestProcessFilter === 'all' ? true : h.processMethod === harvestProcessFilter))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [harvests, harvestYearFilter, harvestProcessFilter]);

  const displayedHarvests = showAllHarvests ? filteredHarvests : filteredHarvests.slice(0, INITIAL_PAGE_LIMIT);

  const filteredCashbook = useMemo(() => {
    const q = cashSearch.trim().toLowerCase();
    return [...cashbook]
      .filter((c) => (cashYearFilter === 'all' ? true : c.date.startsWith(`${cashYearFilter}-`)))
      .filter((c) => (cashTypeFilter === 'all' ? true : c.type === cashTypeFilter))
      .filter((c) => (!q ? true : `${c.description} ${c.category}`.toLowerCase().includes(q)))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [cashbook, cashYearFilter, cashTypeFilter, cashSearch]);

  const displayedCashbook = showAllCash ? filteredCashbook : filteredCashbook.slice(0, INITIAL_PAGE_LIMIT);

  const filteredHarvestGb = filteredHarvests.reduce((s, h) => s + h.greenBeanKg, 0);
  const filteredCashNet = filteredCashbook.reduce(
    (s, c) => (c.type === 'income' ? s + c.amountIdr : s - c.amountIdr),
    0
  );

  const parsedCherryVal = parseFlexibleDecimal(hCherryKg);
  const parsedRedVal = parseFlexibleDecimal(hRedPct);
  const parsedDefectVal = parseFlexibleDecimal(hDefectPct);
  const parsedMoistureVal = parseFlexibleDecimal(hMoisturePct);
  const parsedPriceVal = parseFlexibleDecimal(hPrice);

  const previewConv = convertCoffeeHarvest({
    species: block.species,
    cherryKg: Number.isFinite(parsedCherryVal) ? Math.max(0, parsedCherryVal) : 0,
    redCherryPercent: Number.isFinite(parsedRedVal) ? Math.max(0, Math.min(100, parsedRedVal)) : 90,
    processMethod: hProcess,
    defectPercent: Number.isFinite(parsedDefectVal) ? Math.max(0, Math.min(50, parsedDefectVal)) : 3,
    moisturePercent: Number.isFinite(parsedMoistureVal) ? Math.max(8, Math.min(25, parsedMoistureVal)) : 12.5,
    pricePerKgIdr: Number.isFinite(parsedPriceVal) ? Math.max(0, parsedPriceVal) : 0,
    priceUnit: hPriceUnit,
  });

  const handleHarvestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setHarvestError(null);
    const parsedCherry = parseFlexibleDecimal(hCherryKg);
    if (!Number.isFinite(parsedCherry) || parsedCherry <= 0) {
      setHarvestError('Berat cherry segar harus berupa angka valid lebih dari 0 kg.');
      return;
    }
    const parsedRed = parseFlexibleDecimal(hRedPct);
    const parsedPrice = parseFlexibleDecimal(hPrice);
    if (!Number.isFinite(parsedRed) || parsedRed < 0 || parsedRed > 100) {
      setHarvestError('Persentase petik merah harus di antara 0 sampai 100%.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setHarvestError('Harga jual harus berupa angka valid >= 0.');
      return;
    }

    const cherryKg = Math.max(0.1, Math.min(1000000, parsedCherry));
    const redCherryPercent = Math.max(0, Math.min(100, parsedRed));
    const defectPercent = Number.isFinite(parsedDefectVal) ? Math.max(0, Math.min(50, parsedDefectVal)) : 0;
    const moisturePercent = Number.isFinite(parsedMoistureVal) ? Math.max(8, Math.min(25, parsedMoistureVal)) : 12.5;
    const pricePerKgIdr = Math.max(0, Math.min(100000000, parsedPrice));

    const id = editingHarvest?.id || `harv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const cleanNotes = hNotes.trim().slice(0, 500);
    const harvest: HarvestLog = {
      id,
      ownerUid: editingHarvest?.ownerUid || ownerUid,
      blockId: block.id,
      date: hDate,
      cherryKg,
      redCherryPercent,
      processMethod: hProcess,
      defectPercent,
      moisturePercent,
      parchmentHsKg: previewConv.parchmentHsKg,
      greenBeanKg: previewConv.greenBeanKg,
      pricePerKgIdr,
      priceUnit: hPriceUnit,
      grossRevenueIdr: previewConv.grossRevenueIdr,
      ...(editingHarvest || cleanNotes ? { notes: cleanNotes } : {}),
    };

    const existingCash = cashbook.find((c) => c.linkedHarvestId === id);
    const linkedCash: CashbookEntry | null =
      !editingHarvest || existingCash
        ? {
            id: existingCash?.id || `cash_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            ownerUid: harvest.ownerUid,
            blockId: block.id,
            date: hDate,
            type: 'income',
            category: 'Penjualan Kopi',
            description: `Penjualan ${PROCESS_LABELS[hProcess].split('(')[0].trim()} (${formatNumber(previewConv.greenBeanKg, 1)} kg GB)`,
            amountIdr: previewConv.grossRevenueIdr,
            linkedHarvestId: id,
          }
        : null;

    setSavingHarvest(true);
    try {
      await onSaveHarvest(harvest, linkedCash, !editingHarvest);
      setShowHarvestModal(false);
    } catch (err) {
      setHarvestError(err instanceof Error ? err.message : 'Gagal menyimpan catatan panen.');
    } finally {
      setSavingHarvest(false);
    }
  };

  const handleCashSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCashError(null);
    const rawDesc = cDesc.trim().slice(0, 300);
    const description = rawDesc.length >= 2 ? rawDesc : cCategory;
    const parsedAmount = parseFlexibleDecimal(cAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      setCashError('Nominal transaksi harus berupa angka yang valid.');
      return;
    }
    const entry: CashbookEntry = {
      id: editingCash?.id || `cash_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ownerUid: editingCash?.ownerUid || ownerUid,
      blockId: block.id,
      date: cDate,
      type: cType,
      category: cCategory,
      description,
      amountIdr: Math.max(0, Math.min(10000000000, Math.round(parsedAmount))),
      ...(editingCash?.linkedHarvestId ? { linkedHarvestId: editingCash.linkedHarvestId } : {}),
    };
    setSavingCash(true);
    try {
      await onSaveCashbook(entry, !editingCash);
      setShowCashModal(false);
    } catch (err) {
      setCashError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi buku kas.');
    } finally {
      setSavingCash(false);
    }
  };

  const handleExportCashbookCsv = () => {
    const header = ['Tanggal', 'Tipe', 'Kategori', 'Uraian', 'Nominal (Rp)'];
    const lines = [
      header.join(','),
      ...filteredCashbook.map((c) =>
        [
          c.date,
          c.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
          `"${c.category.replace(/"/g, '""')}"`,
          `"${c.description.replace(/"/g, '""')}"`,
          String(c.amountIdr),
        ].join(',')
      ),
    ];
    downloadTextFile(`buku_kas_${block.blockName.replace(/\s+/g, '_')}.csv`, lines.join('\n'), 'text/csv;charset=utf-8');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
            Panen Kopi &amp; Buku Kas Terstruktur
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Konversi Gelondong Merah → Gabah (HS) → Green Bean 12,5% KA SNI · Tren HPP &amp; Laba Bersih
          </p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Cetak Laporan
          </button>
          <button
            type="button"
            onClick={handleExportCashbookCsv}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Unduh CSV Kas
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingCash(null);
              setCDate(todayIsoDate());
              setCType('expense');
              setCCategory('Tenaga Petik & Pangkas');
              setCDesc('');
              setCAmount('300000');
              setCashError(null);
              setShowCashModal(true);
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Tambah Transaksi Kas
          </button>
          <button
            type="button"
            onClick={openNewHarvestModal}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1B4332] text-white text-xs font-bold hover:bg-[#143326] flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Catat Panen Kopi
          </button>
        </div>
      </div>

      {/* Summary Banner with Postharvest image */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <div className="lg:col-span-4 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
          {!dryingImgError && (
            <img
              src="/src/assets/images/coffee_parchment_drying_1797351342478.jpg"
              alt="Penjemuran gabah kopi di para-para bambu"
              referrerPolicy="no-referrer"
              onError={() => setDryingImgError(true)}
              className="w-full h-32 object-cover"
            />
          )}
          <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-[#1B4332] dark:text-emerald-300">
                Standar Pasca-Panen SNI 01-2907
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Kadar air Green Bean standar simpan adalah 12,0–12,5%. Petik merah ≥92% meningkatkan rendemen sekaligus harga jual specialty.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div>
                <p className="text-slate-500 dark:text-slate-400">Pemasukan</p>
                <p className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-300">
                  {formatIdr(financials.totalIncomeIdr)}
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Pengeluaran</p>
                <p className="font-mono tabular-nums font-bold text-amber-700 dark:text-amber-300">
                  {formatIdr(financials.totalExpenseIdr)}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Grafik Keuntungan Bersih Bulanan</h2>
            <DualBarChart
              data={financials.monthlySeries.map((m) => ({
                label: m.label,
                primary: m.netProfitIdr,
              }))}
              primaryLabel="Laba Bersih (Rp)"
              primaryColor="#1B4332"
              isCurrency
            />
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Grafik Tren HPP per kg Green Bean</h2>
            <DualBarChart
              data={financials.monthlySeries.map((m) => ({
                label: m.label,
                primary: m.hppPerKgGreenBean,
              }))}
              primaryLabel="HPP / kg Green Bean (Rp)"
              primaryColor="#9B2226"
              isCurrency
            />
          </div>
        </div>
      </div>

      {/* Mode Profesional: Rincian Struktur HPP */}
      {detailMode === 'profesional' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-2.5">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            Rincian Struktur HPP per kg Green Bean 12,5% KA (Mode Profesional)
          </h2>
          {financials.hppByCategory.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">Belum ada komponen pengeluaran.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {financials.hppByCategory.map((item) => (
                <div key={item.category} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs space-y-0.5">
                  <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{item.category}</p>
                  <p className="font-mono tabular-nums font-extrabold text-sm text-slate-900 dark:text-white">
                    {formatIdr(item.perKgGreenBean)} / kg GB
                  </p>
                  <p className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                    Total {formatIdr(item.totalIdr)} ({item.sharePercent}%)
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Riwayat Panen & Buku Kas — Bounded Multi-Year Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Riwayat Panen Kopi ({filteredHarvests.length} / {harvests.length})
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Terfilter: {formatNumber(filteredHarvestGb, 1)} kg Green Bean
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 no-print">
              <select
                aria-label="Filter tahun panen"
                value={harvestYearFilter}
                onChange={(e) => {
                  setHarvestYearFilter(e.target.value);
                  setShowAllHarvests(false);
                }}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
              >
                <option value="all">Semua Tahun</option>
                {availableHarvestYears.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
              <select
                aria-label="Filter proses pascapanen"
                value={harvestProcessFilter}
                onChange={(e) => {
                  setHarvestProcessFilter(e.target.value as 'all' | ProcessMethod);
                  setShowAllHarvests(false);
                }}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                <option value="all">Semua Proses</option>
                <option value="full_washed">Full Washed</option>
                <option value="semi_washed">Semi Washed</option>
                <option value="honey">Honey</option>
                <option value="natural">Natural</option>
              </select>
            </div>
          </div>

          {filteredHarvests.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
              Belum ada catatan panen pada filter yang dipilih.
            </p>
          ) : (
            <>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[290px] overflow-y-auto pr-1">
                {displayedHarvests.map((h) => (
                  <div key={h.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                        {formatShortDate(h.date)} · {formatNumber(h.cherryKg, 0)} kg Cherry → {formatNumber(h.greenBeanKg, 1)} kg GB
                      </p>
                      <p className="text-slate-500 dark:text-slate-400">
                        {PROCESS_LABELS[h.processMethod]} · Petik Merah {h.redCherryPercent}% · {formatIdr(h.grossRevenueIdr)}
                      </p>
                      {h.notes && <p className="text-[11px] text-slate-500 dark:text-slate-400">{h.notes}</p>}
                    </div>
                    <div className="flex items-center gap-1 no-print shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingHarvest(h);
                          setHDate(h.date);
                          setHCherryKg(String(h.cherryKg));
                          setHRedPct(String(h.redCherryPercent));
                          setHProcess(h.processMethod);
                          setHDefectPct(String(h.defectPercent ?? 3));
                          setHMoisturePct(String(h.moisturePercent ?? 12.5));
                          setHPriceUnit(h.priceUnit || 'green_bean');
                          setHPrice(String(h.pricePerKgIdr ?? 100000));
                          setHNotes(h.notes || '');
                          setHarvestError(null);
                          setShowHarvestModal(true);
                        }}
                        aria-label={`Edit panen ${h.date}`}
                        className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteHarvest(h.id)}
                        aria-label={`Hapus panen ${h.date}`}
                        className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {filteredHarvests.length > INITIAL_PAGE_LIMIT && (
                <button
                  type="button"
                  onClick={() => setShowAllHarvests((v) => !v)}
                  className="w-full min-h-[34px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 no-print"
                >
                  {showAllHarvests
                    ? `Ringkas (${INITIAL_PAGE_LIMIT} Terbaru)`
                    : `Tampilkan Semua (${filteredHarvests.length} Catatan)`}
                </button>
              )}
            </>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Buku Kas Terstruktur ({filteredCashbook.length} / {cashbook.length})
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Saldo Terfilter:{' '}
                <strong className={filteredCashNet >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-600 dark:text-rose-400'}>
                  {filteredCashNet >= 0 ? '+' : ''}
                  {formatIdr(filteredCashNet)}
                </strong>
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 no-print">
              <select
                aria-label="Filter tahun buku kas"
                value={cashYearFilter}
                onChange={(e) => {
                  setCashYearFilter(e.target.value);
                  setShowAllCash(false);
                }}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
              >
                <option value="all">Semua Tahun</option>
                {availableCashYears.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
              <select
                aria-label="Filter tipe transaksi kas"
                value={cashTypeFilter}
                onChange={(e) => {
                  setCashTypeFilter(e.target.value as 'all' | 'income' | 'expense');
                  setShowAllCash(false);
                }}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                <option value="all">Semua Tipe</option>
                <option value="income">Pemasukan</option>
                <option value="expense">Pengeluaran</option>
              </select>
            </div>
          </div>

          <div className="relative no-print">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              aria-label="Cari uraian atau kategori kas"
              value={cashSearch}
              onChange={(e) => {
                setCashSearch(e.target.value);
                setShowAllCash(false);
              }}
              placeholder="Cari uraian atau kategori transaksi..."
              className="w-full min-h-[34px] pl-8 pr-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
          </div>

          {filteredCashbook.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
              Belum ada transaksi buku kas pada filter yang dipilih.
            </p>
          ) : (
            <>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[280px] overflow-y-auto pr-1">
                {displayedCashbook.map((c) => (
                  <div key={c.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white truncate">{c.description}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatShortDate(c.date)} · {c.category}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`font-mono tabular-nums font-bold ${
                          c.type === 'income' ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-600 dark:text-rose-400'
                        }`}
                      >
                        {c.type === 'income' ? '+' : '-'}
                        {formatIdr(c.amountIdr)}
                      </span>
                      {!c.linkedHarvestId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCash(c);
                            setCDate(c.date);
                            setCType(c.type);
                            setCCategory(c.category);
                            setCDesc(c.description);
                            setCAmount(String(c.amountIdr));
                            setCashError(null);
                            setShowCashModal(true);
                          }}
                          aria-label={`Edit transaksi ${c.description}`}
                          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 no-print"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void onDeleteCashbook(c.id)}
                        aria-label={`Hapus transaksi ${c.description}`}
                        className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 no-print"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {filteredCashbook.length > INITIAL_PAGE_LIMIT && (
                <button
                  type="button"
                  onClick={() => setShowAllCash((v) => !v)}
                  className="w-full min-h-[34px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 no-print"
                >
                  {showAllCash
                    ? `Ringkas (${INITIAL_PAGE_LIMIT} Terbaru)`
                    : `Tampilkan Semua (${filteredCashbook.length} Transaksi)`}
                </button>
              )}
            </>
          )}
        </section>
      </div>

      {/* Modal Catat Panen Kopi (Top-safe Sticky Header + Scrollable Body) */}
      {showHarvestModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="harv-modal-title"
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/55 p-2.5 sm:p-4 overflow-y-auto"
        >
          <form
            onSubmit={handleHarvestSubmit}
            className="w-full max-w-xl my-auto max-h-[92dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xl"
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-white dark:bg-slate-900">
              <h3 id="harv-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                {editingHarvest ? 'Edit Catatan Panen Kopi' : 'Catat Panen Kopi (<30 Detik)'}
              </h3>
              <button
                type="button"
                onClick={() => setShowHarvestModal(false)}
                aria-label="Tutup form catat panen"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {harvestError && (
                <div role="alert" className="p-3 rounded-xl border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
                  {harvestError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="harv-date" className="block text-xs font-semibold mb-1">Tanggal Panen</label>
                  <input id="harv-date" type="date" required value={hDate} onChange={(e) => setHDate(e.target.value)} className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
                </div>
                <div>
                  <label htmlFor="harv-cherry" className="block text-xs font-semibold mb-1">Berat Cherry Segar (kg)</label>
                  <input
                    id="harv-cherry"
                    type="text"
                    inputMode="decimal"
                    required
                    value={hCherryKg}
                    onChange={(e) => setHCherryKg(sanitizeDecimalDraft(e.target.value))}
                    placeholder="Contoh: 500 atau 125,5"
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="harv-red" className="block text-xs font-semibold mb-1">Persentase Petik Merah (%)</label>
                  <input
                    id="harv-red"
                    type="text"
                    inputMode="decimal"
                    required
                    value={hRedPct}
                    onChange={(e) => setHRedPct(sanitizeDecimalDraft(e.target.value))}
                    placeholder="Contoh: 95 atau 92,5"
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="harv-proc" className="block text-xs font-semibold mb-1">Metode Pengolahan</label>
                  <select id="harv-proc" value={hProcess} onChange={(e) => setHProcess(e.target.value as ProcessMethod)} className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                    {Object.entries(PROCESS_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>{label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="harv-unit" className="block text-xs font-semibold mb-1">Satuan Harga Jual</label>
                  <select id="harv-unit" value={hPriceUnit} onChange={(e) => setHPriceUnit(e.target.value as 'cherry' | 'green_bean')} className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                    <option value="green_bean">Harga Green Bean (Rp/kg)</option>
                    <option value="cherry">Harga Gelondong Merah (Rp/kg)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="harv-price" className="block text-xs font-semibold mb-1">Harga Jual (Rp/kg)</label>
                  <input
                    id="harv-price"
                    type="text"
                    inputMode="decimal"
                    required
                    value={hPrice}
                    onChange={(e) => setHPrice(sanitizeDecimalDraft(e.target.value))}
                    placeholder="Contoh: 105000 atau 105000,5"
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="harv-moist" className="block text-xs font-semibold mb-1">Kadar Air Green Bean (%)</label>
                  <input
                    id="harv-moist"
                    type="text"
                    inputMode="decimal"
                    value={hMoisturePct}
                    onChange={(e) => setHMoisturePct(sanitizeDecimalDraft(e.target.value))}
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="harv-defect" className="block text-xs font-semibold mb-1">Estimasi Cacat / Defect (%)</label>
                  <input
                    id="harv-defect"
                    type="text"
                    inputMode="decimal"
                    value={hDefectPct}
                    onChange={(e) => setHDefectPct(sanitizeDecimalDraft(e.target.value))}
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="harv-notes" className="block text-xs font-semibold mb-1">Catatan Lot / Penjemuran (Opsional)</label>
                <input id="harv-notes" type="text" maxLength={500} value={hNotes} onChange={(e) => setHNotes(e.target.value)} placeholder="Contoh: Lot #2 fermentasi 18 jam, jemur para-para 11 hari" className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs space-y-1">
                <p className="font-bold text-emerald-900 dark:text-emerald-200">Pratinjau Konversi Otomatis Sebelum Simpan:</p>
                <p className="font-mono tabular-nums text-emerald-800 dark:text-emerald-300">
                  Gabah (HS): {formatNumber(previewConv.parchmentHsKg, 1)} kg · Green Bean (12,5% KA):{' '}
                  <strong>{formatNumber(previewConv.greenBeanKg, 1)} kg</strong> (Rendemen {previewConv.effectiveRendemenPercent}%)
                </p>
                <p className="font-mono tabular-nums text-emerald-800 dark:text-emerald-300">
                  Mutu: {previewConv.qualityTier} · Total Masuk Buku Kas: <strong>{formatIdr(previewConv.grossRevenueIdr)}</strong>
                </p>
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 shrink-0 bg-white dark:bg-slate-900">
              <button type="button" onClick={() => setShowHarvestModal(false)} className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">
                Batal
              </button>
              <button type="submit" disabled={savingHarvest} className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1B4332] text-white text-xs font-bold hover:bg-[#143326] disabled:opacity-60">
                {savingHarvest ? 'Menyimpan...' : 'Simpan Panen & Masuk Kas'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Tambah / Edit Transaksi Kas Manual (Top-safe & Scrollable) */}
      {showCashModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cash-modal-title"
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/55 p-2.5 sm:p-4 overflow-y-auto"
        >
          <form
            onSubmit={handleCashSubmit}
            className="w-full max-w-md my-auto max-h-[92dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xl"
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <h3 id="cash-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                {editingCash ? 'Edit Transaksi Kas Kebun' : 'Tambah Transaksi Kas Kebun'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCashModal(false)}
                aria-label="Tutup form transaksi kas"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
              {cashError && (
                <div role="alert" className="p-3 rounded-xl border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
                  {cashError}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cash-date" className="block text-xs font-semibold mb-1">Tanggal</label>
                  <input id="cash-date" type="date" required value={cDate} onChange={(e) => setCDate(e.target.value)} className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
                </div>
                <div>
                  <label htmlFor="cash-type" className="block text-xs font-semibold mb-1">Jenis</label>
                  <select id="cash-type" value={cType} onChange={(e) => setCType(e.target.value as 'income' | 'expense')} className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                    <option value="expense">Pengeluaran</option>
                    <option value="income">Pemasukan</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="cash-cat" className="block text-xs font-semibold mb-1">Kategori</label>
                <select id="cash-cat" value={cCategory} onChange={(e) => setCCategory(e.target.value)} className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                  <option value="Tenaga Petik & Pangkas">Tenaga Petik &amp; Pangkas</option>
                  <option value="Pemupukan & Amelioran">Pemupukan &amp; Amelioran</option>
                  <option value="Pengendalian OPT (PHT)">Pengendalian OPT (PHT)</option>
                  <option value="Pasca-Panen & Pengolahan">Pasca-Panen &amp; Pengolahan</option>
                  <option value="Penjualan Kopi">Penjualan Kopi</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>
              <div>
                <label htmlFor="cash-desc" className="block text-xs font-semibold mb-1">Uraian Transaksi</label>
                <input id="cash-desc" type="text" required minLength={2} maxLength={300} value={cDesc} onChange={(e) => setCDesc(e.target.value)} placeholder="Contoh: Upah pangkas wiwilan & penaung" className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
              </div>
              <div>
                <label htmlFor="cash-amt" className="block text-xs font-semibold mb-1">Nominal (Rp)</label>
                <input
                  id="cash-amt"
                  type="text"
                  inputMode="decimal"
                  required
                  value={cAmount}
                  onChange={(e) => setCAmount(sanitizeDecimalDraft(e.target.value))}
                  placeholder="Contoh: 300000 atau 300000,5"
                  className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
                />
              </div>
            </div>
            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 shrink-0 bg-white dark:bg-slate-900">
              <button type="button" onClick={() => setShowCashModal(false)} className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">
                Batal
              </button>
              <button type="submit" disabled={savingCash} className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1B4332] text-white text-xs font-bold hover:bg-[#143326] disabled:opacity-60">
                {savingCash ? 'Menyimpan...' : 'Simpan Transaksi'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
