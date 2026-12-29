import React, { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  MapPin,
  MessageSquarePlus,
  Plus,
  Sparkles,
  Trash2,
  Users,
  Weight,
  X,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { DonationCard } from '../components/DonationCard';
import { LiveMap } from '../components/LiveMap';
import { QrBadge } from '../components/QrBadge';
import { api, extractErrorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../components/ui/Toast';
import { toLocalDateTimeInput } from '../lib/format';
import { Delivery, Donation, MatchRecommendation } from '../types';

export const DonorDashboard: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [donations, setDonations] = useState<Donation[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [matchModal, setMatchModal] = useState<{ title: string; recs: MatchRecommendation[] } | null>(null);
  const [matchLoading, setMatchLoading] = useState(false);

  // Create form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('cooked_meals');
  const [foodType, setFoodType] = useState('veg');
  const [quantityKg, setQuantityKg] = useState(15);
  const [servings, setServings] = useState(45);
  const [preparedAt, setPreparedAt] = useState(() => toLocalDateTimeInput(-0.5));
  const [expiresAt, setExpiresAt] = useState(() => toLocalDateTimeInput(5));
  const [pickupAddress, setPickupAddress] = useState(user?.address || '80 Feet Road, Koramangala');
  const [lat, setLat] = useState(user?.latitude || 12.9352);
  const [lon, setLon] = useState(user?.longitude || 77.6245);
  const [storageNotes, setStorageNotes] = useState('Keep covered and insulated');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Feedback state
  const [fbType, setFbType] = useState<'feedback' | 'complaint'>('feedback');
  const [fbSubject, setFbSubject] = useState('');
  const [fbDesc, setFbDesc] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [donRes, delRes] = await Promise.all([
        api.get<Donation[]>('/donations?mine=true&include_expired=true'),
        api.get<Delivery[]>('/deliveries'),
      ]);
      setDonations(donRes.data);
      setDeliveries(delRes.data);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleImageUpload = async (file: File) => {
    setUploadingImg(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post<{ image_url: string; storage_provider: string }>(
        '/donations/upload-image',
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      setImageUrl(res.data.image_url);
      showToast(`Image uploaded (${res.data.storage_provider})`, 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/donations', {
        title,
        description,
        category,
        food_type: foodType,
        quantity_kg: Number(quantityKg),
        servings_count: Number(servings),
        prepared_at: new Date(preparedAt).toISOString(),
        expires_at: new Date(expiresAt).toISOString(),
        pickup_address: pickupAddress,
        city: user?.city || 'Bengaluru',
        latitude: Number(lat),
        longitude: Number(lon),
        image_url: imageUrl,
        storage_notes: storageNotes,
      });
      showToast('Donation listed! AI Smart Matching notified nearby NGOs.', 'success');
      setShowCreate(false);
      setTitle('');
      setDescription('');
      setImageUrl('');
      await Promise.all([loadData(), refreshUser()]);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openMatches = async (don: Donation) => {
    setMatchLoading(true);
    setMatchModal({ title: don.title, recs: [] });
    try {
      const res = await api.get<{ recommendations: MatchRecommendation[] }>(
        `/matching/donations/${don.id}/recommendations`,
      );
      setMatchModal({ title: don.title, recs: res.data.recommendations });
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
      setMatchModal(null);
    } finally {
      setMatchLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/donations/${id}`);
      showToast('Donation removed.', 'info');
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/feedback', {
        entry_type: fbType,
        subject: fbSubject,
        description: fbDesc,
        severity: fbType === 'complaint' ? 'medium' : 'low',
      });
      showToast(`Your ${fbType} has been submitted.`, 'success');
      setShowFeedback(false);
      setFbSubject('');
      setFbDesc('');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const totalKg = donations.reduce((acc, d) => acc + d.quantity_kg, 0);
  const totalMeals = donations.reduce((acc, d) => acc + d.servings_count, 0);
  const activeCount = donations.filter((d) => ['available', 'claimed', 'assigned', 'picked_up'].includes(d.status)).length;
  const deliveredCount = donations.filter((d) => d.status === 'delivered').length;

  return (
    <Layout
      title={user?.donor_profile?.organization_name || 'Donor Hub'}
      subtitle="Share surplus food, view AI-matched NGOs, and track verified pickups."
    >
      {/* Top Action Bar & KPIs */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-ink-500">
            Post surplus meals with expiry windows to alert nearby verified NGOs instantly.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button onClick={() => setShowFeedback(true)} className="fb-btn-secondary">
            <MessageSquarePlus className="h-4 w-4" /> Feedback
          </button>
          <button onClick={() => setShowCreate(true)} className="fb-btn-primary">
            <Plus className="h-4 w-4" /> Add Food Donation
          </button>
        </div>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Active Listings', value: activeCount, icon: Sparkles, color: 'text-emeraldBrand-600 bg-emeraldBrand-50' },
          { label: 'Completed Rescues', value: deliveredCount, icon: CheckCircle2, color: 'text-emeraldBrand-700 bg-emeraldBrand-100' },
          { label: 'Total Listed (kg)', value: `${totalKg.toFixed(1)} kg`, icon: Weight, color: 'text-harvest-600 bg-harvest-50' },
          { label: 'Meals Shared', value: totalMeals, icon: Users, color: 'text-sky-700 bg-sky-50' },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="fb-card p-5">
              <div className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl ${kpi.color}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="font-display text-2xl font-extrabold text-ink-900 tabular-nums">{kpi.value}</div>
              <div className="text-xs font-medium text-ink-500">{kpi.label}</div>
            </div>
          );
        })}
      </div>

      {/* Active Pickup Verifications (QR/OTP for donor to show volunteer) */}
      {deliveries.filter((d) => d.status !== 'delivered' && d.status !== 'cancelled').length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 font-display text-lg font-bold text-ink-900">
            Active Pickups — Show QR / OTP to Volunteer
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {deliveries
              .filter((d) => d.status !== 'delivered' && d.status !== 'cancelled')
              .map((del) => (
                <div key={del.id} className="fb-card p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold uppercase text-emeraldBrand-700">{del.ngo_name}</div>
                      <h3 className="font-display text-base font-bold text-ink-900">{del.donation_title}</h3>
                      <p className="text-xs text-ink-500">
                        Volunteer: <span className="font-semibold text-ink-700">{del.volunteer_name}</span> ({del.vehicle_type}) · {del.volunteer_phone}
                      </p>
                    </div>
                    <span className="rounded-full bg-harvest-50 px-2.5 py-1 text-[11px] font-bold uppercase text-harvest-700">
                      {del.status.replace('_', ' ')}
                    </span>
                  </div>
                  {del.pickup_verification && (
                    <QrBadge
                      title="Pickup Handover Code"
                      otpCode={del.pickup_verification.otp_code}
                      qrToken={del.pickup_verification.qr_token}
                      isVerified={del.pickup_verification.is_verified}
                      verifiedAt={del.pickup_verification.verified_at}
                    />
                  )}
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Donations Grid */}
      <section>
        <h2 className="mb-4 font-display text-lg font-bold text-ink-900">
          Your Food Donations ({donations.length})
        </h2>
        {loading ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="fb-card h-80 animate-pulse bg-cream-200/60" />
            ))}
          </div>
        ) : donations.length === 0 ? (
          <div className="fb-card p-10 text-center">
            <p className="text-sm text-ink-500">No donations listed yet. Add your first surplus batch above!</p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {donations.map((don) => (
              <DonationCard
                key={don.id}
                donation={don}
                showMatchBadge={false}
                actions={
                  <div className="flex items-center justify-between gap-2">
                    <button onClick={() => openMatches(don)} className="fb-btn-secondary flex-1 py-2 text-xs">
                      <Sparkles className="h-3.5 w-3.5 text-emeraldBrand-600" /> AI NGO Matches
                    </button>
                    {don.status === 'available' && (
                      <button
                        onClick={() => handleDelete(don.id)}
                        className="rounded-xl border border-cream-300 p-2 text-ink-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete listing"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                }
              />
            ))}
          </div>
        )}
      </section>

      {/* Create Donation Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-cream-300 bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-extrabold text-ink-900">List Surplus Food Donation</h2>
                <p className="text-xs text-ink-500">AI Smart Matching will immediately recommend and notify suitable NGOs.</p>
              </div>
              <button onClick={() => setShowCreate(false)} className="rounded-lg p-1.5 text-ink-400 hover:bg-cream-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="fb-label">Food Title</label>
                  <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Fresh Veg Pulao & Raita Trays" className="fb-input" />
                </div>
                <div>
                  <label className="fb-label">Category</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value)} className="fb-input">
                    <option value="cooked_meals">Cooked Meals</option>
                    <option value="bakery">Bakery</option>
                    <option value="produce">Fresh Produce</option>
                    <option value="dairy">Dairy</option>
                    <option value="packaged">Packaged Food</option>
                    <option value="beverages">Beverages</option>
                  </select>
                </div>
                <div>
                  <label className="fb-label">Food Type</label>
                  <select value={foodType} onChange={(e) => setFoodType(e.target.value)} className="fb-input">
                    <option value="veg">Vegetarian</option>
                    <option value="vegan">Vegan</option>
                    <option value="non_veg">Non-Vegetarian</option>
                  </select>
                </div>
                <div>
                  <label className="fb-label">Quantity (kg)</label>
                  <input required type="number" step="0.5" min="1" value={quantityKg} onChange={(e) => setQuantityKg(Number(e.target.value))} className="fb-input" />
                </div>
                <div>
                  <label className="fb-label">Estimated Servings</label>
                  <input required type="number" min="1" value={servings} onChange={(e) => setServings(Number(e.target.value))} className="fb-input" />
                </div>
                <div>
                  <label className="fb-label">Prepared Time</label>
                  <input required type="datetime-local" value={preparedAt} onChange={(e) => setPreparedAt(e.target.value)} className="fb-input" />
                </div>
                <div>
                  <label className="fb-label">Safe Expiry Time</label>
                  <input required type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="fb-input" />
                </div>
                <div className="sm:col-span-2">
                  <label className="fb-label">Description & Packaging Notes</label>
                  <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe ingredients, allergens, or container types..." className="fb-input" />
                </div>
                <div className="sm:col-span-2">
                  <label className="fb-label">Storage Instructions</label>
                  <input value={storageNotes} onChange={(e) => setStorageNotes(e.target.value)} className="fb-input" />
                </div>
              </div>

              {/* Image upload */}
              <div className="rounded-xl border border-dashed border-cream-400 bg-cream-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-ink-700">
                    <Camera className="h-4 w-4 text-emeraldBrand-600" />
                    <span>{uploadingImg ? 'Uploading photo...' : imageUrl ? 'Photo uploaded!' : 'Upload food photo (Cloudinary / Supabase / local)'}</span>
                  </div>
                  <label className="fb-btn-secondary cursor-pointer py-1.5 text-xs">
                    Choose File
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUpload(f);
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* Interactive Location Picker */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="fb-label mb-0">Pickup Address & Pin (Click map to adjust)</label>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-500 tabular-nums">
                    <MapPin className="h-3 w-3 text-emeraldBrand-600" /> {lat.toFixed(4)}, {lon.toFixed(4)}
                  </span>
                </div>
                <input required value={pickupAddress} onChange={(e) => setPickupAddress(e.target.value)} className="fb-input mb-2.5" />
                <LiveMap
                  height="220px"
                  zoom={13}
                  selectedLocation={[lat, lon]}
                  onSelectLocation={(newLat, newLon) => {
                    setLat(newLat);
                    setLon(newLon);
                  }}
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="fb-btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="fb-btn-primary px-6">
                  {submitting ? 'Publishing...' : 'Publish & Run AI Match'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* AI Match Recommendations Modal */}
      {matchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-cream-300 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-emeraldBrand-700">
                  <Sparkles className="h-3.5 w-3.5" /> AI Smart NGO Matching
                </div>
                <h3 className="mt-1 font-display text-xl font-extrabold text-ink-900">{matchModal.title}</h3>
                <p className="text-xs text-ink-500">Scored using proximity (30%), category/diet (25%), capacity (20%), urgency (15%), and cosine need alignment (10%).</p>
              </div>
              <button onClick={() => setMatchModal(null)} className="rounded-lg p-1.5 text-ink-400 hover:bg-cream-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            {matchLoading ? (
              <div className="py-10 text-center text-sm text-ink-500">Running AI matching engine...</div>
            ) : matchModal.recs.length === 0 ? (
              <div className="py-10 text-center text-sm text-ink-500">No NGO recommendations found.</div>
            ) : (
              <div className="space-y-3">
                {matchModal.recs.map((rec, idx) => (
                  <div key={rec.ngo_id} className="rounded-2xl border border-cream-300 bg-cream-50 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emeraldBrand-600 text-xs font-bold text-white">
                            {idx + 1}
                          </span>
                          <span className="font-display text-base font-bold text-ink-900">
                            {rec.organization_name || rec.ngo_name}
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-ink-500">
                          {rec.distance_km.toFixed(1)} km away · ~{rec.estimated_travel_minutes || 25} min ETA · {rec.verification_status}
                        </div>
                      </div>
                      <div className="rounded-xl bg-emeraldBrand-600 px-3 py-1.5 text-right text-white">
                        <div className="font-display text-lg font-extrabold leading-none tabular-nums">
                          {rec.match_score.toFixed(0)}%
                        </div>
                        <div className="text-[10px] opacity-85">Match</div>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-5 gap-1.5 text-[10px]">
                      {[
                        { label: 'Proximity', val: rec.score_breakdown.proximity, max: 30 },
                        { label: 'Category', val: rec.score_breakdown.category_diet, max: 25 },
                        { label: 'Capacity', val: rec.score_breakdown.capacity_fit, max: 20 },
                        { label: 'Urgency', val: rec.score_breakdown.urgency_alignment, max: 15 },
                        { label: 'Trust/Cos', val: rec.score_breakdown.need_trust_cosine, max: 10 },
                      ].map((b) => (
                        <div key={b.label} className="rounded-lg bg-white p-1.5 text-center border border-cream-200">
                          <div className="font-bold text-ink-900 tabular-nums">{b.val}/{b.max}</div>
                          <div className="text-ink-400">{b.label}</div>
                        </div>
                      ))}
                    </div>

                    {rec.reasons && rec.reasons.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {rec.reasons.map((r, i) => (
                          <span key={i} className="rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-emeraldBrand-800 border border-emeraldBrand-100">
                            {r}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Feedback Modal */}
      {showFeedback && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-cream-300 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-ink-900">Submit Feedback or Complaint</h3>
              <button onClick={() => setShowFeedback(false)}><X className="h-5 w-5 text-ink-400" /></button>
            </div>
            <form onSubmit={handleFeedback} className="space-y-3.5">
              <select value={fbType} onChange={(e) => setFbType(e.target.value as 'feedback' | 'complaint')} className="fb-input">
                <option value="feedback">General Feedback</option>
                <option value="complaint">Issue / Complaint</option>
              </select>
              <input required value={fbSubject} onChange={(e) => setFbSubject(e.target.value)} placeholder="Subject" className="fb-input" />
              <textarea required rows={3} value={fbDesc} onChange={(e) => setFbDesc(e.target.value)} placeholder="Share details..." className="fb-input" />
              <button type="submit" className="fb-btn-primary w-full">Submit</button>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
};
