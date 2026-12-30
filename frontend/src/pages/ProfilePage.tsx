import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { Layout } from '../components/Layout';
import { api, extractErrorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../components/ui/Toast';
import { LocationPicker, GeoSelection } from '../components/LocationPicker';

export const ProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [location, setLocation] = useState<GeoSelection>({
    city: user?.city || 'Delhi',
    address: user?.address || '',
    latitude: user?.latitude || 28.6139,
    longitude: user?.longitude || 77.209,
  });
  const [orgName, setOrgName] = useState(
    user?.donor_profile?.organization_name || user?.ngo_profile?.organization_name || '',
  );
  const [dailyNeedKg, setDailyNeedKg] = useState(user?.ngo_profile?.daily_need_kg || 50);
  const [capacityServings, setCapacityServings] = useState(user?.ngo_profile?.capacity_servings || 150);
  const [vehicleType, setVehicleType] = useState(user?.volunteer_profile?.vehicle_type || 'scooter');
  const [maxCapacityKg, setMaxCapacityKg] = useState(user?.volunteer_profile?.max_capacity_kg || 35);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/auth/profile', {
        full_name: fullName,
        phone,
        address: location.address,
        city: location.city,
        latitude: location.latitude,
        longitude: location.longitude,
        organization_name: orgName || undefined,
        daily_need_kg: user?.role === 'ngo' ? Number(dailyNeedKg) : undefined,
        capacity_servings: user?.role === 'ngo' ? Number(capacityServings) : undefined,
        vehicle_type: user?.role === 'volunteer' ? vehicleType : undefined,
        max_capacity_kg: user?.role === 'volunteer' ? Number(maxCapacityKg) : undefined,
      });
      await refreshUser();
      showToast('Profile saved successfully!', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout title="Profile Settings" subtitle="Keep your contact, capacity, and location details accurate for better matching.">
      <div className="fb-card max-w-2xl p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="fb-label">Full Name</label>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="fb-input" />
            </div>
            <div>
              <label className="fb-label">Email (read-only)</label>
              <input value={user?.email || ''} disabled className="fb-input bg-cream-50 text-ink-500" />
            </div>
            <div>
              <label className="fb-label">Phone</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="fb-input" />
            </div>
            <div className="sm:col-span-2">
              <LocationPicker value={location} onChange={setLocation} mapHeight="220px" />
            </div>

            {(user?.role === 'donor' || user?.role === 'ngo') && (
              <div className="sm:col-span-2">
                <label className="fb-label">Organization Name</label>
                <input value={orgName} onChange={(e) => setOrgName(e.target.value)} className="fb-input" />
              </div>
            )}

            {user?.role === 'ngo' && (
              <>
                <div>
                  <label className="fb-label">Daily Capacity (servings)</label>
                  <input type="number" value={capacityServings} onChange={(e) => setCapacityServings(Number(e.target.value))} className="fb-input" />
                </div>
                <div>
                  <label className="fb-label">Daily Food Need (kg)</label>
                  <input type="number" value={dailyNeedKg} onChange={(e) => setDailyNeedKg(Number(e.target.value))} className="fb-input" />
                </div>
              </>
            )}

            {user?.role === 'volunteer' && (
              <>
                <div>
                  <label className="fb-label">Vehicle Type</label>
                  <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value)} className="fb-input">
                    <option value="scooter">Scooter / Bike</option>
                    <option value="car">Car</option>
                    <option value="van">Cargo Van</option>
                    <option value="foot">Walking</option>
                  </select>
                </div>
                <div>
                  <label className="fb-label">Max Load Capacity (kg)</label>
                  <input type="number" value={maxCapacityKg} onChange={(e) => setMaxCapacityKg(Number(e.target.value))} className="fb-input" />
                </div>
              </>
            )}
          </div>

          <button type="submit" disabled={saving} className="fb-btn-primary">
            <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </Layout>
  );
};
