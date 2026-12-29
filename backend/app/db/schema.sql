-- =============================================================================
-- THE FOOD BRIDGE - PostgreSQL Relational Database Schema
-- "Bridging Extra Food to Empty Plates."
-- =============================================================================

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    phone VARCHAR(32) NOT NULL DEFAULT '',
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('donor', 'ngo', 'volunteer', 'admin')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    avatar_url TEXT,
    address VARCHAR(500) DEFAULT '',
    city VARCHAR(100) DEFAULT 'Bengaluru',
    latitude DOUBLE PRECISION DEFAULT 12.9716,
    longitude DOUBLE PRECISION DEFAULT 77.5946,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS donors (
    id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_name VARCHAR(200) NOT NULL,
    donor_type VARCHAR(50) NOT NULL DEFAULT 'restaurant',
    license_number VARCHAR(100) DEFAULT '',
    total_donations_count INTEGER NOT NULL DEFAULT 0,
    total_food_kg DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    verified BOOLEAN NOT NULL DEFAULT TRUE,
    rating DOUBLE PRECISION NOT NULL DEFAULT 4.8
);

CREATE TABLE IF NOT EXISTS ngos (
    id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_name VARCHAR(200) NOT NULL,
    registration_number VARCHAR(100) NOT NULL DEFAULT '',
    ngo_type VARCHAR(60) NOT NULL DEFAULT 'food_bank',
    capacity_servings INTEGER NOT NULL DEFAULT 150,
    daily_need_kg DOUBLE PRECISION NOT NULL DEFAULT 50.0,
    preferred_categories JSONB NOT NULL DEFAULT '["cooked_meals","bakery","produce","packaged"]',
    accepts_veg_only BOOLEAN NOT NULL DEFAULT FALSE,
    verification_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
    verification_notes TEXT DEFAULT '',
    service_radius_km DOUBLE PRECISION NOT NULL DEFAULT 15.0,
    people_served_daily INTEGER NOT NULL DEFAULT 120,
    total_received_kg DOUBLE PRECISION NOT NULL DEFAULT 0.0
);

CREATE TABLE IF NOT EXISTS volunteers (
    id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vehicle_type VARCHAR(50) NOT NULL DEFAULT 'bike',
    vehicle_number VARCHAR(50) DEFAULT '',
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    max_capacity_kg DOUBLE PRECISION NOT NULL DEFAULT 25.0,
    completed_deliveries INTEGER NOT NULL DEFAULT 0,
    total_distance_km DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    rating DOUBLE PRECISION NOT NULL DEFAULT 4.9,
    current_latitude DOUBLE PRECISION DEFAULT 12.9716,
    current_longitude DOUBLE PRECISION DEFAULT 77.5946
);

CREATE TABLE IF NOT EXISTS food_donations (
    id SERIAL PRIMARY KEY,
    donor_id INTEGER NOT NULL REFERENCES donors(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT DEFAULT '',
    category VARCHAR(50) NOT NULL,
    food_type VARCHAR(20) NOT NULL DEFAULT 'veg',
    quantity_kg DOUBLE PRECISION NOT NULL,
    servings_count INTEGER NOT NULL,
    prepared_at TIMESTAMP NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    pickup_address VARCHAR(500) NOT NULL,
    city VARCHAR(100) DEFAULT 'Bengaluru',
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    image_url TEXT DEFAULT '',
    storage_notes VARCHAR(255) DEFAULT 'Keep covered and warm',
    status VARCHAR(30) NOT NULL DEFAULT 'available',
    qr_token VARCHAR(128) UNIQUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ngo_requirements (
    id SERIAL PRIMARY KEY,
    ngo_id INTEGER NOT NULL REFERENCES ngos(id) ON DELETE CASCADE,
    category VARCHAR(50) NOT NULL,
    food_type VARCHAR(20) NOT NULL DEFAULT 'any',
    needed_kg DOUBLE PRECISION NOT NULL,
    needed_servings INTEGER NOT NULL,
    urgency_level VARCHAR(20) NOT NULL DEFAULT 'medium',
    needed_by TIMESTAMP,
    notes TEXT DEFAULT '',
    status VARCHAR(20) NOT NULL DEFAULT 'open',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS donation_claims (
    id SERIAL PRIMARY KEY,
    donation_id INTEGER NOT NULL REFERENCES food_donations(id) ON DELETE CASCADE,
    ngo_id INTEGER NOT NULL REFERENCES ngos(id) ON DELETE CASCADE,
    status VARCHAR(25) NOT NULL DEFAULT 'accepted',
    notes TEXT DEFAULT '',
    claimed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    responded_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS matching_records (
    id SERIAL PRIMARY KEY,
    donation_id INTEGER NOT NULL REFERENCES food_donations(id) ON DELETE CASCADE,
    ngo_id INTEGER NOT NULL REFERENCES ngos(id) ON DELETE CASCADE,
    match_score DOUBLE PRECISION NOT NULL,
    distance_km DOUBLE PRECISION NOT NULL,
    score_breakdown JSONB NOT NULL DEFAULT '{}',
    recommended_rank INTEGER NOT NULL DEFAULT 1,
    was_claimed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS delivery_assignments (
    id SERIAL PRIMARY KEY,
    donation_id INTEGER UNIQUE NOT NULL REFERENCES food_donations(id) ON DELETE CASCADE,
    claim_id INTEGER NOT NULL REFERENCES donation_claims(id) ON DELETE CASCADE,
    volunteer_id INTEGER NOT NULL REFERENCES volunteers(id) ON DELETE CASCADE,
    status VARCHAR(30) NOT NULL DEFAULT 'assigned',
    distance_km DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    scheduled_pickup_at TIMESTAMP,
    picked_up_at TIMESTAMP,
    delivered_at TIMESTAMP,
    pickup_notes TEXT DEFAULT '',
    delivery_notes TEXT DEFAULT '',
    proof_image_url TEXT DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS otp_verifications (
    id SERIAL PRIMARY KEY,
    delivery_id INTEGER NOT NULL REFERENCES delivery_assignments(id) ON DELETE CASCADE,
    purpose VARCHAR(20) NOT NULL CHECK (purpose IN ('pickup', 'delivery')),
    otp_code VARCHAR(10) NOT NULL,
    qr_token VARCHAR(128) NOT NULL,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at TIMESTAMP NOT NULL,
    verified_at TIMESTAMP,
    verified_by_user_id INTEGER REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    notification_type VARCHAR(40) NOT NULL DEFAULT 'info',
    link VARCHAR(255) DEFAULT '',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    email_sent BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS analytics_snapshots (
    id SERIAL PRIMARY KEY,
    period_month VARCHAR(7) UNIQUE NOT NULL,
    food_rescued_kg DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    meals_distributed INTEGER NOT NULL DEFAULT 0,
    successful_donations INTEGER NOT NULL DEFAULT 0,
    expired_donations INTEGER NOT NULL DEFAULT 0,
    co2_saved_kg DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    water_saved_liters DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    active_ngos INTEGER NOT NULL DEFAULT 0,
    active_volunteers INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS historical_demand_records (
    id SERIAL PRIMARY KEY,
    record_date DATE NOT NULL,
    day_of_week INTEGER NOT NULL,
    month INTEGER NOT NULL,
    area VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL,
    is_weekend BOOLEAN NOT NULL DEFAULT FALSE,
    is_festival_season BOOLEAN NOT NULL DEFAULT FALSE,
    active_ngos_count INTEGER NOT NULL DEFAULT 5,
    supply_kg DOUBLE PRECISION NOT NULL,
    demand_kg DOUBLE PRECISION NOT NULL,
    is_synthetic BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS feedback_complaints (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    donation_id INTEGER REFERENCES food_donations(id) ON DELETE SET NULL,
    entry_type VARCHAR(20) NOT NULL DEFAULT 'feedback' CHECK (entry_type IN ('feedback', 'complaint')),
    subject VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    severity VARCHAR(20) NOT NULL DEFAULT 'medium',
    status VARCHAR(20) NOT NULL DEFAULT 'open',
    admin_response TEXT DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_donations_status_expires ON food_donations(status, expires_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_matching_donation ON matching_records(donation_id);
CREATE INDEX IF NOT EXISTS idx_claims_ngo ON donation_claims(ngo_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_volunteer ON delivery_assignments(volunteer_id);
