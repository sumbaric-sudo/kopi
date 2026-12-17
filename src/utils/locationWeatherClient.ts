import { mapBmkgSlotsToDaily, mergeHybrid5DayForecast, normalizeBmkgAdm4 } from '../domain/weatherHybrid';
import type { WeatherForecastDay, WeatherSummary } from '../types/coffee';
import { safeFetchJson } from './safeFetchJson';

export interface IpLocationResult {
  lat: number;
  lng: number;
  city?: string;
  region?: string;
  country?: string;
}

export async function fetchIpLocationSafe(): Promise<IpLocationResult> {
  try {
    const apiRes = await safeFetchJson<{
      lat?: number;
      lng?: number;
      city?: string;
      region?: string;
      country?: string;
      error?: string;
    }>('/api/location/ip');
    if (apiRes.ok && apiRes.data && typeof apiRes.data.lat === 'number' && typeof apiRes.data.lng === 'number') {
      return {
        lat: apiRes.data.lat,
        lng: apiRes.data.lng,
        city: apiRes.data.city,
        region: apiRes.data.region,
        country: apiRes.data.country,
      };
    }
  } catch {
    // Fallback below
  }

  // Client-side CORS fallback so Perkiraan Lokasi (IP) keeps working even if /api proxy is blocked
  const fallbacks: Array<() => Promise<IpLocationResult>> = [
    async () => {
      const r = await safeFetchJson<{
        success?: boolean;
        latitude?: number;
        longitude?: number;
        city?: string;
        region?: string;
        country?: string;
      }>('https://ipwho.is/');
      if (!r.ok || !r.data || r.data.success === false || typeof r.data.latitude !== 'number' || typeof r.data.longitude !== 'number') {
        throw new Error('IPWhois tidak tersedia');
      }
      return {
        lat: Number(r.data.latitude.toFixed(4)),
        lng: Number(r.data.longitude.toFixed(4)),
        city: r.data.city || '',
        region: r.data.region || '',
        country: r.data.country || '',
      };
    },
    async () => {
      const r = await safeFetchJson<{
        latitude?: number;
        longitude?: number;
        cityName?: string;
        regionName?: string;
        countryName?: string;
      }>('https://freeipapi.com/api/json/');
      if (!r.ok || !r.data || typeof r.data.latitude !== 'number' || typeof r.data.longitude !== 'number') {
        throw new Error('FreeIPApi tidak tersedia');
      }
      return {
        lat: Number(r.data.latitude.toFixed(4)),
        lng: Number(r.data.longitude.toFixed(4)),
        city: r.data.cityName || '',
        region: r.data.regionName || '',
        country: r.data.countryName || '',
      };
    },
  ];

  for (const run of fallbacks) {
    try {
      const loc = await run();
      if (Number.isFinite(loc.lat) && Number.isFinite(loc.lng)) {
        return loc;
      }
    } catch {
      // try next fallback
    }
  }

  throw new Error('Perkiraan lokasi jaringan tidak merespons. Pilih titik di Peta / Satelit atau Desa BMKG.');
}

export async function fetchWeatherHybridSafe(params: {
  lat: number;
  lng: number;
  adm4Code?: string;
  forceRefresh?: boolean;
  signal?: AbortSignal;
}): Promise<WeatherSummary> {
  const { lat, lng, adm4Code, forceRefresh = false, signal } = params;
  const cleanAdm4 = normalizeBmkgAdm4(adm4Code);

  const query = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    t: String(Date.now()),
  });
  if (cleanAdm4) query.set('adm4', cleanAdm4);
  if (forceRefresh) query.set('refresh', '1');

  let serverErrorMsg: string | undefined;
  try {
    const apiRes = await safeFetchJson<WeatherSummary & { error?: string }>(`/api/weather?${query.toString()}`, { signal });
    if (apiRes.ok && apiRes.data && Array.isArray(apiRes.data.days) && apiRes.data.days.length > 0) {
      return apiRes.data;
    }
    serverErrorMsg = apiRes.errorMessage;
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') throw err;
    serverErrorMsg = err instanceof Error ? err.message : undefined;
  }

  // Client-side CORS fallback directly to Open-Meteo (+ optional BMKG) so Weather Gatekeeper never breaks
  const omUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weathercode&timezone=auto&forecast_days=5`;

  const [omRes, bmkgRes] = await Promise.allSettled([
    safeFetchJson<{
      daily?: {
        time?: string[];
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
        precipitation_sum?: number[];
        weathercode?: number[];
      };
    }>(omUrl, { signal }),
    cleanAdm4
      ? safeFetchJson<{
          lokasi?: { desa?: string; kecamatan?: string; kotkab?: string; provinsi?: string; lat?: number; lon?: number };
          data?: Array<{ cuaca?: unknown }>;
        }>(`https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=${encodeURIComponent(cleanAdm4)}`, { signal })
      : Promise.resolve(null),
  ]);

  if (omRes.status === 'rejected' && (omRes.reason as { name?: string })?.name === 'AbortError') {
    throw omRes.reason;
  }

  const omData = omRes.status === 'fulfilled' && omRes.value.ok ? omRes.value.data : null;
  const openMeteoDays: WeatherForecastDay[] = (omData?.daily?.time || []).map((date, idx) => ({
    date,
    tempMax: Number((omData?.daily?.temperature_2m_max?.[idx] ?? 27).toFixed(1)),
    tempMin: Number((omData?.daily?.temperature_2m_min?.[idx] ?? 18).toFixed(1)),
    precipitationMm: Number((omData?.daily?.precipitation_sum?.[idx] ?? 0).toFixed(1)),
    weatherCode: Number(omData?.daily?.weathercode?.[idx] ?? 0),
    source: 'open_meteo',
  }));

  let bmkgDays: WeatherForecastDay[] = [];
  let bmkgLabel: string | undefined;
  let bmkgCentroid: { lat: number; lng: number } | undefined;

  if (bmkgRes.status === 'fulfilled' && bmkgRes.value?.ok && bmkgRes.value.data) {
    const bmkgRaw = bmkgRes.value.data;
    bmkgDays = mapBmkgSlotsToDaily(bmkgRaw.data?.[0]?.cuaca);
    const parts = [bmkgRaw.lokasi?.desa, bmkgRaw.lokasi?.kecamatan, bmkgRaw.lokasi?.kotkab, bmkgRaw.lokasi?.provinsi].filter(
      (x): x is string => typeof x === 'string' && x.trim().length > 0
    );
    bmkgLabel = parts.length > 0 ? parts.join(', ') : undefined;
    const bLat = Number(bmkgRaw.lokasi?.lat);
    const bLng = Number(bmkgRaw.lokasi?.lon);
    if (Number.isFinite(bLat) && Number.isFinite(bLng)) {
      bmkgCentroid = { lat: Number(bLat.toFixed(4)), lng: Number(bLng.toFixed(4)) };
    }
  }

  if (openMeteoDays.length === 0 && bmkgDays.length === 0) {
    throw new Error(serverErrorMsg || 'Layanan prakiraan cuaca tidak merespons saat ini.');
  }

  return mergeHybrid5DayForecast({
    bmkgDays,
    openMeteoDays,
    latitude: lat,
    longitude: lng,
    adm4Code: cleanAdm4,
    adm4Label: bmkgLabel,
    bmkgNote: !cleanAdm4
      ? 'Pilih desa BMKG (adm4) agar Hari 1–3 memakai prakiraan resmi BMKG.'
      : bmkgDays.length === 0
        ? 'BMKG sementara tidak merespons; memakai Open-Meteo langsung.'
        : undefined,
    bmkgCentroid,
  });
}
