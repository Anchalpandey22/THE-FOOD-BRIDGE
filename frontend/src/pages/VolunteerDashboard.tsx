import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  Navigation,
  QrCode,
  Route,
  ShieldCheck,
  Truck,
  Award,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { LiveMap } from '../components/LiveMap';
import { api, extractErrorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../components/ui/Toast';
import { Delivery } from '../types';
import { formatDateTime, formatStatus, statusColorClass } from '../lib/format';

export const VolunteerDashboard: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifyInputs, setVerifyInputs] = useState<Record<number, { code: string; notes: string }>>({});
  const [toggling, setToggling] = useState(false);

  const loadDeliveries = useCallback(async () => {
    try {
      const res = await api.get<Delivery[]>('/deliveries');
      setDeliveries(res.data);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDeliveries();
  }, [loadDeliveries]);

  const vol = user?.volunteer_profile;

  const toggleAvailability = async () => {
    if (!vol) return;
    setToggling(true);
    try {
      await api.patch('/deliveries/availability', { is_available: !vol.is_available });
      await refreshUser();
      showToast(`Status updated to ${!vol.is_available ? 'Available' : 'Offline'}.`, 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setToggling(false);
    }
  };

  const updateStatus = async (deliveryId: number, status: string) => {
    try {
      await api.patch(`/deliveries/${deliveryId}/status`, { status });
      showToast(`Marked as ${formatStatus(status)}.`, 'success');
      loadDeliveries();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const verifyStep = async (deliveryId: number, purpose: 'pickup' | 'delivery') => {
    const val = verifyInputs[deliveryId]?.code?.trim();
    if (!val) {
      showToast('Enter the 6-digit OTP or scan/paste the QR token.', 'error');
      return;
    }
    const isOtp = /^\d{4,8}$/.test(val);
    try {
      const res = await api.post<{ message: string }>('/verification/verify', {
        delivery_id: deliveryId,
        purpose,
        otp_code: isOtp ? val : undefined,
        qr_token: isOtp ? undefined : val,
        notes: verifyInputs[deliveryId]?.notes || '',
      });
      showToast(res.data.message, 'success');
      setVerifyInputs((prev) => ({ ...prev, [deliveryId]: { code: '', notes: '' } }));
      await Promise.all([loadDeliveries(), refreshUser()]);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const activeDeliveries = deliveries.filter((d) => d.status !== 'delivered' && d.status !== 'cancelled');
  const completedDeliveries = deliveries.filter((d) => d.status === 'delivered');

  const routes = activeDeliveries
    .filter((d) => d.pickup_lat && d.pickup_lon && d.dropoff_lat && d.dropoff_lon)
    .map((d) => ({
      id: d.id,
      label: d.donation_title,
      from: [d.pickup_lat as number, d.pickup_lon as number] as [number, number],
      to: [d.dropoff_lat as number, d.dropoff_lon as number] as [number, number],
    }));

  return (
    <Layout
      title="Volunteer Dispatch Hub"
      subtitle="Manage your availability, navigate pickup routes, and verify handovers with OTP or QR."
    >
      {/* Top Status & KPIs */}
      <div className="mb-6 grid gap-4 md:grid-cols-4">
        <div className="fb-card flex items-center justify-between p-5 md:col-span-2">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-500">
              Availability Status
            </div>
            <div className="mt-1 font-display text-xl font-extrabold text-ink-900">
              {vol?.is_available ? 'Online & Accepting Pickups' : 'Offline / Unavailable'}
            </div>
            <div className="text-xs text-ink-500">
              Vehicle: <span className="capitalize font-semibold">{vol?.vehicle_type}</span> · Max {vol?.max_capacity_kg} kg
            </div>
          </div>
          <button
            onClick={toggleAvailability}
            disabled={toggling}
            className={vol?.is_available ? 'fb-btn-primary' : 'fb-btn-secondary'}
          >
            {vol?.is_available ? 'Go Offline' : 'Go Online'}
          </button>
        </div>

        <div className="fb-card p-5">
          <Truck className="h-5 w-5 text-emeraldBrand-600 mb-2" />
          <div className="font-display text-2xl font-extrabold text-ink-900 tabular-nums">
            {vol?.completed_deliveries ?? completedDeliveries.length}
          </div>
          <div className="text-xs text-ink-500">Completed Deliveries</div>
        </div>

        <div className="fb-card p-5">
          <Award className="h-5 w-5 text-harvest-500 mb-2" />
          <div className="font-display text-2xl font-extrabold text-ink-900 tabular-nums">
            {(vol?.total_distance_km ?? 0).toFixed(1)} km
          </div>
          <div className="text-xs text-ink-500">Total Distance Covered</div>
        </div>
      </div>

      {/* Live Route Map */}
      {routes.length > 0 && (
        <div className="mb-8">
          <div className="mb-2.5 flex items-center gap-2">
            <Route className="h-4 w-4 text-emeraldBrand-600" />
            <h2 className="font-display text-lg font-bold text-ink-900">Active Pickup & Delivery Routes</h2>
          </div>
          <LiveMap
            height="300px"
            routes={routes}
            ngos={activeDeliveries
              .filter((d) => d.dropoff_lat && d.dropoff_lon)
              .map((d) => ({
                id: d.ngo_id || d.id,
                name: d.ngo_name,
                type: 'NGO',
                verification_status: 'verified',
                address: d.dropoff_address,
                latitude: d.dropoff_lat as number,
                longitude: d.dropoff_lon as number,
              }))}
            donors={activeDeliveries
              .filter((d) => d.pickup_lat && d.pickup_lon)
              .map((d) => ({
                id: d.id,
                name: d.donor_name,
                type: 'Pickup',
                address: d.pickup_address,
                latitude: d.pickup_lat as number,
                longitude: d.pickup_lon as number,
              }))}
          />
        </div>
      )}

      {/* Active Assignments */}
      <section className="mb-8">
        <h2 className="mb-4 font-display text-lg font-bold text-ink-900">
          Assigned Deliveries ({activeDeliveries.length})
        </h2>
        {loading ? (
          <div className="fb-card h-40 animate-pulse bg-cream-200/60" />
        ) : activeDeliveries.length === 0 ? (
          <div className="fb-card p-10 text-center text-sm text-ink-500">
            No active pickups assigned right now. Stay online to receive AI-matched dispatches!
          </div>
        ) : (
          <div className="space-y-4">
            {activeDeliveries.map((d) => {
              const pickupDone = Boolean(d.pickup_verification?.is_verified || d.picked_up_at);
              const nextPurpose: 'pickup' | 'delivery' = pickupDone ? 'delivery' : 'pickup';
              const entry = verifyInputs[d.id] || { code: '', notes: '' };
              return (
                <div key={d.id} className="fb-card p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusColorClass(d.status)}`}>
                        {formatStatus(d.status)}
                      </span>
                      <h3 className="mt-2 font-display text-lg font-bold text-ink-900">{d.donation_title}</h3>
                      <p className="text-xs text-ink-500">
                        {d.quantity_kg} kg · {d.servings_count} meals · {d.distance_km.toFixed(1)} km trip
                      </p>
                    </div>
                    {d.directions_url && (
                      <a
                        href={d.directions_url}
                        target="_blank"
                        rel="noreferrer"
                        className="fb-btn-secondary py-2 text-xs"
                      >
                        <Navigation className="h-3.5 w-3.5 text-emeraldBrand-600" /> Open Navigation
                      </a>
                    )}
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-xl bg-cream-50 p-3.5 text-xs">
                      <div className="font-bold uppercase tracking-wide text-emeraldBrand-700">1. Pickup — {d.donor_name}</div>
                      <div className="mt-1 flex items-start gap-1.5 text-ink-700">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" /> {d.pickup_address}
                      </div>
                      <div className="mt-1 text-ink-500">Phone: {d.donor_phone || '—'}</div>
                    </div>
                    <div className="rounded-xl bg-cream-50 p-3.5 text-xs">
                      <div className="font-bold uppercase tracking-wide text-blue-700">2. Drop-off — {d.ngo_name}</div>
                      <div className="mt-1 flex items-start gap-1.5 text-ink-700">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" /> {d.dropoff_address}
                      </div>
                      <div className="mt-1 text-ink-500">Phone: {d.ngo_phone || '—'}</div>
                    </div>
                  </div>

                  {/* Quick status update + OTP/QR Verification */}
                  <div className="rounded-2xl border border-emeraldBrand-200 bg-emeraldBrand-50/40 p-4">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emeraldBrand-800">
                        <QrCode className="h-4 w-4" />
                        Confirm {nextPurpose === 'pickup' ? 'Pickup from Donor' : 'Delivery to NGO'}
                      </div>
                      {d.status === 'assigned' && (
                        <button
                          onClick={() => updateStatus(d.id, 'en_route_pickup')}
                          className="text-xs font-semibold text-emeraldBrand-700 hover:underline"
                        >
                          Mark En Route →
                        </button>
                      )}
                      {d.status === 'picked_up' && (
                        <button
                          onClick={() => updateStatus(d.id, 'en_route_delivery')}
                          className="text-xs font-semibold text-emeraldBrand-700 hover:underline"
                        >
                          Mark En Route to NGO →
                        </button>
                      )}
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-12">
                      <input
                        value={entry.code}
                        onChange={(e) =>
                          setVerifyInputs((prev) => ({
                            ...prev,
                            [d.id]: { ...entry, code: e.target.value },
                          }))
                        }
                        placeholder={
                          nextPurpose === 'pickup'
                            ? 'Enter Donor OTP (e.g. 482910) or QR token'
                            : 'Enter NGO OTP (e.g. 739154) or QR token'
                        }
                        className="fb-input sm:col-span-5"
                      />
                      <input
                        value={entry.notes}
                        onChange={(e) =>
                          setVerifyInputs((prev) => ({
                            ...prev,
                            [d.id]: { ...entry, notes: e.target.value },
                          }))
                        }
                        placeholder="Optional handover note..."
                        className="fb-input sm:col-span-4"
                      />
                      <button
                        onClick={() => verifyStep(d.id, nextPurpose)}
                        className="fb-btn-primary sm:col-span-3"
                      >
                        <ShieldCheck className="h-4 w-4" /> Verify {nextPurpose === 'pickup' ? 'Pickup' : 'Delivery'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Completed History */}
      <section>
        <h2 className="mb-3 font-display text-lg font-bold text-ink-900">
          Completed History ({completedDeliveries.length})
        </h2>
        <div className="fb-card overflow-hidden">
          {completedDeliveries.length === 0 ? (
            <div className="p-6 text-center text-xs text-ink-500">No completed deliveries yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-cream-50 text-ink-500 uppercase tracking-wide border-b border-cream-200">
                  <tr>
                    <th className="px-4 py-3">Food Item</th>
                    <th className="px-4 py-3">Route</th>
                    <th className="px-4 py-3">Distance</th>
                    <th className="px-4 py-3">Delivered At</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-200">
                  {completedDeliveries.map((d) => (
                    <tr key={d.id}>
                      <td className="px-4 py-3 font-semibold text-ink-900">{d.donation_title}</td>
                      <td className="px-4 py-3 text-ink-600">{d.donor_name} → {d.ngo_name}</td>
                      <td className="px-4 py-3 tabular-nums">{d.distance_km.toFixed(1)} km</td>
                      <td className="px-4 py-3 text-ink-500">{formatDateTime(d.delivered_at)}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emeraldBrand-100 px-2.5 py-0.5 font-bold text-emeraldBrand-800">
                          <CheckCircle2 className="h-3 w-3" /> Verified
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </Layout>
  );
};
