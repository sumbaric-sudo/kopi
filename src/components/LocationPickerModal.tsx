import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ExternalLink,
  Layers,
  LocateFixed,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  COFFEE_REGION_PRESETS,
  buildGoogleMapsExternalUrl,
  buildGoogleMapsSatelliteEmbedUrl,
  isShortGoogleMapsUrl,
  latLngToTileFraction,
  parseCoordinatesInput,
  tileFractionToLatLng,
} from '../domain/locationUtils';
import { BmkgAdm4Selector } from './BmkgAdm4Selector';

export type LocationPickerTab = 'gps' | 'manual' | 'map' | 'bmkg';
type MapViewMode = 'osm' | 'google_sat';
type GoogleSatLayer = 'k' | 'h' | 'm';

interface LocationPickerModalProps {
  initialLat: number;
  initialLng: number;
  initialAdm4Code?: string;
  initialAdm4Label?: string;
  initialTab?: LocationPickerTab;
  initialMapView?: MapViewMode;
  blockName: string;
  onClose: () => void;
  onApplyCoordinates: (
    lat: number,
    lng: number,
    bmkgAdm4Code?: string,
    bmkgAdm4Label?: string
  ) => Promise<void>;
}

export const LocationPickerModal: React.FC<LocationPickerModalProps> = ({
  initialLat,
  initialLng,
  initialAdm4Code,
  initialAdm4Label,
  initialTab = 'gps',
  initialMapView = 'osm',
  blockName,
  onClose,
  onApplyCoordinates,
}) => {
  const [activeTab, setActiveTab] = useState<LocationPickerTab>(initialTab);
  const [mapView, setMapView] = useState<MapViewMode>(initialMapView);
  const [satLayer, setSatLayer] = useState<GoogleSatLayer>('k');
  const [satZoom, setSatZoom] = useState<number>(16);

  const [lat, setLat] = useState<number>(Number.isFinite(initialLat) ? initialLat : -7.2465);
  const [lng, setLng] = useState<number>(Number.isFinite(initialLng) ? initialLng : 110.0954);
  const [rawCoordInput, setRawCoordInput] = useState(
    `${(Number.isFinite(initialLat) ? initialLat : -7.2465).toFixed(4)}, ${(Number.isFinite(initialLng) ? initialLng : 110.0954).toFixed(4)}`
  );
  const [adm4Code, setAdm4Code] = useState<string | undefined>(initialAdm4Code);
  const [adm4Label, setAdm4Label] = useState<string | undefined>(initialAdm4Label);

  const [zoom, setZoom] = useState<number>(12);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [ipLocLoading, setIpLocLoading] = useState(false);
  const [gpsBlockedContext, setGpsBlockedContext] = useState<'none' | 'iframe' | 'permission'>('none');
  const [resolvingLink, setResolvingLink] = useState(false);
  const [satLoaded, setSatLoaded] = useState(false);
  const [satLoadTimedOut, setSatLoadTimedOut] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [tileErrorCount, setTileErrorCount] = useState(0);

  const isEmbeddedIframe = typeof window !== 'undefined' && window.self !== window.top;
  const googleMapsUrl = buildGoogleMapsExternalUrl(lat, lng);
  const googleSatEmbedUrl = buildGoogleMapsSatelliteEmbedUrl(lat, lng, satZoom, satLayer);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // Reset OSM tile error budget when location or zoom changes
  useEffect(() => {
    setTileErrorCount(0);
  }, [lat, lng, zoom, mapView]);

  // Track Google Maps Satellite iframe loading state + soft timeout hint
  useEffect(() => {
    if (activeTab !== 'map' || mapView !== 'google_sat') return;
    setSatLoaded(false);
    setSatLoadTimedOut(false);
    const timer = window.setTimeout(() => {
      setSatLoadTimedOut(true);
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [activeTab, mapView, googleSatEmbedUrl]);

  const syncCoordText = (nextLat: number, nextLng: number) => {
    setLat(nextLat);
    setLng(nextLng);
    setRawCoordInput(`${nextLat.toFixed(4)}, ${nextLng.toFixed(4)}`);
  };

  const handleTabSwitch = (nextTab: LocationPickerTab) => {
    // Auto-apply any valid un-submitted coordinates/URLs typed in Tab 2 before leaving
    if (activeTab === 'manual') {
      const parsed = parseCoordinatesInput(rawCoordInput);
      if (parsed) {
        syncCoordText(parsed.lat, parsed.lng);
      }
    }
    setActiveTab(nextTab);
  };

  const handleDetectGps = async () => {
    setErrorMsg(null);
    setFeedback(null);
    setGpsBlockedContext('none');

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setGpsBlockedContext('permission');
      setErrorMsg('Deteksi GPS membutuhkan koneksi aman (HTTPS). Gunakan Perkiraan Lokasi Jaringan atau pilih di Peta/Desa BMKG.');
      return;
    }

    if (!navigator.geolocation) {
      setGpsBlockedContext('permission');
      setErrorMsg('Browser tidak mendukung deteksi GPS langsung. Gunakan Perkiraan Lokasi Jaringan, tab Koordinat, atau Peta.');
      return;
    }

    // Check browser Permissions API before invoking getCurrentPosition if available
    try {
      if (navigator.permissions?.query) {
        const perm = await navigator.permissions.query({ name: 'geolocation' });
        if (perm.state === 'denied') {
          if (isEmbeddedIframe) {
            setGpsBlockedContext('iframe');
            setErrorMsg(
              'Jendela pratinjau (iframe) memblokir izin GPS browser secara bawaan. Buka di Tab Baru untuk GPS akurat atau gunakan Perkiraan Lokasi Jaringan / Peta / Desa BMKG di bawah.'
            );
          } else {
            setGpsBlockedContext('permission');
            setErrorMsg(
              'Izin lokasi GPS diblokir di pengaturan browser. Klik ikon gembok di bilah alamat untuk mengizinkan Lokasi, atau pakai Perkiraan Lokasi Jaringan / Peta di bawah.'
            );
          }
          return;
        }
      }
    } catch {
      // Permissions API optional; proceed to navigator.geolocation.getCurrentPosition
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(4));
        const nextLng = Number(pos.coords.longitude.toFixed(4));
        syncCoordText(nextLat, nextLng);
        setGpsBlockedContext('none');
        setFeedback(`Lokasi GPS terdeteksi (akurasi ±${Math.round(pos.coords.accuracy)} m).`);
        setGpsLoading(false);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          if (isEmbeddedIframe) {
            setGpsBlockedContext('iframe');
            setErrorMsg(
              'Akses GPS ditolak oleh pembatasan jendela pratinjau (iframe). Buka aplikasi di Tab Baru untuk GPS perangkat, atau gunakan tombol alternatif di bawah.'
            );
          } else {
            setGpsBlockedContext('permission');
            setErrorMsg(
              'Izin lokasi GPS ditolak browser. Aktifkan izin lokasi di pengaturan situs (ikon gembok URL) atau gunakan tombol alternatif di bawah.'
            );
          }
        } else if (err.code === err.TIMEOUT) {
          setErrorMsg('Sinyal GPS timeout. Coba lagi di ruang terbuka atau pilih langsung lewat Peta / Desa BMKG.');
        } else {
          setErrorMsg('Posisi GPS belum tersedia saat ini. Gunakan Perkiraan Lokasi Jaringan, Peta Satelit, atau Desa BMKG.');
        }
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleDetectIpLocation = async () => {
    setErrorMsg(null);
    setFeedback(null);
    setIpLocLoading(true);
    try {
      const resp = await fetch('/api/location/ip');
      const json = (await resp.json()) as {
        lat?: number;
        lng?: number;
        city?: string;
        region?: string;
        country?: string;
        error?: string;
      };
      if (!resp.ok || typeof json.lat !== 'number' || typeof json.lng !== 'number') {
        throw new Error(json.error || 'Gagal memperkirakan lokasi jaringan.');
      }
      syncCoordText(json.lat, json.lng);
      setGpsBlockedContext('none');
      const place = [json.city, json.region, json.country].filter(Boolean).join(', ');
      setFeedback(
        `Perkiraan lokasi jaringan diterapkan${place ? ` (${place})` : ''}. Untuk presisi kebun, rapikan titik pin pada tab 3. Peta & Satelit atau 4. Desa BMKG.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca perkiraan lokasi jaringan.');
    } finally {
      setIpLocLoading(false);
    }
  };

  const resolveInputCoords = async (text: string): Promise<{ lat: number; lng: number } | null> => {
    const direct = parseCoordinatesInput(text);
    if (direct) return direct;

    if (isShortGoogleMapsUrl(text)) {
      setResolvingLink(true);
      try {
        const resp = await fetch(`/api/maps/resolve?url=${encodeURIComponent(text.trim())}`);
        const json = (await resp.json()) as { lat?: number; lng?: number; error?: string };
        if (!resp.ok || typeof json.lat !== 'number' || typeof json.lng !== 'number') {
          throw new Error(json.error || 'Gagal mengurai tautan pendek Google Maps.');
        }
        return { lat: json.lat, lng: json.lng };
      } finally {
        setResolvingLink(false);
      }
    }
    return null;
  };

  const handleParseManual = async () => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      const parsed = await resolveInputCoords(rawCoordInput);
      if (!parsed) {
        setErrorMsg(
          'Format tidak dikenali. Masukkan "lintang, bujur" (mis. -7.2465, 110.0954), koordinat DMS, atau tautan Google Maps.'
        );
        return;
      }
      syncCoordText(parsed.lat, parsed.lng);
      setFeedback(`Koordinat terbaca: ${parsed.lat.toFixed(4)}, ${parsed.lng.toFixed(4)}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca tautan Google Maps.');
    }
  };

  // Slippy 3x3 tile calculation for Map Tab
  const centerTile = latLngToTileFraction(lat, lng, zoom);
  const baseTileX = Math.floor(centerTile.x);
  const baseTileY = Math.floor(centerTile.y);
  const maxTileIdx = Math.pow(2, zoom) - 1;
  const pinLeftPct = ((centerTile.x - (baseTileX - 1)) / 3) * 100;
  const pinTopPct = ((centerTile.y - (baseTileY - 1)) / 3) * 100;

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    const relY = (e.clientY - rect.top) / Math.max(1, rect.height);
    const clickedTileX = baseTileX - 1 + relX * 3;
    const clickedTileY = baseTileY - 1 + relY * 3;
    const coords = tileFractionToLatLng(clickedTileX, clickedTileY, zoom);
    syncCoordText(coords.lat, coords.lng);
    setFeedback(`Pin peta digeser ke ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}.`);
    setErrorMsg(null);
  };

  const handlePanMap = (dLatSign: number, dLngSign: number) => {
    const stepDeg = 180 / Math.pow(2, zoom);
    const nextLat = Number(Math.max(-85, Math.min(85, lat + dLatSign * stepDeg * 0.45)).toFixed(4));
    const nextLng = Number(Math.max(-180, Math.min(180, lng + dLngSign * stepDeg * 0.45)).toFixed(4));
    syncCoordText(nextLat, nextLng);
  };

  const handleSave = async () => {
    setErrorMsg(null);
    setSaving(true);
    try {
      let finalLat = lat;
      let finalLng = lng;
      if (activeTab === 'manual') {
        const parsedFromBox = await resolveInputCoords(rawCoordInput);
        if (parsedFromBox) {
          finalLat = parsedFromBox.lat;
          finalLng = parsedFromBox.lng;
        }
      }
      if (!Number.isFinite(finalLat) || !Number.isFinite(finalLng)) {
        setErrorMsg('Koordinat lokasi belum valid.');
        return;
      }
      await onApplyCoordinates(finalLat, finalLng, adm4Code, adm4Label);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan koordinat lahan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="loc-picker-title"
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/55 p-2.5 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-5 space-y-3 my-auto max-h-[92dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-2.5">
          <div>
            <h2 id="loc-picker-title" className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#1B4332] dark:text-emerald-400 shrink-0" aria-hidden="true" />
              Atur Lokasi, Satelit &amp; Desa BMKG — {blockName}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Padukan koordinat kebun + kode desa Kemendagri (adm4) agar prakiraan BMKG &amp; Open-Meteo selaras.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pemilih lokasi"
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4 Methods Switcher */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs">
          <button
            type="button"
            onClick={() => handleTabSwitch('gps')}
            className={`min-h-[34px] px-2 py-1 rounded-lg font-semibold transition-colors ${
              activeTab === 'gps' ? 'bg-[#1B4332] text-white' : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            1. Auto GPS
          </button>
          <button
            type="button"
            onClick={() => handleTabSwitch('manual')}
            className={`min-h-[34px] px-2 py-1 rounded-lg font-semibold transition-colors ${
              activeTab === 'manual' ? 'bg-[#1B4332] text-white' : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            2. Koordinat / Link
          </button>
          <button
            type="button"
            onClick={() => handleTabSwitch('map')}
            className={`min-h-[34px] px-2 py-1 rounded-lg font-semibold transition-colors ${
              activeTab === 'map' ? 'bg-[#1B4332] text-white' : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            3. Peta &amp; Satelit
          </button>
          <button
            type="button"
            onClick={() => handleTabSwitch('bmkg')}
            className={`min-h-[34px] px-2 py-1 rounded-lg font-semibold transition-colors ${
              activeTab === 'bmkg' ? 'bg-[#1B4332] text-white' : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            4. Desa BMKG
          </button>
        </div>

        {errorMsg && (
          <div role="alert" className="p-2.5 rounded-xl border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
            {errorMsg}
          </div>
        )}
        {feedback && (
          <div role="status" className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Method 1: Auto GPS + Network IP & New-Tab Recovery */}
        {activeTab === 'gps' && (
          <div className="space-y-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Gunakan GPS perangkat saat berada di kebun, atau pakai perkiraan lokasi jaringan / buka di tab baru apabila browser membatasi GPS dalam pratinjau tersemat.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleDetectGps()}
                disabled={gpsLoading}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1B4332] text-white text-xs font-bold hover:bg-[#143326] disabled:opacity-60 flex items-center gap-2"
              >
                <LocateFixed className="w-4 h-4" aria-hidden="true" />
                {gpsLoading ? 'Mendeteksi GPS...' : 'Deteksi Lokasi Saat Ini'}
              </button>
              <button
                type="button"
                onClick={() => void handleDetectIpLocation()}
                disabled={ipLocLoading}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:border-[#1B4332] disabled:opacity-60 flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${ipLocLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                {ipLocLoading ? 'Mencari Lokasi Jaringan...' : 'Perkiraan Lokasi (IP)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('map');
                  setMapView('google_sat');
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:border-[#1B4332] flex items-center gap-1.5"
              >
                <Layers className="w-3.5 h-3.5 text-[#1B4332] dark:text-emerald-400" aria-hidden="true" />
                Pilih di Peta Satelit
              </button>
            </div>

            {(isEmbeddedIframe || gpsBlockedContext !== 'none') && (
              <div className="p-3 rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 text-[11px] text-amber-900 dark:text-amber-200 space-y-2">
                <p className="font-semibold">
                  {gpsBlockedContext === 'iframe' || isEmbeddedIframe
                    ? 'Tip Pratinjau Tersemat: Izin GPS browser sering dibatasi di dalam frame pratinjau.'
                    : 'Panduan Mengaktifkan GPS Browser:'}
                </p>
                <p className="leading-relaxed">
                  {gpsBlockedContext === 'permission'
                    ? 'Klik ikon gembok di bilah alamat browser → Izin Situs → Lokasi → Izinkan, lalu tekan Deteksi Lokasi lagi.'
                    : 'Anda dapat membuka aplikasi di tab penuh agar GPS akurat berjalan, atau langsung memilih desa/titik satelit di tab sebelah.'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {typeof window !== 'undefined' && (
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1B4332] text-white font-semibold hover:bg-[#143326]"
                    >
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      Buka di Tab Baru (GPS Akurat)
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab('bmkg')}
                    className="px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white/80 dark:bg-slate-900 font-semibold"
                  >
                    Pilih Desa BMKG
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('manual')}
                    className="px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white/80 dark:bg-slate-900 font-semibold"
                  >
                    Tempel Link / Koordinat
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Method 2: Manual / Google Maps Link (supports short links & DMS) + Presets */}
        {activeTab === 'manual' && (
          <div className="space-y-2.5 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
            <div>
              <label htmlFor="loc-raw-input" className="block text-xs font-semibold mb-1">
                Koordinat (Lat, Lng), DMS, atau Tautan Google Maps (termasuk maps.app.goo.gl)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  id="loc-raw-input"
                  type="text"
                  value={rawCoordInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRawCoordInput(val);
                    const parsed = parseCoordinatesInput(val);
                    if (parsed) {
                      setLat(parsed.lat);
                      setLng(parsed.lng);
                    }
                  }}
                  placeholder="-7.2465, 110.0954 atau https://maps.app.goo.gl/..."
                  className="flex-1 min-w-[200px] min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
                <button
                  type="button"
                  disabled={resolvingLink}
                  onClick={() => void handleParseManual()}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1B4332] text-white text-xs font-semibold hover:bg-[#143326] disabled:opacity-60 flex items-center gap-1"
                >
                  {resolvingLink && <RefreshCw className="w-3 h-3 animate-spin" aria-hidden="true" />}
                  {resolvingLink ? 'Mengurai...' : 'Terapkan Teks'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="loc-lat" className="block text-[11px] font-semibold mb-1">Latitude (Lintang)</label>
                <input
                  id="loc-lat"
                  type="number"
                  step="0.0001"
                  min={-90}
                  max={90}
                  value={lat}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isFinite(n)) syncCoordText(Math.max(-90, Math.min(90, n)), lng);
                  }}
                  className="w-full min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="loc-lng" className="block text-[11px] font-semibold mb-1">Longitude (Bujur)</label>
                <input
                  id="loc-lng"
                  type="number"
                  step="0.0001"
                  min={-180}
                  max={180}
                  value={lng}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isFinite(n)) syncCoordText(lat, Math.max(-180, Math.min(180, n)));
                  }}
                  className="w-full min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Preset Cepat Sentra Kopi Nusantara (Koordinat + Desa BMKG):
              </p>
              <div className="flex flex-wrap gap-1">
                {COFFEE_REGION_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      syncCoordText(p.lat, p.lng);
                      setAdm4Code(p.adm4Code);
                      setAdm4Label(p.adm4Label);
                      setFeedback(`Koordinat & desa BMKG diatur ke sentra ${p.label} (${p.adm4Code}).`);
                    }}
                    className={`px-2 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                      adm4Code === p.adm4Code
                        ? 'border-[#1B4332] bg-[#1B4332] text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#1B4332]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Method 3: Interactive Slippy Map (OSM) + Free Keyless Google Maps Satellite Embed */}
        {activeTab === 'map' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setMapView('osm')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                    mapView === 'osm'
                      ? 'bg-[#1B4332] text-white'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Pin Interaktif (OSM)
                </button>
                <button
                  type="button"
                  onClick={() => setMapView('google_sat')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                    mapView === 'google_sat'
                      ? 'bg-[#1B4332] text-white'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Satelit Google Maps (Gratis)
                </button>
              </div>

              {mapView === 'osm' ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handlePanMap(1, 0)}
                    aria-label="Geser peta ke utara"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePanMap(-1, 0)}
                    aria-label="Geser peta ke selatan"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePanMap(0, -1)}
                    aria-label="Geser peta ke barat"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePanMap(0, 1)}
                    aria-label="Geser peta ke timur"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(5, z - 1))}
                    aria-label="Perkecil peta"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(16, z + 1))}
                    aria-label="Perbesar peta"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSatLayer('k')}
                    className={`px-2 py-1 rounded border font-semibold ${
                      satLayer === 'k'
                        ? 'border-[#1B4332] bg-[#1B4332] text-white'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Satelit
                  </button>
                  <button
                    type="button"
                    onClick={() => setSatLayer('h')}
                    className={`px-2 py-1 rounded border font-semibold ${
                      satLayer === 'h'
                        ? 'border-[#1B4332] bg-[#1B4332] text-white'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Hibrid
                  </button>
                  <button
                    type="button"
                    onClick={() => setSatLayer('m')}
                    className={`px-2 py-1 rounded border font-semibold ${
                      satLayer === 'm'
                        ? 'border-[#1B4332] bg-[#1B4332] text-white'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Jalan
                  </button>
                  <button
                    type="button"
                    onClick={() => setSatZoom((z) => Math.max(11, z - 1))}
                    aria-label="Perkecil pratinjau satelit"
                    className="p-1.5 rounded border border-slate-200 dark:border-slate-700"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="font-mono tabular-nums px-1 text-slate-500">z{satZoom}</span>
                  <button
                    type="button"
                    onClick={() => setSatZoom((z) => Math.min(19, z + 1))}
                    aria-label="Perbesar pratinjau satelit"
                    className="p-1.5 rounded border border-slate-200 dark:border-slate-700"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>

            {mapView === 'osm' ? (
              <div
                role="button"
                tabIndex={0}
                aria-label="Peta interaktif pemilihan koordinat lahan kopi"
                onClick={handleMapClick}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp') handlePanMap(1, 0);
                  if (e.key === 'ArrowDown') handlePanMap(-1, 0);
                  if (e.key === 'ArrowLeft') handlePanMap(0, -1);
                  if (e.key === 'ArrowRight') handlePanMap(0, 1);
                }}
                className="relative w-full h-52 sm:h-60 rounded-xl border border-slate-300 dark:border-slate-700 overflow-hidden cursor-crosshair bg-emerald-950/10 dark:bg-slate-950 select-none"
              >
                {tileErrorCount < 9 ? (
                  <div className="grid grid-cols-3 grid-rows-3 w-full h-full">
                    {[-1, 0, 1].map((dy) =>
                      [-1, 0, 1].map((dx) => {
                        const tx = Math.max(0, Math.min(maxTileIdx, baseTileX + dx));
                        const ty = Math.max(0, Math.min(maxTileIdx, baseTileY + dy));
                        return (
                          <img
                            key={`${zoom}-${tx}-${ty}`}
                            src={`https://tile.openstreetmap.org/${zoom}/${tx}/${ty}.png`}
                            alt=""
                            draggable={false}
                            onError={() => setTileErrorCount((c) => c + 1)}
                            className="w-full h-full object-cover pointer-events-none"
                          />
                        );
                      })
                    )}
                  </div>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-xs text-slate-600 dark:text-slate-300 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:20px_20px]">
                    <p className="font-semibold">Kanvas Koordinat Offline</p>
                    <p>Ketuk titik mana saja di area ini untuk menggeser koordinat pin secara presisi.</p>
                  </div>
                )}

                {/* Pin Overlay */}
                <div
                  className="absolute -translate-x-1/2 -translate-y-full pointer-events-none drop-shadow-md"
                  style={{ left: `${Math.max(4, Math.min(96, pinLeftPct))}%`, top: `${Math.max(8, Math.min(96, pinTopPct))}%` }}
                >
                  <div className="w-7 h-7 rounded-full bg-[#9B2226] border-2 border-white text-white flex items-center justify-center">
                    <MapPin className="w-4 h-4" />
                  </div>
                </div>

                <div className="absolute bottom-2 left-2 px-2 py-1 rounded bg-white/90 dark:bg-slate-900/90 text-[10px] font-mono tabular-nums text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 pointer-events-none">
                  {lat.toFixed(4)}, {lng.toFixed(4)}
                </div>
                <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-white/85 dark:bg-slate-900/85 text-[9px] text-slate-500 pointer-events-none">
                  © OpenStreetMap · Ketuk untuk pindah pin
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="relative w-full h-52 sm:h-60 rounded-xl border border-slate-300 dark:border-slate-700 overflow-hidden bg-slate-100 dark:bg-slate-950">
                  {!satLoaded && (
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-slate-100/90 dark:bg-slate-900/90 p-4 text-center text-xs">
                      <RefreshCw className="w-4 h-4 animate-spin text-[#1B4332] dark:text-emerald-400" aria-hidden="true" />
                      <p className="font-medium text-slate-700 dark:text-slate-200">
                        {satLoadTimedOut
                          ? 'Pratinjau embed Google Maps lambat atau diblokir oleh ekstensi browser.'
                          : 'Memuat citra satelit Google Maps...'}
                      </p>
                      {satLoadTimedOut && (
                        <div className="flex flex-wrap justify-center gap-2">
                          <a
                            href={googleMapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-[#1B4332] text-white font-semibold"
                          >
                            Buka Langsung di Google Maps
                          </a>
                          <button
                            type="button"
                            onClick={() => setMapView('osm')}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
                          >
                            Pakai Pin OSM
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                  <iframe
                    key={googleSatEmbedUrl}
                    src={googleSatEmbedUrl}
                    title={`Pratinjau Satelit Google Maps ${blockName}`}
                    onLoad={() => setSatLoaded(true)}
                    referrerPolicy="no-referrer-when-downgrade"
                    className="w-full h-full border-0"
                  />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Pratinjau satelit Google Maps gratis (tanpa API key). Untuk menggeser titik pin lahan, gunakan{' '}
                  <button
                    type="button"
                    onClick={() => setMapView('osm')}
                    className="font-semibold text-[#1B4332] dark:text-emerald-300 underline"
                  >
                    Pin Interaktif (OSM)
                  </button>
                  .
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#1B4332] dark:text-emerald-300 font-semibold hover:underline flex items-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                Buka &amp; Verifikasi di Google Maps
              </a>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Pin terpilih: {lat.toFixed(4)}, {lng.toFixed(4)}
              </span>
            </div>
          </div>
        )}

        {/* Method 4: BMKG adm4 Region Selector */}
        {activeTab === 'bmkg' && (
          <BmkgAdm4Selector
            adm4Code={adm4Code}
            adm4Label={adm4Label}
            onChange={(code, label, syncedCoords) => {
              setAdm4Code(code);
              setAdm4Label(label);
              if (syncedCoords) {
                syncCoordText(syncedCoords.lat, syncedCoords.lng);
                setFeedback(
                  `Koordinat (${syncedCoords.lat.toFixed(4)}, ${syncedCoords.lng.toFixed(4)}) & desa BMKG diselaraskan ke ${label || code}.`
                );
              } else if (code) {
                setFeedback(`Kode desa BMKG aktif: ${label || code}.`);
              } else {
                setFeedback('Kode desa BMKG dihapus; prakiraan akan memakai Open-Meteo.');
              }
            }}
          />
        )}

        {/* Current Selection Summary + Footer */}
        <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
          <div className="text-xs space-y-0.5 min-w-0">
            <div>
              <span className="text-slate-500 dark:text-slate-400">Koordinat: </span>
              <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                {lat.toFixed(4)}, {lng.toFixed(4)}
              </strong>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-sm">
              Desa BMKG:{' '}
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {adm4Code ? `${adm4Label || adm4Code} (${adm4Code})` : 'Belum dipilih (pakai Open-Meteo)'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={saving || resolvingLink}
              onClick={() => void handleSave()}
              className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#1B4332] text-white text-xs font-bold hover:bg-[#143326] disabled:opacity-60 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              {saving ? 'Menyimpan...' : 'Simpan & Segarkan Cuaca'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
