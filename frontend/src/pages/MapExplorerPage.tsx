import React, { useEffect, useState } from 'react';
import { Layout } from '../components/Layout';
import { LiveMap } from '../components/LiveMap';
import { api } from '../lib/api';
import { MapData } from '../types';

export const MapExplorerPage: React.FC = () => {
  const [data, setData] = useState<MapData | null>(null);
  const [showDonors, setShowDonors] = useState(true);
  const [showNgos, setShowNgos] = useState(true);
  const [showDonations, setShowDonations] = useState(true);

  useEffect(() => {
    api.get<MapData>('/donations/map-data').then((r) => setData(r.data)).catch(() => null);
  }, []);

  return (
    <Layout
      title="Live Food Redistribution Map"
      subtitle="Interactive OpenStreetMap displaying active donors, verified NGOs, and live surplus food."
    >
      <div className="fb-card mb-4 flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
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

      <LiveMap
        height="580px"
        zoom={12}
        donors={showDonors ? data?.donors || [] : []}
        ngos={showNgos ? data?.ngos || [] : []}
        donations={showDonations ? data?.donations || [] : []}
      />
    </Layout>
  );
};
