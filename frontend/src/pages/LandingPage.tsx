import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Leaf,
  MapPin,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Truck,
  Utensils,
  HeartHandshake,
  Droplets,
  CheckCircle2,
  Mail,
  Phone,
} from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo';
import { api } from '../lib/api';
import { ImpactAnalytics } from '../types';
import { formatNumber } from '../lib/format';
import { useAuth } from '../lib/auth';

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const [impact, setImpact] = useState<ImpactAnalytics | null>(null);

  useEffect(() => {
    api
      .get<ImpactAnalytics>('/analytics/impact')
      .then((res) => setImpact(res.data))
      .catch(() => null);
  }, []);

  const stats = [
    {
      label: 'Food Rescued',
      value: impact ? `${formatNumber(impact.totals.total_food_rescued_kg)} kg` : '3,610 kg',
      hint: 'Diverted from landfills',
    },
    {
      label: 'Meals Distributed',
      value: impact ? formatNumber(impact.totals.total_meals_distributed) : '10,838',
      hint: 'Served to families & shelters',
    },
    {
      label: 'Verified NGOs',
      value: impact ? String(impact.totals.verified_ngos) : '3',
      hint: 'Active redistribution partners',
    },
    {
      label: 'CO₂ Emissions Saved',
      value: impact ? `${formatNumber(impact.environmental_impact.co2_saved_kg)} kg` : '9,026 kg',
      hint: 'Estimated climate impact',
    },
  ];

  return (
    <div className="min-h-screen text-ink-900">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-cream-300/80 bg-cream-50/80 backdrop-blur-xl">
        <div className="h-[2px] w-full bg-gradient-to-r from-emeraldBrand-600 via-emeraldBrand-400 to-harvest-500" />
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <BrandLogo to="/" />
          <nav className="hidden items-center gap-7 text-sm font-medium text-ink-700 md:flex">
            <a href="#about" className="hover:text-emeraldBrand-700 transition">About</a>
            <a href="#how-it-works" className="hover:text-emeraldBrand-700 transition">How it works</a>
            <a href="#features" className="hover:text-emeraldBrand-700 transition">Features</a>
            <a href="#impact" className="hover:text-emeraldBrand-700 transition">Impact</a>
            <a href="#contact" className="hover:text-emeraldBrand-700 transition">Contact</a>
          </nav>
          <div className="flex items-center gap-2.5">
            {user ? (
              <Link to={`/${user.role}`} className="fb-btn-primary">
                Open Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="fb-btn-secondary px-3.5 py-2">
                  Sign in
                </Link>
                <Link to="/register" className="fb-btn-primary px-4 py-2">
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-hero-texture relative overflow-hidden border-b border-cream-300/80">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-7 animate-fade-in-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-emeraldBrand-200/90 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-emeraldBrand-800 shadow-sm backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-harvest-500" />
              AI-Assisted Surplus Food Redistribution Platform
            </div>

            <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.06] tracking-tight text-ink-900 sm:text-5xl lg:text-[62px]">
              Bridging Extra Food to{' '}
              <span className="bg-gradient-to-r from-emeraldBrand-700 via-emeraldBrand-500 to-harvest-500 bg-clip-text text-transparent">
                Empty Plates.
              </span>
            </h1>

            <p className="mt-6 max-w-2xl text-base leading-relaxed text-ink-500 sm:text-lg">
              THE FOOD BRIDGE connects restaurants, hotels, grocery stores, and event organizers with verified NGOs, shelters, and volunteer couriers — rescuing fresh surplus food before it expires using intelligent matching, live maps, and verified OTP handovers.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link to="/register?role=donor" className="fb-btn-primary px-6 py-3 text-base">
                Donate Surplus Food <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/register?role=ngo" className="fb-btn-secondary px-6 py-3 text-base">
                Partner as an NGO
              </Link>
              <Link to="/register?role=volunteer" className="text-sm font-semibold text-harvest-600 hover:underline px-2 py-2">
                Volunteer for pickups →
              </Link>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-ink-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emeraldBrand-600" /> Live Expiry Protection
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emeraldBrand-600" /> Smart NGO Matching
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emeraldBrand-600" /> QR & OTP Handover Proof
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative mx-auto max-w-md lg:max-w-none">
              <div className="absolute -inset-3 -rotate-2 rounded-[2rem] bg-gradient-to-br from-emeraldBrand-200/50 via-cream-200/40 to-harvest-200/50 blur-[1px]" />
              <div className="relative overflow-hidden rounded-3xl border border-white/90 bg-[#FFFDFA] p-2 shadow-cardHover">
                <div className="relative overflow-hidden rounded-2xl">
                  <img
                    src="https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=1000&q=80"
                    alt="Volunteers packing fresh surplus food for community distribution"
                    className="h-80 w-full object-cover sm:h-96"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink-900/60 via-ink-900/10 to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-xl border border-white/30 bg-white/85 px-3.5 py-2.5 backdrop-blur-md">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-emeraldBrand-700">
                        Live Redistribution Network
                      </div>
                      <div className="font-display text-sm font-extrabold text-ink-900">
                        {impact ? `${impact.totals.active_donations_live} active listings` : 'Real-time dispatch'} ready now
                      </div>
                    </div>
                    <div className="rounded-lg bg-harvest-500 px-2.5 py-1.5 text-right text-white shadow-sm">
                      <div className="text-[9px] font-bold uppercase opacity-90">Avg Rescue</div>
                      <div className="font-display text-xs font-extrabold">&lt; 45 min</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Statistics Strip */}
      <section className="border-b border-cream-300/80 bg-[#FFFDFA]/90 backdrop-blur-sm">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-11 sm:px-6 lg:grid-cols-4 lg:px-8">
          {stats.map((s, idx) => (
            <div
              key={s.label}
              className={`border-l-[3px] pl-4 ${idx % 2 === 0 ? 'border-emeraldBrand-500' : 'border-harvest-500'}`}
            >
              <div className="font-display text-2xl font-extrabold text-ink-900 sm:text-3xl tabular-nums">
                {s.value}
              </div>
              <div className="mt-1 text-sm font-semibold text-ink-700">{s.label}</div>
              <div className="text-xs text-ink-400">{s.hint}</div>
            </div>
          ))}
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-emeraldBrand-700">
              About THE FOOD BRIDGE
            </div>
            <h2 className="mt-3 font-display text-3xl font-extrabold text-ink-900 sm:text-4xl">
              Good food shouldn't spoil while neighbors go hungry.
            </h2>
            <p className="mt-5 text-base leading-relaxed text-ink-500">
              Every day, tons of fresh, safe meals go unserved across hotels, restaurants, bakeries, and corporate cafeterias simply because donors lack a fast, trustworthy way to reach nearby shelters before food safety windows close.
            </p>
            <p className="mt-4 text-base leading-relaxed text-ink-500">
              Our platform replaces fragmented phone calls with an end-to-end digital logistics pipeline: real-time expiry tracking, AI-powered NGO recommendations, OpenStreetMap routing, volunteer dispatch, and tamper-proof QR/OTP handover verification.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {[
              { icon: Utensils, title: 'For Donors', desc: 'List surplus meals in under 60 seconds with photo, quantity, and expiry window.' },
              { icon: HeartHandshake, title: 'For NGOs', desc: 'Claim nearby safe food matched to your dietary rules and daily serving capacity.' },
              { icon: Truck, title: 'For Volunteers', desc: 'Toggle availability, follow map routes, and confirm pickups with QR or OTP.' },
              { icon: ShieldCheck, title: 'For Admins', desc: 'Verify NGOs, monitor live rescues, resolve feedback, and export impact reports.' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="fb-card p-5">
                  <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emeraldBrand-50 text-emeraldBrand-700">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-base font-bold text-ink-900">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-500">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-linen-band border-y border-cream-300/80 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-widest text-harvest-600">How It Works</div>
            <h2 className="mt-2 font-display text-3xl font-extrabold text-ink-900 sm:text-4xl">
              From kitchen surplus to community meal in four steps.
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-4">
            {[
              { step: '01', title: 'List Surplus', desc: 'Donor uploads food image, weight, servings, pickup coordinates, preparation time, and expiry deadline.' },
              { step: '02', title: 'AI Smart Match', desc: 'Our weighted scoring engine ranks nearby verified NGOs by proximity, category, capacity, and urgency.' },
              { step: '03', title: 'Claim & Dispatch', desc: 'An NGO accepts the donation; the closest available volunteer with enough capacity is auto-assigned.' },
              { step: '04', title: 'Verify & Measure', desc: 'Pickup and delivery are verified via QR/OTP codes. Impact metrics and carbon savings update instantly.' },
            ].map((s, idx) => (
              <div key={s.step} className="fb-card group relative p-6 transition duration-200 hover:-translate-y-1 hover:shadow-cardHover">
                <span className={`inline-flex h-9 w-11 items-center justify-center rounded-xl font-display text-sm font-extrabold text-white shadow-sm ${idx % 2 === 0 ? 'bg-emeraldBrand-700' : 'bg-harvest-500'}`}>
                  {s.step}
                </span>
                <h3 className="mt-4 font-display text-lg font-bold text-ink-900">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-500">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Main Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <div className="text-xs font-bold uppercase tracking-widest text-emeraldBrand-700">Platform Capabilities</div>
          <h2 className="mt-2 font-display text-3xl font-extrabold text-ink-900 sm:text-4xl">
            Built for speed, food safety, and real-world accountability.
          </h2>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: Sparkles, title: 'AI Smart NGO Matching', desc: 'Multi-factor weighted scoring plus cosine vector similarity matches every donation to the most suitable NGO automatically.' },
            { icon: Clock, title: 'Live Expiry Safeguards', desc: 'Real-time green, orange, and red countdowns warn stakeholders early and hard-block claims once food expires.' },
            { icon: MapPin, title: 'Leaflet + OpenStreetMap', desc: 'Interactive city map displays donors, NGOs, active listings, pickup-to-delivery routes, distances, and Google Maps links.' },
            { icon: ShieldCheck, title: 'QR & OTP Verification', desc: 'Every pickup and delivery uses unique QR tokens and 6-digit OTPs with timestamps to ensure transparent chain-of-custody.' },
            { icon: TrendingUp, title: 'ML Demand Prediction', desc: 'Genuine Scikit-learn regression models forecast 14-day food demand by area and category with MAE, RMSE, and R² metrics.' },
            { icon: Leaf, title: 'Environmental Impact', desc: 'Track kilograms rescued, meals served, CO₂ emissions avoided, and water footprint conserved across monthly dashboards.' },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="fb-card p-6 transition hover:shadow-cardHover">
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-cream-100 text-emeraldBrand-700">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-lg font-bold text-ink-900">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-500">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Impact Section */}
      <section id="impact" className="bg-forest-texture py-20 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="text-xs font-bold uppercase tracking-widest text-emeraldBrand-200">Measured Impact</div>
              <h2 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl">
                Every rescued tray creates measurable social & climate value.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-emeraldBrand-100 sm:text-base">
                Food waste produces methane in landfills while wasting freshwater and energy. By redirecting edible surplus directly to communities, THE FOOD BRIDGE closes both gaps simultaneously.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/register" className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-emeraldBrand-800 transition hover:bg-cream-100">
                  Join the Network <ArrowRight className="h-4 w-4" />
                </Link>
                <Link to="/login" className="inline-flex items-center gap-2 rounded-xl border border-emeraldBrand-400/50 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emeraldBrand-700">
                  Explore Live Demo
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 lg:col-span-6">
              <div className="rounded-2xl border border-emeraldBrand-600/60 bg-emeraldBrand-900/45 p-5">
                <Leaf className="h-5 w-5 text-harvest-400" />
                <div className="mt-3 font-display text-2xl font-extrabold tabular-nums">
                  {impact ? `${formatNumber(impact.environmental_impact.co2_saved_kg)} kg` : '9,026 kg'}
                </div>
                <div className="text-xs text-emeraldBrand-100">CO₂e prevented</div>
              </div>
              <div className="rounded-2xl border border-emeraldBrand-600/60 bg-emeraldBrand-900/45 p-5">
                <Droplets className="h-5 w-5 text-sky-300" />
                <div className="mt-3 font-display text-2xl font-extrabold tabular-nums">
                  {impact ? `${formatNumber(impact.environmental_impact.water_saved_liters / 1000)}k L` : '3,610k L'}
                </div>
                <div className="text-xs text-emeraldBrand-100">Virtual water conserved</div>
              </div>
              <div className="rounded-2xl border border-emeraldBrand-600/60 bg-emeraldBrand-900/45 p-5">
                <HeartHandshake className="h-5 w-5 text-emeraldBrand-200" />
                <div className="mt-3 font-display text-2xl font-extrabold tabular-nums">
                  {impact ? impact.totals.successful_donations : '212'}
                </div>
                <div className="text-xs text-emeraldBrand-100">Successful rescues</div>
              </div>
              <div className="rounded-2xl border border-emeraldBrand-600/60 bg-emeraldBrand-900/45 p-5">
                <Truck className="h-5 w-5 text-harvest-400" />
                <div className="mt-3 font-display text-2xl font-extrabold tabular-nums">
                  {impact ? impact.totals.active_volunteers : '3'}
                </div>
                <div className="text-xs text-emeraldBrand-100">Volunteers on standby</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contact & Footer */}
      <footer id="contact" className="border-t border-cream-300 bg-cream-50 py-14">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 md:grid-cols-4 lg:px-8">
          <div className="md:col-span-2">
            <BrandLogo to="/" />
            <p className="mt-4 max-w-sm text-sm text-ink-500">
              Smart food waste redistribution platform built as a full-stack B.Tech CSE final-year capstone project. Powered by React, TypeScript, FastAPI, PostgreSQL, Leaflet, and Scikit-learn.
            </p>
          </div>
          <div>
            <h4 className="font-display text-sm font-bold text-ink-900">Quick Links</h4>
            <ul className="mt-3 space-y-2 text-sm text-ink-500">
              <li><Link to="/login" className="hover:text-emeraldBrand-700">Sign In</Link></li>
              <li><Link to="/register" className="hover:text-emeraldBrand-700">Register Account</Link></li>
              <li><a href="#features" className="hover:text-emeraldBrand-700">Features</a></li>
              <li><a href="#impact" className="hover:text-emeraldBrand-700">Impact Metrics</a></li>
            </ul>
          </div>
          <div>
            <h4 className="font-display text-sm font-bold text-ink-900">Contact</h4>
            <ul className="mt-3 space-y-2.5 text-sm text-ink-500">
              <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-emeraldBrand-600" /> hello@thefoodbridge.org</li>
              <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-emeraldBrand-600" /> +91 80 4123 9900</li>
              <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-emeraldBrand-600" /> Pan-India & Global Network</li>
            </ul>
          </div>
        </div>
        <div className="mx-auto mt-10 max-w-7xl border-t border-cream-200 px-4 pt-6 text-xs text-ink-400 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2">
          <span>© {new Date().getFullYear()} THE FOOD BRIDGE. All rights reserved.</span>
          <span>Bridging Extra Food to Empty Plates.</span>
        </div>
      </footer>
    </div>
  );
};
