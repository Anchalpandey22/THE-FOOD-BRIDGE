import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  MessageSquareWarning,
  ShieldCheck,
  Truck,
  Users,
  Utensils,
  XCircle,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { api, API_BASE_URL, extractErrorMessage } from '../lib/api';
import { useToast } from '../components/ui/Toast';
import { Delivery, Donation, FeedbackItem, User } from '../types';
import { formatCategory, formatDateTime, formatStatus, statusColorClass } from '../lib/format';

interface OverviewStats {
  total_users: number;
  pending_ngos: number;
  verified_ngos: number;
  total_donations: number;
  available_donations: number;
  delivered_donations: number;
  expired_donations: number;
  active_deliveries: number;
  open_complaints: number;
}

export const AdminDashboard: React.FC = () => {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'users' | 'donations' | 'deliveries' | 'feedback'>('users');
  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    try {
      const [ov, u, don, del, fb] = await Promise.all([
        api.get<OverviewStats>('/admin/overview'),
        api.get<User[]>('/admin/users'),
        api.get<Donation[]>('/admin/donations'),
        api.get<Delivery[]>('/admin/deliveries'),
        api.get<FeedbackItem[]>('/feedback'),
      ]);
      setOverview(ov.data);
      setUsers(u.data);
      setDonations(don.data);
      setDeliveries(del.data);
      setFeedback(fb.data);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const verifyNgo = async (ngoId: number, status: 'verified' | 'rejected') => {
    try {
      await api.patch(`/admin/ngos/${ngoId}/verify`, {
        verification_status: status,
        verification_notes:
          status === 'verified' ? 'Registration verified by administrator.' : 'Insufficient documentation provided.',
      });
      showToast(`NGO marked as ${status}.`, 'success');
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const toggleUser = async (userId: number, isActive: boolean) => {
    try {
      await api.patch(`/admin/users/${userId}/status`, { is_active: isActive });
      showToast(`User ${isActive ? 'activated' : 'deactivated'}.`, 'info');
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const resolveFeedback = async (id: number, status: 'resolved' | 'dismissed') => {
    try {
      await api.patch(`/admin/feedback/${id}`, {
        status,
        admin_response: status === 'resolved' ? 'Reviewed and resolved by admin team.' : 'Closed by administrator.',
      });
      showToast(`Entry marked ${status}.`, 'success');
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const downloadCsv = async () => {
    try {
      const token = localStorage.getItem('tfb_token');
      const resp = await fetch(`${API_BASE_URL}/analytics/export-csv`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) throw new Error('Export failed');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'food_bridge_impact_report.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast('CSV report downloaded.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  return (
    <Layout
      title="Admin Management Console"
      subtitle="Verify NGOs, oversee platform users & donations, monitor deliveries, and export reports."
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 flex-1">
          {[
            { label: 'Total Users', value: overview?.total_users ?? '—', icon: Users, color: 'text-emeraldBrand-700 bg-emeraldBrand-50' },
            { label: 'Pending NGOs', value: overview?.pending_ngos ?? '—', icon: ShieldCheck, color: 'text-harvest-700 bg-harvest-50' },
            { label: 'Active Deliveries', value: overview?.active_deliveries ?? '—', icon: Truck, color: 'text-sky-700 bg-sky-50' },
            { label: 'Open Complaints', value: overview?.open_complaints ?? '—', icon: MessageSquareWarning, color: 'text-rose-700 bg-rose-50' },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div key={kpi.label} className="fb-card flex items-center gap-3 p-4">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${kpi.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-display text-xl font-extrabold text-ink-900 tabular-nums">{kpi.value}</div>
                  <div className="text-[11px] font-medium text-ink-500">{kpi.label}</div>
                </div>
              </div>
            );
          })}
        </div>
        <button onClick={downloadCsv} className="fb-btn-primary">
          <Download className="h-4 w-4" /> Export CSV Report
        </button>
      </div>

      {/* Tabs */}
      <div className="mb-5 inline-flex flex-wrap rounded-2xl border border-cream-300 bg-white p-1">
        {[
          { id: 'users' as const, label: `Users & NGO Verification (${users.length})` },
          { id: 'donations' as const, label: `Donations (${donations.length})` },
          { id: 'deliveries' as const, label: `Deliveries (${deliveries.length})` },
          { id: 'feedback' as const, label: `Feedback & Complaints (${feedback.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === t.id ? 'bg-emeraldBrand-600 text-white shadow-sm' : 'text-ink-600 hover:text-ink-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="fb-card h-64 animate-pulse bg-cream-200/60" />
      ) : tab === 'users' ? (
        <div className="fb-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-cream-200 bg-cream-50 uppercase tracking-wide text-ink-500">
                <tr>
                  <th className="px-4 py-3">User / Organization</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Verification / Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-ink-900">{u.full_name}</div>
                      <div className="text-ink-500">{u.email}</div>
                      {(u.donor_profile?.organization_name || u.ngo_profile?.organization_name) && (
                        <div className="text-[11px] font-medium text-emeraldBrand-700">
                          {u.donor_profile?.organization_name || u.ngo_profile?.organization_name}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-cream-200 px-2.5 py-0.5 font-bold uppercase text-ink-700 text-[10px]">
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusColorClass(u.is_active ? 'verified' : 'rejected')}`}>
                          {u.is_active ? 'Active' : 'Suspended'}
                        </span>
                        {u.ngo_profile && (
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusColorClass(u.ngo_profile.verification_status)}`}>
                            NGO: {u.ngo_profile.verification_status}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      {u.ngo_profile && u.ngo_profile.verification_status !== 'verified' && (
                        <button
                          onClick={() => verifyNgo(u.ngo_profile!.id, 'verified')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emeraldBrand-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emeraldBrand-700"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Verify NGO
                        </button>
                      )}
                      {u.ngo_profile && u.ngo_profile.verification_status === 'pending' && (
                        <button
                          onClick={() => verifyNgo(u.ngo_profile!.id, 'rejected')}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700"
                        >
                          <XCircle className="h-3 w-3" /> Reject
                        </button>
                      )}
                      {u.role !== 'admin' && (
                        <button
                          onClick={() => toggleUser(u.id, !u.is_active)}
                          className="rounded-lg border border-cream-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-ink-700 hover:bg-cream-50"
                        >
                          {u.is_active ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'donations' ? (
        <div className="fb-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-cream-200 bg-cream-50 uppercase tracking-wide text-ink-500">
                <tr>
                  <th className="px-4 py-3">Donation</th>
                  <th className="px-4 py-3">Donor</th>
                  <th className="px-4 py-3">Quantity</th>
                  <th className="px-4 py-3">Expires</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {donations.map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-ink-900">{d.title}</div>
                      <div className="text-ink-500">{formatCategory(d.category)} · {d.food_type}</div>
                    </td>
                    <td className="px-4 py-3 text-ink-700">{d.donor_name}</td>
                    <td className="px-4 py-3 tabular-nums">{d.quantity_kg} kg ({d.servings_count} meals)</td>
                    <td className="px-4 py-3 text-ink-500">{formatDateTime(d.expires_at)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusColorClass(d.status)}`}>
                        {formatStatus(d.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'deliveries' ? (
        <div className="fb-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-cream-200 bg-cream-50 uppercase tracking-wide text-ink-500">
                <tr>
                  <th className="px-4 py-3">Donation</th>
                  <th className="px-4 py-3">Route</th>
                  <th className="px-4 py-3">Volunteer</th>
                  <th className="px-4 py-3">OTPs (Admin View)</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {deliveries.map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-3 font-bold text-ink-900">{d.donation_title}</td>
                    <td className="px-4 py-3 text-ink-600">{d.donor_name} → {d.ngo_name}</td>
                    <td className="px-4 py-3">{d.volunteer_name} ({d.vehicle_type})</td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      PKP: {d.pickup_verification?.otp_code || '—'} · DLV: {d.delivery_verification?.otp_code || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusColorClass(d.status)}`}>
                        {formatStatus(d.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {feedback.length === 0 ? (
            <div className="fb-card p-8 text-center text-sm text-ink-500">No feedback or complaints yet.</div>
          ) : (
            feedback.map((f) => (
              <div key={f.id} className="fb-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${statusColorClass(f.entry_type === 'complaint' ? 'pending' : 'available')}`}>
                        {f.entry_type}
                      </span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${statusColorClass(f.status)}`}>
                        {f.status}
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-base font-bold text-ink-900">{f.subject}</h3>
                    <p className="mt-1 text-xs text-ink-600">{f.description}</p>
                    <div className="mt-2 text-[11px] text-ink-400">
                      By {f.user_name} ({f.user_role}) · {formatDateTime(f.created_at)}
                    </div>
                  </div>
                  {f.status === 'open' && (
                    <div className="flex gap-2">
                      <button onClick={() => resolveFeedback(f.id, 'resolved')} className="fb-btn-primary py-1.5 text-xs">
                        Resolve
                      </button>
                      <button onClick={() => resolveFeedback(f.id, 'dismissed')} className="fb-btn-secondary py-1.5 text-xs">
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
                {f.admin_response && (
                  <div className="mt-3 rounded-xl bg-cream-50 px-3 py-2 text-xs text-ink-700">
                    <span className="font-bold">Admin note:</span> {f.admin_response}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </Layout>
  );
};
