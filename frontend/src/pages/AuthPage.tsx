import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, HeartHandshake, Shield, Truck, Utensils } from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo';
import { useAuth } from '../lib/auth';
import { useToast } from '../components/ui/Toast';
import { extractErrorMessage } from '../lib/api';
import { BENGALURU_PRESETS } from '../lib/format';
import { UserRole } from '../types';

interface AuthPageProps {
  mode: 'login' | 'register';
}

const DEMO_ACCOUNTS: Array<{ label: string; email: string; role: UserRole }> = [
  { label: 'Donor', email: 'donor@foodbridge.org', role: 'donor' },
  { label: 'NGO', email: 'ngo@foodbridge.org', role: 'ngo' },
  { label: 'Volunteer', email: 'volunteer@foodbridge.org', role: 'volunteer' },
  { label: 'Admin', email: 'admin@foodbridge.org', role: 'admin' },
];

export const AuthPage: React.FC<AuthPageProps> = ({ mode }) => {
  const [searchParams] = useSearchParams();
  const initialRole = (searchParams.get('role') as UserRole) || 'donor';
  const navigate = useNavigate();
  const { login, register } = useAuth();
  const { showToast } = useToast();

  const [role, setRole] = useState<UserRole>(
    ['donor', 'ngo', 'volunteer'].includes(initialRole) ? initialRole : 'donor',
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [orgName, setOrgName] = useState('');
  const [address, setAddress] = useState('');
  const [preset, setPreset] = useState(BENGALURU_PRESETS[0]);
  const [donorType, setDonorType] = useState('restaurant');
  const [ngoType, setNgoType] = useState('food_bank');
  const [capacityServings, setCapacityServings] = useState(150);
  const [dailyNeedKg, setDailyNeedKg] = useState(50);
  const [vehicleType, setVehicleType] = useState('scooter');
  const [maxCapacityKg, setMaxCapacityKg] = useState(35);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const u = await login(email, password);
        showToast(`Welcome back, ${u.full_name}!`, 'success');
        navigate(`/${u.role}`);
      } else {
        const u = await register({
          email,
          password,
          full_name: fullName,
          phone,
          role,
          address: address || `${preset.label}, Bengaluru`,
          city: 'Bengaluru',
          latitude: preset.lat,
          longitude: preset.lon,
          organization_name: orgName || fullName,
          donor_type: donorType,
          ngo_type: ngoType,
          capacity_servings: Number(capacityServings),
          daily_need_kg: Number(dailyNeedKg),
          vehicle_type: vehicleType,
          max_capacity_kg: Number(maxCapacityKg),
        });
        showToast('Account created successfully!', 'success');
        navigate(`/${u.role}`);
      }
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Demo@123');
    setSubmitting(true);
    try {
      const u = await login(demoEmail, 'Demo@123');
      showToast(`Signed in as ${u.full_name} (${u.role})`, 'success');
      navigate(`/${u.role}`);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const roleCards = [
    { id: 'donor' as const, label: 'Donor', sub: 'Hotel / Restaurant', icon: Utensils },
    { id: 'ngo' as const, label: 'NGO', sub: 'Shelter / Food Bank', icon: HeartHandshake },
    { id: 'volunteer' as const, label: 'Volunteer', sub: 'Pickup Partner', icon: Truck },
  ];

  return (
    <div className="min-h-screen bg-cream-100 lg:grid lg:grid-cols-12">
      {/* Left Brand Panel */}
      <div className="relative hidden overflow-hidden bg-emeraldBrand-800 p-12 text-white lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
        <BrandLogo to="/" dark />
        <div className="relative z-10 my-auto py-10">
          <h2 className="font-display text-4xl font-extrabold leading-tight">
            Every meal saved is a promise kept to our community.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-emeraldBrand-100">
            Access live food donations, AI-matched NGO recommendations, interactive OpenStreetMap routes, and verified QR/OTP handovers in one unified workspace.
          </p>
          <div className="mt-8 overflow-hidden rounded-2xl border border-emeraldBrand-600/50 shadow-lg">
            <img
              src="https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=900&q=80"
              alt="Community meal distribution"
              className="h-52 w-full object-cover"
            />
          </div>
        </div>
        <div className="text-xs text-emeraldBrand-200">
          THE FOOD BRIDGE · Smart Food Waste Redistribution
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-col justify-center px-4 py-10 sm:px-8 lg:col-span-7 lg:px-16">
        <div className="mx-auto w-full max-w-lg">
          <div className="mb-8 lg:hidden">
            <BrandLogo to="/" />
          </div>

          <h1 className="font-display text-3xl font-extrabold text-ink-900">
            {mode === 'login' ? 'Sign in to your account' : 'Create your account'}
          </h1>
          <p className="mt-1.5 text-sm text-ink-500">
            {mode === 'login' ? (
              <>
                New to THE FOOD BRIDGE?{' '}
                <Link to="/register" className="font-semibold text-emeraldBrand-700 hover:underline">
                  Register here
                </Link>
              </>
            ) : (
              <>
                Already registered?{' '}
                <Link to="/login" className="font-semibold text-emeraldBrand-700 hover:underline">
                  Sign in
                </Link>
              </>
            )}
          </p>

          {mode === 'login' && (
            <div className="mt-6 rounded-2xl border border-cream-300 bg-white p-4">
              <div className="mb-2.5 flex items-center justify-between text-xs font-semibold text-ink-600">
                <span>One-click Demo Accounts (password: Demo@123)</span>
                <Shield className="h-3.5 w-3.5 text-emeraldBrand-600" />
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={submitting}
                    onClick={() => quickLogin(acc.email)}
                    className="rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-xs font-bold text-ink-900 transition hover:border-emeraldBrand-400 hover:bg-emeraldBrand-50 hover:text-emeraldBrand-800"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="fb-label">Choose your role</label>
                <div className="grid grid-cols-3 gap-2.5">
                  {roleCards.map((rc) => {
                    const Icon = rc.icon;
                    const active = role === rc.id;
                    return (
                      <button
                        key={rc.id}
                        type="button"
                        onClick={() => setRole(rc.id)}
                        className={`rounded-xl border p-3 text-left transition ${
                          active
                            ? 'border-emeraldBrand-600 bg-emeraldBrand-50 ring-2 ring-emeraldBrand-100'
                            : 'border-cream-300 bg-white hover:bg-cream-50'
                        }`}
                      >
                        <Icon className={`h-4 w-4 ${active ? 'text-emeraldBrand-700' : 'text-ink-400'}`} />
                        <div className="mt-2 text-xs font-bold text-ink-900">{rc.label}</div>
                        <div className="text-[10px] text-ink-500">{rc.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {mode === 'register' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="fb-label">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Priya Menon"
                    className="fb-input"
                  />
                </div>
                <div>
                  <label className="fb-label">Phone Number</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98450 00000"
                    className="fb-input"
                  />
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="fb-label">Email Address</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.org"
                  className="fb-input"
                />
              </div>
              <div>
                <label className="fb-label">Password</label>
                <input
                  required
                  type="password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="fb-input"
                />
              </div>
            </div>

            {mode === 'register' && (role === 'donor' || role === 'ngo') && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="fb-label">Organization Name</label>
                  <input
                    required
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder={role === 'donor' ? 'e.g. Olive Kitchen' : 'e.g. Hope Shelter'}
                    className="fb-input"
                  />
                </div>
                <div>
                  <label className="fb-label">{role === 'donor' ? 'Donor Type' : 'NGO Type'}</label>
                  {role === 'donor' ? (
                    <select value={donorType} onChange={(e) => setDonorType(e.target.value)} className="fb-input">
                      <option value="restaurant">Restaurant</option>
                      <option value="hotel">Hotel</option>
                      <option value="grocery">Grocery / Bakery</option>
                      <option value="event">Event Organizer</option>
                    </select>
                  ) : (
                    <select value={ngoType} onChange={(e) => setNgoType(e.target.value)} className="fb-input">
                      <option value="food_bank">Food Bank</option>
                      <option value="shelter">Night Shelter</option>
                      <option value="community_kitchen">Community Kitchen</option>
                      <option value="orphanage">Orphanage / Home</option>
                    </select>
                  )}
                </div>
              </div>
            )}

            {mode === 'register' && role === 'ngo' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="fb-label">Daily Capacity (servings)</label>
                  <input
                    type="number"
                    min={10}
                    value={capacityServings}
                    onChange={(e) => setCapacityServings(Number(e.target.value))}
                    className="fb-input"
                  />
                </div>
                <div>
                  <label className="fb-label">Daily Food Need (kg)</label>
                  <input
                    type="number"
                    min={5}
                    value={dailyNeedKg}
                    onChange={(e) => setDailyNeedKg(Number(e.target.value))}
                    className="fb-input"
                  />
                </div>
              </div>
            )}

            {mode === 'register' && role === 'volunteer' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="fb-label">Vehicle Type</label>
                  <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value)} className="fb-input">
                    <option value="scooter">Scooter / Bike</option>
                    <option value="car">Car / Hatchback</option>
                    <option value="van">Cargo Van</option>
                    <option value="foot">Walking (Short distance)</option>
                  </select>
                </div>
                <div>
                  <label className="fb-label">Max Load Capacity (kg)</label>
                  <input
                    type="number"
                    min={5}
                    value={maxCapacityKg}
                    onChange={(e) => setMaxCapacityKg(Number(e.target.value))}
                    className="fb-input"
                  />
                </div>
              </div>
            )}

            {mode === 'register' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="fb-label">Neighborhood Area</label>
                  <select
                    value={preset.label}
                    onChange={(e) => {
                      const found = BENGALURU_PRESETS.find((p) => p.label === e.target.value);
                      if (found) setPreset(found);
                    }}
                    className="fb-input"
                  >
                    {BENGALURU_PRESETS.map((p) => (
                      <option key={p.label} value={p.label}>{p.label}, Bengaluru</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="fb-label">Street Address</label>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Landmark / Building"
                    className="fb-input"
                  />
                </div>
              </div>
            )}

            <button type="submit" disabled={submitting} className="fb-btn-primary w-full py-3 text-base mt-2">
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
