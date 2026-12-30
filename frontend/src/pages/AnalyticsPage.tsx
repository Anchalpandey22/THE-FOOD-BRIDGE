import React, { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BrainCircuit, Droplets, Info, Leaf, RefreshCw, Sparkles, TrendingUp, Users } from 'lucide-react';
import { Layout } from '../components/Layout';
import { api, extractErrorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../components/ui/Toast';
import { DemandForecast, ImpactAnalytics } from '../types';
import { formatCategory, formatNumber } from '../lib/format';

export const AnalyticsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [impact, setImpact] = useState<ImpactAnalytics | null>(null);
  const [forecast, setForecast] = useState<DemandForecast | null>(null);
  const [area, setArea] = useState('');
  const [category, setCategory] = useState('');
  const [daysAhead, setDaysAhead] = useState(14);
  const [retraining, setRetraining] = useState(false);

  const loadForecast = useCallback(async () => {
    try {
      const params = new URLSearchParams({ days_ahead: String(daysAhead) });
      if (area) params.set('area', area);
      if (category) params.set('category', category);
      const res = await api.get<DemandForecast>(`/analytics/demand-forecast?${params.toString()}`);
      setForecast(res.data);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  }, [daysAhead, area, category, showToast]);

  useEffect(() => {
    api.get<ImpactAnalytics>('/analytics/impact').then((r) => setImpact(r.data)).catch(() => null);
  }, []);

  useEffect(() => {
    loadForecast();
  }, [loadForecast]);

  const handleRetrain = async () => {
    setRetraining(true);
    try {
      await api.post('/analytics/demand-forecast/retrain');
      showToast('Scikit-learn demand model retrained successfully!', 'success');
      loadForecast();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setRetraining(false);
    }
  };

  return (
    <Layout
      title="Impact Analytics & AI Demand Forecasting"
      subtitle="Live redistribution metrics powered by PostgreSQL/SQLAlchemy and Scikit-learn ML predictions."
    >
      {/* Impact KPIs */}
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Total Food Rescued', value: impact ? `${formatNumber(impact.totals.total_food_rescued_kg)} kg` : '—', icon: Leaf, color: 'text-emeraldBrand-700 bg-emeraldBrand-50' },
          { label: 'Meals Distributed', value: impact ? formatNumber(impact.totals.total_meals_distributed) : '—', icon: Users, color: 'text-harvest-600 bg-harvest-50' },
          { label: 'CO₂ Emissions Saved', value: impact ? `${formatNumber(impact.environmental_impact.co2_saved_kg)} kg` : '—', icon: Sparkles, color: 'text-emeraldBrand-800 bg-emeraldBrand-100' },
          { label: 'Water Footprint Saved', value: impact ? `${formatNumber(impact.environmental_impact.water_saved_liters / 1000)}k L` : '—', icon: Droplets, color: 'text-sky-700 bg-sky-50' },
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

      {/* Monthly Impact Charts */}
      <div className="mb-10 grid gap-6 lg:grid-cols-2">
        <div className="fb-card p-5">
          <h2 className="mb-1 font-display text-base font-bold text-ink-900">Monthly Food Rescued (kg)</h2>
          <p className="mb-4 text-xs text-ink-500">Growth in surplus food diverted from landfills over the past 6 months.</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={impact?.monthly_trends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5DCCB" />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#5A6D64' }} />
                <YAxis tick={{ fontSize: 11, fill: '#5A6D64' }} />
                <Tooltip />
                <Bar dataKey="food_rescued_kg" name="Food Rescued (kg)" fill="#0B6B4F" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="fb-card p-5">
          <h2 className="mb-1 font-display text-base font-bold text-ink-900">Meals Distributed & CO₂ Saved</h2>
          <p className="mb-4 text-xs text-ink-500">Social meals served alongside estimated emissions prevented.</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={impact?.monthly_trends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5DCCB" />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#5A6D64' }} />
                <YAxis tick={{ fontSize: 11, fill: '#5A6D64' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="meals_distributed" name="Meals" stroke="#0B6B4F" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="co2_saved_kg" name="CO₂ Saved (kg)" stroke="#D9772B" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* AI Demand Prediction Section */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-emeraldBrand-700">
              <BrainCircuit className="h-4 w-4" /> Scikit-learn ML Forecast
            </div>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-ink-900">
              AI Food Demand Prediction
            </h2>
          </div>
          {user?.role === 'admin' && (
            <button onClick={handleRetrain} disabled={retraining} className="fb-btn-secondary text-xs">
              <RefreshCw className={`h-3.5 w-3.5 ${retraining ? 'animate-spin' : ''}`} />
              {retraining ? 'Retraining...' : 'Retrain Model'}
            </button>
          )}
        </div>

        {/* Transparent Sample Data Disclosure */}
        {forecast && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <span className="font-bold">Data Transparency:</span> {forecast.data_notice}{' '}
              <span className="font-semibold">
                Selected Model: {forecast.model_name} (R² = {forecast.metrics.r2_score}, MAE = {forecast.metrics.mae_kg} kg, RMSE = {forecast.metrics.rmse_kg} kg across {forecast.training_samples} rows).
              </span>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="fb-card grid gap-3 p-4 sm:grid-cols-3">
          <div>
            <label className="fb-label">Area Filter</label>
            <select value={area} onChange={(e) => setArea(e.target.value)} className="fb-input">
              <option value="">All Cities & Regions</option>
              {(forecast?.available_areas || []).map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="fb-label">Food Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="fb-input">
              <option value="">All Categories</option>
              {(forecast?.available_categories || []).map((c) => (
                <option key={c} value={c}>{formatCategory(c)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="fb-label">Forecast Horizon</label>
            <select value={daysAhead} onChange={(e) => setDaysAhead(Number(e.target.value))} className="fb-input">
              <option value={7}>Next 7 Days</option>
              <option value={14}>Next 14 Days</option>
              <option value={30}>Next 30 Days</option>
            </select>
          </div>
        </div>

        {/* Forecast Summary Cards */}
        {forecast && (
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="fb-card p-5">
              <TrendingUp className="h-4 w-4 text-emeraldBrand-600 mb-2" />
              <div className="font-display text-2xl font-extrabold text-ink-900 tabular-nums">
                {formatNumber(forecast.summary.total_predicted_demand_kg)} kg
              </div>
              <div className="text-xs text-ink-500">Projected Demand ({daysAhead} days)</div>
            </div>
            <div className="fb-card p-5">
              <Users className="h-4 w-4 text-harvest-500 mb-2" />
              <div className="font-display text-2xl font-extrabold text-ink-900 tabular-nums">
                {formatNumber(forecast.summary.total_predicted_meals)}
              </div>
              <div className="text-xs text-ink-500">Estimated Meals Needed</div>
            </div>
            <div className="fb-card p-5">
              <Sparkles className="h-4 w-4 text-emeraldBrand-600 mb-2" />
              <div className="font-display text-xl font-extrabold text-ink-900 tabular-nums">
                {forecast.summary.peak_day ? `${forecast.summary.peak_day.predicted_demand_kg} kg` : '—'}
              </div>
              <div className="text-xs text-ink-500">
                Peak Day ({forecast.summary.peak_day?.date || '—'})
              </div>
            </div>
          </div>
        )}

        {/* Forecast Charts */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="fb-card p-5 lg:col-span-2">
            <h3 className="mb-1 font-display text-base font-bold text-ink-900">
              Projected Daily Food Demand (kg) with Confidence Band
            </h3>
            <p className="mb-4 text-xs text-ink-500">Predicted demand across upcoming days accounting for weekend & seasonal trends.</p>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={forecast?.daily_forecast || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5DCCB" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#5A6D64' }} tickFormatter={(v) => String(v).slice(5)} />
                  <YAxis tick={{ fontSize: 11, fill: '#5A6D64' }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="upper_bound_kg" name="Upper Bound (kg)" stroke="transparent" fill="#D4EDE1" />
                  <Area type="monotone" dataKey="predicted_demand_kg" name="Predicted Demand (kg)" stroke="#0B6B4F" strokeWidth={2.5} fill="#0B6B4F" fillOpacity={0.18} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="fb-card p-5">
            <h3 className="mb-1 font-display text-base font-bold text-ink-900">Demand by Category</h3>
            <p className="mb-4 text-xs text-ink-500">Predicted share across food types.</p>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={(forecast?.category_forecast || []).map((c) => ({ ...c, label: formatCategory(c.category) }))} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5DCCB" />
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#5A6D64' }} />
                  <YAxis dataKey="label" type="category" width={92} tick={{ fontSize: 11, fill: '#2E4037' }} />
                  <Tooltip />
                  <Bar dataKey="predicted_demand_kg" name="Demand (kg)" fill="#D9772B" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Model Comparison Table */}
        {forecast && (
          <div className="fb-card p-5">
            <h3 className="mb-3 font-display text-sm font-bold text-ink-900">
              Scikit-learn Model Evaluation Comparison
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-cream-200 bg-cream-50 uppercase text-ink-500">
                  <tr>
                    <th className="px-4 py-2.5">Algorithm</th>
                    <th className="px-4 py-2.5">MAE (kg)</th>
                    <th className="px-4 py-2.5">RMSE (kg)</th>
                    <th className="px-4 py-2.5">R² Score</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-200">
                  {forecast.model_comparison.map((m) => (
                    <tr key={m.model_name}>
                      <td className="px-4 py-2.5 font-bold text-ink-900">{m.model_name}</td>
                      <td className="px-4 py-2.5 tabular-nums">{m.mae_kg}</td>
                      <td className="px-4 py-2.5 tabular-nums">{m.rmse_kg}</td>
                      <td className="px-4 py-2.5 tabular-nums font-semibold text-emeraldBrand-700">{m.r2_score}</td>
                      <td className="px-4 py-2.5">
                        {m.model_name === forecast.model_name ? (
                          <span className="rounded-full bg-emeraldBrand-100 px-2.5 py-0.5 font-bold text-emeraldBrand-800">Active</span>
                        ) : (
                          <span className="text-ink-400">Benchmark</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </Layout>
  );
};
