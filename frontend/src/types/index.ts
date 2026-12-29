export type UserRole = 'donor' | 'ngo' | 'volunteer' | 'admin';

export interface DonorProfile {
  id: number;
  organization_name: string;
  donor_type: string;
  license_number: string;
  total_donations_count: number;
  total_food_kg: number;
  verified: boolean;
  rating: number;
}

export interface NGOProfile {
  id: number;
  organization_name: string;
  registration_number: string;
  ngo_type: string;
  capacity_servings: number;
  daily_need_kg: number;
  preferred_categories: string[];
  accepts_veg_only: boolean;
  verification_status: 'pending' | 'verified' | 'rejected';
  verification_notes: string;
  service_radius_km: number;
  people_served_daily: number;
  total_received_kg: number;
}

export interface VolunteerProfile {
  id: number;
  vehicle_type: string;
  vehicle_number: string;
  is_available: boolean;
  max_capacity_kg: number;
  completed_deliveries: number;
  total_distance_km: number;
  rating: number;
  current_latitude: number;
  current_longitude: number;
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole;
  is_active: boolean;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  created_at: string;
  donor_profile?: DonorProfile | null;
  ngo_profile?: NGOProfile | null;
  volunteer_profile?: VolunteerProfile | null;
}

export interface MatchBreakdown {
  proximity: number;
  category_diet: number;
  capacity_fit: number;
  urgency_alignment: number;
  need_trust_cosine: number;
  cosine_similarity: number;
}

export interface MatchRecommendation {
  ngo_id: number;
  organization_name?: string;
  ngo_name?: string;
  ngo_type: string;
  verification_status?: string;
  city?: string;
  address?: string;
  distance_km: number;
  match_score: number;
  estimated_travel_minutes?: number;
  reasons?: string[];
  score_breakdown: MatchBreakdown;
  recommended_rank?: number;
  was_claimed?: boolean;
}

export interface VerificationInfo {
  id: number;
  purpose: 'pickup' | 'delivery';
  is_verified: boolean;
  verified_at: string | null;
  expires_at: string;
  attempts: number;
  otp_code?: string;
  qr_token?: string;
}

export interface Delivery {
  id: number;
  donation_id: number;
  donation_title: string;
  donation_category: string;
  donation_food_type: string;
  quantity_kg: number;
  servings_count: number;
  expires_at: string | null;
  donor_name: string;
  donor_phone: string;
  pickup_address: string;
  pickup_lat: number | null;
  pickup_lon: number | null;
  ngo_id: number | null;
  ngo_name: string;
  ngo_phone: string;
  dropoff_address: string;
  dropoff_lat: number | null;
  dropoff_lon: number | null;
  volunteer_id: number | null;
  volunteer_name: string;
  volunteer_phone: string;
  vehicle_type: string;
  status: string;
  distance_km: number;
  directions_url: string | null;
  scheduled_pickup_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  pickup_notes: string;
  delivery_notes: string;
  proof_image_url: string;
  pickup_verification: VerificationInfo | null;
  delivery_verification: VerificationInfo | null;
  created_at: string;
}

export interface Donation {
  id: number;
  donor_id: number;
  donor_name: string;
  donor_type: string;
  donor_phone: string;
  title: string;
  description: string;
  category: string;
  food_type: 'veg' | 'non_veg' | 'vegan';
  quantity_kg: number;
  servings_count: number;
  prepared_at: string;
  expires_at: string;
  pickup_address: string;
  city: string;
  latitude: number;
  longitude: number;
  image_url: string;
  storage_notes: string;
  status: string;
  urgency: 'green' | 'orange' | 'red' | 'expired';
  minutes_remaining: number;
  qr_token: string | null;
  distance_km: number | null;
  directions_url: string | null;
  active_claim: {
    id: number;
    ngo_id: number;
    ngo_name: string;
    status: string;
    claimed_at: string;
  } | null;
  delivery: Delivery | null;
  matches?: MatchRecommendation[];
  match_score?: number;
  match_reasons?: string[];
  score_breakdown?: MatchBreakdown;
  created_at: string;
}

export interface NGORequirement {
  id: number;
  ngo_id: number;
  ngo_name?: string;
  category: string;
  food_type: string;
  needed_kg: number;
  needed_servings: number;
  urgency_level: string;
  needed_by: string | null;
  notes: string;
  status: string;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  notification_type: string;
  link: string;
  is_read: boolean;
  email_sent: boolean;
  created_at: string;
}

export interface FeedbackItem {
  id: number;
  user_id: number;
  user_name: string;
  user_role: string;
  donation_id: number | null;
  entry_type: 'feedback' | 'complaint';
  subject: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
  status: string;
  admin_response: string;
  created_at: string;
  resolved_at: string | null;
}

export interface ImpactAnalytics {
  totals: {
    total_food_rescued_kg: number;
    total_meals_distributed: number;
    successful_donations: number;
    active_donations_live: number;
    total_donors: number;
    total_ngos: number;
    verified_ngos: number;
    total_volunteers: number;
    active_volunteers: number;
  };
  environmental_impact: {
    co2_saved_kg: number;
    water_saved_liters: number;
    landfill_diverted_tons: number;
    trees_equivalent: number;
  };
  monthly_trends: Array<{
    period: string;
    food_rescued_kg: number;
    meals_distributed: number;
    successful_donations: number;
    expired_donations: number;
    co2_saved_kg: number;
  }>;
  category_breakdown: Array<{
    category: string;
    quantity_kg: number;
    count: number;
  }>;
}

export interface DemandForecast {
  model_name: string;
  metrics: { model_name: string; mae_kg: number; rmse_kg: number; r2_score: number };
  model_comparison: Array<{ model_name: string; mae_kg: number; rmse_kg: number; r2_score: number }>;
  training_samples: number;
  is_synthetic_data: boolean;
  data_notice: string;
  filters: { days_ahead: number; area: string; category: string };
  available_areas: string[];
  available_categories: string[];
  summary: {
    total_predicted_demand_kg: number;
    total_predicted_meals: number;
    peak_day: { date: string; predicted_demand_kg: number; predicted_meals: number } | null;
    avg_daily_kg: number;
  };
  daily_forecast: Array<{
    date: string;
    predicted_demand_kg: number;
    predicted_meals: number;
    lower_bound_kg: number;
    upper_bound_kg: number;
  }>;
  category_forecast: Array<{ category: string; predicted_demand_kg: number }>;
  area_forecast: Array<{ area: string; predicted_demand_kg: number }>;
  historical_trend: Array<{ date: string; supply_kg: number; demand_kg: number }>;
}

export interface MapData {
  donors: Array<{
    id: number;
    name: string;
    type: string;
    address: string;
    latitude: number;
    longitude: number;
    total_food_kg: number;
  }>;
  ngos: Array<{
    id: number;
    name: string;
    type: string;
    verification_status: string;
    address: string;
    latitude: number;
    longitude: number;
    capacity_servings: number;
    daily_need_kg: number;
  }>;
  donations: Donation[];
}
