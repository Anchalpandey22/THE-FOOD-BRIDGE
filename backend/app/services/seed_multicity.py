"""Idempotently add multi-city demo donors, NGOs, and active donations across India."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.core.security import generate_qr_token, hash_password
from app.models.entities import Donor, FoodDonation, NGO, User
from app.services.matching import generate_and_persist_matches


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def ensure_multicity_demo_data(db: Session) -> int:
    """Add pan-India demo locations (Delhi, Mumbai, Lucknow, Hyderabad, Jaipur) if not present."""
    now = _now()
    pw = hash_password("Demo@123")
    added = 0

    city_donors = [
        ("delhi.donor@foodbridge.org", "Rajesh Kapoor", "+91 98100 11220", "Connaught Spice Kitchen", "restaurant", "Connaught Place, Central Delhi", "Delhi", 28.6315, 77.2167,
         "Fresh Tandoori Roti & Paneer Makhani Trays", "cooked_meals", "veg", 26.0, 80, 3.8,
         "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=900&q=80"),
        ("mumbai.donor@foodbridge.org", "Aarti Deshmukh", "+91 98200 22331", "Marine Bay Grand Buffet", "hotel", "Bandra West, Near Carter Road", "Mumbai", 19.0596, 72.8295,
         "Evening Gala Sandwiches & Bakery Assortment", "bakery", "veg", 19.0, 68, 12.0,
         "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=80"),
        ("lucknow.donor@foodbridge.org", "Imran Siddiqui", "+91 99350 33442", "Awadh Heritage Catering", "event", "Hazratganj, Central Lucknow", "Lucknow", 26.8467, 80.9462,
         "Sealed Wedding Banquet Veg Pulao & Raita", "cooked_meals", "veg", 34.0, 105, 5.2,
         "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80"),
        ("hyderabad.donor@foodbridge.org", "Kavitha Rao", "+91 98490 44553", "Deccan Fresh Market", "grocery", "Gachibowli Main Road", "Hyderabad", 17.4401, 78.3489,
         "Organic Vegetable & Fruit Produce Crates", "produce", "vegan", 40.0, 120, 30.0,
         "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=900&q=80"),
        ("jaipur.donor@foodbridge.org", "Devendra Rathore", "+91 98290 55664", "Pink City Palace Kitchen", "hotel", "MI Road, C-Scheme", "Jaipur", 26.9124, 75.7873,
         "Surplus Dal Baati & Packaged Sweet Boxes", "packaged", "veg", 21.0, 75, 18.0,
         "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=900&q=80"),
    ]

    city_ngos = [
        ("delhi.ngo@foodbridge.org", "Sunita Verma", "+91 98100 77880", "Jan Ahaar Delhi Foundation", "community_kitchen", "Karol Bagh, New Delhi", "Delhi", 28.6519, 77.1909, 320, 95.0),
        ("mumbai.ngo@foodbridge.org", "Rohan Sawant", "+91 98200 77881", "Seva Roti Mumbai Trust", "food_bank", "Dadar West, Mumbai", "Mumbai", 19.0178, 72.8478, 380, 110.0),
        ("lucknow.ngo@foodbridge.org", "Neha Srivastava", "+91 99350 77882", "Gomti Shelter & Meals", "shelter", "Gomti Nagar, Lucknow", "Lucknow", 26.8547, 81.0005, 220, 65.0),
        ("hyderabad.ngo@foodbridge.org", "Praveen Kumar", "+91 98490 77883", "Annadanam Care Hyderabad", "food_bank", "Banjara Hills, Hyderabad", "Hyderabad", 17.4126, 78.4482, 290, 90.0),
    ]

    for email, name, phone, org, ntype, addr, city, lat, lon, cap, need in city_ngos:
        if db.query(User).filter(User.email == email).first():
            continue
        u = User(
            email=email, full_name=name, phone=phone, password_hash=pw,
            role="ngo", address=addr, city=city, latitude=lat, longitude=lon,
        )
        db.add(u)
        db.flush()
        db.add(NGO(
            user_id=u.id, organization_name=org, ngo_type=ntype,
            capacity_servings=cap, daily_need_kg=need,
            preferred_categories=["cooked_meals", "bakery", "produce", "packaged", "dairy"],
            verification_status="verified", service_radius_km=25.0,
            people_served_daily=int(cap * 0.8),
            verification_notes="Verified pan-India partner NGO",
        ))
        added += 1

    db.commit()

    created_donations = []
    for email, name, phone, org, dtype, addr, city, lat, lon, dtitle, cat, ftype, kg, serv, exp_h, img in city_donors:
        if db.query(User).filter(User.email == email).first():
            continue
        u = User(
            email=email, full_name=name, phone=phone, password_hash=pw,
            role="donor", address=addr, city=city, latitude=lat, longitude=lon,
        )
        db.add(u)
        db.flush()
        donor = Donor(
            user_id=u.id, organization_name=org, donor_type=dtype,
            total_donations_count=8, total_food_kg=kg * 5, verified=True, rating=4.9,
        )
        db.add(donor)
        db.flush()
        donation = FoodDonation(
            donor_id=donor.id, title=dtitle,
            description=f"Freshly packed surplus food ready for immediate redistribution in {city}.",
            category=cat, food_type=ftype, quantity_kg=kg, servings_count=serv,
            prepared_at=now - timedelta(hours=1), expires_at=now + timedelta(hours=exp_h),
            pickup_address=addr, city=city, latitude=lat, longitude=lon,
            image_url=img, status="available", qr_token=generate_qr_token("TFB"),
        )
        db.add(donation)
        db.flush()
        created_donations.append(donation)
        added += 1

    db.commit()
    for don in created_donations:
        generate_and_persist_matches(db, don, top_k=4)
    return added
