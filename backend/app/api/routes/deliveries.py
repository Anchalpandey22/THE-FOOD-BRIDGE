"""Volunteer availability, smart assignment, and delivery status routes."""
from __future__ import annotations

from datetime import timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_roles
from app.core.security import generate_otp_code, generate_qr_token
from app.db.session import get_db
from app.models.entities import (
    DeliveryAssignment,
    DonationClaim,
    FoodDonation,
    OTPVerification,
    User,
    Volunteer,
)
from app.schemas.api import AssignVolunteerRequest, AvailabilityUpdate, DeliveryStatusUpdate
from app.services.geo import haversine_km, utcnow_naive
from app.services.matching import recommend_best_volunteer
from app.services.notifications import create_notification
from app.services.serializers import serialize_delivery

router = APIRouter(prefix="/deliveries", tags=["Deliveries & Volunteers"])


@router.get("/volunteers")
def list_volunteers(
    available_only: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Volunteer)
    if available_only:
        query = query.filter(Volunteer.is_available.is_(True))
    vols = query.all()
    return [
        {
            "id": v.id,
            "user_id": v.user_id,
            "full_name": v.user.full_name if v.user else "",
            "phone": v.user.phone if v.user else "",
            "email": v.user.email if v.user else "",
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
        for v in vols
    ]


@router.patch("/availability")
def update_availability(
    payload: AvailabilityUpdate,
    current_user: User = Depends(require_roles("volunteer")),
    db: Session = Depends(get_db),
):
    vol = current_user.volunteer_profile
    if not vol:
        raise HTTPException(status_code=400, detail="Volunteer profile not found.")
    vol.is_available = payload.is_available
    if payload.current_latitude is not None:
        vol.current_latitude = payload.current_latitude
    if payload.current_longitude is not None:
        vol.current_longitude = payload.current_longitude
    db.commit()
    return {"is_available": vol.is_available, "volunteer_id": vol.id}


@router.get("")
def list_deliveries(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(DeliveryAssignment)
    if current_user.role == "volunteer" and current_user.volunteer_profile:
        query = query.filter(DeliveryAssignment.volunteer_id == current_user.volunteer_profile.id)
    elif current_user.role == "donor" and current_user.donor_profile:
        query = query.join(FoodDonation).filter(FoodDonation.donor_id == current_user.donor_profile.id)
    elif current_user.role == "ngo" and current_user.ngo_profile:
        query = query.join(DonationClaim).filter(DonationClaim.ngo_id == current_user.ngo_profile.id)

    deliveries = query.order_by(DeliveryAssignment.created_at.desc()).all()
    include_codes = current_user.role in ("donor", "ngo", "admin")
    return [serialize_delivery(d, include_otp_codes=include_codes) for d in deliveries]


@router.post("/donations/{donation_id}/assign")
def assign_volunteer(
    donation_id: int,
    payload: AssignVolunteerRequest,
    current_user: User = Depends(require_roles("admin", "donor", "ngo")),
    db: Session = Depends(get_db),
):
    donation = db.query(FoodDonation).filter(FoodDonation.id == donation_id).first()
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found.")
    claim = (
        db.query(DonationClaim)
        .filter(DonationClaim.donation_id == donation.id, DonationClaim.status == "accepted")
        .first()
    )
    if not claim:
        raise HTTPException(status_code=400, detail="Donation must be claimed by an NGO before assigning a volunteer.")

    if payload.volunteer_id:
        vol = db.query(Volunteer).filter(Volunteer.id == payload.volunteer_id).first()
    else:
        vol = recommend_best_volunteer(db, donation)
    if not vol:
        raise HTTPException(status_code=404, detail="No available volunteer found.")

    ngo_user = claim.ngo.user if claim.ngo else None
    dist_km = haversine_km(
        donation.latitude, donation.longitude,
        ngo_user.latitude if ngo_user else donation.latitude,
        ngo_user.longitude if ngo_user else donation.longitude,
    )
    sched = payload.scheduled_pickup_at
    if sched and sched.tzinfo is not None:
        sched = sched.astimezone(timezone.utc).replace(tzinfo=None)

    existing = db.query(DeliveryAssignment).filter(DeliveryAssignment.donation_id == donation.id).first()
    if existing:
        existing.volunteer_id = vol.id
        existing.scheduled_pickup_at = sched or existing.scheduled_pickup_at
        existing.distance_km = dist_km
        delivery = existing
    else:
        delivery = DeliveryAssignment(
            donation_id=donation.id,
            claim_id=claim.id,
            volunteer_id=vol.id,
            status="assigned",
            distance_km=dist_km,
            scheduled_pickup_at=sched or utcnow_naive(),
        )
        db.add(delivery)
        db.flush()
        db.add(OTPVerification(
            delivery_id=delivery.id, purpose="pickup", otp_code=generate_otp_code(),
            qr_token=donation.qr_token or generate_qr_token("PKP"), expires_at=donation.expires_at,
        ))
        db.add(OTPVerification(
            delivery_id=delivery.id, purpose="delivery", otp_code=generate_otp_code(),
            qr_token=generate_qr_token("DLV"), expires_at=donation.expires_at,
        ))

    donation.status = "assigned"
    create_notification(
        db,
        user_id=vol.user_id,
        title="Pickup assigned",
        message=f"You have been assigned to deliver '{donation.title}' ({dist_km:.1f} km).",
        notification_type="delivery",
        link="/volunteer",
    )
    db.commit()
    db.refresh(delivery)
    return serialize_delivery(delivery, include_otp_codes=True)


@router.patch("/{delivery_id}/status")
def update_delivery_status(
    delivery_id: int,
    payload: DeliveryStatusUpdate,
    current_user: User = Depends(require_roles("volunteer", "admin")),
    db: Session = Depends(get_db),
):
    delivery = db.query(DeliveryAssignment).filter(DeliveryAssignment.id == delivery_id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery assignment not found.")
    if current_user.role == "volunteer" and (
        not current_user.volunteer_profile or delivery.volunteer_id != current_user.volunteer_profile.id
    ):
        raise HTTPException(status_code=403, detail="Not assigned to this delivery.")

    now = utcnow_naive()
    delivery.status = payload.status
    if payload.notes:
        if payload.status in ("en_route_pickup", "picked_up"):
            delivery.pickup_notes = payload.notes
        else:
            delivery.delivery_notes = payload.notes
    if payload.current_latitude is not None and payload.current_longitude is not None:
        delivery.volunteer.current_latitude = payload.current_latitude
        delivery.volunteer.current_longitude = payload.current_longitude

    if payload.status == "picked_up" and not delivery.picked_up_at:
        delivery.picked_up_at = now
        delivery.donation.status = "picked_up"
    elif payload.status == "delivered" and not delivery.delivered_at:
        delivery.delivered_at = now
        delivery.donation.status = "delivered"
        delivery.claim.status = "completed"
        delivery.volunteer.completed_deliveries += 1
        delivery.volunteer.total_distance_km += delivery.distance_km
        if delivery.claim.ngo:
            delivery.claim.ngo.total_received_kg += delivery.donation.quantity_kg

    # Notify donor and NGO
    if delivery.donation.donor:
        create_notification(
            db,
            user_id=delivery.donation.donor.user_id,
            title="Delivery status updated",
            message=f"'{delivery.donation.title}' is now: {payload.status.replace('_', ' ')}.",
            notification_type="delivery",
            link="/donor",
        )
    if delivery.claim.ngo:
        create_notification(
            db,
            user_id=delivery.claim.ngo.user_id,
            title="Delivery status updated",
            message=f"'{delivery.donation.title}' is now: {payload.status.replace('_', ' ')}.",
            notification_type="delivery",
            link="/ngo",
        )

    db.commit()
    db.refresh(delivery)
    return serialize_delivery(delivery, include_otp_codes=(current_user.role == "admin"))
