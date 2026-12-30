import React, { useState } from 'react';
import { Crosshair, Loader2, MapPin, Search } from 'lucide-react';
import { api } from '../lib/api';
import { LiveMap } from './LiveMap';

export interface GeoSelection {
  city: string;
  address: string;
  latitude: number;
  longitude: number;
}

interface SearchHit {
  display_name: string;
  city: string;
  latitude: number;
  longitude: number;
  source?: string;
}

const POPULAR_CITIES: SearchHit[] = [
  { city: 'Delhi', display_name: 'New Delhi, Delhi, India', latitude: 28.6139, longitude: 77.209 },
  { city: 'Mumbai', display_name: 'Mumbai, Maharashtra, India', latitude: 19.076, longitude: 72.8777 },
  { city: 'Bengaluru', display_name: 'Bengaluru, Karnataka, India', latitude: 12.9716, longitude: 77.5946 },
  { city: 'Lucknow', display_name: 'Lucknow, Uttar Pradesh, India', latitude: 26.8467, longitude: 80.9462 },
  { city: 'Hyderabad', display_name: 'Hyderabad, Telangana, India', latitude: 17.385, longitude: 78.4867 },
  { city: 'Pune', display_name: 'Pune, Maharashtra, India', latitude: 18.5204, longitude: 73.8567 },
  { city: 'Jaipur', display_name: 'Jaipur, Rajasthan, India', latitude: 26.9124, longitude: 75.7873 },
  { city: 'Kolkata', display_name: 'Kolkata, West Bengal, India', latitude: 22.5726, longitude: 88.3639 },
];

interface LocationPickerProps {
  value: GeoSelection;
  onChange: (next: GeoSelection) => void;
  showMap?: boolean;
  mapHeight?: string;
  label?: string;
}

export const LocationPicker: React.FC<LocationPickerProps> = ({
  value,
  onChange,
  showMap = true,
  mapHeight = '220px',
  label = 'Location (Search any city, pincode, or address worldwide)',
}) => {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async () => {
    const q = query.trim();
    if (q.length < 2) return;
    setSearching(true);
    setError('');
    try {
      const res = await api.get<{ results: SearchHit[] }>(`/geo/search?q=${encodeURIComponent(q)}`);
      setHits(res.data.results);
      if (res.data.results.length === 0) {
        setError('No matching location found. Try a city name or pincode.');
      }
    } catch {
      setError('Location search failed. You can still pick directly on the map.');
    } finally {
      setSearching(false);
    }
  };

  const applyHit = (hit: SearchHit) => {
    onChange({
      city: hit.city,
      address: hit.display_name,
      latitude: hit.latitude,
      longitude: hit.longitude,
    });
    setHits([]);
    setQuery('');
    setError('');
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lon = Number(pos.coords.longitude.toFixed(5));
        try {
          const res = await api.get<SearchHit>(`/geo/reverse?lat=${lat}&lon=${lon}`);
          onChange({
            city: res.data.city,
            address: res.data.display_name,
            latitude: lat,
            longitude: lon,
          });
        } catch {
          onChange({ ...value, latitude: lat, longitude: lon });
        } finally {
          setLocating(false);
        }
      },
      () => {
        setError('Could not access GPS location. Allow permission or search a city manually.');
        setLocating(false);
      },
      { timeout: 10000 },
    );
  };

  const handleMapClick = async (lat: number, lon: number) => {
    onChange({ ...value, latitude: lat, longitude: lon });
    try {
      const res = await api.get<SearchHit>(`/geo/reverse?lat=${lat}&lon=${lon}`);
      onChange({
        city: res.data.city,
        address: res.data.display_name,
        latitude: lat,
        longitude: lon,
      });
    } catch {
      // keep coordinates even if reverse geocode unavailable
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="fb-label mb-0">{label}</label>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-500 tabular-nums">
          <MapPin className="h-3 w-3 text-emeraldBrand-600" />
          {value.city || 'Any City'} · {value.latitude.toFixed(4)}, {value.longitude.toFixed(4)}
        </span>
      </div>

      {/* Search Bar + GPS Button */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearch();
              }
            }}
            placeholder="Search Delhi, Mumbai, Lucknow, London, pincode..."
            className="fb-input pl-9"
          />
        </div>
        <button
          type="button"
          onClick={handleSearch}
          disabled={searching}
          className="fb-btn-secondary px-3.5 text-xs shrink-0"
        >
          {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search'}
        </button>
        <button
          type="button"
          onClick={handleUseGps}
          disabled={locating}
          className="fb-btn-secondary px-3 text-xs shrink-0"
          title="Detect my current GPS location"
        >
          {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crosshair className="h-4 w-4 text-emeraldBrand-600" />}
          <span className="hidden sm:inline">GPS</span>
        </button>
      </div>

      {/* Search Results Dropdown */}
      {hits.length > 0 && (
        <div className="max-h-44 overflow-y-auto rounded-xl border border-cream-300 bg-white shadow-card divide-y divide-cream-200">
          {hits.map((h, i) => (
            <button
              key={`${h.latitude}-${h.longitude}-${i}`}
              type="button"
              onClick={() => applyHit(h)}
              className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-emeraldBrand-50 transition"
            >
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emeraldBrand-600" />
              <div className="min-w-0">
                <div className="font-bold text-ink-900">{h.city}</div>
                <div className="truncate text-ink-500">{h.display_name}</div>
              </div>
            </button>
          ))}
        </div>
      )}

      {error && <p className="text-[11px] font-medium text-rose-600">{error}</p>}

      {/* Quick City Chips */}
      <div className="flex flex-wrap gap-1.5">
        {POPULAR_CITIES.map((c) => {
          const active = value.city.toLowerCase() === c.city.toLowerCase();
          return (
            <button
              key={c.city}
              type="button"
              onClick={() => applyHit(c)}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                active
                  ? 'border-emeraldBrand-600 bg-emeraldBrand-600 text-white'
                  : 'border-cream-300 bg-white text-ink-600 hover:border-emeraldBrand-400 hover:text-emeraldBrand-800'
              }`}
            >
              {c.city}
            </button>
          );
        })}
      </div>

      {/* Editable City & Street Address */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        <input
          value={value.city}
          onChange={(e) => onChange({ ...value, city: e.target.value })}
          placeholder="City"
          className="fb-input text-xs"
        />
        <input
          value={value.address}
          onChange={(e) => onChange({ ...value, address: e.target.value })}
          placeholder="Full street address / landmark"
          className="fb-input text-xs sm:col-span-2"
        />
      </div>

      {showMap && (
        <LiveMap
          height={mapHeight}
          zoom={12}
          selectedLocation={[value.latitude, value.longitude]}
          onSelectLocation={handleMapClick}
        />
      )}
    </div>
  );
};
