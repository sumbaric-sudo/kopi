import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI } from '@google/genai';
import { parseCoordinatesInput } from '../domain/locationUtils';
import {
  mapBmkgSlotsToDaily,
  mergeHybrid5DayForecast,
  normalizeBmkgAdm4,
} from '../domain/weatherHybrid';
import { getSharedResearcherAuth } from './researcherAuth';
import type { WeatherForecastDay } from '../types/coffee';

export type NodeApiRequest = IncomingMessage & {
  query?: Record<string, unknown>;
  params?: Record<string, string | undefined>;
  body?: unknown;
  ip?: string;
};

export type NodeApiResponse = ServerResponse;

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

interface BmkgCachedData {
  lokasiLabel?: string;
  centroid?: { lat: number; lng: number };
  days: WeatherForecastDay[];
}

const BMKG_TTL_MS = 15 * 60 * 1000;
const WILAYAH_TTL_MS = 24 * 60 * 60 * 1000;
const bmkgCache = new Map<string, CacheEntry<BmkgCachedData>>();
const wilayahCache = new Map<string, CacheEntry<Array<{ code: string; name: string }>>>();

export function sendJson(res: NodeApiResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export function getQueryParam(req: NodeApiRequest, key: string): string | undefined {
  const fromQuery = req.query?.[key];
  if (typeof fromQuery === 'string') return fromQuery;
  if (Array.isArray(fromQuery) && typeof fromQuery[0] === 'string') return fromQuery[0];
  try {
    const u = new URL(req.url || '/', 'http://localhost');
    return u.searchParams.get(key) ?? undefined;
  } catch {
    return undefined;
  }
}

export function getRouteParam(req: NodeApiRequest, key: string, fallbackIndexFromEnd = 0): string {
  const direct = req.params?.[key];
  if (typeof direct === 'string' && direct.trim()) return direct.trim();
  const q = getQueryParam(req, key);
  if (typeof q === 'string' && q.trim()) return q.trim();
  try {
    const pathname = new URL(req.url || '/', 'http://localhost').pathname;
    const parts = pathname.split('/').filter(Boolean);
    const candidate = parts[parts.length - 1 - fallbackIndexFromEnd];
    return typeof candidate === 'string' ? decodeURIComponent(candidate).trim() : '';
  } catch {
    return '';
  }
}

export async function readJsonBody(req: NodeApiRequest, maxBytes = 8 * 1024 * 1024): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    const parsed = JSON.parse(req.body) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  }

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw new Error('Ukuran payload melebihi batas server.');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  const parsed = JSON.parse(raw) as unknown;
  return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
}

export function extractClientKey(req: NodeApiRequest): string {
  const xff = req.headers['x-forwarded-for'];
  const raw = Array.isArray(xff) ? xff[0] : typeof xff === 'string' ? xff.split(',')[0] : req.ip || req.socket?.remoteAddress;
  return (raw || 'local').trim();
}

export async function fetchJsonWithRetry<T>(url: string, label: string, retries = 1): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const resp = await fetch(url, {
        signal: AbortSignal.timeout(8500),
        headers: { Accept: 'application/json', 'User-Agent': 'buku-pakar-kopi' },
      });
      if (!resp.ok) {
        throw new Error(`${label} HTTP ${resp.status}`);
      }
      const rawText = await resp.text();
      try {
        return JSON.parse(rawText) as T;
      } catch {
        throw new Error(`${label} mengembalikan format non-JSON`);
      }
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 250));
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(`${label} gagal dihubungi`);
}

async function fetchWilayahList(cacheKey: string, upstreamUrl: string): Promise<Array<{ code: string; name: string }>> {
  const now = Date.now();
  const hit = wilayahCache.get(cacheKey);
  if (hit && hit.expiresAt > now) {
    return hit.data;
  }
  const json = await fetchJsonWithRetry<{ data?: Array<{ code?: string; name?: string }> }>(
    upstreamUrl,
    'Layanan wilayah'
  );
  const cleaned = (json.data || [])
    .filter((item) => typeof item.code === 'string' && typeof item.name === 'string')
    .map((item) => ({ code: item.code!.trim(), name: item.name!.trim() }))
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  if (cleaned.length > 0) {
    wilayahCache.set(cacheKey, { expiresAt: now + WILAYAH_TTL_MS, data: cleaned });
  }
  return cleaned;
}

async function fetchBmkgDaily(adm4: string, forceRefresh = false): Promise<BmkgCachedData> {
  const now = Date.now();
  if (!forceRefresh) {
    const hit = bmkgCache.get(adm4);
    if (hit && hit.expiresAt > now) {
      return hit.data;
    }
  }
  const url = `https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=${encodeURIComponent(adm4)}`;
  const json = await fetchJsonWithRetry<{
    lokasi?: {
      desa?: string;
      kecamatan?: string;
      kotkab?: string;
      provinsi?: string;
      lat?: number | string;
      lon?: number | string;
    };
    data?: Array<{ cuaca?: unknown }>;
  }>(url, 'BMKG');

  const lokasiParts = [json.lokasi?.desa, json.lokasi?.kecamatan, json.lokasi?.kotkab, json.lokasi?.provinsi].filter(
    (x): x is string => typeof x === 'string' && x.trim().length > 0
  );
  const lokasiLabel = lokasiParts.length > 0 ? lokasiParts.join(', ') : undefined;
  const latNum = Number(json.lokasi?.lat);
  const lngNum = Number(json.lokasi?.lon);
  const centroid =
    Number.isFinite(latNum) &&
    Number.isFinite(lngNum) &&
    latNum >= -90 &&
    latNum <= 90 &&
    lngNum >= -180 &&
    lngNum <= 180
      ? { lat: Number(latNum.toFixed(4)), lng: Number(lngNum.toFixed(4)) }
      : undefined;

  const days = mapBmkgSlotsToDaily(json.data?.[0]?.cuaca);
  if (days.length === 0) {
    throw new Error('Data prakiraan BMKG kosong untuk kode desa tersebut');
  }
  const result: BmkgCachedData = { lokasiLabel, centroid, days };
  bmkgCache.set(adm4, { expiresAt: now + BMKG_TTL_MS, data: result });
  return result;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function extractPublicClientIp(req: NodeApiRequest): string | null {
  const xff = req.headers['x-forwarded-for'];
  const rawCandidate = Array.isArray(xff) ? xff[0] : typeof xff === 'string' ? xff.split(',')[0] : req.socket?.remoteAddress;
  if (!rawCandidate) return null;
  let ip = rawCandidate.trim();
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (
    ip === '::1' ||
    ip.startsWith('127.') ||
    ip.startsWith('10.') ||
    ip.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ||
    ip.startsWith('169.254.') ||
    ip.toLowerCase().startsWith('fc') ||
    ip.toLowerCase().startsWith('fd') ||
    ip.toLowerCase().startsWith('fe80:')
  ) {
    return null;
  }
  return /^[\d.:a-fA-F]{3,45}$/.test(ip) ? ip : null;
}

export async function handleHealth(_req: NodeApiRequest, res: NodeApiResponse): Promise<void> {
  sendJson(res, 200, { ok: true, service: 'buku-pakar-kopi' });
}

export async function handleResearcherStatus(_req: NodeApiRequest, res: NodeApiResponse): Promise<void> {
  sendJson(res, 200, getSharedResearcherAuth().getStatus());
}

export async function handleResearcherSetup(req: NodeApiRequest, res: NodeApiResponse): Promise<void> {
  if (req.method && req.method !== 'POST') {
    sendJson(res, 405, { error: 'Gunakan metode POST.' });
    return;
  }
  try {
    const body = await readJsonBody(req);
    const rawPassword = body.password;
    if (typeof rawPassword !== 'string') {
      sendJson(res, 400, { error: 'Format password tidak valid.' });
      return;
    }
    const result = getSharedResearcherAuth().setupInitialPassword(rawPassword);
    if (!result.ok) {
      sendJson(res, result.status, { error: result.error });
      return;
    }
    sendJson(res, 200, { ok: true, token: result.token, expiresAt: result.expiresAt });
  } catch (err) {
    sendJson(res, 400, { error: err instanceof Error ? err.message : 'Permintaan setup tidak valid.' });
  }
}

export async function handleResearcherVerify(req: NodeApiRequest, res: NodeApiResponse): Promise<void> {
  if (req.method && req.method !== 'POST') {
    sendJson(res, 405, { error: 'Gunakan metode POST.' });
    return;
  }
  try {
    const body = await readJsonBody(req);
    const rawPassword = body.password;
    if (typeof rawPassword !== 'string') {
      sendJson(res, 400, { error: 'Format password tidak valid.' });
      return;
    }
    const result = getSharedResearcherAuth().verifyPassword(rawPassword, extractClientKey(req));
    if (!result.ok) {
      sendJson(res, result.status, { error: result.error, code: result.code });
      return;
    }
    sendJson(res, 200, { ok: true, token: result.token, expiresAt: result.expiresAt });
  } catch (err) {
    sendJson(res, 400, { error: err instanceof Error ? err.message : 'Permintaan verifikasi tidak valid.' });
  }
}

export async function handleResearcherSession(req: NodeApiRequest, res: NodeApiResponse): Promise<void> {
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined;
  const valid = getSharedResearcherAuth().verifySessionToken(authHeader);
  if (!valid) {
    sendJson(res, 401, { authorized: false, error: 'Sesi Mode Peneliti tidak aktif atau kedaluwarsa.' });
    return;
  }
  sendJson(res, 200, { authorized: true });
}

export async function handleWilayahProvinces(_req: NodeApiRequest, res: NodeApiResponse): Promise<void> {
  try {
    const data = await fetchWilayahList('provinces', 'https://wilayah.id/api/provinces.json');
    sendJson(res, 200, { data });
  } catch (err) {
    sendJson(res, 502, { error: err instanceof Error ? err.message : 'Gagal memuat daftar provinsi.' });
  }
}

export async function handleWilayahRegencies(req: NodeApiRequest, res: NodeApiResponse): Promise<void> {
  const code = getRouteParam(req, 'provinceCode');
  if (!/^\d{2}$/.test(code)) {
    sendJson(res, 400, { error: 'Kode provinsi tidak valid (harus 2 digit).' });
    return;
  }
  try {
    const data = await fetchWilayahList(`reg-${code}`, `https://wilayah.id/api/regencies/${code}.json`);
    sendJson(res, 200, { data });
  } catch (err) {
    sendJson(res, 502, { error: err instanceof Error ? err.message : 'Gagal memuat daftar kabupaten/kota.' });
  }
}

export async function handleWilayahDistricts(req: NodeApiRequest, res: NodeApiResponse): Promise<void> {
  const code = getRouteParam(req, 'regencyCode');
  if (!/^\d{2}\.\d{2}$/.test(code)) {
    sendJson(res, 400, { error: 'Kode kabupaten/kota tidak valid (format XX.XX).' });
    return;
  }
  try {
    const data = await fetchWilayahList(`dist-${code}`, `https://wilayah.id/api/districts/${code}.json`);
    sendJson(res, 200, { data });
  } catch (err) {
    sendJson(res, 502, { error: err instanceof Error ? err.message : 'Gagal memuat daftar kecamatan.' });
  }
}

export async function handleWilayahVillages(req: NodeApiRequest, res: NodeApiResponse): Promise<void> {
  const code = getRouteParam(req, 'districtCode');
  if (!/^\d{2}\.\d{2}\.\d{2}$/.test(code)) {
    sendJson(res, 400, { error: 'Kode kecamatan tidak valid (format XX.XX.XX).' });
    return;
  }
  try {
    const data = await fetchWilayahList(`vil-${code}`, `https://wilayah.id/api/villages/${code}.json`);
    sendJson(res, 200, { data });
  } catch (err) {
    sendJson(res, 502, { error: err instanceof Error ? err.message : 'Gagal memuat daftar desa/kelurahan.' });
  }
}

export async function handleWilayahBmkgLokasi(req: NodeApiRequest, res: NodeApiResponse): Promise<void> {
  const adm4Code = normalizeBmkgAdm4(getRouteParam(req, 'adm4'));
  if (!adm4Code) {
    sendJson(res, 400, { error: 'Format kode adm4 harus XX.XX.XX.XXXX' });
    return;
  }
  try {
    const bmkg = await fetchBmkgDaily(adm4Code, false);
    sendJson(res, 200, {
      adm4Code,
      lokasiLabel: bmkg.lokasiLabel,
      lat: bmkg.centroid?.lat ?? null,
      lng: bmkg.centroid?.lng ?? null,
    });
  } catch (err) {
    sendJson(res, 502, {
      error: err instanceof Error ? err.message : 'Gagal mengambil koordinat desa dari BMKG.',
    });
  }
}

export async function handleLocationIp(req: NodeApiRequest, res: NodeApiResponse): Promise<void> {
  const clientIp = extractPublicClientIp(req);
  const providers = [
    async () => {
      const target = clientIp ? `https://ipwho.is/${encodeURIComponent(clientIp)}` : 'https://ipwho.is/';
      const data = await fetchJsonWithRetry<{
        success?: boolean;
        latitude?: number;
        longitude?: number;
        city?: string;
        region?: string;
        country?: string;
      }>(target, 'IPWhois', 0);
      if (data.success === false || typeof data.latitude !== 'number' || typeof data.longitude !== 'number') {
        throw new Error('Lokasi jaringan tidak tersedia');
      }
      return {
        lat: Number(data.latitude.toFixed(4)),
        lng: Number(data.longitude.toFixed(4)),
        city: data.city || '',
        region: data.region || '',
        country: data.country || '',
      };
    },
    async () => {
      const target = clientIp ? `https://ipapi.co/${encodeURIComponent(clientIp)}/json/` : 'https://ipapi.co/json/';
      const data = await fetchJsonWithRetry<{
        error?: boolean;
        latitude?: number;
        longitude?: number;
        city?: string;
        region?: string;
        country_name?: string;
      }>(target, 'IPApi', 0);
      if (data.error || typeof data.latitude !== 'number' || typeof data.longitude !== 'number') {
        throw new Error('Cadangan lokasi jaringan tidak tersedia');
      }
      return {
        lat: Number(data.latitude.toFixed(4)),
        lng: Number(data.longitude.toFixed(4)),
        city: data.city || '',
        region: data.region || '',
        country: data.country_name || '',
      };
    },
    async () => {
      // Third fallback: ip-api / freeipapi
      const target = clientIp
        ? `https://freeipapi.com/api/json/${encodeURIComponent(clientIp)}`
        : 'https://freeipapi.com/api/json/';
      const data = await fetchJsonWithRetry<{
        latitude?: number;
        longitude?: number;
        cityName?: string;
        regionName?: string;
        countryName?: string;
      }>(target, 'FreeIPApi', 0);
      if (typeof data.latitude !== 'number' || typeof data.longitude !== 'number') {
        throw new Error('Cadangan 2 lokasi jaringan tidak tersedia');
      }
      return {
        lat: Number(data.latitude.toFixed(4)),
        lng: Number(data.longitude.toFixed(4)),
        city: data.cityName || '',
        region: data.regionName || '',
        country: data.countryName || '',
      };
    },
  ];

  for (const runProvider of providers) {
    try {
      const loc = await runProvider();
      if (
        Number.isFinite(loc.lat) &&
        Number.isFinite(loc.lng) &&
        loc.lat >= -90 &&
        loc.lat <= 90 &&
        loc.lng >= -180 &&
        loc.lng <= 180
      ) {
        sendJson(res, 200, {
          ...loc,
          isApproximate: true,
          source: 'ip_geolocation',
        });
        return;
      }
    } catch {
      // try next provider
    }
  }

  sendJson(res, 502, {
    error: 'Perkiraan lokasi jaringan tidak merespons. Gunakan tab Koordinat/Link, Peta Satelit, atau Desa BMKG.',
  });
}

const ALLOWED_MAPS_HOSTS = new Set([
  'maps.app.goo.gl',
  'goo.gl',
  'g.co',
  'maps.google.com',
  'www.google.com',
  'google.com',
]);

export async function handleMapsResolve(req: NodeApiRequest, res: NodeApiResponse): Promise<void> {
  const rawUrl = (getQueryParam(req, 'url') || '').trim();
  if (!rawUrl || rawUrl.length > 500) {
    sendJson(res, 400, { error: 'Tautan Google Maps tidak valid.' });
    return;
  }

  const directCoords = parseCoordinatesInput(rawUrl);
  if (directCoords) {
    sendJson(res, 200, { resolvedUrl: rawUrl, lat: directCoords.lat, lng: directCoords.lng });
    return;
  }

  let currentUrl: URL;
  try {
    currentUrl = new URL(rawUrl);
  } catch {
    sendJson(res, 400, { error: 'Format URL tidak valid.' });
    return;
  }

  if (currentUrl.protocol !== 'https:' || !ALLOWED_MAPS_HOSTS.has(currentUrl.hostname.toLowerCase())) {
    sendJson(res, 400, { error: 'Hanya tautan resmi Google Maps / maps.app.goo.gl yang diizinkan.' });
    return;
  }

  try {
    let hops = 0;
    let resolvedUrl = currentUrl.toString();
    while (hops < 5) {
      const resp = await fetch(resolvedUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(7000),
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; buku-pakar-kopi)' },
      });
      const location = resp.headers.get('location');
      if (resp.status >= 300 && resp.status < 400 && location) {
        const next = new URL(location, resolvedUrl);
        if (next.protocol !== 'https:' || !ALLOWED_MAPS_HOSTS.has(next.hostname.toLowerCase())) {
          break;
        }
        resolvedUrl = next.toString();
        const parsedNext = parseCoordinatesInput(resolvedUrl);
        if (parsedNext) {
          sendJson(res, 200, { resolvedUrl, lat: parsedNext.lat, lng: parsedNext.lng });
          return;
        }
        hops++;
        continue;
      }
      const text = (await resp.text()).slice(0, 60000);
      const bodyCoords = parseCoordinatesInput(resolvedUrl) || parseCoordinatesInput(text);
      if (bodyCoords) {
        sendJson(res, 200, { resolvedUrl, lat: bodyCoords.lat, lng: bodyCoords.lng });
        return;
      }
      break;
    }
    sendJson(res, 422, {
      error: 'Koordinat tidak ditemukan pada tautan pendek tersebut. Salin koordinat langsung dari Google Maps.',
      resolvedUrl,
    });
  } catch (err) {
    sendJson(res, 502, {
      error: err instanceof Error ? err.message : 'Gagal mengurai tautan Google Maps.',
    });
  }
}

export async function handleWeather(req: NodeApiRequest, res: NodeApiResponse): Promise<void> {
  const lat = Number(getQueryParam(req, 'lat'));
  const lng = Number(getQueryParam(req, 'lng'));
  const rawAdm4 = getQueryParam(req, 'adm4');
  const adm4Code = normalizeBmkgAdm4(rawAdm4);
  const refreshFlag = getQueryParam(req, 'refresh');
  const forceRefresh = refreshFlag === '1' || refreshFlag === 'true';

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    sendJson(res, 400, { error: 'Koordinat lintang/bujur tidak valid.' });
    return;
  }

  const openMeteoUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weathercode&timezone=auto&forecast_days=5`;

  const [omResult, bmkgResult] = await Promise.allSettled([
    (async () => {
      const raw = await fetchJsonWithRetry<{
        daily?: {
          time?: string[];
          temperature_2m_max?: number[];
          temperature_2m_min?: number[];
          precipitation_sum?: number[];
          weathercode?: number[];
        };
      }>(openMeteoUrl, 'Open-Meteo');
      const times = raw.daily?.time || [];
      return times.map((date, idx): WeatherForecastDay => ({
        date,
        tempMax: Number((raw.daily?.temperature_2m_max?.[idx] ?? 27).toFixed(1)),
        tempMin: Number((raw.daily?.temperature_2m_min?.[idx] ?? 18).toFixed(1)),
        precipitationMm: Number((raw.daily?.precipitation_sum?.[idx] ?? 0).toFixed(1)),
        weatherCode: Number(raw.daily?.weathercode?.[idx] ?? 0),
        source: 'open_meteo',
      }));
    })(),
    adm4Code ? fetchBmkgDaily(adm4Code, forceRefresh) : Promise.resolve(null),
  ]);

  const openMeteoDays = omResult.status === 'fulfilled' ? omResult.value : [];
  const bmkgData = bmkgResult.status === 'fulfilled' ? bmkgResult.value : null;
  const bmkgDays = bmkgData?.days || [];

  if (openMeteoDays.length === 0 && bmkgDays.length === 0) {
    const errMsg =
      omResult.status === 'rejected'
        ? omResult.reason instanceof Error
          ? omResult.reason.message
          : 'Gagal mengambil prakiraan cuaca.'
        : 'Data prakiraan cuaca kosong.';
    sendJson(res, 502, { error: errMsg });
    return;
  }

  let bmkgNote: string | undefined;
  if (!adm4Code) {
    bmkgNote = 'Pilih desa BMKG (adm4) agar Hari 1–3 memakai prakiraan resmi BMKG.';
  } else if (bmkgResult.status === 'rejected') {
    bmkgNote = `BMKG sementara tidak merespons (${bmkgResult.reason instanceof Error ? bmkgResult.reason.message : 'offline'}); memakai cadangan Open-Meteo.`;
  }

  const summary = mergeHybrid5DayForecast({
    bmkgDays,
    openMeteoDays,
    latitude: lat,
    longitude: lng,
    adm4Code,
    adm4Label: bmkgData?.lokasiLabel,
    bmkgNote,
    bmkgCentroid: bmkgData?.centroid,
  });

  sendJson(res, 200, summary);
}

export async function handleAnalyzeCoffeePhoto(req: NodeApiRequest, res: NodeApiResponse): Promise<void> {
  if (req.method && req.method !== 'POST') {
    sendJson(res, 405, { error: 'Gunakan metode POST.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    sendJson(res, 503, {
      error:
        'Layanan skrining foto AI belum aktif karena GEMINI_API_KEY belum dikonfigurasi pada server. Gunakan checklist validasi lapangan Dokter Kopi di bawah.',
    });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req, 7_800_000);
  } catch (err) {
    sendJson(res, 400, { error: err instanceof Error ? err.message : 'Format unggahan foto tidak valid.' });
    return;
  }

  const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
  const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
  const notes = typeof body.notes === 'string' ? body.notes : '';
  const species = typeof body.species === 'string' ? body.species : '';

  if (!imageBase64 || imageBase64.length > 7_500_000) {
    sendJson(res, 400, { error: 'File foto gejala tidak valid atau melebihi batas ukuran.' });
    return;
  }

  const normalizedMime = mimeType.toLowerCase().trim();
  const safeMime =
    normalizedMime === 'image/jpg'
      ? 'image/jpeg'
      : /^image\/(jpeg|png|webp)$/.test(normalizedMime)
        ? normalizedMime
        : 'image/jpeg';

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      store: false,
      system_instruction:
        'Anda adalah ahli agronomi perkebunan kopi (Puslitkoka Indonesia). Analisis foto gejala pada tanaman kopi (daun, buah/cherry, cabang, atau pangkal batang). Berikan skrining awal berbahasa Indonesia yang praktis, jujur, tidak menggantikan sensus lapangan, dan memprioritaskan pengendalian hayati/sanitasi sebelum pestisida kimia.',
      input: [
        {
          type: 'image',
          mime_type: safeMime,
          data: imageBase64,
        },
        {
          type: 'text',
          text: `Spesies kebun: ${species || 'kopi'}. Catatan petani: ${notes || 'tidak ada catatan tambahan'}. Identifikasi dugaan utama OPT atau defisiensi hara, ciri visual yang terlihat, dan langkah verifikasi lapangan berikutnya.`,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            suspectedCategory: {
              type: 'string',
              enum: ['opt', 'deficiency', 'healthy_or_unclear'],
            },
            targetId: {
              type: 'string',
              description:
                'Closest ID from: pbko, karat_daun, cercospora, jamur_upas, nematoda, kutu_hijau, def_n, def_p, def_k, def_mg, def_b, def_zn, or unknown',
            },
            suspectedName: { type: 'string' },
            confidenceLabel: { type: 'string', enum: ['Tinggi', 'Sedang', 'Rendah'] },
            visualObservations: { type: 'array', items: { type: 'string' } },
            immediateFieldSteps: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'suspectedCategory',
            'targetId',
            'suspectedName',
            'confidenceLabel',
            'visualObservations',
            'immediateFieldSteps',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      sendJson(res, 502, { error: 'Model tidak mengembalikan hasil analisis gambar.' });
      return;
    }
    const parsed = JSON.parse(rawText);
    sendJson(res, 200, { ok: true, analysis: parsed });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal memproses analisis foto.';
    sendJson(res, 500, { error: msg });
  }
}
