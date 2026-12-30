"""Seed rich, realistic demo data for THE FOOD BRIDGE demonstration & viva."""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
import numpy as np
from sqlalchemy.orm import Session

from app.core.security import generate_otp_code, generate_qr_token, hash_password
from app.models.entities import (
    AnalyticsSnapshot,
    DeliveryAssignment,
    DonationClaim,
    Donor,
    FeedbackComplaint,
    FoodDonation,
    HistoricalDemandRecord,
    NGO,
    NGORequirement,
    Notification,
    OTPVerification,
    User,
    Volunteer,
)
from app.services.geo import haversine_km
from app.services.matching import generate_and_persist_matches
from app.services.ml_demand import AREAS, CATEGORIES, train_demand_model


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def seed_demo_data(db: Session) -> bool:
    """Idempotently populate demo accounts, donations, deliveries, analytics, and ML training data."""
    if db.query(User).count() > 0:
        # Ensure ML artifact and pan-India demo locations exist even on restart
        try:
            from app.services.ml_demand import MODEL_PATH
            if not MODEL_PATH.exists() and db.query(HistoricalDemandRecord).count() >= 30:
                train_demand_model(db)
        except Exception:
            pass
        try:
            from app.services.seed_multicity import ensure_multicity_demo_data
            ensure_multicity_demo_data(db)
        except Exception:
            pass
        return False

    now = _now()
    demo_pw = hash_password("Demo@123")

    # 1. Admin
    admin = User(
        email="admin@foodbridge.org",
        full_name="Ananya Sharma",
        phone="+91 98450 10001",
        password_hash=demo_pw,
        role="admin",
        address="100 Feet Road, Indiranagar",
        city="Bengaluru",
        latitude=12.9784,
        longitude=77.6408,
    )
    db.add(admin)

    # 2. Donors
    donor_specs = [
        ("donor@foodbridge.org", "Rohan Kulkarni", "+91 98450 20001", "Harvest Table Bistro", "restaurant", "FSSAI-BLR-88421", "80 Feet Road, Koramangala 4th Block", 12.9352, 77.6245, 18, 412.5),
        ("hotel@foodbridge.org", "Meera Nair", "+91 98450 20002", "The Verandah Grand Hotel", "hotel", "FSSAI-BLR-91204", "MG Road, Craig Park Layout", 12.9756, 77.6066, 26, 780.0),
        ("bakery@foodbridge.org", "Kabir Malhotra", "+91 98450 20003", "Morning Crumb Artisan Bakery", "grocery", "FSSAI-BLR-74109", "12th Main, Indiranagar", 12.9719, 77.6412, 14, 215.0),
    ]
    donors: list[Donor] = []
    for email, name, phone, org, dtype, lic, addr, lat, lon, cnt, kg in donor_specs:
        u = User(
            email=email, full_name=name, phone=phone, password_hash=demo_pw,
            role="donor", address=addr, city="Bengaluru", latitude=lat, longitude=lon,
        )
        db.add(u)
        db.flush()
        d = Donor(
            user_id=u.id, organization_name=org, donor_type=dtype, license_number=lic,
            total_donations_count=cnt, total_food_kg=kg, verified=True, rating=4.9,
        )
        db.add(d)
        db.flush()
        donors.append(d)

    # 3. NGOs (3 verified + 1 pending for Admin verification demo)
    ngo_specs = [
        ("ngo@foodbridge.org", "Priya Menon", "+91 98450 30001", "Asha Anna Community Kitchen", "NGO-KA-2019-4421", "community_kitchen", 260, 85.0, ["cooked_meals", "produce", "bakery"], False, "verified", 12.0, 220, 640.0, "5th Block, Koramangala", 12.9345, 77.6101),
        ("shelter@foodbridge.org", "Suresh Reddy", "+91 98450 30002", "Nirmala Night Shelter", "NGO-KA-2020-7782", "shelter", 180, 55.0, ["cooked_meals", "packaged", "dairy"], True, "verified", 14.0, 150, 410.0, "4th Block, Jayanagar", 12.9250, 77.5938),
        ("foodbank@foodbridge.org", "Farah Siddiqui", "+91 98450 30003", "Hope Harvest Food Bank", "NGO-KA-2018-3319", "food_bank", 420, 140.0, ["produce", "packaged", "bakery", "cooked_meals", "dairy"], False, "verified", 20.0, 380, 1290.0, "Old Airport Road, Indiranagar", 12.9592, 77.6480),
        ("pendingngo@foodbridge.org", "Deepak Joshi", "+91 98450 30004", "Seva Meals Foundation", "NGO-KA-2025-9910", "orphanage", 120, 35.0, ["cooked_meals", "bakery", "dairy"], True, "pending", 10.0, 95, 0.0, "ITPL Main Road, Whitefield", 12.9698, 77.7499),
    ]
    ngos: list[NGO] = []
    for email, name, phone, org, reg, ntype, cap, need, cats, veg, vstat, rad, served, rec_kg, addr, lat, lon in ngo_specs:
        u = User(
            email=email, full_name=name, phone=phone, password_hash=demo_pw,
            role="ngo", address=addr, city="Bengaluru", latitude=lat, longitude=lon,
        )
        db.add(u)
        db.flush()
        n = NGO(
            user_id=u.id, organization_name=org, registration_number=reg, ngo_type=ntype,
            capacity_servings=cap, daily_need_kg=need, preferred_categories=cats,
            accepts_veg_only=veg, verification_status=vstat, service_radius_km=rad,
            people_served_daily=served, total_received_kg=rec_kg,
            verification_notes="Documents verified by admin" if vstat == "verified" else "Awaiting registration certificate check",
        )
        db.add(n)
        db.flush()
        ngos.append(n)

    # 4. Volunteers
    vol_specs = [
        ("volunteer@foodbridge.org", "Arjun Verma", "+91 98450 40001", "scooter", "KA-01-MJ-4420", True, 35.0, 29, 148.5, 4.95, "Indiranagar 2nd Stage", 12.9710, 77.6380),
        ("vol2@foodbridge.org", "Sneha Iyer", "+91 98450 40002", "car", "KA-03-NA-7721", True, 80.0, 19, 210.2, 4.88, "Koramangala 6th Block", 12.9380, 77.6200),
        ("vol3@foodbridge.org", "Vikram Das", "+91 98450 40003", "van", "KA-05-TR-1094", True, 180.0, 41, 495.8, 4.92, "Jayanagar 3rd Block", 12.9299, 77.5838),
    ]
    volunteers: list[Volunteer] = []
    for email, name, phone, vtype, vnum, avail, maxkg, done, dist, rating, addr, lat, lon in vol_specs:
        u = User(
            email=email, full_name=name, phone=phone, password_hash=demo_pw,
            role="volunteer", address=addr, city="Bengaluru", latitude=lat, longitude=lon,
        )
        db.add(u)
        db.flush()
        v = Volunteer(
            user_id=u.id, vehicle_type=vtype, vehicle_number=vnum, is_available=avail,
            max_capacity_kg=maxkg, completed_deliveries=done, total_distance_km=dist,
            rating=rating, current_latitude=lat, current_longitude=lon,
        )
        db.add(v)
        db.flush()
        volunteers.append(v)

    # 5. NGO Daily Requirements
    req_specs = [
        (ngos[0].id, "cooked_meals", "veg", 45.0, 140, "high", now + timedelta(hours=8), "Evening dinner service for daily wage families"),
        (ngos[0].id, "bakery", "any", 15.0, 60, "medium", now + timedelta(hours=20), "Morning breakfast buns and loaves"),
        (ngos[1].id, "cooked_meals", "veg", 30.0, 90, "critical", now + timedelta(hours=5), "Warm vegetarian meals for night shelter guests"),
        (ngos[2].id, "produce", "vegan", 60.0, 180, "medium", now + timedelta(days=1), "Fresh vegetables for weekly family ration kits"),
    ]
    for nid, cat, ftype, kg, serv, urg, by, notes in req_specs:
        db.add(NGORequirement(
            ngo_id=nid, category=cat, food_type=ftype, needed_kg=kg,
            needed_servings=serv, urgency_level=urg, needed_by=by, notes=notes, status="open",
        ))

    # 6. Food Donations (varied urgencies: green, orange, red, active delivery, delivered, expired)
    donation_specs = [
        {
            "donor": donors[0],
            "title": "Fresh Veg Pulao & Dal Tadka Trays",
            "desc": "Hygienically packed surplus trays from corporate lunch buffet. Individually sealed in food-grade foil containers.",
            "category": "cooked_meals", "food_type": "veg", "kg": 22.0, "servings": 65,
            "prep_offset": -1.5, "exp_offset": 1.4,  # RED urgent!
            "addr": "80 Feet Road, Koramangala 4th Block", "lat": 12.9352, "lon": 77.6245,
            "img": "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=900&q=80",
            "status": "available", "notes": "Keep hot; consume within 90 minutes",
        },
        {
            "donor": donors[1],
            "title": "Assorted Continental Lunch Boxes",
            "desc": "Unserved conference meal boxes containing herbed rice, grilled paneer, sautéed veggies, and whole wheat rolls.",
            "category": "cooked_meals", "food_type": "veg", "kg": 38.0, "servings": 110,
            "prep_offset": -2.0, "exp_offset": 4.2,  # ORANGE soon
            "addr": "MG Road, Craig Park Layout", "lat": 12.9756, "lon": 77.6066,
            "img": "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80",
            "status": "available", "notes": "Chilled insulated crates ready at loading bay",
        },
        {
            "donor": donors[2],
            "title": "Whole Wheat Sourdough & Multigrain Loaves",
            "desc": "End-of-day artisan bakery loaves, brioche buns, and focaccia baked fresh this morning.",
            "category": "bakery", "food_type": "veg", "kg": 16.5, "servings": 70,
            "prep_offset": -6.0, "exp_offset": 26.0,  # GREEN fresh
            "addr": "12th Main, Indiranagar", "lat": 12.9719, "lon": 77.6412,
            "img": "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=80",
            "status": "available", "notes": "Packed in kraft paper crates, keep dry",
        },
        {
            "donor": donors[1],
            "title": "Farm-Fresh Seasonal Vegetables Crate",
            "desc": "Surplus untouched kitchen prep crate: tomatoes, carrots, bell peppers, spinach, and potatoes.",
            "category": "produce", "food_type": "vegan", "kg": 44.0, "servings": 130,
            "prep_offset": -8.0, "exp_offset": 42.0,  # GREEN fresh
            "addr": "MG Road, Craig Park Layout", "lat": 12.9756, "lon": 77.6066,
            "img": "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=900&q=80",
            "status": "available", "notes": "Stored at 6°C; wash before cooking",
        },
        {
            "donor": donors[0],
            "title": "Chicken Biryani Catering Handi",
            "desc": "Unopened banquet handi from evening event with raita packs. Sealed and piping hot.",
            "category": "cooked_meals", "food_type": "non_veg", "kg": 28.0, "servings": 80,
            "prep_offset": -1.0, "exp_offset": 3.5,  # ORANGE soon
            "addr": "80 Feet Road, Koramangala 4th Block", "lat": 12.9352, "lon": 77.6245,
            "img": "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=900&q=80",
            "status": "assigned", "notes": "Hot insulated containers; volunteer assigned",
        },
        {
            "donor": donors[2],
            "title": "Packaged Yogurt & Milk Tetra Packs",
            "desc": "Short-dated unopened dairy tetra packs well within safe consumption date.",
            "category": "dairy", "food_type": "veg", "kg": 18.0, "servings": 60,
            "prep_offset": -24.0, "exp_offset": 60.0,
            "addr": "12th Main, Indiranagar", "lat": 12.9719, "lon": 77.6412,
            "img": "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=900&q=80",
            "status": "delivered", "notes": "Delivered in chilled carrier",
        },
        {
            "donor": donors[0],
            "title": "Morning Idli & Sambar Batch",
            "desc": "Breakfast batch that crossed its safe consumption window.",
            "category": "cooked_meals", "food_type": "veg", "kg": 10.0, "servings": 35,
            "prep_offset": -12.0, "exp_offset": -2.0,  # EXPIRED demo
            "addr": "80 Feet Road, Koramangala 4th Block", "lat": 12.9352, "lon": 77.6245,
            "img": "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=900&q=80",
            "status": "expired", "notes": "Automatically locked after expiry",
        },
    ]

    created_donations: list[FoodDonation] = []
    for spec in donation_specs:
        d = FoodDonation(
            donor_id=spec["donor"].id,
            title=spec["title"],
            description=spec["desc"],
            category=spec["category"],
            food_type=spec["food_type"],
            quantity_kg=spec["kg"],
            servings_count=spec["servings"],
            prepared_at=now + timedelta(hours=spec["prep_offset"]),
            expires_at=now + timedelta(hours=spec["exp_offset"]),
            pickup_address=spec["addr"],
            city="Bengaluru",
            latitude=spec["lat"],
            longitude=spec["lon"],
            image_url=spec["img"],
            storage_notes=spec["notes"],
            status=spec["status"],
            qr_token=generate_qr_token("TFB"),
        )
        db.add(d)
        db.flush()
        created_donations.append(d)

    # Generate AI Smart Matches for all available donations
    for d in created_donations:
        if d.status == "available":
            generate_and_persist_matches(db, d, top_k=4)

    # 7. Active Delivery Assignment (Biryani -> Asha Anna Kitchen by Arjun)
    active_don = created_donations[4]
    claim_active = DonationClaim(
        donation_id=active_don.id, ngo_id=ngos[0].id, status="accepted",
        notes="Ready to serve dinner at 8:30 PM", claimed_at=now - timedelta(minutes=35),
        responded_at=now - timedelta(minutes=35),
    )
    db.add(claim_active)
    db.flush()
    dist_active = haversine_km(active_don.latitude, active_don.longitude, ngos[0].user.latitude, ngos[0].user.longitude)
    deliv_active = DeliveryAssignment(
        donation_id=active_don.id, claim_id=claim_active.id, volunteer_id=volunteers[0].id,
        status="assigned", distance_km=dist_active,
        scheduled_pickup_at=now + timedelta(minutes=20),
    )
    db.add(deliv_active)
    db.flush()
    db.add(OTPVerification(
        delivery_id=deliv_active.id, purpose="pickup", otp_code="482910",
        qr_token=active_don.qr_token or generate_qr_token("PKP"),
        expires_at=now + timedelta(hours=4),
    ))
    db.add(OTPVerification(
        delivery_id=deliv_active.id, purpose="delivery", otp_code="739154",
        qr_token=generate_qr_token("DLV"),
        expires_at=now + timedelta(hours=6),
    ))

    # 8. Completed Delivery Assignment (Dairy -> Hope Harvest by Sneha)
    done_don = created_donations[5]
    claim_done = DonationClaim(
        donation_id=done_don.id, ngo_id=ngos[2].id, status="completed",
        notes="Distributed to 60 children during morning snack", claimed_at=now - timedelta(hours=18),
        responded_at=now - timedelta(hours=18),
    )
    db.add(claim_done)
    db.flush()
    deliv_done = DeliveryAssignment(
        donation_id=done_don.id, claim_id=claim_done.id, volunteer_id=volunteers[1].id,
        status="delivered", distance_km=2.1,
        scheduled_pickup_at=now - timedelta(hours=17),
        picked_up_at=now - timedelta(hours=16, minutes=40),
        delivered_at=now - timedelta(hours=16, minutes=10),
        pickup_notes="All tetra packs sealed and cold",
        delivery_notes="Handed over to kitchen supervisor Farah",
    )
    db.add(deliv_done)
    db.flush()
    db.add(OTPVerification(
        delivery_id=deliv_done.id, purpose="pickup", otp_code=generate_otp_code(),
        qr_token=done_don.qr_token or generate_qr_token("PKP"),
        is_verified=True, verified_at=now - timedelta(hours=16, minutes=40),
        verified_by_user_id=volunteers[1].user_id, expires_at=now - timedelta(hours=10),
    ))
    db.add(OTPVerification(
        delivery_id=deliv_done.id, purpose="delivery", otp_code=generate_otp_code(),
        qr_token=generate_qr_token("DLV"),
        is_verified=True, verified_at=now - timedelta(hours=16, minutes=10),
        verified_by_user_id=volunteers[1].user_id, expires_at=now - timedelta(hours=10),
    ))

    # 9. Notifications for each demo user
    seed_notifs = [
        (donors[0].user_id, "Urgent expiry warning", "'Fresh Veg Pulao & Dal Tadka Trays' expires soon. 3 verified NGOs are matched.", "expiry", "/donor"),
        (donors[0].user_id, "Volunteer assigned", "Arjun Verma is assigned to pick up 'Chicken Biryani Catering Handi'.", "delivery", "/donor"),
        (ngos[0].user_id, "New matched donation nearby", "96%+ match: Fresh Veg Pulao & Dal Tadka Trays just 1.6 km away.", "donation", "/ngo"),
        (volunteers[0].user_id, "New pickup assigned", "Pick up Chicken Biryani Catering Handi from Harvest Table Bistro.", "delivery", "/volunteer"),
        (admin.id, "NGO awaiting verification", "Seva Meals Foundation (Whitefield) submitted documents for approval.", "system", "/admin"),
    ]
    for uid, title, msg, ntype, link in seed_notifs:
        db.add(Notification(user_id=uid, title=title, message=msg, notification_type=ntype, link=link))

    # 10. Monthly Analytics Snapshots (last 6 months for charts)
    today = date.today()
    monthly_data = [
        (-5, 310.0, 930, 19, 2),
        (-4, 425.0, 1275, 25, 2),
        (-3, 510.0, 1530, 31, 1),
        (-2, 640.0, 1920, 38, 1),
        (-1, 795.0, 2385, 46, 2),
        (0, 912.5, 2738, 52, 1),
    ]
    for offset_m, kg, meals, succ, exp in monthly_data:
        m_date = (today.replace(day=1) + timedelta(days=offset_m * 30)).strftime("%Y-%m")
        # ensure unique YYYY-MM labels cleanly
        year = today.year
        month = today.month + offset_m
        while month <= 0:
            month += 12
            year -= 1
        period = f"{year:04d}-{month:02d}"
        db.add(AnalyticsSnapshot(
            period_month=period,
            food_rescued_kg=kg,
            meals_distributed=meals,
            successful_donations=succ,
            expired_donations=exp,
            co2_saved_kg=round(kg * 2.5, 1),
            water_saved_liters=round(kg * 1000.0, 0),
            active_ngos=3 + (1 if offset_m >= -1 else 0),
            active_volunteers=3 + (2 if offset_m >= -2 else 0),
        ))

    # 11. Feedback & Complaints
    db.add(FeedbackComplaint(
        user_id=ngos[0].user_id,
        donation_id=done_don.id,
        entry_type="feedback",
        subject="Fast turnaround and hygienic packing",
        description="Food arrived well sealed and warm. The OTP confirmation process made handover smooth for our kitchen staff.",
        severity="low",
        status="resolved",
        admin_response="Thank you! Shared your feedback with the volunteer team.",
        resolved_at=now - timedelta(hours=6),
    ))
    db.add(FeedbackComplaint(
        user_id=volunteers[0].user_id,
        donation_id=active_don.id,
        entry_type="complaint",
        subject="Gate entry delay at pickup location",
        description="Service gate at the venue requested prior notice for pickup vehicle entry during peak evening hours.",
        severity="medium",
        status="open",
    ))

    # 12. Historical Demand Records (180 days synthetic sample data for Scikit-learn)
    rng = np.random.default_rng(42)
    base_by_cat = {"cooked_meals": 34.0, "bakery": 16.0, "produce": 28.0, "dairy": 14.0, "packaged": 20.0}
    mult_by_area = {"Koramangala": 1.15, "Indiranagar": 1.05, "Jayanagar": 0.95, "Whitefield": 1.2, "MG Road": 1.0}
    hist_records = []
    start_date = today - timedelta(days=120)
    for day_idx in range(120):
        rec_date = start_date + timedelta(days=day_idx)
        dow = rec_date.weekday()
        month = rec_date.month
        is_wknd = dow >= 5
        is_fest = month in (10, 11, 12, 3)
        active_n = int(rng.integers(5, 9))
        for area in AREAS:
            for cat in CATEGORIES:
                base = base_by_cat[cat] * mult_by_area[area]
                demand = base * (1.25 if is_wknd else 1.0) * (1.18 if is_fest else 1.0)
                demand += (active_n - 5) * 2.2 + float(rng.normal(0, 3.2))
                demand = max(6.0, round(demand, 1))
                supply = max(4.0, round(demand * float(rng.uniform(0.72, 1.08)), 1))
                hist_records.append(HistoricalDemandRecord(
                    record_date=rec_date,
                    day_of_week=dow,
                    month=month,
                    area=area,
                    category=cat,
                    is_weekend=is_wknd,
                    is_festival_season=is_fest,
                    active_ngos_count=active_n,
                    supply_kg=supply,
                    demand_kg=demand,
                    is_synthetic=True,
                ))
    db.bulk_save_objects(hist_records)
    db.commit()

    # Train initial Scikit-learn demand prediction model
    try:
        train_demand_model(db)
    except Exception:
        pass
    try:
        from app.services.seed_multicity import ensure_multicity_demo_data
        ensure_multicity_demo_data(db)
    except Exception:
        pass
    return True
