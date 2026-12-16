import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { parseCoordinatesInput } from './src/domain/locationUtils';
import {
  mapBmkgSlotsToDaily,
  mergeHybrid5DayForecast,
  normalizeBmkgAdm4,
} from './src/domain/weatherHybrid';
import { ResearcherAuthService } from './src/server/researcherAuth';
import type { WeatherForecastDay } from './src/types/coffee';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

interface BmkgCachedData {
  lokasiLabel?: string;
  centroid?: { lat: number; lng: number };
  days: WeatherForecastDay[];
}

const BMKG_TTL_MS = 15 * 60 * 1000; // 15 min cache to respect BMKG 60 req/min IP limit
const WILAYAH_TTL_MS = 24 * 60 * 60 * 1000; // 24 hour cache for Kemendagri village registry
const bmkgCache = new Map<string, CacheEntry<BmkgCachedData>>();
const wilayahCache = new Map<string, CacheEntry<Array<{ code: string; name: string }>>>();

async function fetchJsonWithRetry<T>(url: string, label: string, retries = 1): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const resp = await fetch(url, {
        signal: AbortSignal.timeout(8000),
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

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));
  const researcherAuth = new ResearcherAuthService();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'buku-pakar-kopi' });
  });

  // Researcher Mode Password Gate (verified strictly on server; Bearer token stored in React memory only)
  app.get('/api/researcher/status', (_req, res) => {
    res.json(researcherAuth.getStatus());
  });

  app.post('/api/researcher/setup', (req, res) => {
    const rawPassword = (req.body as { password?: unknown })?.password;
    if (typeof rawPassword !== 'string') {
      res.status(400).json({ error: 'Format password tidak valid.' });
      return;
    }
    const result = researcherAuth.setupInitialPassword(rawPassword);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, token: result.token, expiresAt: result.expiresAt });
  });

  app.post('/api/researcher/verify', (req, res) => {
    const rawPassword = (req.body as { password?: unknown })?.password;
    if (typeof rawPassword !== 'string') {
      res.status(400).json({ error: 'Format password tidak valid.' });
      return;
    }
    const clientKey = req.ip || 'local';
    const result = researcherAuth.verifyPassword(rawPassword, clientKey);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error, code: result.code });
      return;
    }
    res.json({ ok: true, token: result.token, expiresAt: result.expiresAt });
  });

  app.get('/api/researcher/session', (req, res) => {
    const valid = researcherAuth.verifySessionToken(req.headers.authorization);
    if (!valid) {
      res.status(401).json({ authorized: false, error: 'Sesi Mode Peneliti tidak aktif atau kedaluwarsa.' });
      return;
    }
    res.json({ authorized: true });
  });

  // Kemendagri / BMKG adm4 Region Proxy Routes
  app.get('/api/wilayah/provinces', async (_req, res) => {
    try {
      const data = await fetchWilayahList('provinces', 'https://wilayah.id/api/provinces.json');
      res.json({ data });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Gagal memuat daftar provinsi.' });
    }
  });

  app.get('/api/wilayah/regencies/:provinceCode', async (req, res) => {
    const code = (req.params.provinceCode || '').trim();
    if (!/^\d{2}$/.test(code)) {
      res.status(400).json({ error: 'Kode provinsi tidak valid (harus 2 digit).' });
      return;
    }
    try {
      const data = await fetchWilayahList(`reg-${code}`, `https://wilayah.id/api/regencies/${code}.json`);
      res.json({ data });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Gagal memuat daftar kabupaten/kota.' });
    }
  });

  app.get('/api/wilayah/districts/:regencyCode', async (req, res) => {
    const code = (req.params.regencyCode || '').trim();
    if (!/^\d{2}\.\d{2}$/.test(code)) {
      res.status(400).json({ error: 'Kode kabupaten/kota tidak valid (format XX.XX).' });
      return;
    }
    try {
      const data = await fetchWilayahList(`dist-${code}`, `https://wilayah.id/api/districts/${code}.json`);
      res.json({ data });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Gagal memuat daftar kecamatan.' });
    }
  });

  app.get('/api/wilayah/villages/:districtCode', async (req, res) => {
    const code = (req.params.districtCode || '').trim();
    if (!/^\d{2}\.\d{2}\.\d{2}$/.test(code)) {
      res.status(400).json({ error: 'Kode kecamatan tidak valid (format XX.XX.XX).' });
      return;
    }
    try {
      const data = await fetchWilayahList(`vil-${code}`, `https://wilayah.id/api/villages/${code}.json`);
      res.json({ data });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Gagal memuat daftar desa/kelurahan.' });
    }
  });

  // Village centroid coordinates from BMKG for keeping Open-Meteo & Google Maps synced with adm4
  app.get('/api/wilayah/bmkg-lokasi/:adm4', async (req, res) => {
    const adm4Code = normalizeBmkgAdm4(req.params.adm4);
    if (!adm4Code) {
      res.status(400).json({ error: 'Format kode adm4 harus XX.XX.XX.XXXX' });
      return;
    }
    try {
      const bmkg = await fetchBmkgDaily(adm4Code, false);
      res.json({
        adm4Code,
        lokasiLabel: bmkg.lokasiLabel,
        lat: bmkg.centroid?.lat ?? null,
        lng: bmkg.centroid?.lng ?? null,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal mengambil koordinat desa dari BMKG.',
      });
    }
  });

  // Approximate network (IP) geolocation fallback when browser GPS is denied or inside an embedded iframe
  function extractPublicClientIp(req: express.Request): string | null {
    const xff = req.headers['x-forwarded-for'];
    const rawCandidate = Array.isArray(xff) ? xff[0] : typeof xff === 'string' ? xff.split(',')[0] : req.socket.remoteAddress;
    if (!rawCandidate) return null;
    let ip = rawCandidate.trim();
    if (ip.startsWith('::ffff:')) ip = ip.slice(7);
    // Reject loopback, private IPv4/IPv6 ranges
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

  app.get('/api/location/ip', async (req, res) => {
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
          res.json({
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

    res.status(502).json({
      error: 'Perkiraan lokasi jaringan tidak merespons. Gunakan tab Koordinat/Link, Peta Satelit, atau Desa BMKG.',
    });
  });

  // Safe Google Maps short-link resolver (allows maps.app.goo.gl / goo.gl/maps / google.com/maps only)
  const ALLOWED_MAPS_HOSTS = new Set([
    'maps.app.goo.gl',
    'goo.gl',
    'g.co',
    'maps.google.com',
    'www.google.com',
    'google.com',
  ]);

  app.get('/api/maps/resolve', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 500) {
      res.status(400).json({ error: 'Tautan Google Maps tidak valid.' });
      return;
    }

    const directCoords = parseCoordinatesInput(rawUrl);
    if (directCoords) {
      res.json({ resolvedUrl: rawUrl, lat: directCoords.lat, lng: directCoords.lng });
      return;
    }

    let currentUrl: URL;
    try {
      currentUrl = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Format URL tidak valid.' });
      return;
    }

    if (currentUrl.protocol !== 'https:' || !ALLOWED_MAPS_HOSTS.has(currentUrl.hostname.toLowerCase())) {
      res.status(400).json({ error: 'Hanya tautan resmi Google Maps / maps.app.goo.gl yang diizinkan.' });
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
            res.json({ resolvedUrl, lat: parsedNext.lat, lng: parsedNext.lng });
            return;
          }
          hops++;
          continue;
        }
        // Final response: try HTML body meta/links as last resort
        const text = (await resp.text()).slice(0, 60000);
        const bodyCoords = parseCoordinatesInput(resolvedUrl) || parseCoordinatesInput(text);
        if (bodyCoords) {
          res.json({ resolvedUrl, lat: bodyCoords.lat, lng: bodyCoords.lng });
          return;
        }
        break;
      }
      res.status(422).json({
        error: 'Koordinat tidak ditemukan pada tautan pendek tersebut. Salin koordinat langsung dari Google Maps.',
        resolvedUrl,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal mengurai tautan Google Maps.',
      });
    }
  });

  // Hybrid 5-Day Weather Gatekeeper (BMKG Days 1-3 + Open-Meteo Days 4-5)
  app.get('/api/weather', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const rawAdm4 = typeof req.query.adm4 === 'string' ? req.query.adm4 : undefined;
    const adm4Code = normalizeBmkgAdm4(rawAdm4);
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Koordinat lintang/bujur tidak valid.' });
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
      res.status(502).json({ error: errMsg });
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

    res.json(summary);
  });

  app.post('/api/coffee-doctor/analyze-photo', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Layanan skrining foto AI belum aktif karena GEMINI_API_KEY belum dikonfigurasi pada server. Gunakan checklist validasi lapangan Dokter Kopi di bawah.',
      });
      return;
    }

    const { imageBase64, mimeType, notes, species } = req.body as {
      imageBase64?: string;
      mimeType?: string;
      notes?: string;
      species?: string;
    };

    if (!imageBase64 || typeof imageBase64 !== 'string' || imageBase64.length > 7_500_000) {
      res.status(400).json({ error: 'File foto gejala tidak valid atau melebihi batas ukuran.' });
      return;
    }

    const normalizedMime = typeof mimeType === 'string' ? mimeType.toLowerCase().trim() : '';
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
        res.status(502).json({ error: 'Model tidak mengembalikan hasil analisis gambar.' });
        return;
      }
      const parsed = JSON.parse(rawText);
      res.json({ ok: true, analysis: parsed });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses analisis foto.';
      res.status(500).json({ error: msg });
    }
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(hmrDisabled
          ? { hmr: false, ws: false }
          : { hmr: { server: httpServer }, ws: { server: httpServer } }),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use('/api/*', (_req, res) => {
      res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
    });
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Buku Pakar Kopi server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
