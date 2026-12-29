"""AI Smart Matching Engine for pairing surplus food donations with the best-fit NGOs and volunteers."""
from __future__ import annotations

from typing import Any, Dict, List

import numpy as np
from sqlalchemy.orm import Session

from app.models.entities import FoodDonation, MatchingRecord, NGO, NGORequirement, Volunteer
from app.services.geo import compute_urgency, haversine_km


def _cosine_fit(vec_a: np.ndarray, vec_b: np.ndarray) -> float:
    denom = float(np.linalg.norm(vec_a) * np.linalg.norm(vec_b))
    if denom == 0.0:
        return 0.0
    return float(np.clip(np.dot(vec_a, vec_b) / denom, 0.0, 1.0))


def score_donation_for_ngo(
    donation: FoodDonation,
    ngo: NGO,
    open_requirements: List[NGORequirement],
) -> Dict[str, Any]:
    """Compute explainable 0-100 AI match score using multi-factor weighted scoring + cosine similarity."""
    ngo_lat = ngo.user.latitude if ngo.user else 12.9716
    ngo_lon = ngo.user.longitude if ngo.user else 77.5946
    distance_km = haversine_km(donation.latitude, donation.longitude, ngo_lat, ngo_lon)

    # 1. Location proximity score (0 - 30)
    radius = max(ngo.service_radius_km or 15.0, 1.0)
    if distance_km <= 2.0:
        proximity_score = 30.0
    elif distance_km <= radius:
        proximity_score = 30.0 * (1.0 - (distance_km / (radius * 1.25)))
    else:
        proximity_score = max(2.0, 12.0 * np.exp(-(distance_km - radius) / 10.0))

    # 2. Food category & dietary preference score (0 - 25)
    preferred = [c.lower() for c in (ngo.preferred_categories or [])]
    category_hit = donation.category.lower() in preferred
    dietary_ok = not (ngo.accepts_veg_only and donation.food_type == "non_veg")

    if not dietary_ok:
        category_score = 0.0
    elif category_hit:
        category_score = 22.0
    else:
        category_score = 11.0

    # Boost if NGO has an explicit open requirement matching category & food type
    matching_reqs = [
        r
        for r in open_requirements
        if r.category.lower() == donation.category.lower()
        and (r.food_type in ("any", donation.food_type))
    ]
    if matching_reqs and dietary_ok:
        category_score = min(25.0, category_score + 3.0)

    # 3. Quantity & capacity fit score (0 - 20)
    daily_need = max(ngo.daily_need_kg or 40.0, 5.0)
    capacity_servings = max(ngo.capacity_servings or 100, 10)
    qty_ratio = donation.quantity_kg / daily_need
    servings_ratio = donation.servings_count / capacity_servings

    if 0.15 <= qty_ratio <= 1.0 and servings_ratio <= 1.1:
        capacity_score = 20.0
    elif qty_ratio < 0.15:
        capacity_score = 12.0 + 8.0 * (qty_ratio / 0.15)
    else:
        # Slightly penalize overflow beyond NGO capacity
        capacity_score = max(4.0, 20.0 - (max(qty_ratio, servings_ratio) - 1.0) * 14.0)

    # 4. Expiry urgency & delivery feasibility score (0 - 15)
    urgency_level, mins_left = compute_urgency(donation.expires_at)
    # Estimate travel time assuming 22 km/h city speed + 20 min handling buffer
    est_minutes_needed = (distance_km / 22.0) * 60.0 + 20.0
    if urgency_level == "expired":
        urgency_score = 0.0
    elif mins_left < est_minutes_needed:
        urgency_score = 2.0
    elif urgency_level == "red":
        # Prioritize closer NGOs strongly for urgent food
        urgency_score = 15.0 if distance_km <= 6.0 else 9.0
    elif urgency_level == "orange":
        urgency_score = 13.5 if distance_km <= 10.0 else 10.5
    else:
        urgency_score = 12.0

    # 5. Active need, vector alignment & verification bonus (0 - 10)
    req_urgency_bonus = 0.0
    if matching_reqs:
        levels = {"critical": 1.0, "high": 0.8, "medium": 0.5, "low": 0.3}
        req_urgency_bonus = max(levels.get(r.urgency_level, 0.4) for r in matching_reqs)
    verified_bonus = 1.0 if ngo.verification_status == "verified" else 0.4

    # Feature vector cosine similarity between donation supply & NGO demand profile
    donation_vec = np.array([
        min(donation.quantity_kg / 50.0, 1.5),
        min(donation.servings_count / 150.0, 1.5),
        1.0 if urgency_level in ("red", "orange") else 0.5,
        1.0 if category_hit else 0.2,
    ])
    ngo_vec = np.array([
        min(daily_need / 50.0, 1.5),
        min(capacity_servings / 150.0, 1.5),
        max(0.4, req_urgency_bonus),
        1.0 if dietary_ok else 0.0,
    ])
    cosine_sim = _cosine_fit(donation_vec, ngo_vec)
    trust_need_score = round((req_urgency_bonus * 4.0) + (verified_bonus * 3.0) + (cosine_sim * 3.0), 2)

    total = round(min(100.0, max(0.0, proximity_score + category_score + capacity_score + urgency_score + trust_need_score)), 1)
    if not dietary_ok:
        total = round(min(total, 18.0), 1)
    if urgency_level == "expired":
        total = 0.0

    reasons: List[str] = []
    if distance_km <= 5.0:
        reasons.append(f"Very close ({distance_km:.1f} km away)")
    else:
        reasons.append(f"{distance_km:.1f} km pickup distance")
    if not dietary_ok:
        reasons.append("Dietary mismatch (NGO accepts vegetarian only)")
    elif category_hit:
        reasons.append(f"Prefers {donation.category.replace('_', ' ')}")
    if matching_reqs:
        reasons.append("Matches an open NGO daily requirement")
    if ngo.verification_status == "verified":
        reasons.append("Verified NGO partner")
    if urgency_level == "red" and mins_left >= est_minutes_needed:
        reasons.append("Can receive before urgent expiry window")

    return {
        "ngo_id": ngo.id,
        "organization_name": ngo.organization_name,
        "ngo_type": ngo.ngo_type,
        "verification_status": ngo.verification_status,
        "city": ngo.user.city if ngo.user else "",
        "address": ngo.user.address if ngo.user else "",
        "latitude": ngo_lat,
        "longitude": ngo_lon,
        "distance_km": distance_km,
        "match_score": total,
        "capacity_servings": ngo.capacity_servings,
        "daily_need_kg": ngo.daily_need_kg,
        "estimated_travel_minutes": round(est_minutes_needed),
        "reasons": reasons,
        "score_breakdown": {
            "proximity": round(proximity_score, 1),
            "category_diet": round(category_score, 1),
            "capacity_fit": round(capacity_score, 1),
            "urgency_alignment": round(urgency_score, 1),
            "need_trust_cosine": round(trust_need_score, 1),
            "cosine_similarity": round(cosine_sim, 3),
        },
    }


def generate_and_persist_matches(
    db: Session, donation: FoodDonation, top_k: int = 5
) -> List[Dict[str, Any]]:
    """Score all active NGOs for a donation, persist top_k MatchingRecord rows, and return ranked list."""
    ngos = db.query(NGO).all()
    if not ngos:
        return []

    scored: List[Dict[str, Any]] = []
    for ngo in ngos:
        if not ngo.user or not ngo.user.is_active:
            continue
        open_reqs = (
            db.query(NGORequirement)
            .filter(NGORequirement.ngo_id == ngo.id, NGORequirement.status == "open")
            .all()
        )
        scored.append(score_donation_for_ngo(donation, ngo, open_reqs))

    scored.sort(key=lambda x: (-x["match_score"], x["distance_km"]))
    top_matches = scored[:top_k]

    # Replace previous un-claimed recommendations for this donation
    db.query(MatchingRecord).filter(
        MatchingRecord.donation_id == donation.id,
        MatchingRecord.was_claimed.is_(False),
    ).delete()

    for idx, item in enumerate(top_matches, start=1):
        rec = MatchingRecord(
            donation_id=donation.id,
            ngo_id=item["ngo_id"],
            match_score=item["match_score"],
            distance_km=item["distance_km"],
            score_breakdown=item["score_breakdown"],
            recommended_rank=idx,
            was_claimed=False,
        )
        db.add(rec)
        item["recommended_rank"] = idx

    db.commit()
    return top_matches


def recommend_best_volunteer(
    db: Session, donation: FoodDonation
) -> Volunteer | None:
    """Smart volunteer assignment selecting closest available volunteer with enough capacity."""
    volunteers = db.query(Volunteer).filter(Volunteer.is_available.is_(True)).all()
    if not volunteers:
        return None

    best_vol: Volunteer | None = None
    best_score = -1e9
    for vol in volunteers:
        if not vol.user or not vol.user.is_active:
            continue
        dist = haversine_km(
            donation.latitude, donation.longitude,
            vol.current_latitude, vol.current_longitude,
        )
        cap_ok = 1.0 if vol.max_capacity_kg >= donation.quantity_kg else 0.4
        rating_bonus = (vol.rating or 4.5) * 4.0
        exp_bonus = min(vol.completed_deliveries or 0, 20) * 0.4
        # Lower distance is better
        score = (cap_ok * 40.0) + rating_bonus + exp_bonus - (dist * 3.5)
        if score > best_score:
            best_score = score
            best_vol = vol
    return best_vol
