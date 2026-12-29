"""Authentication & profile management routes."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models.entities import Donor, NGO, User, Volunteer
from app.schemas.api import LoginRequest, ProfileUpdateRequest, RegisterRequest, TokenResponse
from app.services.notifications import create_notification
from app.services.serializers import serialize_user

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    existing = db.query(User).filter(User.email == email).first()
    if existing:
        raise HTTPException(status_code=400, detail="An account with this email already exists.")

    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        phone=payload.phone.strip(),
        password_hash=hash_password(payload.password),
        role=payload.role,
        address=payload.address.strip(),
        city=payload.city.strip() or "Bengaluru",
        latitude=payload.latitude,
        longitude=payload.longitude,
    )
    db.add(user)
    db.flush()

    if payload.role == "donor":
        db.add(Donor(
            user_id=user.id,
            organization_name=(payload.organization_name or payload.full_name).strip(),
            donor_type=payload.donor_type or "restaurant",
            license_number=payload.license_number or "",
        ))
    elif payload.role == "ngo":
        db.add(NGO(
            user_id=user.id,
            organization_name=(payload.organization_name or payload.full_name).strip(),
            registration_number=payload.registration_number or "",
            ngo_type=payload.ngo_type or "food_bank",
            capacity_servings=payload.capacity_servings or 150,
            daily_need_kg=payload.daily_need_kg or 50.0,
            preferred_categories=payload.preferred_categories or ["cooked_meals", "bakery", "produce", "packaged"],
            accepts_veg_only=bool(payload.accepts_veg_only),
            service_radius_km=payload.service_radius_km or 15.0,
            people_served_daily=payload.people_served_daily or 120,
            verification_status="pending",
        ))
        # Notify admins about new NGO awaiting verification
        for admin in db.query(User).filter(User.role == "admin").all():
            create_notification(
                db,
                user_id=admin.id,
                title="New NGO registered",
                message=f"{payload.organization_name or payload.full_name} is awaiting verification.",
                notification_type="system",
                link="/admin",
            )
    elif payload.role == "volunteer":
        db.add(Volunteer(
            user_id=user.id,
            vehicle_type=payload.vehicle_type or "bike",
            vehicle_number=payload.vehicle_number or "",
            max_capacity_kg=payload.max_capacity_kg or 25.0,
            is_available=True,
            current_latitude=payload.latitude,
            current_longitude=payload.longitude,
        ))

    create_notification(
        db,
        user_id=user.id,
        title="Welcome to THE FOOD BRIDGE",
        message=f"Your {payload.role} account is ready. Together we bridge extra food to empty plates.",
        notification_type="system",
        link=f"/{payload.role}",
    )
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.role, {"email": user.email})
    return {"access_token": token, "token_type": "bearer", "user": serialize_user(user)}


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="This account has been deactivated by an administrator.")

    token = create_access_token(user.id, user.role, {"email": user.email})
    return {"access_token": token, "token_type": "bearer", "user": serialize_user(user)}


@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    return serialize_user(current_user)


@router.put("/profile")
def update_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    for field in ("full_name", "phone", "address", "city", "latitude", "longitude"):
        val = getattr(payload, field)
        if val is not None:
            setattr(current_user, field, val)

    if current_user.role == "donor" and current_user.donor_profile:
        d = current_user.donor_profile
        if payload.organization_name is not None:
            d.organization_name = payload.organization_name
        if payload.donor_type is not None:
            d.donor_type = payload.donor_type
        if payload.license_number is not None:
            d.license_number = payload.license_number

    elif current_user.role == "ngo" and current_user.ngo_profile:
        n = current_user.ngo_profile
        for field in (
            "organization_name", "ngo_type", "capacity_servings", "daily_need_kg",
            "preferred_categories", "accepts_veg_only", "service_radius_km", "people_served_daily",
        ):
            val = getattr(payload, field)
            if val is not None:
                setattr(n, field, val)

    elif current_user.role == "volunteer" and current_user.volunteer_profile:
        v = current_user.volunteer_profile
        for field in ("vehicle_type", "vehicle_number", "max_capacity_kg", "is_available"):
            val = getattr(payload, field)
            if val is not None:
                setattr(v, field, val)
        if payload.latitude is not None:
            v.current_latitude = payload.latitude
        if payload.longitude is not None:
            v.current_longitude = payload.longitude

    db.commit()
    db.refresh(current_user)
    return serialize_user(current_user)
