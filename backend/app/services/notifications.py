"""In-app notifications (PostgreSQL/SQLite) plus optional SMTP email dispatch."""
from __future__ import annotations

import smtplib
from datetime import timedelta
from email.message import EmailMessage
from typing import Optional

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.entities import FoodDonation, Notification, User
from app.services.geo import compute_urgency, utcnow_naive

settings = get_settings()


def _send_email_if_configured(to_email: str, subject: str, body: str) -> bool:
    if not (settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD):
        return False
    try:
        msg = EmailMessage()
        msg["From"] = settings.SMTP_FROM
        msg["To"] = to_email
        msg["Subject"] = f"[THE FOOD BRIDGE] {subject}"
        msg.set_content(body)
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True
    except Exception:
        return False


def create_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    notification_type: str = "info",
    link: str = "",
    send_email: bool = False,
) -> Notification:
    email_sent = False
    if send_email:
        user = db.query(User).filter(User.id == user_id).first()
        if user and user.email:
            email_sent = _send_email_if_configured(user.email, title, message)

    notif = Notification(
        user_id=user_id,
        title=title,
        message=message,
        notification_type=notification_type,
        link=link,
        is_read=False,
        email_sent=email_sent,
    )
    db.add(notif)
    db.flush()
    return notif


def sweep_expiry_statuses_and_alerts(db: Session) -> dict[str, int]:
    """Mark overdue donations as expired and emit expiry warnings for urgent ones."""
    now = utcnow_naive()
    expired_count = 0
    warned_count = 0

    active_donations = (
        db.query(FoodDonation)
        .filter(FoodDonation.status.in_(["available", "claimed"]))
        .all()
    )
    for donation in active_donations:
        urgency, mins_left = compute_urgency(donation.expires_at, now)
        if urgency == "expired" and donation.status == "available":
            donation.status = "expired"
            expired_count += 1
            if donation.donor and donation.donor.user_id:
                create_notification(
                    db,
                    user_id=donation.donor.user_id,
                    title="Donation expired",
                    message=f"'{donation.title}' expired before it could be claimed and has been removed from listings.",
                    notification_type="expiry",
                    link="/donor",
                )
        elif urgency == "red" and donation.status == "available":
            recent_cutoff = now - timedelta(hours=2)
            existing = (
                db.query(Notification)
                .filter(
                    Notification.user_id == donation.donor.user_id,
                    Notification.notification_type == "expiry",
                    Notification.title == "Urgent expiry warning",
                    Notification.message.contains(donation.title),
                    Notification.created_at >= recent_cutoff,
                )
                .first()
            )
            if not existing:
                warned_count += 1
                create_notification(
                    db,
                    user_id=donation.donor.user_id,
                    title="Urgent expiry warning",
                    message=f"'{donation.title}' expires in {int(mins_left)} minutes. Check AI NGO recommendations now.",
                    notification_type="expiry",
                    link="/donor",
                )
    if expired_count or warned_count:
        db.commit()
    return {"expired_marked": expired_count, "warnings_sent": warned_count}
