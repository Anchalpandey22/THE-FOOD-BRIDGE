"""Complete relational database models for THE FOOD BRIDGE."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, List, Optional

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    phone: Mapped[str] = mapped_column(String(32), default="")
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(20), index=True, nullable=False)  # donor, ngo, volunteer, admin
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    avatar_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    address: Mapped[str] = mapped_column(String(500), default="")
    city: Mapped[str] = mapped_column(String(100), default="Bengaluru")
    latitude: Mapped[float] = mapped_column(Float, default=12.9716)
    longitude: Mapped[float] = mapped_column(Float, default=77.5946)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)

    donor_profile: Mapped[Optional["Donor"]] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")
    ngo_profile: Mapped[Optional["NGO"]] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")
    volunteer_profile: Mapped[Optional["Volunteer"]] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")
    notifications: Mapped[List["Notification"]] = relationship(back_populates="user", cascade="all, delete-orphan")


class Donor(Base):
    __tablename__ = "donors"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    organization_name: Mapped[str] = mapped_column(String(200), nullable=False)
    donor_type: Mapped[str] = mapped_column(String(50), default="restaurant")  # restaurant, hotel, grocery, event
    license_number: Mapped[str] = mapped_column(String(100), default="")
    total_donations_count: Mapped[int] = mapped_column(Integer, default=0)
    total_food_kg: Mapped[float] = mapped_column(Float, default=0.0)
    verified: Mapped[bool] = mapped_column(Boolean, default=True)
    rating: Mapped[float] = mapped_column(Float, default=4.8)

    user: Mapped["User"] = relationship(back_populates="donor_profile")
    donations: Mapped[List["FoodDonation"]] = relationship(back_populates="donor", cascade="all, delete-orphan")


class NGO(Base):
    __tablename__ = "ngos"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    organization_name: Mapped[str] = mapped_column(String(200), nullable=False)
    registration_number: Mapped[str] = mapped_column(String(100), default="")
    ngo_type: Mapped[str] = mapped_column(String(60), default="food_bank")  # food_bank, shelter, orphanage, community_kitchen
    capacity_servings: Mapped[int] = mapped_column(Integer, default=150)
    daily_need_kg: Mapped[float] = mapped_column(Float, default=50.0)
    preferred_categories: Mapped[List[str]] = mapped_column(JSON, default=lambda: ["cooked_meals", "bakery", "produce", "packaged"])
    accepts_veg_only: Mapped[bool] = mapped_column(Boolean, default=False)
    verification_status: Mapped[str] = mapped_column(String(20), default="pending")  # pending, verified, rejected
    verification_notes: Mapped[str] = mapped_column(Text, default="")
    service_radius_km: Mapped[float] = mapped_column(Float, default=15.0)
    people_served_daily: Mapped[int] = mapped_column(Integer, default=120)
    total_received_kg: Mapped[float] = mapped_column(Float, default=0.0)

    user: Mapped["User"] = relationship(back_populates="ngo_profile")
    requirements: Mapped[List["NGORequirement"]] = relationship(back_populates="ngo", cascade="all, delete-orphan")
    claims: Mapped[List["DonationClaim"]] = relationship(back_populates="ngo", cascade="all, delete-orphan")
    matching_records: Mapped[List["MatchingRecord"]] = relationship(back_populates="ngo", cascade="all, delete-orphan")


class Volunteer(Base):
    __tablename__ = "volunteers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    vehicle_type: Mapped[str] = mapped_column(String(50), default="bike")  # bike, scooter, car, van, foot
    vehicle_number: Mapped[str] = mapped_column(String(50), default="")
    is_available: Mapped[bool] = mapped_column(Boolean, default=True)
    max_capacity_kg: Mapped[float] = mapped_column(Float, default=25.0)
    completed_deliveries: Mapped[int] = mapped_column(Integer, default=0)
    total_distance_km: Mapped[float] = mapped_column(Float, default=0.0)
    rating: Mapped[float] = mapped_column(Float, default=4.9)
    current_latitude: Mapped[float] = mapped_column(Float, default=12.9716)
    current_longitude: Mapped[float] = mapped_column(Float, default=77.5946)

    user: Mapped["User"] = relationship(back_populates="volunteer_profile")
    deliveries: Mapped[List["DeliveryAssignment"]] = relationship(back_populates="volunteer", cascade="all, delete-orphan")


class FoodDonation(Base):
    __tablename__ = "food_donations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    donor_id: Mapped[int] = mapped_column(ForeignKey("donors.id", ondelete="CASCADE"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    category: Mapped[str] = mapped_column(String(50), index=True, nullable=False)  # cooked_meals, bakery, produce, dairy, packaged, beverages
    food_type: Mapped[str] = mapped_column(String(20), default="veg")  # veg, non_veg, vegan
    quantity_kg: Mapped[float] = mapped_column(Float, nullable=False)
    servings_count: Mapped[int] = mapped_column(Integer, nullable=False)
    prepared_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime, index=True, nullable=False)
    pickup_address: Mapped[str] = mapped_column(String(500), nullable=False)
    city: Mapped[str] = mapped_column(String(100), default="Bengaluru")
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    image_url: Mapped[str] = mapped_column(Text, default="")
    storage_notes: Mapped[str] = mapped_column(String(255), default="Keep covered and temperature-controlled")
    status: Mapped[str] = mapped_column(String(30), index=True, default="available")
    # statuses: available, claimed, assigned, picked_up, delivered, expired, cancelled
    qr_token: Mapped[Optional[str]] = mapped_column(String(128), unique=True, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)

    donor: Mapped["Donor"] = relationship(back_populates="donations")
    claims: Mapped[List["DonationClaim"]] = relationship(back_populates="donation", cascade="all, delete-orphan")
    matches: Mapped[List["MatchingRecord"]] = relationship(back_populates="donation", cascade="all, delete-orphan")
    delivery: Mapped[Optional["DeliveryAssignment"]] = relationship(back_populates="donation", uselist=False, cascade="all, delete-orphan")


class NGORequirement(Base):
    __tablename__ = "ngo_requirements"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    ngo_id: Mapped[int] = mapped_column(ForeignKey("ngos.id", ondelete="CASCADE"), index=True, nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False)
    food_type: Mapped[str] = mapped_column(String(20), default="any")  # any, veg, non_veg, vegan
    needed_kg: Mapped[float] = mapped_column(Float, nullable=False)
    needed_servings: Mapped[int] = mapped_column(Integer, nullable=False)
    urgency_level: Mapped[str] = mapped_column(String(20), default="medium")  # low, medium, high, critical
    needed_by: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    notes: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(20), default="open")  # open, fulfilled, cancelled
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    ngo: Mapped["NGO"] = relationship(back_populates="requirements")


class DonationClaim(Base):
    __tablename__ = "donation_claims"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    donation_id: Mapped[int] = mapped_column(ForeignKey("food_donations.id", ondelete="CASCADE"), index=True, nullable=False)
    ngo_id: Mapped[int] = mapped_column(ForeignKey("ngos.id", ondelete="CASCADE"), index=True, nullable=False)
    status: Mapped[str] = mapped_column(String(25), default="accepted")  # accepted, rejected, cancelled, completed
    notes: Mapped[str] = mapped_column(Text, default="")
    claimed_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    responded_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    donation: Mapped["FoodDonation"] = relationship(back_populates="claims")
    ngo: Mapped["NGO"] = relationship(back_populates="claims")
    delivery: Mapped[Optional["DeliveryAssignment"]] = relationship(back_populates="claim", uselist=False)


class MatchingRecord(Base):
    __tablename__ = "matching_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    donation_id: Mapped[int] = mapped_column(ForeignKey("food_donations.id", ondelete="CASCADE"), index=True, nullable=False)
    ngo_id: Mapped[int] = mapped_column(ForeignKey("ngos.id", ondelete="CASCADE"), index=True, nullable=False)
    match_score: Mapped[float] = mapped_column(Float, nullable=False)  # 0 to 100
    distance_km: Mapped[float] = mapped_column(Float, nullable=False)
    score_breakdown: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)
    recommended_rank: Mapped[int] = mapped_column(Integer, default=1)
    was_claimed: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    donation: Mapped["FoodDonation"] = relationship(back_populates="matches")
    ngo: Mapped["NGO"] = relationship(back_populates="matching_records")


class DeliveryAssignment(Base):
    __tablename__ = "delivery_assignments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    donation_id: Mapped[int] = mapped_column(ForeignKey("food_donations.id", ondelete="CASCADE"), unique=True, nullable=False)
    claim_id: Mapped[int] = mapped_column(ForeignKey("donation_claims.id", ondelete="CASCADE"), nullable=False)
    volunteer_id: Mapped[int] = mapped_column(ForeignKey("volunteers.id", ondelete="CASCADE"), index=True, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="assigned")  # assigned, en_route_pickup, picked_up, en_route_delivery, delivered, cancelled
    distance_km: Mapped[float] = mapped_column(Float, default=0.0)
    scheduled_pickup_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    picked_up_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    delivered_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    pickup_notes: Mapped[str] = mapped_column(Text, default="")
    delivery_notes: Mapped[str] = mapped_column(Text, default="")
    proof_image_url: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)

    donation: Mapped["FoodDonation"] = relationship(back_populates="delivery")
    claim: Mapped["DonationClaim"] = relationship(back_populates="delivery")
    volunteer: Mapped["Volunteer"] = relationship(back_populates="deliveries")
    verifications: Mapped[List["OTPVerification"]] = relationship(back_populates="delivery", cascade="all, delete-orphan")


class OTPVerification(Base):
    __tablename__ = "otp_verifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    delivery_id: Mapped[int] = mapped_column(ForeignKey("delivery_assignments.id", ondelete="CASCADE"), index=True, nullable=False)
    purpose: Mapped[str] = mapped_column(String(20), nullable=False)  # pickup, delivery
    otp_code: Mapped[str] = mapped_column(String(10), nullable=False)
    qr_token: Mapped[str] = mapped_column(String(128), nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    verified_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    verified_by_user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    delivery: Mapped["DeliveryAssignment"] = relationship(back_populates="verifications")


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    notification_type: Mapped[str] = mapped_column(String(40), default="info")  # donation, claim, delivery, expiry, verification, system
    link: Mapped[str] = mapped_column(String(255), default="")
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    email_sent: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    user: Mapped["User"] = relationship(back_populates="notifications")


class AnalyticsSnapshot(Base):
    __tablename__ = "analytics_snapshots"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    period_month: Mapped[str] = mapped_column(String(7), unique=True, nullable=False)  # YYYY-MM
    food_rescued_kg: Mapped[float] = mapped_column(Float, default=0.0)
    meals_distributed: Mapped[int] = mapped_column(Integer, default=0)
    successful_donations: Mapped[int] = mapped_column(Integer, default=0)
    expired_donations: Mapped[int] = mapped_column(Integer, default=0)
    co2_saved_kg: Mapped[float] = mapped_column(Float, default=0.0)
    water_saved_liters: Mapped[float] = mapped_column(Float, default=0.0)
    active_ngos: Mapped[int] = mapped_column(Integer, default=0)
    active_volunteers: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class HistoricalDemandRecord(Base):
    """Training dataset for Scikit-learn demand prediction (clearly flagged as synthetic sample data)."""
    __tablename__ = "historical_demand_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    record_date: Mapped[datetime] = mapped_column(Date, index=True, nullable=False)
    day_of_week: Mapped[int] = mapped_column(Integer, nullable=False)  # 0=Mon .. 6=Sun
    month: Mapped[int] = mapped_column(Integer, nullable=False)
    area: Mapped[str] = mapped_column(String(100), nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False)
    is_weekend: Mapped[bool] = mapped_column(Boolean, default=False)
    is_festival_season: Mapped[bool] = mapped_column(Boolean, default=False)
    active_ngos_count: Mapped[int] = mapped_column(Integer, default=5)
    supply_kg: Mapped[float] = mapped_column(Float, nullable=False)
    demand_kg: Mapped[float] = mapped_column(Float, nullable=False)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=True)


class FeedbackComplaint(Base):
    __tablename__ = "feedback_complaints"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    donation_id: Mapped[Optional[int]] = mapped_column(ForeignKey("food_donations.id", ondelete="SET NULL"), nullable=True)
    entry_type: Mapped[str] = mapped_column(String(20), default="feedback")  # feedback, complaint
    subject: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    severity: Mapped[str] = mapped_column(String(20), default="medium")  # low, medium, high
    status: Mapped[str] = mapped_column(String(20), default="open")  # open, in_review, resolved, dismissed
    admin_response: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
