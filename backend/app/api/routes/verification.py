"""QR / OTP secure pickup and delivery verification routes."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_roles
from app.db.session import get_db
from app.models.entities import DeliveryAssignment, OTPVerification, User
from app.schemas.api import OTPVerifyRequest
from app.services.geo import utcnow_naive
from app.services.notifications import create_notification
from app.services.serializers import serialize_delivery

router = APIRouter(prefix="/verification", tags=["QR / OTP Verification"])


@router.get("/deliveries/{delivery_id}")
def get_delivery_verification(
    delivery_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    delivery = db.query(DeliveryAssignment).filter(DeliveryAssignment.id == delivery_id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found.")

    # Donors see pickup OTP/QR, NGOs see delivery OTP/QR, Admins see both, Volunteers see verification status only
    show_all = current_user.role == "admin"
    is_donor = current_user.role == "donor" and current_user.donor_profile and delivery.donation.donor_id == current_user.donor_profile.id
    is_ngo = current_user.role == "ngo" and current_user.ngo_profile and delivery.claim.ngo_id == current_user.ngo_profile.id

    records = []
    for v in delivery.verifications:
        item = {
            "id": v.id,
            "purpose": v.purpose,
            "is_verified": v.is_verified,
            "attempts": v.attempts,
            "expires_at": v.expires_at.isoformat(),
            "verified_at": v.verified_at.isoformat() if v.verified_at else None,
        }
        if show_all or (is_donor and v.purpose == "pickup") or (is_ngo and v.purpose == "delivery"):
            item["otp_code"] = v.otp_code
            item["qr_token"] = v.qr_token
        records.append(item)
    return {"delivery_id": delivery.id, "verifications": records}


@router.post("/verify")
def verify_otp_or_qr(
    payload: OTPVerifyRequest,
    current_user: User = Depends(require_roles("volunteer", "ngo", "donor", "admin")),
    db: Session = Depends(get_db),
):
    if not payload.otp_code and not payload.qr_token:
        raise HTTPException(status_code=400, detail="Provide either an OTP code or a QR token.")

    delivery = db.query(DeliveryAssignment).filter(DeliveryAssignment.id == payload.delivery_id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found.")

    otp_rec = (
        db.query(OTPVerification)
        .filter(
            OTPVerification.delivery_id == delivery.id,
            OTPVerification.purpose == payload.purpose,
        )
        .first()
    )
    if not otp_rec:
        raise HTTPException(status_code=404, detail="Verification record not found for this step.")
    if otp_rec.is_verified:
        return {
            "message": f"{payload.purpose.capitalize()} already verified.",
            "verified_at": otp_rec.verified_at.isoformat() if otp_rec.verified_at else None,
            "delivery": serialize_delivery(delivery, include_otp_codes=False),
        }

    otp_rec.attempts += 1
    code_match = bool(payload.otp_code and payload.otp_code.strip() == otp_rec.otp_code)
    qr_match = bool(payload.qr_token and payload.qr_token.strip() == otp_rec.qr_token)
    if not (code_match or qr_match):
        db.commit()
        raise HTTPException(status_code=400, detail="Invalid OTP code or QR token. Please check and try again.")

    now = utcnow_naive()
    otp_rec.is_verified = True
    otp_rec.verified_at = now
    otp_rec.verified_by_user_id = current_user.id

    if payload.purpose == "pickup":
        delivery.status = "picked_up"
        delivery.picked_up_at = now
        delivery.donation.status = "picked_up"
        if payload.notes:
            delivery.pickup_notes = payload.notes
        if delivery.donation.donor:
            create_notification(
                db,
                user_id=delivery.donation.donor.user_id,
                title="Pickup verified",
                message=f"'{delivery.donation.title}' pickup confirmed via {'QR' if qr_match else 'OTP'}.",
                notification_type="verification",
                link="/donor",
            )
        if delivery.claim.ngo:
            create_notification(
                db,
                user_id=delivery.claim.ngo.user_id,
                title="Food is on the way!",
                message=f"Volunteer picked up '{delivery.donation.title}' and is heading to your location.",
                notification_type="delivery",
                link="/ngo",
            )
    else:
        delivery.status = "delivered"
        delivery.delivered_at = now
        delivery.donation.status = "delivered"
        delivery.claim.status = "completed"
        if payload.notes:
            delivery.delivery_notes = payload.notes
        if payload.proof_image_url:
            delivery.proof_image_url = payload.proof_image_url
        delivery.volunteer.completed_deliveries += 1
        delivery.volunteer.total_distance_km += delivery.distance_km
        if delivery.claim.ngo:
            delivery.claim.ngo.total_received_kg += delivery.donation.quantity_kg
        if delivery.donation.donor:
            create_notification(
                db,
                user_id=delivery.donation.donor.user_id,
                title="Delivery completed!",
                message=f"'{delivery.donation.title}' ({delivery.donation.servings_count} meals) was safely delivered and verified at {delivery.claim.ngo.organization_name}.",
                notification_type="verification",
                link="/donor",
                send_email=True,
            )

    db.commit()
    db.refresh(delivery)
    return {
        "message": f"{payload.purpose.capitalize()} verified successfully via {'QR scan' if qr_match else 'OTP'}!",
        "method": "qr" if qr_match else "otp",
        "verified_at": now.isoformat(),
        "delivery": serialize_delivery(delivery, include_otp_codes=False),
    }
