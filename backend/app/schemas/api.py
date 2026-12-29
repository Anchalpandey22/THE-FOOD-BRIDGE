"""Pydantic v2 request and response schemas for THE FOOD BRIDGE API."""
from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field


# --- Auth & User ---
class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)
    full_name: str = Field(..., min_length=2, max_length=150)
    phone: str = ""
    role: str = Field(..., pattern="^(donor|ngo|volunteer|admin)$")
    address: str = ""
    city: str = "Bengaluru"
    latitude: float = 12.9716
    longitude: float = 77.5946
    # Role-specific optional profile fields
    organization_name: Optional[str] = None
    donor_type: Optional[str] = "restaurant"
    license_number: Optional[str] = ""
    registration_number: Optional[str] = ""
    ngo_type: Optional[str] = "food_bank"
    capacity_servings: Optional[int] = 150
    daily_need_kg: Optional[float] = 50.0
    preferred_categories: Optional[List[str]] = None
    accepts_veg_only: Optional[bool] = False
    service_radius_km: Optional[float] = 15.0
    people_served_daily: Optional[int] = 120
    vehicle_type: Optional[str] = "bike"
    vehicle_number: Optional[str] = ""
    max_capacity_kg: Optional[float] = 25.0


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    # Donor fields
    organization_name: Optional[str] = None
    donor_type: Optional[str] = None
    license_number: Optional[str] = None
    # NGO fields
    ngo_type: Optional[str] = None
    capacity_servings: Optional[int] = None
    daily_need_kg: Optional[float] = None
    preferred_categories: Optional[List[str]] = None
    accepts_veg_only: Optional[bool] = None
    service_radius_km: Optional[float] = None
    people_served_daily: Optional[int] = None
    # Volunteer fields
    vehicle_type: Optional[str] = None
    vehicle_number: Optional[str] = None
    max_capacity_kg: Optional[float] = None
    is_available: Optional[bool] = None


class UserSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    full_name: str
    phone: str
    role: str
    is_active: bool
    address: str
    city: str
    latitude: float
    longitude: float
    created_at: datetime
    donor_profile: Optional[Dict[str, Any]] = None
    ngo_profile: Optional[Dict[str, Any]] = None
    volunteer_profile: Optional[Dict[str, Any]] = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserSummary


# --- Donations ---
class DonationCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    description: str = ""
    category: str = Field(..., pattern="^(cooked_meals|bakery|produce|dairy|packaged|beverages)$")
    food_type: str = Field(default="veg", pattern="^(veg|non_veg|vegan)$")
    quantity_kg: float = Field(..., gt=0)
    servings_count: int = Field(..., gt=0)
    prepared_at: datetime
    expires_at: datetime
    pickup_address: str = Field(..., min_length=3, max_length=500)
    city: str = "Bengaluru"
    latitude: float
    longitude: float
    image_url: str = ""
    storage_notes: str = "Keep covered and temperature-controlled"


class DonationUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    quantity_kg: Optional[float] = Field(default=None, gt=0)
    servings_count: Optional[int] = Field(default=None, gt=0)
    expires_at: Optional[datetime] = None
    storage_notes: Optional[str] = None
    status: Optional[str] = None


# --- NGO Requirements ---
class NGORequirementCreate(BaseModel):
    category: str = Field(..., pattern="^(cooked_meals|bakery|produce|dairy|packaged|beverages)$")
    food_type: str = Field(default="any", pattern="^(any|veg|non_veg|vegan)$")
    needed_kg: float = Field(..., gt=0)
    needed_servings: int = Field(..., gt=0)
    urgency_level: str = Field(default="medium", pattern="^(low|medium|high|critical)$")
    needed_by: Optional[datetime] = None
    notes: str = ""


class NGORequirementUpdate(BaseModel):
    status: Optional[str] = Field(default=None, pattern="^(open|fulfilled|cancelled)$")
    needed_kg: Optional[float] = Field(default=None, gt=0)
    urgency_level: Optional[str] = Field(default=None, pattern="^(low|medium|high|critical)$")
    notes: Optional[str] = None


# --- Claims & Deliveries ---
class ClaimActionRequest(BaseModel):
    action: str = Field(..., pattern="^(accept|reject)$")
    notes: str = ""


class AssignVolunteerRequest(BaseModel):
    volunteer_id: Optional[int] = None  # If omitted, AI selects best available volunteer
    scheduled_pickup_at: Optional[datetime] = None


class DeliveryStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(en_route_pickup|picked_up|en_route_delivery|delivered|cancelled)$")
    notes: str = ""
    current_latitude: Optional[float] = None
    current_longitude: Optional[float] = None


class AvailabilityUpdate(BaseModel):
    is_available: bool
    current_latitude: Optional[float] = None
    current_longitude: Optional[float] = None


# --- OTP / QR Verification ---
class OTPVerifyRequest(BaseModel):
    delivery_id: int
    purpose: str = Field(..., pattern="^(pickup|delivery)$")
    otp_code: Optional[str] = None
    qr_token: Optional[str] = None
    notes: str = ""
    proof_image_url: str = ""


# --- Feedback / Complaints ---
class FeedbackCreate(BaseModel):
    entry_type: str = Field(default="feedback", pattern="^(feedback|complaint)$")
    donation_id: Optional[int] = None
    subject: str = Field(..., min_length=3, max_length=200)
    description: str = Field(..., min_length=5)
    severity: str = Field(default="medium", pattern="^(low|medium|high)$")


class AdminFeedbackResolve(BaseModel):
    status: str = Field(..., pattern="^(open|in_review|resolved|dismissed)$")
    admin_response: str = ""


# --- Admin ---
class AdminNGOVerifyRequest(BaseModel):
    verification_status: str = Field(..., pattern="^(verified|rejected|pending)$")
    verification_notes: str = ""


class AdminUserStatusRequest(BaseModel):
    is_active: bool
