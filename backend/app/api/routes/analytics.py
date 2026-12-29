"""Impact analytics, CSV reporting, and Scikit-learn AI Demand Prediction routes."""
from __future__ import annotations

import csv
import io
from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.deps import require_roles
from app.db.session import get_db
from app.models.entities import (
    AnalyticsSnapshot,
    Donor,
    FoodDonation,
    NGO,
    User,
    Volunteer,
)
from app.services.ml_demand import predict_food_demand, train_demand_model

router = APIRouter(prefix="/analytics", tags=["Analytics & AI Demand Prediction"])


@router.get("/impact")
def get_impact_analytics(db: Session = Depends(get_db)):
    """Public-safe aggregated impact metrics combining historical snapshots and live database rows."""
    snapshots = db.query(AnalyticsSnapshot).order_by(AnalyticsSnapshot.period_month.asc()).all()
    snap_kg = sum(s.food_rescued_kg for s in snapshots)
    snap_meals = sum(s.meals_distributed for s in snapshots)
    snap_donations = sum(s.successful_donations for s in snapshots)

    delivered_donations = db.query(FoodDonation).filter(FoodDonation.status == "delivered").all()
    live_kg = sum(d.quantity_kg for d in delivered_donations)
    live_meals = sum(d.servings_count for d in delivered_donations)

    total_food_kg = round(snap_kg + live_kg, 1)
    total_meals = int(snap_meals + live_meals)
    successful_donations = int(snap_donations + len(delivered_donations))
    active_donations_count = db.query(FoodDonation).filter(
        FoodDonation.status.in_(["available", "claimed", "assigned", "picked_up"])
    ).count()
    total_donors = db.query(Donor).count()
    total_ngos = db.query(NGO).count()
    verified_ngos = db.query(NGO).filter(NGO.verification_status == "verified").count()
    total_volunteers = db.query(Volunteer).count()
    active_volunteers = db.query(Volunteer).filter(Volunteer.is_available.is_(True)).count()

    # Environmental equivalents (UNEP / FAO standard conversion approximations)
    co2_saved_kg = round(total_food_kg * 2.5, 1)       # ~2.5 kg CO2e prevented per kg rescued food
    water_saved_liters = round(total_food_kg * 1000.0) # ~1,000 L water saved per kg food
    landfill_diverted_tons = round(total_food_kg / 1000.0, 2)

    # Category breakdown from live donations
    cat_rows = (
        db.query(FoodDonation.category, func.sum(FoodDonation.quantity_kg), func.count(FoodDonation.id))
        .group_by(FoodDonation.category)
        .all()
    )
    category_breakdown = [
        {"category": c, "quantity_kg": round(float(q or 0), 1), "count": int(cnt or 0)}
        for c, q, cnt in cat_rows
    ]

    monthly_series = [
        {
            "period": s.period_month,
            "food_rescued_kg": round(s.food_rescued_kg, 1),
            "meals_distributed": s.meals_distributed,
            "successful_donations": s.successful_donations,
            "expired_donations": s.expired_donations,
            "co2_saved_kg": round(s.co2_saved_kg, 1),
        }
        for s in snapshots
    ]

    return {
        "totals": {
            "total_food_rescued_kg": total_food_kg,
            "total_meals_distributed": total_meals,
            "successful_donations": successful_donations,
            "active_donations_live": active_donations_count,
            "total_donors": total_donors,
            "total_ngos": total_ngos,
            "verified_ngos": verified_ngos,
            "total_volunteers": total_volunteers,
            "active_volunteers": active_volunteers,
        },
        "environmental_impact": {
            "co2_saved_kg": co2_saved_kg,
            "water_saved_liters": water_saved_liters,
            "landfill_diverted_tons": landfill_diverted_tons,
            "trees_equivalent": max(1, int(round(co2_saved_kg / 21.0))),
        },
        "monthly_trends": monthly_series,
        "category_breakdown": category_breakdown,
    }


@router.get("/demand-forecast")
def get_demand_forecast(
    days_ahead: int = Query(default=14, ge=7, le=30),
    area: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    return predict_food_demand(db, days_ahead=days_ahead, area=area, category=category)


@router.post("/demand-forecast/retrain")
def retrain_model(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return train_demand_model(db)


@router.get("/export-csv")
def export_donations_csv(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    donations = db.query(FoodDonation).order_by(FoodDonation.created_at.desc()).all()
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow([
        "ID", "Title", "Donor", "Category", "Food Type", "Quantity (kg)",
        "Servings", "Status", "City", "Prepared At", "Expires At", "Created At",
    ])
    for d in donations:
        writer.writerow([
            d.id,
            d.title,
            d.donor.organization_name if d.donor else "",
            d.category,
            d.food_type,
            d.quantity_kg,
            d.servings_count,
            d.status,
            d.city,
            d.prepared_at.isoformat(),
            d.expires_at.isoformat(),
            d.created_at.isoformat(),
        ])
    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=food_bridge_impact_report.csv"},
    )
