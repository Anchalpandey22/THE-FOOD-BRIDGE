"""Food donation CRUD, image upload, expiry enforcement, and nearby discovery."""
from __future__ import annotations

from datetime import timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_optional_user, require_roles
from app.core.security import generate_qr_token
from app.db.session import get_db
from app.models.entities import Donor, FoodDonation, NGO, User
from app.schemas.api import DonationCreate, DonationUpdate
from app.services.geo import compute_urgency, haversine_km
from app.services.matching import generate_and_persist_matches
from app.services.notifications import create_notification, sweep_expiry_statuses_and_alerts
from app.services.serializers import serialize_donation
from app.services.storage import save_uploaded_image

router = APIRouter(prefix="/donations", tags=["Donations"])


def _to_naive_utc(dt):
    if dt is not None and dt.tzinfo is not None:
        return dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt


@router.post("/upload-image")
def upload_donation_image(
    file: UploadFile = File(...),
    current_user: User = Depends(require_roles("donor", "volunteer", "admin")),
):
    url, provider = save_uploaded_image(file)
    return {"image_url": url, "storage_provider": provider}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_donation(
    payload: DonationCreate,
    current_user: User = Depends(require_roles("donor", "admin")),
    db: Session = Depends(get_db),
):
    donor = current_user.donor_profile
    if not donor:
        donor = db.query(Donor).first()
    if not donor:
        raise HTTPException(status_code=400, detail="Donor profile not found.")

    prep_dt = _to_naive_utc(payload.prepared_at)
    exp_dt = _to_naive_utc(payload.expires_at)
    if exp_dt <= prep_dt:
        raise HTTPException(status_code=400, detail="Expiry time must be after preparation time.")
    urgency, _ = compute_urgency(exp_dt)
    if urgency == "expired":
        raise HTTPException(status_code=400, detail="Cannot list food that is already expired.")

    donation = FoodDonation(
        donor_id=donor.id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        category=payload.category,
        food_type=payload.food_type,
        quantity_kg=payload.quantity_kg,
        servings_count=payload.servings_count,
        prepared_at=prep_dt,
        expires_at=exp_dt,
        pickup_address=payload.pickup_address.strip(),
        city=payload.city.strip() or current_user.city,
        latitude=payload.latitude,
        longitude=payload.longitude,
        image_url=payload.image_url.strip(),
        storage_notes=payload.storage_notes.strip(),
        status="available",
        qr_token=generate_qr_token("TFB"),
    )
    db.add(donation)
    donor.total_donations_count += 1
    donor.total_food_kg += payload.quantity_kg
    db.commit()
    db.refresh(donation)

    # AI Smart Matching & auto-notify top matched NGOs
    matches = generate_and_persist_matches(db, donation, top_k=5)
    for m in matches[:3]:
        ngo = db.query(NGO).filter(NGO.id == m["ngo_id"]).first()
        if ngo and ngo.user_id and m["match_score"] >= 35:
            create_notification(
                db,
                user_id=ngo.user_id,
                title=f"New {m['match_score']:.0f}% match nearby",
                message=f"{donor.organization_name} posted '{donation.title}' ({donation.quantity_kg} kg, {m['distance_km']} km away).",
                notification_type="donation",
                link="/ngo",
                send_email=True,
            )
    db.commit()
    db.refresh(donation)
    return serialize_donation(donation, include_matches=True, db=db)


@router.get("")
def list_donations(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    category: Optional[str] = Query(default=None),
    food_type: Optional[str] = Query(default=None),
    min_quantity_kg: Optional[float] = Query(default=None),
    max_distance_km: Optional[float] = Query(default=None),
    city: Optional[str] = Query(default=None),
    include_expired: bool = Query(default=False),
    lat: Optional[float] = Query(default=None),
    lon: Optional[float] = Query(default=None),
    mine: bool = Query(default=False),
    db: Session = Depends(get_db),
    viewer: Optional[User] = Depends(get_optional_user),
):
    sweep_expiry_statuses_and_alerts(db)

    query = db.query(FoodDonation)
    if mine and viewer and viewer.role == "donor" and viewer.donor_profile:
        query = query.filter(FoodDonation.donor_id == viewer.donor_profile.id)
    if status_filter:
        query = query.filter(FoodDonation.status == status_filter)
    elif not include_expired and not mine:
        query = query.filter(FoodDonation.status != "expired")
    if category:
        query = query.filter(FoodDonation.category == category)
    if food_type and food_type != "any":
        query = query.filter(FoodDonation.food_type == food_type)
    if min_quantity_kg is not None:
        query = query.filter(FoodDonation.quantity_kg >= min_quantity_kg)
    if city and city.strip():
        query = query.filter(FoodDonation.city.ilike(f"%{city.strip()}%"))

    donations = query.order_by(FoodDonation.created_at.desc()).all()

    ref_lat = lat if lat is not None else (viewer.latitude if viewer else None)
    ref_lon = lon if lon is not None else (viewer.longitude if viewer else None)

    results: List[dict] = []
    for d in donations:
        if max_distance_km is not None and ref_lat is not None and ref_lon is not None:
            if haversine_km(ref_lat, ref_lon, d.latitude, d.longitude) > max_distance_km:
                continue
        results.append(
            serialize_donation(d, viewer_lat=ref_lat, viewer_lon=ref_lon, include_matches=mine, db=db)
        )
    return results


@router.get("/map-data")
def get_map_data(
    db: Session = Depends(get_db),
    viewer: Optional[User] = Depends(get_optional_user),
):
    """Unified Geo JSON payload for Leaflet map showing donors, NGOs, and active food donations."""
    sweep_expiry_statuses_and_alerts(db)
    donors = db.query(Donor).all()
    ngos = db.query(NGO).all()
    donations = db.query(FoodDonation).filter(
        FoodDonation.status.in_(["available", "claimed", "assigned", "picked_up"])
    ).all()

    return {
        "donors": [
            {
                "id": d.id,
                "name": d.organization_name,
                "type": d.donor_type,
                "address": d.user.address if d.user else "",
                "latitude": d.user.latitude if d.user else 12.9716,
                "longitude": d.user.longitude if d.user else 77.5946,
                "total_food_kg": d.total_food_kg,
            }
            for d in donors if d.user
        ],
        "ngos": [
            {
                "id": n.id,
                "name": n.organization_name,
                "type": n.ngo_type,
                "verification_status": n.verification_status,
                "address": n.user.address if n.user else "",
                "latitude": n.user.latitude if n.user else 12.9716,
                "longitude": n.user.longitude if n.user else 77.5946,
                "capacity_servings": n.capacity_servings,
                "daily_need_kg": n.daily_need_kg,
            }
            for n in ngos if n.user
        ],
        "donations": [
            serialize_donation(
                don,
                viewer_lat=viewer.latitude if viewer else None,
                viewer_lon=viewer.longitude if viewer else None,
            )
            for don in donations
        ],
    }


@router.get("/{donation_id}")
def get_donation(
    donation_id: int,
    db: Session = Depends(get_db),
    viewer: Optional[User] = Depends(get_optional_user),
):
    donation = db.query(FoodDonation).filter(FoodDonation.id == donation_id).first()
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found.")
    return serialize_donation(
        donation,
        viewer_lat=viewer.latitude if viewer else None,
        viewer_lon=viewer.longitude if viewer else None,
        include_matches=True,
        db=db,
    )


@router.patch("/{donation_id}")
def update_donation(
    donation_id: int,
    payload: DonationUpdate,
    current_user: User = Depends(require_roles("donor", "admin")),
    db: Session = Depends(get_db),
):
    donation = db.query(FoodDonation).filter(FoodDonation.id == donation_id).first()
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found.")
    if current_user.role == "donor" and (not current_user.donor_profile or donation.donor_id != current_user.donor_profile.id):
        raise HTTPException(status_code=403, detail="You can only edit your own donations.")

    for field in ("title", "description", "quantity_kg", "servings_count", "storage_notes", "status"):
        val = getattr(payload, field)
        if val is not None:
            setattr(donation, field, val)
    if payload.expires_at is not None:
        donation.expires_at = _to_naive_utc(payload.expires_at)

    db.commit()
    db.refresh(donation)
    return serialize_donation(donation, include_matches=True, db=db)


@router.delete("/{donation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_donation(
    donation_id: int,
    current_user: User = Depends(require_roles("donor", "admin")),
    db: Session = Depends(get_db),
):
    donation = db.query(FoodDonation).filter(FoodDonation.id == donation_id).first()
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found.")
    if current_user.role == "donor" and (not current_user.donor_profile or donation.donor_id != current_user.donor_profile.id):
        raise HTTPException(status_code=403, detail="You can only delete your own donations.")
    db.delete(donation)
    db.commit()
    return None
