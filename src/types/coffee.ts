export type UserRole = 'farmer_binaan' | 'researcher_admin';
export type ApprovalStatus = 'pending' | 'approved' | 'suspended' | 'rejected';
export type DetailMode = 'sederhana' | 'profesional';

export type CoffeeSpecies = 'arabika' | 'robusta' | 'liberika' | 'tidak_diketahui';
export type SoilType = 'andisol' | 'latosol' | 'podsolik' | 'alluvial';
export type Topography = 'datar' | 'bergelombang' | 'berbukit';
export type SeedQuality = 'unggul_puslitkoka' | 'lokal_seleksi';
export type TreatmentProgram = 'terpadu_puslitkoka' | 'demplot_naungan' | 'kontrol_swadaya';
export type WeatherRegime = 'optimal' | 'hujan_lebat' | 'kemarau';
export type ProcessMethod = 'natural' | 'honey' | 'full_washed' | 'semi_washed';

export type KioskFertilizerKey =
  | 'urea'
  | 'za'
  | 'sp36'
  | 'kcl'
  | 'npk_phonska'
  | 'npk_mutiara'
  | 'dolomit'
  | 'kieserite'
  | 'borate'
  | 'kompos';

export type KioskPricesMap = Partial<Record<KioskFertilizerKey, number>>;

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  fullName?: string;
  villageName?: string;
  farmerGroup?: string;
  role: UserRole;
  approvalStatus: ApprovalStatus;
  rejectionReason?: string;
  memberCode?: string;
  detailMode?: DetailMode;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CoopSettings {
  id: string;
  coopName: string;
  defaultMonthlyAmountIdr: number;
  dueDayOfMonth: number;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface CoopDueRecord {
  id: string;
  memberUid: string;
  year: number;
  month: number; // 1..12
  status: 'paid' | 'unpaid' | 'waived';
  amountIdr: number;
  paidAt?: string;
  note?: string;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface CoopAnnouncement {
  id: string;
  title: string;
  body: string;
  category: 'penting' | 'jadwal' | 'info';
  eventDate?: string;
  location?: string;
  targetGroup?: string;
  authorUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CoffeeBlock {
  id: string;
  ownerUid: string;
  farmerName: string;
  blockName: string;
  villageName?: string;
  farmerGroup?: string;
  species: CoffeeSpecies;
  cultivarId: string;
  areaHa: number;
  treeCount: number;
  spacingLabel?: string;
  shadeType?: string;
  shadePercent?: number;
  elevationMdpl: number;
  plantYear: number;
  soilType: SoilType;
  soilPh?: number;
  topography: Topography;
  seedQuality: SeedQuality;
  treatmentProgram: TreatmentProgram;
  latitude: number;
  longitude: number;
  bmkgAdm4Code?: string;
  bmkgAdm4Label?: string;
  weatherRegime: WeatherRegime;
  leafN?: number;
  leafP?: number;
  leafK?: number;
  leafMg?: number;
  kioskPrices?: KioskPricesMap;
  hotspotRows?: number;
  hotspotCols?: number;
  isArchived?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FertilizationLog {
  id: string;
  ownerUid: string;
  blockId: string;
  date: string; // YYYY-MM-DD
  stageCode: string;
  fertilizerType: string;
  brandName?: string;
  totalKg: number;
  sacks50kg?: number;
  totalCostIdr: number;
  notes?: string;
  createdAt?: unknown;
}

export interface HarvestLog {
  id: string;
  ownerUid: string;
  blockId: string;
  date: string; // YYYY-MM-DD
  cherryKg: number;
  redCherryPercent: number;
  processMethod: ProcessMethod;
  defectPercent?: number;
  moisturePercent?: number;
  parchmentHsKg?: number;
  greenBeanKg: number;
  pricePerKgIdr?: number;
  priceUnit?: 'cherry' | 'green_bean';
  grossRevenueIdr: number;
  notes?: string;
  createdAt?: unknown;
}

export interface CashbookEntry {
  id: string;
  ownerUid: string;
  blockId: string;
  date: string;
  type: 'income' | 'expense';
  category: string;
  description: string;
  amountIdr: number;
  linkedHarvestId?: string;
  createdAt?: unknown;
}

export interface FieldLog {
  id: string;
  ownerUid: string;
  blockId: string;
  date: string;
  category: 'deficiency' | 'opt' | 'pruning' | 'shade';
  targetId: string;
  targetName: string;
  evidenceScore: number;
  gateTier?: string;
  severity: 'low' | 'medium' | 'high';
  affectedTreesCount?: number;
  actionTaken?: string;
  recheckDate?: string;
  status: 'active' | 'monitoring' | 'resolved';
  notes?: string;
  createdAt?: unknown;
}

export interface HotspotTree {
  id: string;
  ownerUid: string;
  blockId: string;
  rowIndex: number;
  treeIndex: number;
  optType: string;
  status: 'active' | 'handling' | 'resolved';
  severity: 'low' | 'medium' | 'high';
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OfflineOutboxItem {
  id: string;
  collectionPath: string;
  docId: string;
  action: 'set' | 'update' | 'delete';
  payload: Record<string, unknown>;
  label: string;
  createdAtIso: string;
}

export interface WeatherForecastDay {
  date: string;
  tempMax: number;
  tempMin: number;
  precipitationMm: number;
  weatherCode: number;
  weatherDesc?: string;
  humidityAvg?: number;
  source?: 'bmkg' | 'open_meteo';
  slotsCount?: number;
}

export interface WeatherSummary {
  latitude: number;
  longitude: number;
  fetchedAt: string;
  total5DayRainMm: number;
  recommendedRegime: WeatherRegime;
  advisory: string;
  days: WeatherForecastDay[];
  sourceMode?: 'bmkg_hybrid' | 'open_meteo_only' | 'bmkg_only';
  adm4Code?: string;
  adm4Label?: string;
  bmkgNote?: string;
  bmkgCentroid?: { lat: number; lng: number };
}

export type MainTabId = 'peneliti' | 'beranda' | 'kebun' | 'dokter' | 'panen';
