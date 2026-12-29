"""Admin platform management routes."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.deps import require_roles
from app.db.session import get_db
from app.models.entities import (
    DeliveryAssignment,
    FeedbackComplaint,
    FoodDonation,
    NGO,
    User,
)
from app.schemas.api import (
    AdminFeedbackResolve,
    AdminNGOVerifyRequest,
    AdminUserStatusRequest,
)
from app.services.geo import utcnow_naive
from app.services.notifications import create_notification
from app.services.serializers import serialize_delivery, serialize_donation, serialize_user

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/overview")
def admin_overview(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return {
        "total_users": db.query(User).count(),
        "pending_ngos": db.query(NGO).filter(NGO.verification_status == "pending").count(),
        "verified_ngos": db.query(NGO).filter(NGO.verification_status == "verified").count(),
        "total_donations": db.query(FoodDonation).count(),
        "available_donations": db.query(FoodDonation).filter(FoodDonation.status == "available").count(),
        "delivered_donations": db.query(FoodDonation).filter(FoodDonation.status == "delivered").count(),
        "expired_donations": db.query(FoodDonation).filter(FoodDonation.status == "expired").count(),
        "active_deliveries": db.query(DeliveryAssignment).filter(
            DeliveryAssignment.status.in_(["assigned", "en_route_pickup", "picked_up", "en_route_delivery"])
        ).count(),
        "open_complaints": db.query(FeedbackComplaint).filter(
            FeedbackComplaint.status.in_(["open", "in_review"])
        ).count(),
    }


@router.get("/users")
def list_all_users(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [serialize_user(u) for u in users]


@router.patch("/users/{user_id}/status")
def toggle_user_status(
    user_id: int,
    payload: AdminUserStatusRequest,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    if user.id == current_user.id and not payload.is_active:
        raise HTTPException(status_code=400, detail="You cannot deactivate your own admin account.")
    user.is_active = payload.is_active
    db.commit()
    return serialize_user(user)


@router.patch("/ngos/{ngo_id}/verify")
def verify_ngo(
    ngo_id: int,
    payload: AdminNGOVerifyRequest,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    ngo = db.query(NGO).filter(NGO.id == ngo_id).first()
    if not ngo:
        raise HTTPException(status_code=404, detail="NGO not found.")
    ngo.verification_status = payload.verification_status
    ngo.verification_notes = payload.verification_notes
    create_notification(
        db,
        user_id=ngo.user_id,
        title=f"NGO verification {payload.verification_status}",
        message=f"Your organization '{ngo.organization_name}' status is now: {payload.verification_status}. {payload.verification_notes}",
        notification_type="system",
        link="/ngo",
        send_email=True,
    )
    db.commit()
    return {
        "ngo_id": ngo.id,
        "organization_name": ngo.organization_name,
        "verification_status": ngo.verification_status,
        "verification_notes": ngo.verification_notes,
    }


@router.get("/donations")
def admin_list_donations(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    donations = db.query(FoodDonation).order_by(FoodDonation.created_at.desc()).all()
    return [serialize_donation(d, include_matches=False) for d in donations]


@router.get("/deliveries")
def admin_list_deliveries(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    deliveries = db.query(DeliveryAssignment).order_by(DeliveryAssignment.created_at.desc()).all()
    return [serialize_delivery(d, include_otp_codes=True) for d in deliveries]


@router.patch("/feedback/{entry_id}")
def resolve_feedback(
    entry_id: int,
    payload: AdminFeedbackResolve,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    entry = db.query(FeedbackComplaint).filter(FeedbackComplaint.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Entry not found.")
    entry.status = payload.status
    entry.admin_response = payload.admin_response
    if payload.status in ("resolved", "dismissed"):
        entry.resolved_at = utcnow_naive()
    create_notification(
        db,
        user_id=entry.user_id,
        title=f"Update on your {entry.entry_type}",
        message=f"'{entry.subject}' marked as {payload.status}. {payload.admin_response}",
        notification_type="system",
    )
    db.commit()
    return {
        "id": entry.id,
        "status": entry.status,
        "admin_response": entry.admin_response,
        "resolved_at": entry.resolved_at.isoformat() if entry.resolved_at else None,
    }
