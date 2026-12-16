export interface CoffeeRegionPreset {
  label: string;
  lat: number;
  lng: number;
  mdpl: number;
  adm4Code: string;
  adm4Label: string;
}

export const COFFEE_REGION_PRESETS: CoffeeRegionPreset[] = [
  {
    label: 'Gayo, Aceh Tengah',
    lat: 4.5972,
    lng: 96.8195,
    mdpl: 1380,
    adm4Code: '11.04.07.2001',
    adm4Label: 'Arul Badak, Pegasing, Kab. Aceh Tengah, Aceh',
  },
  {
    label: 'Temanggung, Jateng',
    lat: -7.2465,
    lng: 110.0954,
    mdpl: 720,
    adm4Code: '33.23.20.2002',
    adm4Label: 'Muncar, Gemawang, Kab. Temanggung, Jawa Tengah',
  },
  {
    label: 'Kintamani, Bali',
    lat: -8.2542,
    lng: 115.3274,
    mdpl: 1250,
    adm4Code: '51.06.04.2001',
    adm4Label: 'Mengani, Kintamani, Kab. Bangli, Bali',
  },
  {
    label: 'Toraja Utara, Sulsel',
    lat: -2.9718,
    lng: 119.9035,
    mdpl: 1450,
    adm4Code: '73.26.02.1001',
    adm4Label: 'Bori, Sesean, Kab. Toraja Utara, Sulawesi Selatan',
  },
  {
    label: 'Lampung Barat',
    lat: -5.0252,
    lng: 104.2211,
    mdpl: 850,
    adm4Code: '18.04.05.1016',
    adm4Label: 'Tugu Sari, Sumber Jaya, Kab. Lampung Barat, Lampung',
  },
  {
    label: 'Ijen / Bondowoso, Jatim',
    lat: -7.9912,
    lng: 114.1725,
    mdpl: 1280,
    adm4Code: '35.11.19.2003',
    adm4Label: 'Jampit, Sempol (Ijen), Kab. Bondowoso, Jawa Timur',
  },
  {
    label: 'Meranti, Riau (Gambut)',
    lat: 0.9922,
    lng: 102.7101,
    mdpl: 12,
    adm4Code: '14.10.01.1001',
    adm4Label: 'Selatpanjang Kota, Tebing Tinggi, Kab. Kep. Meranti, Riau',
  },
];

export interface ParsedCoordinates {
  lat: number;
  lng: number;
}

function isValidLatLng(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

function parseDmsCoordinate(dmsStr: string): number | null {
  const m = dmsStr
    .trim()
    .match(/(\d{1,3})\s*[°º]\s*(\d{1,2})\s*['′’]\s*(\d{1,2}(?:[.,]\d+)?)\s*["″”]\s*([NSEWUTB])/i);
  if (!m) return null;
  const deg = Number(m[1]);
  const min = Number(m[2]);
  const sec = Number(m[3].replace(',', '.'));
  const dir = m[4].toUpperCase();
  if (!Number.isFinite(deg) || !Number.isFinite(min) || !Number.isFinite(sec)) return null;
  let dec = deg + min / 60 + sec / 3600;
  if (dir === 'S' || dir === 'W' || dir === 'B') dec = -dec;
  return dec;
}

export function isShortGoogleMapsUrl(input: string): boolean {
  const trimmed = (input || '').trim();
  return /^https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/maps)\//i.test(trimmed);
}

/**
 * Parses coordinates from raw decimal pairs ("-7.2465, 110.0954"),
 * DMS strings (4°35'49.9"N 96°49'10.2"E), geo: URIs,
 * or Google Maps URLs containing @lat,lng, ?q=lat,lng, ?ll=lat,lng, or !3dLAT!4dLNG.
 */
export function parseCoordinatesInput(input: string): ParsedCoordinates | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;

  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    decoded = trimmed;
  }

  // 1. Google Maps !3dLAT!4dLNG pattern
  const dataMatch = decoded.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/i);
  if (dataMatch) {
    const lat = Number(dataMatch[1]);
    const lng = Number(dataMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat: Number(lat.toFixed(4)), lng: Number(lng.toFixed(4)) };
  }

  // 2. geo:LAT,LNG intent URI
  const geoMatch = decoded.match(/geo:\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/i);
  if (geoMatch) {
    const lat = Number(geoMatch[1]);
    const lng = Number(geoMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat: Number(lat.toFixed(4)), lng: Number(lng.toFixed(4)) };
  }

  // 3. DMS coordinates (e.g., 4°35'49.9"N 96°49'10.2"E)
  const dmsMatches = decoded.match(/\d{1,3}\s*[°º]\s*\d{1,2}\s*['′’]\s*\d{1,2}(?:[.,]\d+)?\s*["″”]\s*[NSEWUTB]/gi);
  if (dmsMatches && dmsMatches.length >= 2) {
    const lat = parseDmsCoordinate(dmsMatches[0]);
    const lng = parseDmsCoordinate(dmsMatches[1]);
    if (lat !== null && lng !== null && isValidLatLng(lat, lng)) {
      return { lat: Number(lat.toFixed(4)), lng: Number(lng.toFixed(4)) };
    }
  }

  // 4. Google Maps @lat,lng or ?q=lat,lng / ?query= / ?ll= / ?center= / destination= or plain "lat, lng"
  const pairMatch = decoded.match(
    /(?:@|[?&](?:q|query|ll|center|sll|destination)=|^|\s)(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)/
  );
  if (pairMatch) {
    const lat = Number(pairMatch[1]);
    const lng = Number(pairMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat: Number(lat.toFixed(4)), lng: Number(lng.toFixed(4)) };
  }

  return null;
}

export function buildGoogleMapsExternalUrl(lat: number, lng: number): string {
  const safeLat = isValidLatLng(lat, lng) ? lat.toFixed(5) : '-2.50000';
  const safeLng = isValidLatLng(lat, lng) ? lng.toFixed(5) : '118.00000';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${safeLat},${safeLng}`)}`;
}

/**
 * Keyless Google Maps Embed URL (0 API key, 0 billing).
 * mapType: 'k' = Satellite, 'h' = Hybrid (satellite + street/village labels), 'm' = Roadmap
 */
export function buildGoogleMapsSatelliteEmbedUrl(
  lat: number,
  lng: number,
  zoom = 16,
  mapType: 'k' | 'h' | 'm' = 'k'
): string {
  const safeLat = isValidLatLng(lat, lng) ? lat.toFixed(5) : '-2.50000';
  const safeLng = isValidLatLng(lat, lng) ? lng.toFixed(5) : '118.00000';
  const safeZoom = Number.isFinite(zoom) ? Math.max(5, Math.min(20, Math.round(zoom))) : 16;
  return `https://maps.google.com/maps?q=${encodeURIComponent(`${safeLat},${safeLng}`)}&t=${mapType}&z=${safeZoom}&hl=id&output=embed`;
}

/**
 * Web Mercator slippy-map projection helpers for OpenStreetMap picker (zero API key required).
 */
export function latLngToTileFraction(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const n = Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * n;
  const latRad = (clampedLat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return { x, y };
}

export function tileFractionToLatLng(tileX: number, tileY: number, zoom: number): ParsedCoordinates {
  const n = Math.pow(2, zoom);
  const lng = (tileX / n) * 360 - 180;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * tileY) / n)));
  const lat = (latRad * 180) / Math.PI;
  return {
    lat: Number(Math.max(-85, Math.min(85, lat)).toFixed(4)),
    lng: Number(Math.max(-180, Math.min(180, lng)).toFixed(4)),
  };
}
