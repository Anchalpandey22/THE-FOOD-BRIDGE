import React, { useEffect, useMemo, useState } from 'react';
import { Crosshair, Globe2, Loader2, Search } from 'lucide-react';
import { Layout } from '../components/Layout';
import { LiveMap } from '../components/LiveMap';
import { api } from '../lib/api';
import { MapData } from '../types';

export const MapExplorerPage: React.FC = () => {
  const [data, setData] = useState<MapData | null>(null);
  const [showDonors, setShowDonors] = useState(true);
  const [showNgos, setShowNgos] = useState(true);
  const [showDonations, setShowDonations] = useState(true);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [focusCenter, setFocusCenter] = useState<[number, number] | null>(null);
  const [focusZoom, setFocusZoom] = useState(5);
  const [fitMode, setFitMode] = useState(true);

  useEffect(() => {
    api.get<MapData>('/donations/map-data').then((r) => setData(r.data)).catch(() => null);
  }, []);

  const allPoints = useMemo<Array<[number, number]>>(() => {
    if (!data) return [];
    const pts: Array<[number, number]> = [];
    if (showDonations) data.donations.forEach((d) => pts.push([d.latitude, d.longitude]));
    if (showDonors) data.donors.forEach((d) => pts.push([d.latitude, d.longitude]));
    if (showNgos) data.ngos.forEach((n) => pts.push([n.latitude, n.longitude]));
    return pts;
  }, [data, showDonations, showDonors, showNgos]);

  const handleJump = async (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setSearching(true);
    try {
      const res = await api.get<{ results: Array<{ latitude: number; longitude: number; city: string }> }>(
        `/geo/search?q=${encodeURIComponent(query.trim())}`,
      );
      const first = res.data.results[0];
      if (first) {
        setFitMode(false);
        setFocusCenter([first.latitude, first.longitude]);
        setFocusZoom(11);
      }
    } finally {
      setSearching(false);
    }
  };

  const handleMyLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setFitMode(false);
      setFocusCenter([pos.coords.latitude, pos.coords.longitude]);
      setFocusZoom(12);
    });
  };

  const handleShowAll = () => {
    setFocusCenter(null);
    setFitMode(true);
  };

  return (
    <Layout
      title="Live Food Redistribution Map"
      subtitle="Pan-India & worldwide OpenStreetMap showing active donors, verified NGOs, and live surplus food."
    >
      <div className="fb-card mb-4 space-y-3 p-4 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={handleJump} className="flex flex-1 min-w-[240px] gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to any city or area (e.g. Delhi, Mumbai, Lucknow, London)..."
                className="fb-input pl-9"
              />
            </div>
            <button type="submit" disabled={searching} className="fb-btn-primary px-4 text-xs">
              {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Go'}
            </button>
          </form>
          <button onClick={handleMyLocation} className="fb-btn-secondary px-3 py-2 text-xs">
            <Crosshair className="h-3.5 w-3.5 text-emeraldBrand-600" /> My Location
          </button>
          <button onClick={handleShowAll} className="fb-btn-secondary px-3 py-2 text-xs">
            <Globe2 className="h-3.5 w-3.5 text-harvest-500" /> Fit All Locations
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-ink-700">
              <input type="checkbox" checked={showDonations} onChange={(e) => setShowDonations(e.target.checked)} className="accent-emeraldBrand-600" />
              <span className="h-3 w-3 rounded-full bg-emeraldBrand-600" /> Food Donations ({data?.donations.length ?? 0})
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-ink-700">
              <input type="checkbox" checked={showDonors} onChange={(e) => setShowDonors(e.target.checked)} className="accent-emeraldBrand-600" />
              <span className="h-3 w-3 rounded-full bg-[#1E3A2F]" /> Donors ({data?.donors.length ?? 0})
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-ink-700">
              <input type="checkbox" checked={showNgos} onChange={(e) => setShowNgos(e.target.checked)} className="accent-blue-600" />
              <span className="h-3 w-3 rounded-full bg-blue-600" /> NGOs ({data?.ngos.length ?? 0})
            </label>
          </div>
          <div className="text-ink-500">Click any pin to inspect details & launch Google Maps navigation</div>
        </div>
      </div>

      <LiveMap
        height="580px"
        center={focusCenter || [22.9734, 78.6569]}
        zoom={focusCenter ? focusZoom : 5}
        fitBoundsPoints={fitMode ? allPoints : undefined}
        donors={showDonors ? data?.donors || [] : []}
        ngos={showNgos ? data?.ngos || [] : []}
        donations={showDonations ? data?.donations || [] : []}
      />
    </Layout>
  );
};
