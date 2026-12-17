import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Megaphone,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import {
  MONTH_FULL_ID,
  buildDuesCsv,
  buildResearchBenchmark,
  evaluateMemberDues,
} from '../domain/coopAnalyticsEngine';
import { getCultivarById } from '../domain/coffeeCultivars';
import { downloadTextFile, formatIdr, formatNumber } from '../utils/formatters';
import type {
  CashbookEntry,
  CoffeeBlock,
  CoffeeSpecies,
  CoopAnnouncement,
  CoopDueRecord,
  CoopSettings,
  FieldLog,
  HarvestLog,
  UserProfile,
} from '../types/coffee';

interface ResearcherDashboardViewProps {
  currentUserUid: string;
  coopSettings: CoopSettings;
  members: UserProfile[];
  blocks: CoffeeBlock[];
  harvestsByBlock: Record<string, HarvestLog[]>;
  cashbookByBlock: Record<string, CashbookEntry[]>;
  fieldLogsByBlock: Record<string, FieldLog[]>;
  dues: CoopDueRecord[];
  announcements: CoopAnnouncement[];
  onApproveMember: (uid: string, status: UserProfile['approvalStatus']) => Promise<void>;
  onToggleDueCell: (memberUid: string, year: number, month: number, nextPaid: boolean) => Promise<void>;
  onSaveAnnouncement: (ann: CoopAnnouncement, isNew: boolean) => Promise<void>;
  onDeleteAnnouncement: (id: string) => Promise<void>;
  onOpenBlock: (blockId: string) => void;
}

export const ResearcherDashboardView: React.FC<ResearcherDashboardViewProps> = ({
  currentUserUid,
  coopSettings,
  members,
  blocks,
  harvestsByBlock,
  cashbookByBlock,
  fieldLogsByBlock,
  dues,
  announcements,
  onApproveMember,
  onToggleDueCell,
  onSaveAnnouncement,
  onDeleteAnnouncement,
  onOpenBlock,
}) => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  // Member Verification filter & pagination
  const [memberStatusFilter, setMemberStatusFilter] = useState<'all' | UserProfile['approvalStatus']>('all');
  const [memberSearch, setMemberSearch] = useState('');
  const [showAllMembers, setShowAllMembers] = useState(false);

  // Dues Matrix multi-year & filter
  const [duesYear, setDuesYear] = useState<number>(currentYear);
  const [duesSearch, setDuesSearch] = useState('');
  const [duesStatusFilter, setDuesStatusFilter] = useState<'all' | 'arrears' | 'paid_full'>('all');
  const [showAllDuesRows, setShowAllDuesRows] = useState(false);

  // Benchmark multi-year & filter
  const [speciesFilter, setSpeciesFilter] = useState<'all' | CoffeeSpecies>('all');
  const [benchmarkYear, setBenchmarkYear] = useState<number | 'all'>('all');
  const [benchmarkSearch, setBenchmarkSearch] = useState('');
  const [showAllBenchmark, setShowAllBenchmark] = useState(false);

  // OPT cases cross-village filter & pagination
  const [optSearch, setOptSearch] = useState('');
  const [optSeverityFilter, setOptSeverityFilter] = useState<'all' | 'high' | 'other'>('all');
  const [showAllOptCases, setShowAllOptCases] = useState(false);

  // Announcement modal
  const [showAnnModal, setShowAnnModal] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annCat, setAnnCat] = useState<CoopAnnouncement['category']>('jadwal');
  const [annDate, setAnnDate] = useState('');
  const [annLocation, setAnnLocation] = useState('');
  const [annError, setAnnError] = useState<string | null>(null);
  const [savingAnn, setSavingAnn] = useState(false);

  useEffect(() => {
    if (!showAnnModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAnnModal(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [showAnnModal]);

  const availableDuesYears = useMemo(() => {
    const yrs = new Set<number>([currentYear, currentYear - 1]);
    for (const d of dues) yrs.add(d.year);
    return Array.from(yrs).sort((a, b) => b - a);
  }, [dues, currentYear]);

  const availableDataYears = useMemo(() => {
    const yrs = new Set<number>([currentYear]);
    for (const list of Object.values(harvestsByBlock) as HarvestLog[][]) {
      for (const h of list) {
        const y = Number(h.date?.slice(0, 4));
        if (Number.isFinite(y) && y >= 2000) yrs.add(y);
      }
    }
    for (const list of Object.values(cashbookByBlock) as CashbookEntry[][]) {
      for (const c of list) {
        const y = Number(c.date?.slice(0, 4));
        if (Number.isFinite(y) && y >= 2000) yrs.add(y);
      }
    }
    return Array.from(yrs).sort((a, b) => b - a);
  }, [harvestsByBlock, cashbookByBlock, currentYear]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return members
      .filter((m) => (memberStatusFilter === 'all' ? true : m.approvalStatus === memberStatusFilter))
      .filter((m) =>
        !q
          ? true
          : `${m.fullName || m.displayName} ${m.email} ${m.villageName || ''} ${m.farmerGroup || ''}`
              .toLowerCase()
              .includes(q)
      );
  }, [members, memberStatusFilter, memberSearch]);

  const displayedMembers = showAllMembers ? filteredMembers : filteredMembers.slice(0, 8);

  const farmerDuesRows = useMemo(() => {
    const q = duesSearch.trim().toLowerCase();
    return members
      .filter((m) => m.role !== 'researcher_admin')
      .filter((m) =>
        !q
          ? true
          : `${m.fullName || m.displayName} ${m.villageName || ''} ${m.farmerGroup || ''}`.toLowerCase().includes(q)
      )
      .map((m) => ({
        member: m,
        evalRes: evaluateMemberDues(
          m.uid,
          dues,
          duesYear,
          coopSettings.defaultMonthlyAmountIdr,
          currentYear,
          currentMonth
        ),
      }))
      .filter((row) => {
        if (duesStatusFilter === 'arrears') return row.evalRes.isArrears;
        if (duesStatusFilter === 'paid_full') return !row.evalRes.isArrears;
        return true;
      });
  }, [members, duesSearch, dues, duesYear, coopSettings.defaultMonthlyAmountIdr, currentYear, currentMonth, duesStatusFilter]);

  const displayedDuesRows = showAllDuesRows ? farmerDuesRows : farmerDuesRows.slice(0, 10);

  const filteredBlocks =
    speciesFilter === 'all' ? blocks : blocks.filter((b) => b.species === speciesFilter);

  const benchmark = useMemo(
    () =>
      buildResearchBenchmark(
        filteredBlocks,
        harvestsByBlock,
        cashbookByBlock,
        fieldLogsByBlock,
        benchmarkYear
      ),
    [filteredBlocks, harvestsByBlock, cashbookByBlock, fieldLogsByBlock, benchmarkYear]
  );

  const searchedBenchmarkRows = useMemo(() => {
    const q = benchmarkSearch.trim().toLowerCase();
    if (!q) return benchmark.rows;
    return benchmark.rows.filter((r) =>
      `${r.block.blockName} ${r.block.farmerName} ${r.block.villageName || ''} ${r.block.farmerGroup || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [benchmark.rows, benchmarkSearch]);

  const displayedBenchmarkRows = showAllBenchmark ? searchedBenchmarkRows : searchedBenchmarkRows.slice(0, 8);

  const criticalOptLogs = useMemo(() => {
    const q = optSearch.trim().toLowerCase();
    return Object.entries(fieldLogsByBlock)
      .flatMap(([blockId, logs]) => {
        const blk = blocks.find((b) => b.id === blockId);
        return logs
          .filter((l) => l.status !== 'resolved' && l.category === 'opt')
          .map((l) => ({
            ...l,
            blockName: blk?.blockName || blockId,
            villageName: blk?.villageName || '',
          }));
      })
      .filter((c) => {
        if (optSeverityFilter === 'high') return c.severity === 'high' || c.evidenceScore >= 75;
        if (optSeverityFilter === 'other') return c.severity !== 'high' && c.evidenceScore < 75;
        return true;
      })
      .filter((c) =>
        !q
          ? true
          : `${c.targetName} ${c.blockName} ${c.villageName} ${c.actionTaken || ''}`.toLowerCase().includes(q)
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [fieldLogsByBlock, blocks, optSearch, optSeverityFilter]);

  const displayedOptLogs = showAllOptCases ? criticalOptLogs : criticalOptLogs.slice(0, 6);

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnnError(null);
    const title = annTitle.trim().slice(0, 150);
    const body = annBody.trim().slice(0, 2000);
    if (title.length < 3) {
      setAnnError('Judul pengumuman minimal 3 karakter.');
      return;
    }
    if (body.length < 3) {
      setAnnError('Isi pengumuman minimal 3 karakter.');
      return;
    }
    setSavingAnn(true);
    try {
      await onSaveAnnouncement(
        {
          id: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title,
          body,
          category: annCat,
          ...(annDate ? { eventDate: annDate } : {}),
          ...(annLocation.trim() ? { location: annLocation.trim().slice(0, 150) } : {}),
          targetGroup: 'Semua Poktan',
          authorUid: currentUserUid,
        },
        true
      );
      setAnnTitle('');
      setAnnBody('');
      setAnnDate('');
      setAnnLocation('');
      setShowAnnModal(false);
    } catch (err) {
      setAnnError(err instanceof Error ? err.message : 'Gagal menerbitkan pengumuman.');
    } finally {
      setSavingAnn(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
            Dasbor Monitoring Penelitian &amp; Pengurus Koperasi
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Persetujuan anggota · Matriks iuran kas multi-tahun · Benchmark lintas petani &amp; perlakuan riset
          </p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Cetak Laporan Riset
          </button>
          <button
            type="button"
            onClick={() => {
              const csv = buildDuesCsv(
                members,
                dues,
                duesYear,
                coopSettings.defaultMonthlyAmountIdr,
                currentYear,
                currentMonth
              );
              downloadTextFile(`buku_iuran_${duesYear}.csv`, csv, 'text/csv;charset=utf-8');
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Unduh Iuran {duesYear} (.CSV)
          </button>
          <button
            type="button"
            onClick={() => setShowAnnModal(true)}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1B4332] text-white text-xs font-bold hover:bg-[#143326] flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Buat Pengumuman Baru
          </button>
        </div>
      </div>

      {/* Verifikasi & Status Keanggotaan Petani (Searchable & Bounded) */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Verifikasi &amp; Status Keanggotaan Petani ({filteredMembers.length} / {members.length})
          </h2>
          <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
            {(
              [
                { id: 'all', label: `Semua (${members.length})` },
                { id: 'pending', label: `Menunggu (${members.filter((m) => m.approvalStatus === 'pending').length})` },
                { id: 'approved', label: `Aktif (${members.filter((m) => m.approvalStatus === 'approved').length})` },
                { id: 'suspended', label: `Dibekukan (${members.filter((m) => m.approvalStatus === 'suspended').length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMemberStatusFilter(tab.id);
                  setShowAllMembers(false);
                }}
                className={`px-2.5 py-1 rounded-md font-semibold ${
                  memberStatusFilter === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative no-print">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            aria-label="Cari nama petani, email, desa, atau poktan"
            value={memberSearch}
            onChange={(e) => {
              setMemberSearch(e.target.value);
              setShowAllMembers(false);
            }}
            placeholder="Cari nama petani, email, desa, atau kelompok tani..."
            className="w-full sm:max-w-sm min-h-[36px] pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          />
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[290px] overflow-y-auto pr-1">
          {filteredMembers.length === 0 ? (
            <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
              Tidak ada anggota koperasi pada filter status/pencarian ini.
            </p>
          ) : (
            displayedMembers.map((m) => (
              <div key={m.uid} className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 dark:text-white">
                    {m.fullName || m.displayName}{' '}
                    <span className="font-normal text-slate-500 dark:text-slate-400">
                      · {m.email} · {m.villageName || 'Desa belum diisi'} · {m.farmerGroup || 'Poktan'}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Status:{' '}
                    <strong>
                      {m.approvalStatus === 'approved'
                        ? 'Aktif'
                        : m.approvalStatus === 'pending'
                          ? 'Menunggu Persetujuan'
                          : m.approvalStatus === 'suspended'
                            ? 'Dibekukan'
                            : 'Ditolak'}
                    </strong>{' '}
                    · Peran: {m.role === 'researcher_admin' ? 'Peneliti / Pengurus' : 'Petani Binaan'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 no-print shrink-0">
                  {m.approvalStatus !== 'approved' && (
                    <button
                      type="button"
                      onClick={() => void onApproveMember(m.uid, 'approved')}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1B4332] text-white font-semibold flex items-center gap-1"
                    >
                      <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      Setujui
                    </button>
                  )}
                  {m.approvalStatus === 'pending' && m.role !== 'researcher_admin' && (
                    <button
                      type="button"
                      onClick={() => void onApproveMember(m.uid, 'rejected')}
                      className="min-h-[34px] px-3 py-1 rounded-lg border border-red-200 text-red-600 font-semibold flex items-center gap-1"
                    >
                      <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                      Tolak
                    </button>
                  )}
                  {m.approvalStatus === 'approved' && m.role !== 'researcher_admin' && (
                    <button
                      type="button"
                      onClick={() => void onApproveMember(m.uid, 'suspended')}
                      className="min-h-[34px] px-3 py-1 rounded-lg border border-amber-300 text-amber-800 dark:text-amber-300 font-semibold flex items-center gap-1"
                    >
                      <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                      Bekukan
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {filteredMembers.length > 8 && (
          <button
            type="button"
            onClick={() => setShowAllMembers((v) => !v)}
            className="w-full min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 no-print"
          >
            {showAllMembers ? 'Ringkas (8 Anggota)' : `Tampilkan Semua (${filteredMembers.length} Anggota)`}
          </button>
        )}
      </section>

      {/* Matriks Iuran Kas Bulanan (Multi-Year, Searchable, Sticky Columns) */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Matriks Iuran Kas Bulanan (Jan–Des {duesYear})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ketuk sel bulan untuk menandai Lunas / Belum Lunas ({farmerDuesRows.length} anggota ditampilkan).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 no-print">
            <select
              aria-label="Pilih tahun matriks iuran"
              value={duesYear}
              onChange={(e) => setDuesYear(Number(e.target.value))}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono font-bold"
            >
              {availableDuesYears.map((y) => (
                <option key={y} value={y}>Tahun {y}</option>
              ))}
            </select>
            <select
              aria-label="Filter status iuran anggota"
              value={duesStatusFilter}
              onChange={(e) => {
                setDuesStatusFilter(e.target.value as 'all' | 'arrears' | 'paid_full');
                setShowAllDuesRows(false);
              }}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            >
              <option value="all">Semua Status</option>
              <option value="arrears">Ada Tunggakan</option>
              <option value="paid_full">Lunas s/d Bulan Ini</option>
            </select>
          </div>
        </div>

        <div className="relative no-print">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            aria-label="Cari anggota pada matriks iuran"
            value={duesSearch}
            onChange={(e) => {
              setDuesSearch(e.target.value);
              setShowAllDuesRows(false);
            }}
            placeholder="Cari nama petani, desa, atau poktan..."
            className="w-full sm:max-w-sm min-h-[34px] pl-8 pr-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          />
        </div>

        <div className="overflow-auto max-h-[290px] border border-slate-200 dark:border-slate-800 rounded-xl">
          <table className="w-full text-[11px] text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-950">
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2 pl-3 pr-3 font-semibold sticky left-0 bg-slate-50 dark:bg-slate-950 z-20">Anggota</th>
                {MONTH_FULL_ID.map((m) => (
                  <th key={m} className="py-2 px-1 text-center font-semibold">
                    {m.slice(0, 3)}
                  </th>
                ))}
                <th className="py-2 pl-2 pr-3 text-right font-semibold sticky right-0 bg-slate-50 dark:bg-slate-950 z-20">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {farmerDuesRows.length === 0 ? (
                <tr>
                  <td colSpan={14} className="py-4 text-center text-slate-500 dark:text-slate-400">
                    Tidak ada anggota petani binaan pada filter ini.
                  </td>
                </tr>
              ) : (
                displayedDuesRows.map(({ member: m, evalRes }) => (
                  <tr key={m.uid}>
                    <td className="py-2 pl-3 pr-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap sticky left-0 bg-white dark:bg-slate-900 z-10">
                      {m.fullName || m.displayName}
                    </td>
                    {evalRes.cells.map((cell) => (
                      <td key={cell.month} className="py-1.5 px-0.5 text-center">
                        <button
                          type="button"
                          onClick={() => void onToggleDueCell(m.uid, duesYear, cell.month, cell.state !== 'paid')}
                          aria-label={`${m.fullName || m.displayName} ${cell.monthFullLabel} ${duesYear}: ${cell.state}`}
                          className={`w-8 h-7 rounded font-mono font-bold transition-colors ${
                            cell.state === 'paid'
                              ? 'bg-emerald-600 text-white'
                              : cell.state === 'overdue'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-400 dark:bg-slate-800'
                          }`}
                        >
                          {cell.state === 'paid' ? '✓' : cell.state === 'overdue' ? '!' : '·'}
                        </button>
                      </td>
                    ))}
                    <td className="py-2 pl-2 pr-3 text-right font-mono tabular-nums font-bold whitespace-nowrap sticky right-0 bg-white dark:bg-slate-900 z-10">
                      {formatIdr(evalRes.totalPaidYearIdr)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {farmerDuesRows.length > 10 && (
          <button
            type="button"
            onClick={() => setShowAllDuesRows((v) => !v)}
            className="w-full min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 no-print"
          >
            {showAllDuesRows ? 'Ringkas (10 Anggota)' : `Tampilkan Semua (${farmerDuesRows.length} Anggota)`}
          </button>
        )}
      </section>

      {/* Perbandingan Kelompok Perlakuan Riset & Benchmark Antar-Petani (Year + Search + Bounded Table) */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Perbandingan Kinerja per Kelompok Perlakuan Riset &amp; Blok ({searchedBenchmarkRows.length})
          </h2>
          <div className="flex flex-wrap gap-2 no-print">
            <select
              aria-label="Filter tahun data kinerja riset"
              value={String(benchmarkYear)}
              onChange={(e) => setBenchmarkYear(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
            >
              <option value="all">Semua Tahun (Kumulatif)</option>
              {availableDataYears.map((y) => (
                <option key={y} value={String(y)}>Tahun {y}</option>
              ))}
            </select>
            <select
              aria-label="Filter spesies kopi"
              value={speciesFilter}
              onChange={(e) => setSpeciesFilter(e.target.value as typeof speciesFilter)}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            >
              <option value="all">Semua Spesies</option>
              <option value="arabika">Arabika</option>
              <option value="robusta">Robusta</option>
              <option value="liberika">Liberika</option>
              <option value="tidak_diketahui">Tidak Diketahui / Campur</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {benchmark.treatmentSummary.map((tr) => (
            <div key={tr.program} className="p-2.5 sm:p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs space-y-0.5">
              <p className="font-bold text-slate-900 dark:text-white">{tr.label}</p>
              <p className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {tr.blockCount} blok ({tr.totalAreaHa} ha)
              </p>
              <p className="font-mono tabular-nums font-bold text-[#1B4332] dark:text-emerald-300">
                Rata-rata Hasil: {formatNumber(tr.avgYieldGreenBeanKgPerHa, 0)} kg GB/ha · Petik Merah {tr.avgRedCherryPercent}%
              </p>
            </div>
          ))}
        </div>

        <div className="relative no-print">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            aria-label="Cari blok, petani, atau desa pada benchmark"
            value={benchmarkSearch}
            onChange={(e) => {
              setBenchmarkSearch(e.target.value);
              setShowAllBenchmark(false);
            }}
            placeholder="Cari nama blok, petani, desa, atau kelompok tani..."
            className="w-full sm:max-w-sm min-h-[34px] pl-8 pr-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          />
        </div>

        <div className="overflow-auto max-h-[290px]">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="sticky top-0 bg-white dark:bg-slate-900 z-10">
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3 font-semibold">Petani &amp; Blok</th>
                <th className="py-2 px-2 font-semibold">Kultivar / Mdpl</th>
                <th className="py-2 px-2 text-right font-semibold">Green Bean/ha</th>
                <th className="py-2 px-2 text-right font-semibold">Petik Merah</th>
                <th className="py-2 px-2 text-right font-semibold">Laba Bersih</th>
                <th className="py-2 px-2 text-right font-semibold">OPT Aktif</th>
                <th className="py-2 pl-2 text-right font-semibold no-print">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {searchedBenchmarkRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-4 text-center text-slate-500 dark:text-slate-400">
                    Belum ada blok kebun terdaftar pada filter ini.
                  </td>
                </tr>
              ) : (
                displayedBenchmarkRows.map((row) => {
                  const cult = getCultivarById(row.block.cultivarId);
                  return (
                    <tr key={row.block.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-3">
                        <p className="font-bold text-slate-900 dark:text-white">{row.block.blockName}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {row.block.farmerName} · {row.block.villageName}
                        </p>
                      </td>
                      <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300">
                        {cult.name.split('(')[0].trim()} · {row.block.elevationMdpl} mdpl
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                        {formatNumber(row.yieldGreenBeanKgPerHa, 0)} kg
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                        {row.avgRedCherryPercent}%
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-[#1B4332] dark:text-emerald-300 whitespace-nowrap">
                        {formatIdr(row.netProfitIdr)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                        {row.activeOptCount}
                      </td>
                      <td className="py-2.5 pl-2 text-right no-print whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenBlock(row.block.id)}
                          className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Buka Blok
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {searchedBenchmarkRows.length > 8 && (
          <button
            type="button"
            onClick={() => setShowAllBenchmark((v) => !v)}
            className="w-full min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 no-print"
          >
            {showAllBenchmark ? 'Ringkas (8 Blok)' : `Tampilkan Semua (${searchedBenchmarkRows.length} Blok)`}
          </button>
        )}
      </section>

      {/* Pengumuman & Kasus OPT Kritis Lintas Desa */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#9B2226] dark:text-rose-400" aria-hidden="true" />
              Daftar Kasus OPT Terpantau Lintas Desa ({criticalOptLogs.length})
            </h2>
            <select
              aria-label="Filter prioritas kasus OPT"
              value={optSeverityFilter}
              onChange={(e) => {
                setOptSeverityFilter(e.target.value as 'all' | 'high' | 'other');
                setShowAllOptCases(false);
              }}
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs no-print"
            >
              <option value="all">Semua Keparahan</option>
              <option value="high">Prioritas Tinggi (≥75%)</option>
              <option value="other">Pemantauan Awal</option>
            </select>
          </div>

          <div className="relative no-print">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              aria-label="Cari kasus OPT, blok, atau desa"
              value={optSearch}
              onChange={(e) => {
                setOptSearch(e.target.value);
                setShowAllOptCases(false);
              }}
              placeholder="Cari jenis OPT, blok, atau nama desa..."
              className="w-full min-h-[34px] pl-8 pr-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
          </div>

          {criticalOptLogs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 py-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
              Tidak ada kasus OPT aktif pada filter ini.
            </p>
          ) : (
            <>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs max-h-[280px] overflow-y-auto pr-1">
                {displayedOptLogs.map((c) => (
                  <div key={c.id} className="py-2 flex items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white">
                        {c.targetName} — {c.blockName} ({c.villageName})
                      </p>
                      <p className="text-slate-600 dark:text-slate-300">
                        {c.date} · Skor Bukti {c.evidenceScore}% · {c.affectedTreesCount ?? 0} pohon · {c.actionTaken}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenBlock(c.blockId)}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 no-print"
                    >
                      Buka
                    </button>
                  </div>
                ))}
              </div>
              {criticalOptLogs.length > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllOptCases((v) => !v)}
                  className="w-full min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 no-print"
                >
                  {showAllOptCases ? 'Ringkas (6 Kasus)' : `Tampilkan Semua (${criticalOptLogs.length} Kasus)`}
                </button>
              )}
            </>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#1B4332] dark:text-emerald-400" aria-hidden="true" />
              Kelola Pengumuman Koperasi ({announcements.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs max-h-[290px] overflow-y-auto pr-1">
            {announcements.length === 0 ? (
              <p className="py-3 text-slate-500 dark:text-slate-400">Belum ada pengumuman koperasi diterbitkan.</p>
            ) : (
              announcements.map((a) => (
                <div key={a.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{a.title}</p>
                    <p className="text-slate-600 dark:text-slate-300">{a.body}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDeleteAnnouncement(a.id)}
                    aria-label={`Hapus pengumuman ${a.title}`}
                    className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 no-print shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {showAnnModal && (
        <div role="dialog" aria-modal="true" aria-labelledby="ann-modal-title" className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/55 p-2.5 sm:p-4 overflow-y-auto">
          <form onSubmit={handlePublishAnnouncement} className="w-full max-w-md my-auto max-h-[92dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xl">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <h3 id="ann-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                Buat Pengumuman Kelompok Tani
              </h3>
              <button
                type="button"
                onClick={() => setShowAnnModal(false)}
                aria-label="Tutup form pengumuman"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
              {annError && (
                <div role="alert" className="p-3 rounded-xl border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
                  {annError}
                </div>
              )}
              <div>
                <label htmlFor="ann-title" className="block text-xs font-semibold mb-1">Judul Pengumuman</label>
                <input id="ann-title" type="text" required minLength={3} maxLength={150} value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="ann-cat" className="block text-xs font-semibold mb-1">Kategori</label>
                  <select id="ann-cat" value={annCat} onChange={(e) => setAnnCat(e.target.value as CoopAnnouncement['category'])} className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                    <option value="jadwal">Jadwal</option>
                    <option value="penting">Penting</option>
                    <option value="info">Info</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ann-date" className="block text-xs font-semibold mb-1">Tanggal Kegiatan</label>
                  <input id="ann-date" type="date" value={annDate} onChange={(e) => setAnnDate(e.target.value)} className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
                </div>
              </div>
              <div>
                <label htmlFor="ann-loc" className="block text-xs font-semibold mb-1">Lokasi (Opsional)</label>
                <input id="ann-loc" type="text" maxLength={150} value={annLocation} onChange={(e) => setAnnLocation(e.target.value)} className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
              </div>
              <div>
                <label htmlFor="ann-body" className="block text-xs font-semibold mb-1">Isi Pengumuman</label>
                <textarea id="ann-body" rows={3} required minLength={3} maxLength={2000} value={annBody} onChange={(e) => setAnnBody(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
              </div>
            </div>
            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 shrink-0 bg-white dark:bg-slate-900">
              <button type="button" onClick={() => setShowAnnModal(false)} className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">
                Batal
              </button>
              <button type="submit" disabled={savingAnn} className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1B4332] text-white text-xs font-bold hover:bg-[#143326] disabled:opacity-60">
                {savingAnn ? 'Menerbitkan...' : 'Terbitkan Pengumuman'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
