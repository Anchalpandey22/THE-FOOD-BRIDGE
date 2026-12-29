"""Shared serialization helpers returning consistent JSON payloads across API routes."""
from __future__ import annotations

from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.models.entities import (
    DeliveryAssignment,
    DonationClaim,
    FoodDonation,
    MatchingRecord,
    OTPVerification,
    User,
)
from app.services.geo import compute_urgency, google_maps_directions_url, haversine_km


def serialize_user(user: User) -> Dict[str, Any]:
    data: Dict[str, Any] = {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "phone": user.phone,
        "role": user.role,
        "is_active": user.is_active,
        "address": user.address,
        "city": user.city,
        "latitude": user.latitude,
        "longitude": user.longitude,
        "created_at": user.created_at,
        "donor_profile": None,
        "ngo_profile": None,
        "volunteer_profile": None,
    }
    if user.donor_profile:
        d = user.donor_profile
        data["donor_profile"] = {
            "id": d.id,
            "organization_name": d.organization_name,
            "donor_type": d.donor_type,
            "license_number": d.license_number,
            "total_donations_count": d.total_donations_count,
            "total_food_kg": round(d.total_food_kg, 2),
            "verified": d.verified,
            "rating": d.rating,
        }
    if user.ngo_profile:
        n = user.ngo_profile
        data["ngo_profile"] = {
            "id": n.id,
            "organization_name": n.organization_name,
            "registration_number": n.registration_number,
            "ngo_type": n.ngo_type,
            "capacity_servings": n.capacity_servings,
            "daily_need_kg": n.daily_need_kg,
            "preferred_categories": n.preferred_categories or [],
            "accepts_veg_only": n.accepts_veg_only,
            "verification_status": n.verification_status,
            "verification_notes": n.verification_notes,
            "service_radius_km": n.service_radius_km,
            "people_served_daily": n.people_served_daily,
            "total_received_kg": round(n.total_received_kg, 2),
        }
    if user.volunteer_profile:
        v = user.volunteer_profile
        data["volunteer_profile"] = {
            "id": v.id,
            "vehicle_type": v.vehicle_type,
            "vehicle_number": v.vehicle_number,
            "is_available": v.is_available,
            "max_capacity_kg": v.max_capacity_kg,
            "completed_deliveries": v.completed_deliveries,
            "total_distance_km": round(v.total_distance_km, 2),
            "rating": v.rating,
            "current_latitude": v.current_latitude,
            "current_longitude": v.current_longitude,
        }
    return data


def serialize_donation(
    donation: FoodDonation,
    viewer_lat: Optional[float] = None,
    viewer_lon: Optional[float] = None,
    include_matches: bool = False,
    db: Optional[Session] = None,
) -> Dict[str, Any]:
    urgency, mins_left = compute_urgency(donation.expires_at)
    effective_status = donation.status
    if effective_status == "available" and urgency == "expired":
        effective_status = "expired"

    distance_km = None
    directions_url = None
    if viewer_lat is not None and viewer_lon is not None:
        distance_km = haversine_km(viewer_lat, viewer_lon, donation.latitude, donation.longitude)
        directions_url = google_maps_directions_url(
            viewer_lat, viewer_lon, donation.latitude, donation.longitude
        )

    active_claim = next(
        (c for c in donation.claims if c.status in ("accepted", "completed")),
        None,
    )

    delivery_summary = None
    if donation.delivery:
        delivery_summary = serialize_delivery(donation.delivery, include_otp_codes=False)

    payload: Dict[str, Any] = {
        "id": donation.id,
        "donor_id": donation.donor_id,
        "donor_name": donation.donor.organization_name if donation.donor else "Unknown Donor",
        "donor_type": donation.donor.donor_type if donation.donor else "restaurant",
        "donor_phone": donation.donor.user.phone if donation.donor and donation.donor.user else "",
        "title": donation.title,
        "description": donation.description,
        "category": donation.category,
        "food_type": donation.food_type,
        "quantity_kg": round(donation.quantity_kg, 2),
        "servings_count": donation.servings_count,
        "prepared_at": donation.prepared_at.isoformat(),
        "expires_at": donation.expires_at.isoformat(),
        "pickup_address": donation.pickup_address,
        "city": donation.city,
        "latitude": donation.latitude,
        "longitude": donation.longitude,
        "image_url": donation.image_url,
        "storage_notes": donation.storage_notes,
        "status": effective_status,
        "urgency": urgency,
        "minutes_remaining": mins_left,
        "qr_token": donation.qr_token,
        "distance_km": distance_km,
        "directions_url": directions_url,
        "active_claim": {
            "id": active_claim.id,
            "ngo_id": active_claim.ngo_id,
            "ngo_name": active_claim.ngo.organization_name if active_claim.ngo else "",
            "status": active_claim.status,
            "claimed_at": active_claim.claimed_at.isoformat(),
        } if active_claim else None,
        "delivery": delivery_summary,
        "created_at": donation.created_at.isoformat(),
    }

    if include_matches and db is not None:
        recs = (
            db.query(MatchingRecord)
            .filter(MatchingRecord.donation_id == donation.id)
            .order_by(MatchingRecord.recommended_rank.asc())
            .all()
        )
        payload["matches"] = [
            {
                "id": m.id,
                "ngo_id": m.ngo_id,
                "ngo_name": m.ngo.organization_name if m.ngo else "",
                "ngo_type": m.ngo.ngo_type if m.ngo else "",
                "match_score": m.match_score,
                "distance_km": m.distance_km,
                "score_breakdown": m.score_breakdown,
                "recommended_rank": m.recommended_rank,
                "was_claimed": m.was_claimed,
            }
            for m in recs
        ]
    return payload


def serialize_delivery(
    delivery: DeliveryAssignment, include_otp_codes: bool = False
) -> Dict[str, Any]:
    donation = delivery.donation
    claim = delivery.claim
    ngo = claim.ngo if claim else None
    ngo_user = ngo.user if ngo else None
    donor = donation.donor if donation else None
    donor_user = donor.user if donor else None
    volunteer = delivery.volunteer
    vol_user = volunteer.user if volunteer else None

    directions_url = None
    if donation and ngo_user:
        directions_url = google_maps_directions_url(
            donation.latitude, donation.longitude, ngo_user.latitude, ngo_user.longitude
        )

    pickup_otp = next((v for v in delivery.verifications if v.purpose == "pickup"), None)
    delivery_otp = next((v for v in delivery.verifications if v.purpose == "delivery"), None)

    def _otp_info(otp: Optional[OTPVerification]) -> Optional[Dict[str, Any]]:
        if not otp:
            return None
        info: Dict[str, Any] = {
            "id": otp.id,
            "purpose": otp.purpose,
            "is_verified": otp.is_verified,
            "verified_at": otp.verified_at.isoformat() if otp.verified_at else None,
            "expires_at": otp.expires_at.isoformat(),
            "attempts": otp.attempts,
        }
        if include_otp_codes:
            info["otp_code"] = otp.otp_code
            info["qr_token"] = otp.qr_token
        return info

    return {
        "id": delivery.id,
        "donation_id": delivery.donation_id,
        "donation_title": donation.title if donation else "",
        "donation_category": donation.category if donation else "",
        "donation_food_type": donation.food_type if donation else "",
        "quantity_kg": donation.quantity_kg if donation else 0,
        "servings_count": donation.servings_count if donation else 0,
        "expires_at": donation.expires_at.isoformat() if donation else None,
        "donor_name": donor.organization_name if donor else "",
        "donor_phone": donor_user.phone if donor_user else "",
        "pickup_address": donation.pickup_address if donation else "",
        "pickup_lat": donation.latitude if donation else None,
        "pickup_lon": donation.longitude if donation else None,
        "ngo_id": ngo.id if ngo else None,
        "ngo_name": ngo.organization_name if ngo else "",
        "ngo_phone": ngo_user.phone if ngo_user else "",
        "dropoff_address": ngo_user.address if ngo_user else "",
        "dropoff_lat": ngo_user.latitude if ngo_user else None,
        "dropoff_lon": ngo_user.longitude if ngo_user else None,
        "volunteer_id": volunteer.id if volunteer else None,
        "volunteer_name": vol_user.full_name if vol_user else "",
        "volunteer_phone": vol_user.phone if vol_user else "",
        "vehicle_type": volunteer.vehicle_type if volunteer else "",
        "status": delivery.status,
        "distance_km": delivery.distance_km,
        "directions_url": directions_url,
        "scheduled_pickup_at": delivery.scheduled_pickup_at.isoformat() if delivery.scheduled_pickup_at else None,
        "picked_up_at": delivery.picked_up_at.isoformat() if delivery.picked_up_at else None,
        "delivered_at": delivery.delivered_at.isoformat() if delivery.delivered_at else None,
        "pickup_notes": delivery.pickup_notes,
        "delivery_notes": delivery.delivery_notes,
        "proof_image_url": delivery.proof_image_url,
        "pickup_verification": _otp_info(pickup_otp),
        "delivery_verification": _otp_info(delivery_otp),
        "created_at": delivery.created_at.isoformat(),
    }
