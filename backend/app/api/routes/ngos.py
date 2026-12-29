"""NGO routes: claim/reject donations, manage daily requirements, and list claims."""
from __future__ import annotations

from datetime import timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_roles
from app.core.security import generate_otp_code, generate_qr_token
from app.db.session import get_db
from app.models.entities import (
    DeliveryAssignment,
    DonationClaim,
    FoodDonation,
    MatchingRecord,
    NGO,
    NGORequirement,
    OTPVerification,
    User,
)
from app.schemas.api import ClaimActionRequest, NGORequirementCreate, NGORequirementUpdate
from app.services.geo import compute_urgency, haversine_km, utcnow_naive
from app.services.matching import recommend_best_volunteer
from app.services.notifications import create_notification
from app.services.serializers import serialize_delivery, serialize_donation

router = APIRouter(prefix="/ngos", tags=["NGOs"])


@router.get("")
def list_ngos(db: Session = Depends(get_db)):
    ngos = db.query(NGO).all()
    return [
        {
            "id": n.id,
            "organization_name": n.organization_name,
            "ngo_type": n.ngo_type,
            "verification_status": n.verification_status,
            "capacity_servings": n.capacity_servings,
            "daily_need_kg": n.daily_need_kg,
            "preferred_categories": n.preferred_categories or [],
            "accepts_veg_only": n.accepts_veg_only,
            "service_radius_km": n.service_radius_km,
            "people_served_daily": n.people_served_daily,
            "total_received_kg": n.total_received_kg,
            "address": n.user.address if n.user else "",
            "city": n.user.city if n.user else "",
            "latitude": n.user.latitude if n.user else 12.9716,
            "longitude": n.user.longitude if n.user else 77.5946,
            "phone": n.user.phone if n.user else "",
        }
        for n in ngos
    ]


@router.post("/donations/{donation_id}/claim")
def claim_or_reject_donation(
    donation_id: int,
    payload: ClaimActionRequest,
    current_user: User = Depends(require_roles("ngo")),
    db: Session = Depends(get_db),
):
    ngo = current_user.ngo_profile
    if not ngo:
        raise HTTPException(status_code=400, detail="NGO profile not found.")

    donation = db.query(FoodDonation).filter(FoodDonation.id == donation_id).first()
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found.")

    urgency, _ = compute_urgency(donation.expires_at)
    if urgency == "expired" or donation.status == "expired":
        donation.status = "expired"
        db.commit()
        raise HTTPException(
            status_code=400,
            detail="This food donation has expired and cannot be claimed for safety reasons.",
        )

    now = utcnow_naive()
    if payload.action == "reject":
        claim = DonationClaim(
            donation_id=donation.id,
            ngo_id=ngo.id,
            status="rejected",
            notes=payload.notes,
            claimed_at=now,
            responded_at=now,
        )
        db.add(claim)
        db.commit()
        return {"message": "Donation declined.", "claim_id": claim.id, "status": "rejected"}

    # Accepting donation
    if donation.status != "available":
        raise HTTPException(status_code=400, detail=f"Donation is no longer available (current status: {donation.status}).")

    claim = DonationClaim(
        donation_id=donation.id,
        ngo_id=ngo.id,
        status="accepted",
        notes=payload.notes,
        claimed_at=now,
        responded_at=now,
    )
    db.add(claim)
    db.flush()
    donation.status = "claimed"

    # Update MatchingRecord flag
    match_rec = (
        db.query(MatchingRecord)
        .filter(MatchingRecord.donation_id == donation.id, MatchingRecord.ngo_id == ngo.id)
        .first()
    )
    if match_rec:
        match_rec.was_claimed = True

    # Smart auto-assign volunteer if one is available
    delivery_data = None
    best_vol = recommend_best_volunteer(db, donation)
    if best_vol:
        ngo_lat = current_user.latitude or 12.9716
        ngo_lon = current_user.longitude or 77.5946
        dist_km = haversine_km(donation.latitude, donation.longitude, ngo_lat, ngo_lon)
        delivery = DeliveryAssignment(
            donation_id=donation.id,
            claim_id=claim.id,
            volunteer_id=best_vol.id,
            status="assigned",
            distance_km=dist_km,
            scheduled_pickup_at=now,
        )
        db.add(delivery)
        db.flush()
        donation.status = "assigned"

        # Generate pickup & delivery OTP + QR verification records
        pickup_otp = OTPVerification(
            delivery_id=delivery.id,
            purpose="pickup",
            otp_code=generate_otp_code(),
            qr_token=donation.qr_token or generate_qr_token("PKP"),
            expires_at=donation.expires_at,
        )
        delivery_otp = OTPVerification(
            delivery_id=delivery.id,
            purpose="delivery",
            otp_code=generate_otp_code(),
            qr_token=generate_qr_token("DLV"),
            expires_at=donation.expires_at,
        )
        db.add_all([pickup_otp, delivery_otp])
        db.flush()

        create_notification(
            db,
            user_id=best_vol.user_id,
            title="New pickup assigned",
            message=f"Pick up '{donation.title}' from {donation.donor.organization_name} and deliver to {ngo.organization_name}.",
            notification_type="delivery",
            link="/volunteer",
            send_email=True,
        )
        delivery_data = serialize_delivery(delivery, include_otp_codes=True)

    # Notify donor
    if donation.donor and donation.donor.user_id:
        create_notification(
            db,
            user_id=donation.donor.user_id,
            title="Donation claimed!",
            message=f"{ngo.organization_name} claimed '{donation.title}'."
            + (f" Volunteer {best_vol.user.full_name} is assigned." if best_vol else " Awaiting volunteer assignment."),
            notification_type="claim",
            link="/donor",
            send_email=True,
        )

    db.commit()
    db.refresh(donation)
    return {
        "message": "Donation claimed successfully!",
        "claim_id": claim.id,
        "donation": serialize_donation(donation, include_matches=False),
        "delivery": delivery_data,
    }


@router.get("/my-claims")
def get_my_claims(
    current_user: User = Depends(require_roles("ngo")),
    db: Session = Depends(get_db),
):
    ngo = current_user.ngo_profile
    if not ngo:
        return []
    claims = (
        db.query(DonationClaim)
        .filter(DonationClaim.ngo_id == ngo.id)
        .order_by(DonationClaim.claimed_at.desc())
        .all()
    )
    results = []
    for c in claims:
        d_info = serialize_donation(c.donation, viewer_lat=current_user.latitude, viewer_lon=current_user.longitude)
        deliv_info = serialize_delivery(c.delivery, include_otp_codes=True) if c.delivery else None
        results.append({
            "id": c.id,
            "status": c.status,
            "notes": c.notes,
            "claimed_at": c.claimed_at.isoformat(),
            "donation": d_info,
            "delivery": deliv_info,
        })
    return results


@router.get("/requirements")
def list_requirements(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(NGORequirement)
    if current_user.role == "ngo" and current_user.ngo_profile:
        query = query.filter(NGORequirement.ngo_id == current_user.ngo_profile.id)
    reqs = query.order_by(NGORequirement.created_at.desc()).all()
    return [
        {
            "id": r.id,
            "ngo_id": r.ngo_id,
            "ngo_name": r.ngo.organization_name if r.ngo else "",
            "category": r.category,
            "food_type": r.food_type,
            "needed_kg": r.needed_kg,
            "needed_servings": r.needed_servings,
            "urgency_level": r.urgency_level,
            "needed_by": r.needed_by.isoformat() if r.needed_by else None,
            "notes": r.notes,
            "status": r.status,
            "created_at": r.created_at.isoformat(),
        }
        for r in reqs
    ]


@router.post("/requirements", status_code=status.HTTP_201_CREATED)
def create_requirement(
    payload: NGORequirementCreate,
    current_user: User = Depends(require_roles("ngo")),
    db: Session = Depends(get_db),
):
    ngo = current_user.ngo_profile
    if not ngo:
        raise HTTPException(status_code=400, detail="NGO profile not found.")
    needed_by = payload.needed_by
    if needed_by and needed_by.tzinfo is not None:
        needed_by = needed_by.astimezone(timezone.utc).replace(tzinfo=None)
    req = NGORequirement(
        ngo_id=ngo.id,
        category=payload.category,
        food_type=payload.food_type,
        needed_kg=payload.needed_kg,
        needed_servings=payload.needed_servings,
        urgency_level=payload.urgency_level,
        needed_by=needed_by,
        notes=payload.notes,
        status="open",
    )
    db.add(req)
    db.commit()
    db.refresh(req)
    return {
        "id": req.id,
        "ngo_id": req.ngo_id,
        "category": req.category,
        "food_type": req.food_type,
        "needed_kg": req.needed_kg,
        "needed_servings": req.needed_servings,
        "urgency_level": req.urgency_level,
        "needed_by": req.needed_by.isoformat() if req.needed_by else None,
        "notes": req.notes,
        "status": req.status,
        "created_at": req.created_at.isoformat(),
    }


@router.patch("/requirements/{req_id}")
def update_requirement(
    req_id: int,
    payload: NGORequirementUpdate,
    current_user: User = Depends(require_roles("ngo", "admin")),
    db: Session = Depends(get_db),
):
    req = db.query(NGORequirement).filter(NGORequirement.id == req_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Requirement not found.")
    if current_user.role == "ngo" and (not current_user.ngo_profile or req.ngo_id != current_user.ngo_profile.id):
        raise HTTPException(status_code=403, detail="Cannot edit another NGO's requirement.")
    for field in ("status", "needed_kg", "urgency_level", "notes"):
        val = getattr(payload, field)
        if val is not None:
            setattr(req, field, val)
    db.commit()
    db.refresh(req)
    return {"id": req.id, "status": req.status, "needed_kg": req.needed_kg, "urgency_level": req.urgency_level}
