import React, { useMemo, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { Navigation } from 'lucide-react';
import { Donation } from '../types';
import { formatCategory } from '../lib/format';

function makePin(color: string, label: string) {
  return L.divIcon({
    className: 'custom-map-pin',
    html: `<div style="
      width: 30px; height: 30px; border-radius: 999px;
      background: ${color}; color: #fff; border: 2.5px solid #fff;
      display: flex; align-items: center; justify-content: center;
      font-size: 11px; font-weight: 800; box-shadow: 0 3px 10px rgba(0,0,0,0.22);
    ">${label}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -14],
  });
}

const PIN_FOOD_GREEN = makePin('#0E5A43', 'F');
const PIN_FOOD_ORANGE = makePin('#D65F27', 'F');
const PIN_FOOD_RED = makePin('#C0392B', '!');
const PIN_DONOR = makePin('#1E3A2F', 'D');
const PIN_NGO = makePin('#2563EB', 'N');
const PIN_USER = makePin('#0F221A', '★');

interface RoutePair {
  id: number | string;
  label: string;
  from: [number, number];
  to: [number, number];
}

interface LiveMapProps {
  center?: [number, number];
  zoom?: number;
  height?: string;
  fitBoundsPoints?: Array<[number, number]>;
  donors?: Array<{ id: number; name: string; type: string; address: string; latitude: number; longitude: number }>;
  ngos?: Array<{ id: number; name: string; type: string; verification_status?: string; address: string; latitude: number; longitude: number; capacity_servings?: number }>;
  donations?: Donation[];
  routes?: RoutePair[];
  selectedLocation?: [number, number] | null;
  onSelectLocation?: (lat: number, lon: number) => void;
}

const LocationPickerEvents: React.FC<{ onPick: (lat: number, lon: number) => void }> = ({ onPick }) => {
  useMapEvents({
    click(e) {
      onPick(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
    },
  });
  return null;
};

const MapViewportController: React.FC<{
  center: [number, number];
  zoom: number;
  fitPoints?: Array<[number, number]>;
}> = ({ center, zoom, fitPoints }) => {
  const map = useMap();
  const centerKey = `${center[0].toFixed(4)},${center[1].toFixed(4)},${zoom}`;
  const fitKey = fitPoints && fitPoints.length > 0 ? `${fitPoints.length}-${fitPoints[0][0].toFixed(2)}` : '';

  useEffect(() => {
    if (fitPoints && fitPoints.length >= 2) {
      const bounds = L.latLngBounds(fitPoints);
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 13 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  useEffect(() => {
    if (!fitPoints || fitPoints.length < 2) {
      map.flyTo(center, zoom, { duration: 0.7 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centerKey]);

  return null;
};

export const LiveMap: React.FC<LiveMapProps> = ({
  center = [22.9734, 78.6569], // Center of India default when showing multi-city view
  zoom = 5,
  height = '420px',
  fitBoundsPoints,
  donors = [],
  ngos = [],
  donations = [],
  routes = [],
  selectedLocation = null,
  onSelectLocation,
}) => {
  const mapCenter = useMemo<[number, number]>(() => selectedLocation || center, [center, selectedLocation]);
  const effectiveZoom = selectedLocation ? Math.max(zoom, 12) : zoom;

  return (
    <div className="overflow-hidden rounded-2xl border border-cream-300 bg-white shadow-card" style={{ height }}>
      <MapContainer center={mapCenter} zoom={effectiveZoom} scrollWheelZoom={true} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapViewportController center={mapCenter} zoom={effectiveZoom} fitPoints={fitBoundsPoints} />

        {onSelectLocation && <LocationPickerEvents onPick={onSelectLocation} />}

        {selectedLocation && (
          <Marker position={selectedLocation} icon={PIN_USER}>
            <Popup>
              <div className="text-xs font-semibold text-ink-900">
                Selected location
                <div className="font-normal text-ink-500">
                  {selectedLocation[0].toFixed(4)}, {selectedLocation[1].toFixed(4)}
                </div>
              </div>
            </Popup>
          </Marker>
        )}

        {donors.map((d) => (
          <Marker key={`donor-${d.id}`} position={[d.latitude, d.longitude]} icon={PIN_DONOR}>
            <Popup>
              <div className="min-w-[160px] text-xs">
                <div className="text-[10px] font-bold uppercase tracking-wide text-emeraldBrand-700">Donor · {d.type}</div>
                <div className="mt-0.5 font-bold text-ink-900">{d.name}</div>
                <div className="text-ink-500">{d.address}</div>
              </div>
            </Popup>
          </Marker>
        ))}

        {ngos.map((n) => (
          <Marker key={`ngo-${n.id}`} position={[n.latitude, n.longitude]} icon={PIN_NGO}>
            <Popup>
              <div className="min-w-[170px] text-xs">
                <div className="text-[10px] font-bold uppercase tracking-wide text-blue-700">
                  NGO · {n.verification_status === 'verified' ? 'Verified' : 'Pending'}
                </div>
                <div className="mt-0.5 font-bold text-ink-900">{n.name}</div>
                <div className="text-ink-500">{n.address}</div>
                {n.capacity_servings && (
                  <div className="mt-1 font-medium text-ink-700">Capacity: {n.capacity_servings} meals/day</div>
                )}
              </div>
            </Popup>
          </Marker>
        ))}

        {donations.map((don) => {
          const icon =
            don.urgency === 'red' ? PIN_FOOD_RED : don.urgency === 'orange' ? PIN_FOOD_ORANGE : PIN_FOOD_GREEN;
          const gmaps = `https://www.google.com/maps/dir/?api=1&destination=${don.latitude},${don.longitude}&travelmode=driving`;
          return (
            <Marker key={`don-${don.id}`} position={[don.latitude, don.longitude]} icon={icon}>
              <Popup>
                <div className="min-w-[190px] text-xs">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-harvest-600">
                    {formatCategory(don.category)} · {don.quantity_kg} kg · {don.city}
                  </div>
                  <div className="mt-0.5 font-bold text-ink-900">{don.title}</div>
                  <div className="text-ink-500">{don.donor_name}</div>
                  <div className="mt-1 text-ink-700">{don.servings_count} meals · {don.pickup_address}</div>
                  <a
                    href={gmaps}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1 font-semibold text-emeraldBrand-700 hover:underline"
                  >
                    <Navigation className="h-3 w-3" /> Open Google Maps
                  </a>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {routes.map((r) => (
          <Polyline
            key={r.id}
            positions={[r.from, r.to]}
            pathOptions={{ color: '#0E5A43', weight: 4, dashArray: '8, 8', opacity: 0.85 }}
          />
        ))}
      </MapContainer>
    </div>
  );
};
