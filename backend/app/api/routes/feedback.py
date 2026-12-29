"""Feedback & complaints routes."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.entities import FeedbackComplaint, User
from app.schemas.api import FeedbackCreate
from app.services.notifications import create_notification

router = APIRouter(prefix="/feedback", tags=["Feedback & Complaints"])


@router.post("", status_code=status.HTTP_201_CREATED)
def submit_feedback(
    payload: FeedbackCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = FeedbackComplaint(
        user_id=current_user.id,
        donation_id=payload.donation_id,
        entry_type=payload.entry_type,
        subject=payload.subject.strip(),
        description=payload.description.strip(),
        severity=payload.severity,
        status="open",
    )
    db.add(entry)
    for admin in db.query(User).filter(User.role == "admin").all():
        create_notification(
            db,
            user_id=admin.id,
            title=f"New {payload.entry_type}: {payload.subject[:50]}",
            message=f"Submitted by {current_user.full_name} ({current_user.role}).",
            notification_type="system",
            link="/admin",
        )
    db.commit()
    db.refresh(entry)
    return {
        "id": entry.id,
        "entry_type": entry.entry_type,
        "subject": entry.subject,
        "status": entry.status,
        "created_at": entry.created_at.isoformat(),
    }


@router.get("")
def list_feedback(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(FeedbackComplaint)
    if current_user.role != "admin":
        query = query.filter(FeedbackComplaint.user_id == current_user.id)
    entries = query.order_by(FeedbackComplaint.created_at.desc()).all()
    user_map = {u.id: u for u in db.query(User).all()}
    return [
        {
            "id": e.id,
            "user_id": e.user_id,
            "user_name": user_map[e.user_id].full_name if e.user_id in user_map else "",
            "user_role": user_map[e.user_id].role if e.user_id in user_map else "",
            "donation_id": e.donation_id,
            "entry_type": e.entry_type,
            "subject": e.subject,
            "description": e.description,
            "severity": e.severity,
            "status": e.status,
            "admin_response": e.admin_response,
            "created_at": e.created_at.isoformat(),
            "resolved_at": e.resolved_at.isoformat() if e.resolved_at else None,
        }
        for e in entries
    ]
