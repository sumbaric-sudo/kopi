import type { WeatherForecastDay, WeatherRegime, WeatherSummary } from '../types/coffee';

export const ADM4_CODE_REGEX = /^\d{2}\.\d{2}\.\d{2}\.\d{4}$/;

export function normalizeBmkgAdm4(code?: string | null): string | undefined {
  if (typeof code !== 'string') return undefined;
  const trimmed = code.trim();
  if (!ADM4_CODE_REGEX.test(trimmed)) return undefined;
  return trimmed;
}

export function mapBmkgWeatherCodeToWmo(bmkgCode?: number | string | null, desc?: string | null): number {
  const numeric = Number(bmkgCode);
  const lower = (desc || '').toLowerCase();

  if (Number.isFinite(numeric)) {
    if (numeric === 0) return 0;
    if (numeric === 1 || numeric === 2) return 2;
    if (numeric === 3 || numeric === 4) return 3;
    if (numeric === 5 || numeric === 10 || numeric === 45) return 45;
    if (numeric === 60 || numeric === 61) return 61;
    if (numeric === 63 || numeric === 65) return 63;
    if (numeric === 80) return 80;
    if (numeric === 95 || numeric === 97) return 95;
  }

  if (lower.includes('petir') || lower.includes('thunder')) return 95;
  if (lower.includes('lebat') || lower.includes('heavy')) return 63;
  if (lower.includes('hujan') || lower.includes('rain')) return 61;
  if (lower.includes('kabut') || lower.includes('fog') || lower.includes('asap')) return 45;
  if (lower.includes('cerah berawan')) return 2;
  if (lower.includes('berawan') || lower.includes('mendung')) return 3;
  return 1;
}

export interface RawBmkgSlot {
  local_datetime?: string;
  utc_datetime?: string;
  datetime?: string;
  t?: number;
  tp?: number;
  hu?: number;
  weather?: number | string;
  weather_desc?: string;
}

/**
 * Aggregates BMKG 3-hourly forecast slots (typically 3 days) into daily summaries.
 */
export function mapBmkgSlotsToDaily(cuacaGroups: unknown): WeatherForecastDay[] {
  if (!Array.isArray(cuacaGroups)) return [];

  const flatSlots: RawBmkgSlot[] = [];
  for (const item of cuacaGroups) {
    if (Array.isArray(item)) {
      for (const sub of item) {
        if (sub && typeof sub === 'object') flatSlots.push(sub as RawBmkgSlot);
      }
    } else if (item && typeof item === 'object') {
      flatSlots.push(item as RawBmkgSlot);
    }
  }

  const byDate = new Map<string, RawBmkgSlot[]>();
  for (const slot of flatSlots) {
    const dt = slot.local_datetime || slot.datetime || slot.utc_datetime || '';
    const dateKey = dt.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
    const list = byDate.get(dateKey) || [];
    list.push(slot);
    byDate.set(dateKey, list);
  }

  const sortedDates = Array.from(byDate.keys()).sort();
  return sortedDates.map((date) => {
    const slots = byDate.get(date) || [];
    const temps = slots.map((s) => Number(s.t)).filter((n) => Number.isFinite(n));
    const humidities = slots.map((s) => Number(s.hu)).filter((n) => Number.isFinite(n));
    const rainSum = slots.reduce((sum, s) => {
      const tp = Number(s.tp);
      return sum + (Number.isFinite(tp) && tp > 0 ? tp : 0);
    }, 0);

    // Pick representative slot: highest precipitation or midday slot (~12:00/15:00) for weather description
    let repSlot = slots[Math.floor(slots.length / 2)] || slots[0];
    let maxSlotRain = -1;
    for (const s of slots) {
      const tp = Number(s.tp) || 0;
      if (tp > maxSlotRain) {
        maxSlotRain = tp;
        repSlot = s;
      }
    }

    const tempMax = temps.length > 0 ? Math.max(...temps) : 27;
    const tempMin = temps.length > 0 ? Math.min(...temps) : 18;
    const humidityAvg =
      humidities.length > 0 ? Math.round(humidities.reduce((a, b) => a + b, 0) / humidities.length) : undefined;

    return {
      date,
      tempMax: Number(tempMax.toFixed(1)),
      tempMin: Number(tempMin.toFixed(1)),
      precipitationMm: Number(rainSum.toFixed(1)),
      weatherCode: mapBmkgWeatherCodeToWmo(repSlot?.weather, repSlot?.weather_desc),
      weatherDesc: repSlot?.weather_desc?.trim() || undefined,
      humidityAvg,
      source: 'bmkg',
      slotsCount: slots.length,
    };
  });
}

export function evaluateWeatherRegime(total5DayRainMm: number): {
  recommendedRegime: WeatherRegime;
  advisory: string;
} {
  if (total5DayRainMm > 120) {
    return {
      recommendedRegime: 'hujan_lebat',
      advisory:
        'Curah hujan 5 hari > 120 mm. Tunda pemupukan tabur permukaan dan semprot daun; prioritaskan drainase/rorak dan waspadai karat daun & jamur upas.',
    };
  }
  if (total5DayRainMm < 10) {
    return {
      recommendedRegime: 'kemarau',
      advisory:
        'Curah hujan 5 hari < 10 mm (kering). Kondisi ideal untuk penjemuran gabah/cherry di para-para, namun tunda tabur pupuk kimia kering dan jaga mulsa.',
    };
  }
  return {
    recommendedRegime: 'optimal',
    advisory:
      'Curah hujan 5 hari ke depan tergolong lembap optimal untuk pemupukan piringan dan aplikasi agens hayati.',
  };
}

export function mergeHybrid5DayForecast(params: {
  bmkgDays: WeatherForecastDay[];
  openMeteoDays: WeatherForecastDay[];
  latitude: number;
  longitude: number;
  fetchedAt?: string;
  adm4Code?: string;
  adm4Label?: string;
  bmkgNote?: string;
  bmkgCentroid?: { lat: number; lng: number };
}): WeatherSummary {
  const { bmkgDays, openMeteoDays, latitude, longitude, fetchedAt, adm4Code, adm4Label, bmkgNote, bmkgCentroid } =
    params;

  const dayMap = new Map<string, WeatherForecastDay>();

  // Fill Open-Meteo baseline (up to 5 days)
  for (const d of openMeteoDays.slice(0, 5)) {
    dayMap.set(d.date, { ...d, source: 'open_meteo' });
  }

  // Overlay up to first 3 BMKG days as authoritative national forecast.
  // If today's BMKG response only has <= 2 remaining evening slots (< 6 hours),
  // safeguard full-day precipitation & temp envelope using Open-Meteo's 24h baseline.
  const bmkgPriority = bmkgDays.slice(0, 3);
  for (const d of bmkgPriority) {
    const existingOm = dayMap.get(d.date);
    if (existingOm && d.slotsCount !== undefined && d.slotsCount <= 2) {
      dayMap.set(d.date, {
        ...d,
        precipitationMm: Number(Math.max(d.precipitationMm, existingOm.precipitationMm).toFixed(1)),
        tempMax: Number(Math.max(d.tempMax, existingOm.tempMax).toFixed(1)),
        tempMin: Number(Math.min(d.tempMin, existingOm.tempMin).toFixed(1)),
        source: 'bmkg',
      });
    } else {
      dayMap.set(d.date, { ...d, source: 'bmkg' });
    }
  }

  const mergedDays = Array.from(dayMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);

  const hasBmkg = mergedDays.some((d) => d.source === 'bmkg');
  const hasOpenMeteo = mergedDays.some((d) => d.source === 'open_meteo');
  const sourceMode: WeatherSummary['sourceMode'] =
    hasBmkg && hasOpenMeteo ? 'bmkg_hybrid' : hasBmkg ? 'bmkg_only' : 'open_meteo_only';

  const total5DayRainMm = Number(mergedDays.reduce((s, d) => s + d.precipitationMm, 0).toFixed(1));
  const { recommendedRegime, advisory } = evaluateWeatherRegime(total5DayRainMm);

  return {
    latitude,
    longitude,
    fetchedAt: fetchedAt || new Date().toISOString(),
    total5DayRainMm,
    recommendedRegime,
    advisory,
    days: mergedDays,
    sourceMode,
    adm4Code,
    adm4Label,
    bmkgNote,
    ...(bmkgCentroid ? { bmkgCentroid } : {}),
  };
}
