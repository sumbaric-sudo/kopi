import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  BookOpen,
  Bug,
  ChevronDown,
  Coins,
  Download,
  FlaskConical,
  Home,
  LineChart,
  Lock,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sun,
  Upload,
  WifiOff,
} from 'lucide-react';
import { PWAInstallModalButton } from './components/PWAInstallModal';
import { ResearcherPasswordModal } from './components/ResearcherPasswordModal';
import {
  DEMO_ADMIN_UID,
  DEMO_ANNOUNCEMENTS,
  DEMO_BLOCKS,
  DEMO_CASHBOOK_ENTRIES,
  DEMO_COOP_SETTINGS,
  DEMO_DUES_RECORDS,
  DEMO_FERTILIZATION_LOGS,
  DEMO_FIELD_LOGS,
  DEMO_HARVEST_LOGS,
  DEMO_HOTSPOTS,
  DEMO_USERS,
  DEMO_USER_UID,
} from './data/demoSeedData';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  adminUpdateMemberStatus,
  deleteCloudAnnouncement,
  deleteCloudSubDoc,
  ensureCloudUserProfile,
  flushOfflineOutbox,
  loadCloudBlockDetails,
  loadCloudCoopBundle,
  readOfflineOutbox,
  saveCloudAnnouncement,
  saveCloudBlock,
  saveCloudDue,
  saveCloudSubDoc,
  updateOwnUserProfile,
} from './lib/coffeeStore';
import { auth, googleProvider } from './lib/firebase';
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
  HotspotTree,
  MainTabId,
  OfflineOutboxItem,
  UserProfile,
} from './types/coffee';
import { downloadTextFile } from './utils/formatters';
import { AuthGateView } from './views/AuthGateView';
import { BerandaView } from './views/BerandaView';
import { DokterKopiView } from './views/DokterKopiView';
import { KebunPupukView } from './views/KebunPupukView';
import { OnboardingBlockView } from './views/OnboardingBlockView';
import { PanenKasView } from './views/PanenKasView';
import { ResearcherDashboardView } from './views/ResearcherDashboardView';

const THEME_KEY = 'bpk_theme_v1';
const DEMO_STORAGE_KEY = 'bpk_demo_state_v1';

interface DemoSnapshot {
  persona: 'farmer_binaan' | 'researcher_admin';
  detailMode: DetailMode;
  activeBlockId: string;
  coopSettings: CoopSettings;
  members: UserProfile[];
  announcements: CoopAnnouncement[];
  dues: CoopDueRecord[];
  blocks: CoffeeBlock[];
  fertilizationsByBlock: Record<string, FertilizationLog[]>;
  harvestsByBlock: Record<string, HarvestLog[]>;
  cashbookByBlock: Record<string, CashbookEntry[]>;
  fieldLogsByBlock: Record<string, FieldLog[]>;
  hotspotsByBlock: Record<string, HotspotTree[]>;
}

function groupByBlock<T extends { blockId: string }>(items: T[]): Record<string, T[]> {
  const map: Record<string, T[]> = {};
  for (const item of items) {
    if (!map[item.blockId]) map[item.blockId] = [];
    map[item.blockId].push(item);
  }
  return map;
}

function buildInitialDemoSnapshot(persona: 'farmer_binaan' | 'researcher_admin' = 'farmer_binaan'): DemoSnapshot {
  return {
    persona,
    detailMode: 'profesional',
    activeBlockId: DEMO_BLOCKS[0].id,
    coopSettings: DEMO_COOP_SETTINGS,
    members: DEMO_USERS,
    announcements: DEMO_ANNOUNCEMENTS,
    dues: DEMO_DUES_RECORDS,
    blocks: DEMO_BLOCKS,
    fertilizationsByBlock: groupByBlock(DEMO_FERTILIZATION_LOGS),
    harvestsByBlock: groupByBlock(DEMO_HARVEST_LOGS),
    cashbookByBlock: groupByBlock(DEMO_CASHBOOK_ENTRIES),
    fieldLogsByBlock: groupByBlock(DEMO_FIELD_LOGS),
    hotspotsByBlock: groupByBlock(DEMO_HOTSPOTS),
  };
}

function readPersistedDemo(): DemoSnapshot | null {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DemoSnapshot;
    if (!parsed || !Array.isArray(parsed.blocks) || parsed.blocks.length === 0) return null;
    const demoBlockLookup = new Map(DEMO_BLOCKS.map((b) => [b.id, b]));
    parsed.blocks = parsed.blocks.map((blk) => {
      const seed = demoBlockLookup.get(blk.id);
      if (!seed) return blk;
      return {
        ...blk,
        ...(blk.bmkgAdm4Code ? {} : { bmkgAdm4Code: seed.bmkgAdm4Code, bmkgAdm4Label: seed.bmkgAdm4Label }),
      };
    });
    return parsed;
  } catch {
    return null;
  }
}

function formatUiError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
    if (parsed && typeof parsed.error === 'string') {
      const e = parsed.error.toLowerCase();
      if (e.includes('permission') || e.includes('insufficient')) {
        return 'Akses ditolak oleh aturan keamanan cloud. Pastikan akun Anda sudah disetujui dan isian sesuai batas validasi.';
      }
      if (e.includes('offline') || e.includes('network') || e.includes('unavailable')) {
        return 'Koneksi ke cloud sedang terganggu. Catatan tetap dapat disimpan saat sinyal kembali.';
      }
      return parsed.error;
    }
  } catch {
    // not JSON
  }
  return raw;
}

export default function App() {
  const isOnline = useOnlineStatus();

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
      ? 'dark'
      : 'light';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  // Session & Mode state
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [activePersona, setActivePersona] = useState<'farmer_binaan' | 'researcher_admin'>('farmer_binaan');
  const [detailMode, setDetailMode] = useState<DetailMode>('profesional');
  const [activeTab, setActiveTab] = useState<MainTabId>('beranda');

  const pendingRegRef = useRef<{ fullName?: string; villageName?: string; farmerGroup?: string }>({});

  // Data state
  const [coopSettings, setCoopSettings] = useState<CoopSettings>(DEMO_COOP_SETTINGS);
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [announcements, setAnnouncements] = useState<CoopAnnouncement[]>([]);
  const [dues, setDues] = useState<CoopDueRecord[]>([]);
  const [blocks, setBlocks] = useState<CoffeeBlock[]>([]);
  const [activeBlockId, setActiveBlockId] = useState<string>('');
  const [fertilizationsByBlock, setFertilizationsByBlock] = useState<Record<string, FertilizationLog[]>>({});
  const [harvestsByBlock, setHarvestsByBlock] = useState<Record<string, HarvestLog[]>>({});
  const [cashbookByBlock, setCashbookByBlock] = useState<Record<string, CashbookEntry[]>>({});
  const [fieldLogsByBlock, setFieldLogsByBlock] = useState<Record<string, FieldLog[]>>({});
  const [hotspotsByBlock, setHotspotsByBlock] = useState<Record<string, HotspotTree[]>>({});

  // UI & Utility state
  const [outbox, setOutbox] = useState<OfflineOutboxItem[]>(() => readOfflineOutbox());
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [blockModalMode, setBlockModalMode] = useState<'create' | 'edit' | null>(null);
  const [openQuickHarvestSignal, setOpenQuickHarvestSignal] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoImgError, setLogoImgError] = useState(false);
  const [researcherToken, setResearcherToken] = useState<string | null>(null);
  const [researcherGateAction, setResearcherGateAction] = useState<'auth_demo' | 'switch_persona' | null>(null);
  const researcherTokenRef = useRef<string | null>(null);
  const isDemoModeRef = useRef(false);
  researcherTokenRef.current = researcherToken;
  isDemoModeRef.current = isDemoMode;
  const menuRef = useRef<HTMLDivElement | null>(null);

  const showNotice = useCallback((msg: string) => {
    setErrorNotice(null);
    setSyncNotice(msg);
    setTimeout(() => setSyncNotice((prev) => (prev === msg ? null : prev)), 4000);
  }, []);

  const showErrorNotice = useCallback((msg: string) => {
    setErrorNotice(msg);
    setTimeout(() => setErrorNotice((prev) => (prev === msg ? null : prev)), 6000);
  }, []);

  // Close account dropdown on outside click and block modal on Escape
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setBlockModalMode(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Persist demo snapshot whenever data changes in demo mode
  useEffect(() => {
    if (!isDemoMode || blocks.length === 0) return;
    const snap: DemoSnapshot = {
      persona: 'farmer_binaan',
      detailMode,
      activeBlockId,
      coopSettings,
      members,
      announcements,
      dues,
      blocks,
      fertilizationsByBlock,
      harvestsByBlock,
      cashbookByBlock,
      fieldLogsByBlock,
      hotspotsByBlock,
    };
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(snap));
    } catch {
      // ignore
    }
  }, [
    isDemoMode,
    activePersona,
    detailMode,
    activeBlockId,
    coopSettings,
    members,
    announcements,
    dues,
    blocks,
    fertilizationsByBlock,
    harvestsByBlock,
    cashbookByBlock,
    fieldLogsByBlock,
    hotspotsByBlock,
  ]);

  const enterDemoMode = useCallback(
    (
      persona: 'farmer_binaan' | 'researcher_admin' = 'farmer_binaan',
      useStored = true,
      verifiedToken?: string | null
    ) => {
      const hasToken = Boolean(verifiedToken ?? researcherTokenRef.current);
      const effectivePersona: 'farmer_binaan' | 'researcher_admin' =
        persona === 'researcher_admin' && hasToken ? 'researcher_admin' : 'farmer_binaan';
      const stored = useStored ? readPersistedDemo() : null;
      const snap = stored || buildInitialDemoSnapshot(effectivePersona);
      const demoUser =
        snap.members.find((m) =>
          effectivePersona === 'researcher_admin' ? m.uid === DEMO_ADMIN_UID : m.uid === DEMO_USER_UID
        ) || snap.members[0];

      isDemoModeRef.current = true;
      setIsDemoMode(true);
      setUserProfile(demoUser);
      setActivePersona(effectivePersona);
      setDetailMode(snap.detailMode || 'profesional');
      setCoopSettings(snap.coopSettings);
      setMembers(snap.members);
      setAnnouncements(snap.announcements);
      setDues(snap.dues);
      setBlocks(snap.blocks);
      setActiveBlockId(snap.activeBlockId || snap.blocks[0]?.id || '');
      setFertilizationsByBlock(snap.fertilizationsByBlock);
      setHarvestsByBlock(snap.harvestsByBlock);
      setCashbookByBlock(snap.cashbookByBlock);
      setFieldLogsByBlock(snap.fieldLogsByBlock);
      setHotspotsByBlock(snap.hotspotsByBlock);
      setActiveTab(effectivePersona === 'researcher_admin' ? 'peneliti' : 'beranda');
      setWorkspaceError(null);
      setErrorNotice(null);
      setAuthReady(true);
      setAuthError(null);
    },
    []
  );

  // Load cloud workspace for an approved Firebase user
  const hydrateCloudWorkspace = useCallback(async (profile: UserProfile) => {
    const isAdmin = profile.role === 'researcher_admin';
    const bundle = await loadCloudCoopBundle(profile.uid, isAdmin);
    setCoopSettings(bundle.settings);
    setAnnouncements(bundle.announcements);
    setDues(bundle.dues);
    setMembers(isAdmin ? bundle.members : [profile]);
    setBlocks(bundle.blocks);

    if (bundle.blocks.length > 0) {
      const targetBlocks = isAdmin ? bundle.blocks : [bundle.blocks[0]];
      const detailEntries = await Promise.all(
        targetBlocks.map(async (b) => ({
          blockId: b.id,
          details: await loadCloudBlockDetails(b.id),
        }))
      );
      const fertMap: Record<string, FertilizationLog[]> = {};
      const harvMap: Record<string, HarvestLog[]> = {};
      const cashMap: Record<string, CashbookEntry[]> = {};
      const flogMap: Record<string, FieldLog[]> = {};
      const hsMap: Record<string, HotspotTree[]> = {};
      for (const entry of detailEntries) {
        fertMap[entry.blockId] = entry.details.fertilizations;
        harvMap[entry.blockId] = entry.details.harvests;
        cashMap[entry.blockId] = entry.details.cashbook;
        flogMap[entry.blockId] = entry.details.fieldLogs;
        hsMap[entry.blockId] = entry.details.hotspots;
      }
      setFertilizationsByBlock(fertMap);
      setHarvestsByBlock(harvMap);
      setCashbookByBlock(cashMap);
      setFieldLogsByBlock(flogMap);
      setHotspotsByBlock(hsMap);
      setActiveBlockId((prev) =>
        prev && bundle.blocks.some((b) => b.id === prev) ? prev : bundle.blocks[0].id
      );
    }
  }, []);

  // Load details when switching active block in cloud mode
  useEffect(() => {
    if (isDemoMode || !activeBlockId || !userProfile || userProfile.approvalStatus !== 'approved') return;
    if (harvestsByBlock[activeBlockId]) return;
    let cancelled = false;
    void loadCloudBlockDetails(activeBlockId)
      .then((details) => {
        if (cancelled) return;
        setFertilizationsByBlock((prev) => ({ ...prev, [activeBlockId]: details.fertilizations }));
        setHarvestsByBlock((prev) => ({ ...prev, [activeBlockId]: details.harvests }));
        setCashbookByBlock((prev) => ({ ...prev, [activeBlockId]: details.cashbook }));
        setFieldLogsByBlock((prev) => ({ ...prev, [activeBlockId]: details.fieldLogs }));
        setHotspotsByBlock((prev) => ({ ...prev, [activeBlockId]: details.hotspots }));
      })
      .catch((err) => {
        if (!cancelled) {
          showErrorNotice(formatUiError(err, 'Gagal memuat detail blok kebun.'));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeBlockId, harvestsByBlock, isDemoMode, showErrorNotice, userProfile]);

  const loadAuthenticatedSession = useCallback(
    async (firebaseUser: NonNullable<typeof auth.currentUser>) => {
      if (!firebaseUser.emailVerified) {
        setAuthError(
          'Email akun Google belum terverifikasi. Gunakan akun Google dengan email terverifikasi untuk masuk.'
        );
        setUserProfile(null);
        return;
      }
      const profile = await ensureCloudUserProfile(firebaseUser, pendingRegRef.current);
      setUserProfile(profile);
      setActivePersona('farmer_binaan');
      setDetailMode(profile.detailMode || 'sederhana');
      setActiveTab('beranda');
      if (profile.approvalStatus === 'approved') {
        try {
          setWorkspaceError(null);
          await hydrateCloudWorkspace(profile);
          if (profile.role === 'researcher_admin') {
            setResearcherGateAction('switch_persona');
          }
        } catch (wsErr) {
          setWorkspaceError(
            formatUiError(wsErr, 'Gagal memuat data kebun dari cloud. Periksa koneksi internet Anda.')
          );
        }
      }
    },
    [hydrateCloudWorkspace]
  );

  // Initial URL check (?autostart=1) & Firebase Auth subscription
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' || params.get('demo') === '1') {
      enterDemoMode('farmer_binaan', true);
      if (params.get('persona') === 'peneliti') {
        setResearcherGateAction('switch_persona');
      }
      return;
    }

    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        if (isDemoModeRef.current) return;
        setUserProfile(null);
        setBlocks([]);
        setWorkspaceError(null);
        setAuthReady(true);
        return;
      }
      setAuthLoading(true);
      setAuthError(null);
      try {
        await loadAuthenticatedSession(firebaseUser);
      } catch (err) {
        setAuthError(formatUiError(err, 'Gagal memuat profil pengguna.'));
      } finally {
        setAuthLoading(false);
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, [enterDemoMode, loadAuthenticatedSession]);

  // Auto-flush offline outbox when connection restores
  const handleFlushOutbox = useCallback(async () => {
    if (isDemoMode) return;
    try {
      const res = await flushOfflineOutbox();
      setOutbox(res.remaining);
      if (res.flushed > 0) {
        showNotice(`${res.flushed} catatan kebun offline berhasil disinkronkan ke cloud.`);
      } else if (res.remaining.length > 0 && navigator.onLine) {
        showErrorNotice(`${res.remaining.length} catatan antrean belum tersinkronisasi; coba lagi beberapa saat.`);
      }
    } catch (err) {
      showErrorNotice(formatUiError(err, 'Gagal menyinkronkan antrean offline.'));
    }
  }, [isDemoMode, showErrorNotice, showNotice]);

  useEffect(() => {
    if (isOnline && !isDemoMode && outbox.length > 0 && userProfile?.approvalStatus === 'approved') {
      void handleFlushOutbox();
    }
  }, [isOnline, isDemoMode, outbox.length, userProfile?.approvalStatus, handleFlushOutbox]);

  // Auth handlers
  const mapFirebaseAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    const rawMsg = err instanceof Error ? err.message : '';
    if (code === 'auth/popup-blocked' || rawMsg.includes('popup-blocked')) {
      return 'Jendela login Google diblokir oleh browser. Izinkan popup untuk situs ini atau buka aplikasi di tab baru, atau gunakan Mode Pratinjau.';
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return 'Login Google dibatalkan sebelum selesai. Silakan klik kembali tombol Daftar / Masuk dengan Google.';
    }
    if (code === 'auth/unauthorized-domain' || rawMsg.includes('unauthorized-domain')) {
      return 'Domain pratinjau ini belum terdaftar di Firebase Authorized Domains. Gunakan Mode Pratinjau di bawah atau tambahkan domain ini di Firebase Console.';
    }
    if (code === 'auth/network-request-failed') {
      return 'Koneksi jaringan terputus saat menghubungi layanan login Google. Periksa internet Anda atau gunakan Mode Pratinjau.';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Metode login Google belum diaktifkan pada proyek Firebase Authentication.';
    }
    return rawMsg || 'Gagal masuk dengan Google.';
  };

  const handleGoogleLogin = async (identity: { fullName: string; villageName: string; farmerGroup: string }) => {
    pendingRegRef.current = identity;
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      setAuthLoading(false);
    }
  };

  const handleRefreshApproval = async () => {
    if (!auth.currentUser) return;
    setAuthLoading(true);
    setAuthError(null);
    try {
      await loadAuthenticatedSession(auth.currentUser);
    } catch (err) {
      setAuthError(formatUiError(err, 'Gagal memeriksa status akun.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    setMenuOpen(false);
    setWorkspaceError(null);
    setErrorNotice(null);
    researcherTokenRef.current = null;
    isDemoModeRef.current = false;
    setResearcherToken(null);
    setResearcherGateAction(null);
    setActivePersona('farmer_binaan');
    setActiveTab('beranda');
    if (isDemoMode) {
      setIsDemoMode(false);
      setUserProfile(null);
      setBlocks([]);
      return;
    }
    await signOut(auth);
  };

  // Block & Data Mutations
  const activeBlock = useMemo(
    () => blocks.find((b) => b.id === activeBlockId) || blocks[0] || null,
    [blocks, activeBlockId]
  );

  const handleSaveBlock = async (block: CoffeeBlock, isNew: boolean) => {
    try {
      if (!isDemoMode) {
        await saveCloudBlock(block, isNew);
        setOutbox(readOfflineOutbox());
      }
      setBlocks((prev) => (isNew ? [...prev, block] : prev.map((b) => (b.id === block.id ? block : b))));
      if (isNew) {
        setActiveBlockId(block.id);
        setFertilizationsByBlock((prev) => ({ ...prev, [block.id]: prev[block.id] || [] }));
        setHarvestsByBlock((prev) => ({ ...prev, [block.id]: prev[block.id] || [] }));
        setCashbookByBlock((prev) => ({ ...prev, [block.id]: prev[block.id] || [] }));
        setFieldLogsByBlock((prev) => ({ ...prev, [block.id]: prev[block.id] || [] }));
        setHotspotsByBlock((prev) => ({ ...prev, [block.id]: prev[block.id] || [] }));
      }
      setBlockModalMode(null);
      showNotice(isNew ? `Blok ${block.blockName} berhasil didaftarkan.` : `Profil ${block.blockName} diperbarui.`);
    } catch (err) {
      const msg = formatUiError(err, 'Gagal menyimpan profil blok.');
      showErrorNotice(msg);
      throw new Error(msg);
    }
  };

  const handleSaveFertilization = async (log: FertilizationLog, isNew: boolean) => {
    try {
      if (!isDemoMode) {
        await saveCloudSubDoc(log.blockId, 'fertilization_logs', log.id, { ...log }, `Pemupukan ${log.fertilizerType}`, isNew);
        setOutbox(readOfflineOutbox());
      }
      setFertilizationsByBlock((prev) => {
        const list = prev[log.blockId] || [];
        const next = isNew ? [log, ...list] : list.map((x) => (x.id === log.id ? log : x));
        return { ...prev, [log.blockId]: next };
      });
      const linkedCashId = `cash_fert_${log.id}`;
      const existingLinked = (cashbookByBlock[log.blockId] || []).find((c) => c.id === linkedCashId);
      if (log.totalCostIdr > 0) {
        const expenseEntry: CashbookEntry = {
          id: linkedCashId,
          ownerUid: log.ownerUid,
          blockId: log.blockId,
          date: log.date,
          type: 'expense',
          category: 'Pemupukan & Amelioran',
          description: `${log.fertilizerType} ${log.totalKg} kg (${log.sacks50kg ?? (log.totalKg / 50).toFixed(1)} sak)`,
          amountIdr: log.totalCostIdr,
        };
        await handleSaveCashbook(expenseEntry, !existingLinked);
      } else if (existingLinked) {
        await handleDeleteCashbookById(log.blockId, linkedCashId);
      }
      showNotice(`Pemupukan ${log.fertilizerType} (${log.totalKg} kg) ${isNew ? 'tercatat' : 'diperbarui'}.`);
    } catch (err) {
      const msg = formatUiError(err, 'Gagal menyimpan catatan pemupukan.');
      showErrorNotice(msg);
      throw new Error(msg);
    }
  };

  const handleDeleteCashbookById = async (blockId: string, entryId: string) => {
    if (!isDemoMode) {
      await deleteCloudSubDoc(blockId, 'cashbook_entries', entryId, 'Hapus transaksi kas');
      setOutbox(readOfflineOutbox());
    }
    setCashbookByBlock((prev) => ({
      ...prev,
      [blockId]: (prev[blockId] || []).filter((x) => x.id !== entryId),
    }));
  };

  const handleDeleteFertilization = async (logId: string) => {
    if (!activeBlock) return;
    try {
      const linkedCashId = `cash_fert_${logId}`;
      const hasLinkedCash = (cashbookByBlock[activeBlock.id] || []).some((c) => c.id === linkedCashId);
      if (!isDemoMode) {
        await deleteCloudSubDoc(activeBlock.id, 'fertilization_logs', logId, 'Hapus catatan pupuk');
        if (hasLinkedCash) {
          await deleteCloudSubDoc(activeBlock.id, 'cashbook_entries', linkedCashId, 'Hapus kas pemupukan');
        }
        setOutbox(readOfflineOutbox());
      }
      setFertilizationsByBlock((prev) => ({
        ...prev,
        [activeBlock.id]: (prev[activeBlock.id] || []).filter((x) => x.id !== logId),
      }));
      if (hasLinkedCash) {
        setCashbookByBlock((prev) => ({
          ...prev,
          [activeBlock.id]: (prev[activeBlock.id] || []).filter((x) => x.id !== linkedCashId),
        }));
      }
      showNotice('Catatan pemupukan dihapus.');
    } catch (err) {
      showErrorNotice(formatUiError(err, 'Gagal menghapus catatan pemupukan.'));
    }
  };

  const handleSaveCashbook = async (entry: CashbookEntry, isNew: boolean) => {
    try {
      if (!isDemoMode) {
        await saveCloudSubDoc(entry.blockId, 'cashbook_entries', entry.id, { ...entry }, `Kas ${entry.description}`, isNew);
        setOutbox(readOfflineOutbox());
      }
      setCashbookByBlock((prev) => {
        const list = prev[entry.blockId] || [];
        const next = isNew ? [entry, ...list] : list.map((x) => (x.id === entry.id ? entry : x));
        return { ...prev, [entry.blockId]: next };
      });
    } catch (err) {
      const msg = formatUiError(err, 'Gagal menyimpan transaksi buku kas.');
      showErrorNotice(msg);
      throw new Error(msg);
    }
  };

  const handleDeleteCashbook = async (entryId: string) => {
    if (!activeBlock) return;
    try {
      await handleDeleteCashbookById(activeBlock.id, entryId);
      showNotice('Transaksi buku kas dihapus.');
    } catch (err) {
      showErrorNotice(formatUiError(err, 'Gagal menghapus transaksi buku kas.'));
    }
  };

  const handleSaveHarvest = async (
    harvest: HarvestLog,
    linkedCashbook: CashbookEntry | null,
    isNew: boolean
  ) => {
    try {
      if (!isDemoMode) {
        await saveCloudSubDoc(harvest.blockId, 'harvest_logs', harvest.id, { ...harvest }, `Panen ${harvest.cherryKg} kg`, isNew);
        if (linkedCashbook) {
          const exists = (cashbookByBlock[harvest.blockId] || []).some((c) => c.id === linkedCashbook.id);
          await saveCloudSubDoc(
            harvest.blockId,
            'cashbook_entries',
            linkedCashbook.id,
            { ...linkedCashbook },
            `Pendapatan panen ${harvest.greenBeanKg} kg GB`,
            !exists
          );
        }
        setOutbox(readOfflineOutbox());
      }
      setHarvestsByBlock((prev) => {
        const list = prev[harvest.blockId] || [];
        const next = isNew ? [harvest, ...list] : list.map((x) => (x.id === harvest.id ? harvest : x));
        return { ...prev, [harvest.blockId]: next };
      });
      if (linkedCashbook) {
        setCashbookByBlock((prev) => {
          const list = prev[harvest.blockId] || [];
          const exists = list.some((c) => c.id === linkedCashbook.id);
          const next = exists ? list.map((c) => (c.id === linkedCashbook.id ? linkedCashbook : c)) : [linkedCashbook, ...list];
          return { ...prev, [harvest.blockId]: next };
        });
      }
      showNotice(`Panen ${harvest.cherryKg} kg cherry → ${harvest.greenBeanKg} kg Green Bean tercatat.`);
    } catch (err) {
      const msg = formatUiError(err, 'Gagal menyimpan catatan panen.');
      showErrorNotice(msg);
      throw new Error(msg);
    }
  };

  const handleDeleteHarvest = async (harvestId: string) => {
    if (!activeBlock) return;
    try {
      const linked = (cashbookByBlock[activeBlock.id] || []).find((c) => c.linkedHarvestId === harvestId);
      if (!isDemoMode) {
        await deleteCloudSubDoc(activeBlock.id, 'harvest_logs', harvestId, 'Hapus catatan panen');
        if (linked) {
          await deleteCloudSubDoc(activeBlock.id, 'cashbook_entries', linked.id, 'Hapus kas panen');
        }
        setOutbox(readOfflineOutbox());
      }
      setHarvestsByBlock((prev) => ({
        ...prev,
        [activeBlock.id]: (prev[activeBlock.id] || []).filter((x) => x.id !== harvestId),
      }));
      if (linked) {
        setCashbookByBlock((prev) => ({
          ...prev,
          [activeBlock.id]: (prev[activeBlock.id] || []).filter((x) => x.id !== linked.id),
        }));
      }
      showNotice('Catatan panen dihapus.');
    } catch (err) {
      showErrorNotice(formatUiError(err, 'Gagal menghapus catatan panen.'));
    }
  };

  const handleSaveFieldLog = async (log: FieldLog, isNew: boolean) => {
    try {
      if (!isDemoMode) {
        await saveCloudSubDoc(log.blockId, 'field_logs', log.id, { ...log }, `Field Log ${log.targetName}`, isNew);
        setOutbox(readOfflineOutbox());
      }
      setFieldLogsByBlock((prev) => {
        const list = prev[log.blockId] || [];
        const next = isNew ? [log, ...list] : list.map((x) => (x.id === log.id ? log : x));
        return { ...prev, [log.blockId]: next };
      });
    } catch (err) {
      const msg = formatUiError(err, 'Gagal menyimpan laporan Field Log.');
      showErrorNotice(msg);
      throw new Error(msg);
    }
  };

  const handleSaveHotspot = async (tree: HotspotTree, isNew: boolean) => {
    try {
      if (!isDemoMode) {
        await saveCloudSubDoc(tree.blockId, 'hotspot_trees', tree.id, { ...tree }, `Hotspot B${tree.rowIndex}P${tree.treeIndex}`, isNew);
        setOutbox(readOfflineOutbox());
      }
      setHotspotsByBlock((prev) => {
        const list = prev[tree.blockId] || [];
        const next = isNew ? [...list, tree] : list.map((x) => (x.id === tree.id ? tree : x));
        return { ...prev, [tree.blockId]: next };
      });
    } catch (err) {
      const msg = formatUiError(err, 'Gagal memperbarui titik hotspot pohon.');
      showErrorNotice(msg);
      throw new Error(msg);
    }
  };

  const handleDeleteHotspot = async (treeId: string) => {
    if (!activeBlock) return;
    try {
      if (!isDemoMode) {
        await deleteCloudSubDoc(activeBlock.id, 'hotspot_trees', treeId, 'Hapus titik hotspot');
        setOutbox(readOfflineOutbox());
      }
      setHotspotsByBlock((prev) => ({
        ...prev,
        [activeBlock.id]: (prev[activeBlock.id] || []).filter((x) => x.id !== treeId),
      }));
      showNotice('Penanda titik hotspot pohon dihapus.');
    } catch (err) {
      showErrorNotice(formatUiError(err, 'Gagal menghapus titik hotspot.'));
    }
  };

  // Cooperative Admin mutations
  const handleApproveMember = async (uid: string, status: UserProfile['approvalStatus']) => {
    try {
      if (!isDemoMode) {
        await adminUpdateMemberStatus(uid, status);
      }
      setMembers((prev) => prev.map((m) => (m.uid === uid ? { ...m, approvalStatus: status } : m)));
      const statusText =
        status === 'approved' ? 'Aktif' : status === 'suspended' ? 'Dibekukan' : status === 'rejected' ? 'Ditolak' : 'Menunggu';
      showNotice(`Status anggota diperbarui menjadi ${statusText}.`);
    } catch (err) {
      showErrorNotice(formatUiError(err, 'Gagal memperbarui status anggota.'));
    }
  };

  const handleToggleDueCell = async (memberUid: string, year: number, month: number, nextPaid: boolean) => {
    const dueId = `due-${memberUid}-${year}-${month}`;
    const existing = dues.find((d) => d.memberUid === memberUid && d.year === year && d.month === month);
    const updated: CoopDueRecord = {
      id: existing?.id || dueId,
      memberUid,
      year,
      month,
      status: nextPaid ? 'paid' : 'unpaid',
      amountIdr: coopSettings.defaultMonthlyAmountIdr,
      ...(nextPaid ? { paidAt: new Date().toISOString().slice(0, 10) } : {}),
    };
    try {
      if (!isDemoMode && userProfile) {
        await saveCloudDue(updated, userProfile.uid);
      }
      setDues((prev) => {
        const has = prev.some((d) => d.memberUid === memberUid && d.year === year && d.month === month);
        return has
          ? prev.map((d) => (d.memberUid === memberUid && d.year === year && d.month === month ? updated : d))
          : [...prev, updated];
      });
    } catch (err) {
      showErrorNotice(formatUiError(err, 'Gagal memperbarui status iuran kas.'));
    }
  };

  const handleSaveAnnouncement = async (ann: CoopAnnouncement, isNew: boolean) => {
    try {
      if (!isDemoMode) {
        await saveCloudAnnouncement(ann, isNew);
      }
      setAnnouncements((prev) => (isNew ? [ann, ...prev] : prev.map((a) => (a.id === ann.id ? ann : a))));
      showNotice('Pengumuman koperasi berhasil diterbitkan.');
    } catch (err) {
      const msg = formatUiError(err, 'Gagal menerbitkan pengumuman.');
      showErrorNotice(msg);
      throw new Error(msg);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    try {
      if (!isDemoMode) {
        await deleteCloudAnnouncement(id);
      }
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
      showNotice('Pengumuman dihapus.');
    } catch (err) {
      showErrorNotice(formatUiError(err, 'Gagal menghapus pengumuman.'));
    }
  };

  const handleDetailModeToggle = async () => {
    const next: DetailMode = detailMode === 'sederhana' ? 'profesional' : 'sederhana';
    setDetailMode(next);
    if (!isDemoMode && userProfile) {
      try {
        await updateOwnUserProfile(userProfile.uid, { detailMode: next });
      } catch (err) {
        showErrorNotice(formatUiError(err, 'Gagal menyimpan preferensi tampilan.'));
      }
    }
  };

  const handleSwitchPersona = (persona: 'farmer_binaan' | 'researcher_admin') => {
    setMenuOpen(false);
    if (persona === 'researcher_admin') {
      if (!researcherToken) {
        setResearcherGateAction('switch_persona');
        return;
      }
      setActivePersona('researcher_admin');
      setActiveTab('peneliti');
      return;
    }
    setActivePersona('farmer_binaan');
    if (activeTab === 'peneliti') {
      setActiveTab('beranda');
    }
  };

  const handleLockResearcherMode = () => {
    researcherTokenRef.current = null;
    setResearcherToken(null);
    setActivePersona('farmer_binaan');
    if (activeTab === 'peneliti') {
      setActiveTab('beranda');
    }
    setMenuOpen(false);
    showNotice('Mode Peneliti dikunci kembali.');
  };

  const handleResearcherUnlocked = (token: string) => {
    const action = researcherGateAction;
    researcherTokenRef.current = token;
    setResearcherToken(token);
    setResearcherGateAction(null);
    if (action === 'auth_demo') {
      enterDemoMode('researcher_admin', true, token);
      return;
    }
    setActivePersona('researcher_admin');
    setActiveTab('peneliti');
    showNotice('Akses Mode Peneliti berhasil dibuka.');
  };

  const handleExportBackupJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'Buku Pakar Kopi',
      blocks,
      fertilizationsByBlock,
      harvestsByBlock,
      cashbookByBlock,
      fieldLogsByBlock,
      hotspotsByBlock,
    };
    downloadTextFile(
      `cadangan_buku_pakar_kopi_${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    setMenuOpen(false);
    showNotice('Cadangan data kebun (.json) berhasil diunduh.');
  };

  const handleRestoreBackupJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.blocks) || parsed.blocks.length === 0) {
        showErrorNotice('File cadangan JSON tidak memiliki daftar blok kebun yang valid.');
        return;
      }
      const validBlocks = (parsed.blocks as CoffeeBlock[]).filter(
        (b) => b && typeof b.id === 'string' && typeof b.blockName === 'string'
      );
      if (validBlocks.length === 0) {
        showErrorNotice('Struktur blok kebun dalam file cadangan tidak valid.');
        return;
      }
      setBlocks(validBlocks);
      setActiveBlockId(validBlocks[0].id);
      if (parsed.fertilizationsByBlock && typeof parsed.fertilizationsByBlock === 'object') {
        setFertilizationsByBlock(parsed.fertilizationsByBlock);
      }
      if (parsed.harvestsByBlock && typeof parsed.harvestsByBlock === 'object') {
        setHarvestsByBlock(parsed.harvestsByBlock);
      }
      if (parsed.cashbookByBlock && typeof parsed.cashbookByBlock === 'object') {
        setCashbookByBlock(parsed.cashbookByBlock);
      }
      if (parsed.fieldLogsByBlock && typeof parsed.fieldLogsByBlock === 'object') {
        setFieldLogsByBlock(parsed.fieldLogsByBlock);
      }
      if (parsed.hotspotsByBlock && typeof parsed.hotspotsByBlock === 'object') {
        setHotspotsByBlock(parsed.hotspotsByBlock);
      }
      showNotice(
        isDemoMode
          ? `Cadangan ${validBlocks.length} blok kebun berhasil dipulihkan.`
          : `Cadangan ${validBlocks.length} blok kebun dimuat ke sesi pratinjau lokal.`
      );
    } catch {
      showErrorNotice('File cadangan JSON tidak valid atau rusak.');
    } finally {
      inputEl.value = '';
      setMenuOpen(false);
    }
  };

  // Loading gate
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAFAF7] dark:bg-[#0B1117] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl border border-[#E6DDD0] dark:border-slate-700 bg-[#F4EDE3] overflow-hidden flex items-center justify-center shadow-xs">
            <img
              src="/assets/aistudio/Gemini_Generated_Image_5b15f622cdad4e6b_f878fee8.jpeg"
              alt="Buku Pakar Kopi"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="space-y-1">
            <p className="text-base font-bold text-[#1B4332] dark:text-emerald-300">Buku Pakar Kopi</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Menyiapkan data kebun &amp; sesi pengguna...</p>
          </div>
        </div>
      </div>
    );
  }

  // Gate 1: Google Auth / Pending Approval
  if (!userProfile || userProfile.approvalStatus !== 'approved') {
    return (
      <>
        <AuthGateView
          theme={theme}
          onToggleTheme={toggleTheme}
          authLoading={authLoading}
          authError={authError}
          pendingProfile={userProfile}
          onGoogleLogin={handleGoogleLogin}
          onRefreshApproval={handleRefreshApproval}
          onSignOut={handleSignOut}
          onEnterDemoMode={(role) => {
            if (role === 'researcher_admin' && !researcherToken) {
              setResearcherGateAction('auth_demo');
              return;
            }
            enterDemoMode(role || 'farmer_binaan', true);
          }}
        />
        <ResearcherPasswordModal
          open={researcherGateAction !== null}
          onClose={() => setResearcherGateAction(null)}
          onUnlocked={handleResearcherUnlocked}
        />
      </>
    );
  }

  // Workspace Load Error Gate (prevents trapping existing approved users on onboarding)
  if (workspaceError) {
    return (
      <div className="min-h-screen bg-[#FAFAF7] dark:bg-[#0B1117] text-[#0F172A] dark:text-[#F1F5F9] flex items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Gagal Memuat Data Kebun Cloud</h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Koneksi atau izin akses ke basis data koperasi terganggu saat memuat blok kebun Anda. Coba muat ulang atau masuk ke Mode Pratinjau.
          </p>
          <p className="text-xs font-mono bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 p-3 rounded-xl break-words">
            {workspaceError}
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => void handleRefreshApproval()}
              disabled={authLoading}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B4332] text-white text-xs font-bold hover:bg-[#143326] disabled:opacity-60"
            >
              {authLoading ? 'Memuat...' : 'Coba Muat Ulang'}
            </button>
            <button
              type="button"
              onClick={() => enterDemoMode('farmer_binaan', true)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Mode Pratinjau
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              Keluar Akun
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Gate 2: Onboarding Block Registration for farmers without any block yet
  if ((blocks.length === 0 || !activeBlock) && userProfile.role !== 'researcher_admin') {
    return (
      <OnboardingBlockView
        ownerUid={userProfile.uid}
        defaultFarmerName={userProfile.fullName || userProfile.displayName}
        defaultVillage={userProfile.villageName || ''}
        defaultFarmerGroup={userProfile.farmerGroup || ''}
        userEmail={userProfile.email}
        onSignOut={handleSignOut}
        onEnterDemoMode={() => enterDemoMode('farmer_binaan', true)}
        onSaveBlock={handleSaveBlock}
      />
    );
  }

  const canSwitchToResearcher = isDemoMode || userProfile.role === 'researcher_admin';
  const showResearcherTab = canSwitchToResearcher && activePersona === 'researcher_admin' && Boolean(researcherToken);

  const navTabs: { id: MainTabId; label: string; mobileLabel: string; icon: React.ReactNode }[] = [
    ...(showResearcherTab
      ? [{ id: 'peneliti' as const, label: 'Monitoring Riset', mobileLabel: 'Riset', icon: <LineChart className="w-4 h-4" aria-hidden="true" /> }]
      : []),
    { id: 'beranda', label: 'Beranda', mobileLabel: 'Beranda', icon: <Home className="w-4 h-4" aria-hidden="true" /> },
    { id: 'kebun', label: 'Kebun & Pupuk', mobileLabel: 'Kebun', icon: <FlaskConical className="w-4 h-4" aria-hidden="true" /> },
    { id: 'dokter', label: 'Dokter Kopi', mobileLabel: 'Dokter', icon: <Bug className="w-4 h-4" aria-hidden="true" /> },
    { id: 'panen', label: 'Panen & Kas', mobileLabel: 'Panen', icon: <Coins className="w-4 h-4" aria-hidden="true" /> },
  ];

  const activeFert = activeBlock ? fertilizationsByBlock[activeBlock.id] || [] : [];
  const activeHarv = activeBlock ? harvestsByBlock[activeBlock.id] || [] : [];
  const activeCash = activeBlock ? cashbookByBlock[activeBlock.id] || [] : [];
  const activeFlog = activeBlock ? fieldLogsByBlock[activeBlock.id] || [] : [];
  const activeHotspots = activeBlock ? hotspotsByBlock[activeBlock.id] || [] : [];

  return (
    <div className="min-h-screen bg-[#FAFAF7] dark:bg-[#0B1117] text-[#0F172A] dark:text-[#F1F5F9] pb-20 md:pb-8 transition-colors">
      {/* Top Bar: 3-Zone Header Contract */}
      <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs no-print">
        <div className="max-w-7xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-3">
          {/* Zone 1: Brand + Active Block Selector */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setActiveTab('beranda')}
              className="flex items-center gap-2 shrink-0 text-left"
            >
              <span className="w-9 h-9 rounded-xl overflow-hidden border border-[#E6DDD0] dark:border-slate-700 bg-[#F4EDE3] flex items-center justify-center shrink-0">
                {!logoImgError ? (
                  <img
                    src="/assets/aistudio/Gemini_Generated_Image_5b15f622cdad4e6b_f878fee8.jpeg"
                    alt="Buku Pakar Kopi"
                    onError={() => setLogoImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <BookOpen className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
                )}
              </span>
              <span className="font-extrabold text-sm sm:text-base tracking-tight text-[#1B4332] dark:text-emerald-300 whitespace-nowrap">
                Buku Pakar Kopi
              </span>
            </button>

            {blocks.length > 0 && activeBlock && (
              <>
                <label htmlFor="active-block-select" className="sr-only">Pilih Blok Kebun Aktif</label>
                <select
                  id="active-block-select"
                  value={activeBlock.id}
                  onChange={(e) => setActiveBlockId(e.target.value)}
                  className="hidden xl:block max-w-[155px] min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold truncate"
                >
                  {blocks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.blockName}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>

          {/* Zone 2: Primary Desktop Navigation */}
          <nav aria-label="Navigasi Utama" className="hidden md:flex items-center gap-1">
            {navTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#1B4332] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>

          {/* Zone 3: Compact Mode + Theme + Account Menu */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleDetailModeToggle()}
              className="hidden lg:flex min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#1B4332] dark:text-emerald-400" aria-hidden="true" />
              <span>{detailMode === 'profesional' ? 'Mode Profesional' : 'Mode Sederhana'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" aria-hidden="true" />
              )}
            </button>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-expanded={menuOpen}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <span className="max-w-[96px] truncate">
                  {activePersona === 'researcher_admin' ? 'Peneliti' : (userProfile.fullName || userProfile.displayName).split(' ')[0]}
                </span>
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg p-3 space-y-2 z-50 text-xs">
                  <div className="px-2 py-1.5 border-b border-slate-100 dark:border-slate-800">
                    <p className="font-bold text-slate-900 dark:text-white truncate">
                      {userProfile.fullName || userProfile.displayName}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {isDemoMode ? 'Mode Pratinjau (Data Contoh)' : userProfile.email}
                    </p>
                  </div>

                  {/* Active block switcher */}
                  {blocks.length > 0 && activeBlock && (
                    <div className="px-2 py-1.5 border-b border-slate-100 dark:border-slate-800 space-y-1">
                      <label htmlFor="mobile-block-select" className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Blok Kebun Aktif
                      </label>
                      <select
                        id="mobile-block-select"
                        value={activeBlock.id}
                        onChange={(e) => {
                          setActiveBlockId(e.target.value);
                          setMenuOpen(false);
                        }}
                        className="w-full min-h-[34px] px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                      >
                        {blocks.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.blockName}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {canSwitchToResearcher && (
                    <div className="px-2 py-1 space-y-1">
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Tampilan Peran:</p>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSwitchPersona('farmer_binaan')}
                          className={`min-h-[34px] px-2 py-1 rounded-lg font-semibold ${
                            activePersona === 'farmer_binaan'
                              ? 'bg-[#1B4332] text-white'
                              : 'border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          Petani Binaan
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSwitchPersona('researcher_admin')}
                          className={`min-h-[34px] px-2 py-1 rounded-lg font-semibold flex items-center justify-center gap-1 ${
                            showResearcherTab
                              ? 'bg-[#1B4332] text-white'
                              : 'border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {!researcherToken && <Lock className="w-3 h-3" aria-hidden="true" />}
                          <span>Peneliti / Admin</span>
                        </button>
                      </div>
                      {researcherToken && (
                        <button
                          type="button"
                          onClick={handleLockResearcherMode}
                          className="w-full min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-950/50 flex items-center justify-center gap-1"
                        >
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          <span>Kunci Mode Peneliti</span>
                        </button>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      void handleDetailModeToggle();
                      setMenuOpen(false);
                    }}
                    className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between"
                  >
                    <span>Detail Agronomi</span>
                    <span className="font-bold text-[#1B4332] dark:text-emerald-300">
                      {detailMode === 'profesional' ? 'Profesional' : 'Sederhana'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setBlockModalMode('create');
                      setMenuOpen(false);
                    }}
                    className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Daftarkan Blok Kebun Baru</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportBackupJson}
                    className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Unduh Cadangan Data (.json)</span>
                  </button>

                  <label className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Pulihkan Cadangan (.json)</span>
                    <input
                      type="file"
                      accept="application/json"
                      onChange={(e) => void handleRestoreBackupJson(e)}
                      className="sr-only"
                    />
                  </label>

                  {!isDemoMode && outbox.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleFlushOutbox()}
                      className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 flex items-center justify-between"
                    >
                      <span className="flex items-center gap-1.5">
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        Sinkronkan Antrean
                      </span>
                      <span className="font-mono font-bold">{outbox.length}</span>
                    </button>
                  )}

                  <div className="px-2 py-1">
                    <PWAInstallModalButton variant="compact" />
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2 font-semibold border-t border-slate-100 dark:border-slate-800 pt-2"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isDemoMode ? 'Keluar dari Mode Pratinjau' : 'Keluar Akun'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-3 sm:px-5 py-3.5 sm:py-4 space-y-4">
        {(!isOnline || outbox.length > 0) && !isDemoMode && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200 no-print">
            <span className="flex items-center gap-2">
              <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!isOnline
                ? 'Mode Offline Lapangan aktif — semua catatan disimpan aman di perangkat dan akan tersinkronisasi saat sinyal kembali.'
                : `${outbox.length} catatan tersimpan di antrean offline menunggu sinkronisasi cloud.`}
            </span>
            {isOnline && outbox.length > 0 && (
              <button
                type="button"
                onClick={() => void handleFlushOutbox()}
                className="px-3 py-1 rounded-lg bg-[#1B4332] text-white font-semibold"
              >
                Sinkronkan Sekarang
              </button>
            )}
          </div>
        )}

        {errorNotice && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-red-800 dark:text-red-200 no-print"
          >
            <span>{errorNotice}</span>
            <button type="button" onClick={() => setErrorNotice(null)} className="underline shrink-0">
              Tutup
            </button>
          </div>
        )}

        {syncNotice && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200 no-print"
          >
            {syncNotice}
          </div>
        )}

        {activeTab === 'peneliti' && showResearcherTab && (
          <ResearcherDashboardView
            currentUserUid={userProfile.uid}
            coopSettings={coopSettings}
            members={members}
            blocks={blocks}
            harvestsByBlock={harvestsByBlock}
            cashbookByBlock={cashbookByBlock}
            fieldLogsByBlock={fieldLogsByBlock}
            dues={dues}
            announcements={announcements}
            onApproveMember={handleApproveMember}
            onToggleDueCell={handleToggleDueCell}
            onSaveAnnouncement={handleSaveAnnouncement}
            onDeleteAnnouncement={handleDeleteAnnouncement}
            onOpenBlock={(id) => {
              setActiveBlockId(id);
              setActiveTab('beranda');
            }}
          />
        )}

        {activeTab !== 'peneliti' && !activeBlock && (
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Belum Ada Blok Kebun Kopi Terdaftar</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
              Belum ada blok kebun yang terdaftar di koperasi. Anda dapat mendaftarkan blok demplot pertama atau membuka dasbor Monitoring Riset untuk menyetujui petani anggota.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setBlockModalMode('create')}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B4332] text-white text-xs font-bold hover:bg-[#143326]"
              >
                Daftarkan Blok Kebun Baru
              </button>
              {canSwitchToResearcher && (
                <button
                  type="button"
                  onClick={() => handleSwitchPersona('researcher_admin')}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
                >
                  {!researcherToken && <Lock className="w-3.5 h-3.5" aria-hidden="true" />}
                  Buka Monitoring Riset
                </button>
              )}
            </div>
          </section>
        )}

        {activeTab === 'beranda' && activeBlock && (
          <BerandaView
            key={activeBlock.id}
            block={activeBlock}
            userUid={activeBlock.ownerUid || userProfile.uid}
            detailMode={detailMode}
            coopSettings={coopSettings}
            announcements={announcements}
            dues={dues}
            fertilizations={activeFert}
            harvests={activeHarv}
            cashbook={activeCash}
            fieldLogs={activeFlog}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onQuickHarvest={() => {
              setActiveTab('panen');
              setOpenQuickHarvestSignal((s) => s + 1);
            }}
            onEditBlock={() => setBlockModalMode('edit')}
            onUpdateBlock={(updated) => handleSaveBlock(updated, false)}
          />
        )}

        {activeTab === 'kebun' && activeBlock && (
          <KebunPupukView
            key={activeBlock.id}
            block={activeBlock}
            ownerUid={activeBlock.ownerUid || userProfile.uid}
            detailMode={detailMode}
            fertilizations={activeFert}
            onUpdateBlock={(updated) => handleSaveBlock(updated, false)}
            onOpenNewBlockModal={() => setBlockModalMode('create')}
            onOpenEditBlockModal={() => setBlockModalMode('edit')}
            onSaveFertilization={handleSaveFertilization}
            onDeleteFertilization={handleDeleteFertilization}
          />
        )}

        {activeTab === 'dokter' && activeBlock && (
          <DokterKopiView
            key={activeBlock.id}
            block={activeBlock}
            ownerUid={activeBlock.ownerUid || userProfile.uid}
            detailMode={detailMode}
            fieldLogs={activeFlog}
            hotspots={activeHotspots}
            onSaveFieldLog={handleSaveFieldLog}
            onSaveHotspot={handleSaveHotspot}
            onDeleteHotspot={handleDeleteHotspot}
            onUpdateBlock={(updated) => handleSaveBlock(updated, false)}
            onOpenNewBlockModal={() => setBlockModalMode('create')}
          />
        )}

        {activeTab === 'panen' && activeBlock && (
          <PanenKasView
            key={activeBlock.id}
            block={activeBlock}
            ownerUid={activeBlock.ownerUid || userProfile.uid}
            detailMode={detailMode}
            harvests={activeHarv}
            cashbook={activeCash}
            openQuickHarvestSignal={openQuickHarvestSignal}
            onConsumeQuickHarvestSignal={() => setOpenQuickHarvestSignal(0)}
            onSaveHarvest={handleSaveHarvest}
            onDeleteHarvest={handleDeleteHarvest}
            onSaveCashbook={handleSaveCashbook}
            onDeleteCashbook={handleDeleteCashbook}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Navigasi Seluler"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs grid auto-cols-fr grid-flow-col no-print"
      >
        {navTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              activeTab === tab.id
                ? 'text-[#1B4332] dark:text-emerald-300'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {tab.icon}
            <span>{tab.mobileLabel}</span>
          </button>
        ))}
      </nav>

      {/* Block Create / Edit Modal */}
      {blockModalMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={blockModalMode === 'create' ? 'Daftarkan Blok Kebun Baru' : 'Edit Profil Blok Kebun'}
          className="fixed inset-0 z-50 bg-black/50 p-3 sm:p-6 overflow-y-auto flex items-start justify-center"
        >
          <div className="w-full max-w-3xl my-4">
            <OnboardingBlockView
              key={blockModalMode === 'edit' ? activeBlock?.id || 'edit' : 'new'}
              ownerUid={userProfile.uid}
              initialBlock={blockModalMode === 'edit' ? activeBlock : null}
              defaultFarmerName={userProfile.fullName || userProfile.displayName}
              defaultVillage={userProfile.villageName || ''}
              defaultFarmerGroup={userProfile.farmerGroup || ''}
              isModal
              onCancel={() => setBlockModalMode(null)}
              onSaveBlock={handleSaveBlock}
            />
          </div>
        </div>
      )}

      <ResearcherPasswordModal
        open={researcherGateAction !== null}
        onClose={() => setResearcherGateAction(null)}
        onUnlocked={handleResearcherUnlocked}
      />
    </div>
  );
}
