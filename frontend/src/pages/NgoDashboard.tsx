import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Map as MapIcon,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { DonationCard } from '../components/DonationCard';
import { LiveMap } from '../components/LiveMap';
import { QrBadge } from '../components/QrBadge';
import { api, extractErrorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../components/ui/Toast';
import { Delivery, Donation, NGORequirement } from '../types';
import { formatCategory, formatStatus, statusColorClass } from '../lib/format';

interface ClaimRow {
  id: number;
  status: string;
  notes: string;
  claimed_at: string;
  donation: Donation;
  delivery: Delivery | null;
}

export const NgoDashboard: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'feed' | 'claims' | 'requirements' | 'map'>('feed');
  const [feed, setFeed] = useState<Donation[]>([]);
  const [claims, setClaims] = useState<ClaimRow[]>([]);
  const [requirements, setRequirements] = useState<NGORequirement[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters (default shows all cities / any distance)
  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [maxDist, setMaxDist] = useState(5000);
  const [minQty, setMinQty] = useState(0);

  // Requirement form
  const [showReqModal, setShowReqModal] = useState(false);
  const [reqCat, setReqCat] = useState('cooked_meals');
  const [reqType, setReqType] = useState('veg');
  const [reqKg, setReqKg] = useState(30);
  const [reqServings, setReqServings] = useState(90);
  const [reqUrgency, setReqUrgency] = useState('high');
  const [reqNotes, setReqNotes] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [feedRes, claimRes, reqRes] = await Promise.all([
        api.get<Donation[]>('/matching/ngo-feed'),
        api.get<ClaimRow[]>('/ngos/my-claims'),
        api.get<NGORequirement[]>('/ngos/requirements'),
      ]);
      setFeed(feedRes.data);
      setClaims(claimRes.data);
      setRequirements(reqRes.data);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleClaimAction = async (donationId: number, action: 'accept' | 'reject') => {
    try {
      const res = await api.post<{ message: string }>(`/ngos/donations/${donationId}/claim`, {
        action,
        notes: action === 'accept' ? 'Accepted via NGO dashboard' : 'Unable to accommodate right now',
      });
      showToast(res.data.message, action === 'accept' ? 'success' : 'info');
      await loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleCreateReq = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/ngos/requirements', {
        category: reqCat,
        food_type: reqType,
        needed_kg: Number(reqKg),
        needed_servings: Number(reqServings),
        urgency_level: reqUrgency,
        notes: reqNotes,
      });
      showToast('Daily requirement published — AI matching updated!', 'success');
      setShowReqModal(false);
      setReqNotes('');
      await loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const markReqFulfilled = async (id: number) => {
    try {
      await api.patch(`/ngos/requirements/${id}`, { status: 'fulfilled' });
      showToast('Requirement marked fulfilled.', 'success');
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const availableCities = Array.from(new Set(feed.map((d) => d.city).filter(Boolean))).sort();

  const filteredFeed = feed.filter((d) => {
    if (cityFilter !== 'all' && d.city.toLowerCase() !== cityFilter.toLowerCase()) return false;
    if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
    if (maxDist < 5000 && d.distance_km !== null && d.distance_km > maxDist) return false;
    if (d.quantity_kg < minQty) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (
        !d.title.toLowerCase().includes(q) &&
        !d.donor_name.toLowerCase().includes(q) &&
        !d.city.toLowerCase().includes(q)
      ) return false;
    }
    return true;
  });

  const ngo = user?.ngo_profile;

  return (
    <Layout
      title={ngo?.organization_name || 'NGO Hub'}
      subtitle="Discover AI-matched nearby food, claim donations before expiry, and manage daily needs."
    >
      {/* Verification Status Banner */}
      {ngo && ngo.verification_status !== 'verified' && (
        <div className="mb-5 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <ShieldAlert className="h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <span className="font-bold">Verification {ngo.verification_status}:</span>{' '}
            Your NGO profile is under admin review. You can still browse donations and submit daily requirements.
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-2xl border border-cream-300 bg-white p-1">
          {[
            { id: 'feed' as const, label: `Available Food (${filteredFeed.length})` },
            { id: 'claims' as const, label: `My Claims (${claims.length})` },
            { id: 'requirements' as const, label: `Daily Needs (${requirements.filter((r) => r.status === 'open').length})` },
            { id: 'map' as const, label: 'Nearby Map', icon: MapIcon },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-emeraldBrand-600 text-white shadow-sm'
                  : 'text-ink-600 hover:text-ink-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button onClick={() => setShowReqModal(true)} className="fb-btn-accent">
          <Plus className="h-4 w-4" /> Add Daily Requirement
        </button>
      </div>

      {/* Feed Tab */}
      {tab === 'feed' && (
        <>
          <div className="fb-card mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search food, donor, city..."
                className="fb-input pl-9"
              />
            </div>
            <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)} className="fb-input">
              <option value="all">All Cities ({availableCities.length})</option>
              {availableCities.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="fb-input">
              <option value="all">All Categories</option>
              <option value="cooked_meals">Cooked Meals</option>
              <option value="bakery">Bakery</option>
              <option value="produce">Fresh Produce</option>
              <option value="dairy">Dairy</option>
              <option value="packaged">Packaged</option>
            </select>
            <div className="flex items-center gap-2 rounded-xl border border-cream-300 bg-white px-3 py-2 text-xs">
              <span className="shrink-0 font-semibold text-ink-500">Max km:</span>
              <input
                type="number"
                min={1}
                max={5000}
                value={maxDist}
                onChange={(e) => setMaxDist(Number(e.target.value) || 5000)}
                className="w-full text-right font-bold text-ink-900 focus:outline-none tabular-nums"
              />
              <span className="text-[10px] text-ink-400">{maxDist >= 5000 ? 'All' : 'km'}</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-cream-300 bg-white px-3 py-2 text-xs">
              <span className="shrink-0 font-semibold text-ink-500">Min kg:</span>
              <input
                type="number"
                min={0}
                value={minQty}
                onChange={(e) => setMinQty(Number(e.target.value))}
                className="w-full text-right font-bold text-ink-900 focus:outline-none tabular-nums"
              />
            </div>
          </div>

          {loading ? (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => <div key={i} className="fb-card h-80 animate-pulse bg-cream-200/60" />)}
            </div>
          ) : filteredFeed.length === 0 ? (
            <div className="fb-card p-10 text-center text-sm text-ink-500">
              No food donations match your current filters. Try expanding distance or resetting category.
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredFeed.map((don) => (
                <DonationCard
                  key={don.id}
                  donation={don}
                  actions={
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleClaimAction(don.id, 'accept')}
                        disabled={don.urgency === 'expired'}
                        className="fb-btn-primary flex-1 py-2 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Accept & Claim
                      </button>
                      <button
                        onClick={() => handleClaimAction(don.id, 'reject')}
                        className="fb-btn-secondary py-2 px-3 text-xs"
                      >
                        Decline
                      </button>
                    </div>
                  }
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* Claims Tab */}
      {tab === 'claims' && (
        <div className="space-y-4">
          {claims.length === 0 ? (
            <div className="fb-card p-10 text-center text-sm text-ink-500">You haven't claimed any donations yet.</div>
          ) : (
            claims.map((c) => (
              <div key={c.id} className="fb-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusColorClass(c.status)}`}>
                      {formatStatus(c.status)}
                    </span>
                    <h3 className="mt-2 font-display text-lg font-bold text-ink-900">{c.donation.title}</h3>
                    <p className="text-xs text-ink-500">
                      From {c.donation.donor_name} · {c.donation.quantity_kg} kg ({c.donation.servings_count} meals)
                    </p>
                  </div>
                  {c.delivery && (
                    <div className="rounded-xl bg-cream-50 px-3 py-2 text-right text-xs">
                      <div className="font-bold text-ink-900">{c.delivery.volunteer_name}</div>
                      <div className="text-ink-500">{c.delivery.vehicle_type} · {c.delivery.volunteer_phone}</div>
                      <div className="mt-0.5 font-semibold text-emeraldBrand-700">{formatStatus(c.delivery.status)}</div>
                    </div>
                  )}
                </div>

                {c.delivery?.delivery_verification && (
                  <div className="mt-4">
                    <QrBadge
                      title="Delivery Confirmation Code (Share with Volunteer on Arrival)"
                      otpCode={c.delivery.delivery_verification.otp_code}
                      qrToken={c.delivery.delivery_verification.qr_token}
                      isVerified={c.delivery.delivery_verification.is_verified}
                      verifiedAt={c.delivery.delivery_verification.verified_at}
                    />
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Requirements Tab */}
      {tab === 'requirements' && (
        <div className="grid gap-4 md:grid-cols-2">
          {requirements.length === 0 ? (
            <div className="fb-card p-10 text-center text-sm text-ink-500 md:col-span-2">
              No daily food requirements posted yet.
            </div>
          ) : (
            requirements.map((r) => (
              <div key={r.id} className="fb-card p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ClipboardList className="h-4 w-4 text-emeraldBrand-600" />
                    <span className="font-display text-base font-bold text-ink-900">
                      {formatCategory(r.category)}
                    </span>
                  </div>
                  <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${statusColorClass(r.status === 'fulfilled' ? 'delivered' : r.urgency_level === 'critical' ? 'rejected' : 'pending')}`}>
                    {r.status === 'open' ? `${r.urgency_level} urgency` : r.status}
                  </span>
                </div>
                <div className="mt-2 text-sm font-semibold text-ink-700 tabular-nums">
                  Need: {r.needed_kg} kg ({r.needed_servings} servings) · {r.food_type}
                </div>
                {r.notes && <p className="mt-1 text-xs text-ink-500">{r.notes}</p>}
                {r.status === 'open' && (
                  <button
                    onClick={() => markReqFulfilled(r.id)}
                    className="fb-btn-secondary mt-3 py-1.5 text-xs"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-emeraldBrand-600" /> Mark Fulfilled
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Map Tab */}
      {tab === 'map' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3 text-xs text-ink-600">
            <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-emeraldBrand-600" /> Fresh (&gt;6h)</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-harvest-500" /> Expiring Soon (2–6h)</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-rose-600" /> Urgent (&lt;2h)</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-blue-600" /> Your NGO Location</span>
          </div>
          <LiveMap
            height="480px"
            donations={filteredFeed}
            fitBoundsPoints={[
              ...filteredFeed.map((d) => [d.latitude, d.longitude] as [number, number]),
              ...(user && ngo ? [[user.latitude, user.longitude] as [number, number]] : []),
            ]}
            ngos={
              user && ngo
                ? [{ id: ngo.id, name: ngo.organization_name, type: ngo.ngo_type, verification_status: ngo.verification_status, address: user.address, latitude: user.latitude, longitude: user.longitude, capacity_servings: ngo.capacity_servings }]
                : []
            }
          />
        </div>
      )}

      {/* Add Daily Requirement Modal */}
      {showReqModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-cream-300 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-ink-900">Post Daily Food Requirement</h3>
              <button onClick={() => setShowReqModal(false)}><X className="h-5 w-5 text-ink-400" /></button>
            </div>
            <form onSubmit={handleCreateReq} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="fb-label">Category</label>
                  <select value={reqCat} onChange={(e) => setReqCat(e.target.value)} className="fb-input">
                    <option value="cooked_meals">Cooked Meals</option>
                    <option value="bakery">Bakery</option>
                    <option value="produce">Produce</option>
                    <option value="dairy">Dairy</option>
                    <option value="packaged">Packaged</option>
                  </select>
                </div>
                <div>
                  <label className="fb-label">Food Type</label>
                  <select value={reqType} onChange={(e) => setReqType(e.target.value)} className="fb-input">
                    <option value="any">Any</option>
                    <option value="veg">Veg only</option>
                    <option value="vegan">Vegan</option>
                    <option value="non_veg">Non-Veg</option>
                  </select>
                </div>
                <div>
                  <label className="fb-label">Needed (kg)</label>
                  <input type="number" min={1} value={reqKg} onChange={(e) => setReqKg(Number(e.target.value))} className="fb-input" />
                </div>
                <div>
                  <label className="fb-label">Servings</label>
                  <input type="number" min={1} value={reqServings} onChange={(e) => setReqServings(Number(e.target.value))} className="fb-input" />
                </div>
              </div>
              <div>
                <label className="fb-label">Urgency</label>
                <select value={reqUrgency} onChange={(e) => setReqUrgency(e.target.value)} className="fb-input">
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <div>
                <label className="fb-label">Notes</label>
                <textarea rows={2} value={reqNotes} onChange={(e) => setReqNotes(e.target.value)} placeholder="e.g. Evening meal service for 90 guests" className="fb-input" />
              </div>
              <button type="submit" className="fb-btn-primary w-full">Publish Requirement</button>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
};
