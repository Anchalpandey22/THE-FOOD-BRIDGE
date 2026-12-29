"""AI Smart Matching routes."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_roles
from app.db.session import get_db
from app.models.entities import FoodDonation, User
from app.services.matching import generate_and_persist_matches

router = APIRouter(prefix="/matching", tags=["AI Smart Matching"])


@router.get("/donations/{donation_id}/recommendations")
def get_recommendations(
    donation_id: int,
    refresh: bool = Query(default=True),
    top_k: int = Query(default=5, ge=1, le=20),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    donation = db.query(FoodDonation).filter(FoodDonation.id == donation_id).first()
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found.")
    recommendations = generate_and_persist_matches(db, donation, top_k=top_k)
    return {
        "donation_id": donation.id,
        "donation_title": donation.title,
        "algorithm": "Multi-Factor Weighted Scoring + Cosine Similarity Vector Fit",
        "weights": {
            "proximity": "30%",
            "category_diet": "25%",
            "capacity_fit": "20%",
            "urgency_alignment": "15%",
            "need_trust_cosine": "10%",
        },
        "recommendations": recommendations,
    }


@router.get("/ngo-feed")
def get_ngo_personalized_feed(
    current_user: User = Depends(require_roles("ngo")),
    db: Session = Depends(get_db),
):
    """Score all currently available donations specifically for the logged-in NGO."""
    ngo = current_user.ngo_profile
    if not ngo:
        raise HTTPException(status_code=400, detail="NGO profile not found.")
    from app.models.entities import NGORequirement
    from app.services.geo import compute_urgency
    from app.services.matching import score_donation_for_ngo
    from app.services.serializers import serialize_donation

    open_reqs = (
        db.query(NGORequirement)
        .filter(NGORequirement.ngo_id == ngo.id, NGORequirement.status == "open")
        .all()
    )
    donations = db.query(FoodDonation).filter(FoodDonation.status == "available").all()
    ranked = []
    for d in donations:
        urgency, _ = compute_urgency(d.expires_at)
        if urgency == "expired":
            continue
        score_info = score_donation_for_ngo(d, ngo, open_reqs)
        d_data = serialize_donation(d, viewer_lat=current_user.latitude, viewer_lon=current_user.longitude)
        d_data["match_score"] = score_info["match_score"]
        d_data["match_reasons"] = score_info["reasons"]
        d_data["score_breakdown"] = score_info["score_breakdown"]
        ranked.append(d_data)
    ranked.sort(key=lambda x: (-x["match_score"], x.get("distance_km") or 999))
    return ranked
