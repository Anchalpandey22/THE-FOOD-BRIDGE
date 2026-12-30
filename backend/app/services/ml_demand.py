"""Scikit-learn AI Demand Prediction Service for THE FOOD BRIDGE."""
from __future__ import annotations

from datetime import date, timedelta
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.entities import HistoricalDemandRecord

settings = get_settings()
MODEL_PATH = settings.MODEL_DIR / "demand_model.joblib"

CATEGORIES = ["cooked_meals", "bakery", "produce", "dairy", "packaged"]
AREAS = ["Koramangala", "Indiranagar", "Jayanagar", "Whitefield", "MG Road"]


def _load_training_dataframe(db: Session) -> pd.DataFrame:
    rows = db.query(HistoricalDemandRecord).all()
    if not rows:
        return pd.DataFrame()
    data = [
        {
            "record_date": r.record_date,
            "day_of_week": r.day_of_week,
            "month": r.month,
            "area": r.area,
            "category": r.category,
            "is_weekend": int(r.is_weekend),
            "is_festival_season": int(r.is_festival_season),
            "active_ngos_count": r.active_ngos_count,
            "supply_kg": r.supply_kg,
            "demand_kg": r.demand_kg,
            "is_synthetic": r.is_synthetic,
        }
        for r in rows
    ]
    df = pd.DataFrame(data)
    df["dow_sin"] = np.sin(2 * np.pi * df["day_of_week"] / 7.0)
    df["dow_cos"] = np.cos(2 * np.pi * df["day_of_week"] / 7.0)
    df["month_sin"] = np.sin(2 * np.pi * df["month"] / 12.0)
    df["month_cos"] = np.cos(2 * np.pi * df["month"] / 12.0)
    return df


def train_demand_model(db: Session) -> Dict[str, Any]:
    """Train RandomForest vs GradientBoosting and save the better model."""
    df = _load_training_dataframe(db)
    if df.empty or len(df) < 30:
        raise ValueError("Insufficient historical demand records to train ML model.")

    feature_cols = [
        "day_of_week",
        "month",
        "is_weekend",
        "is_festival_season",
        "active_ngos_count",
        "dow_sin",
        "dow_cos",
        "month_sin",
        "month_cos",
        "area",
        "category",
    ]
    X = df[feature_cols]
    y = df["demand_kg"]

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    numeric_cols = [
        "day_of_week",
        "month",
        "is_weekend",
        "is_festival_season",
        "active_ngos_count",
        "dow_sin",
        "dow_cos",
        "month_sin",
        "month_cos",
    ]
    cat_cols = ["area", "category"]

    def _build_pipeline(regressor: Any) -> Pipeline:
        pre = ColumnTransformer(
            transformers=[
                ("num", "passthrough", numeric_cols),
                ("cat", OneHotEncoder(handle_unknown="ignore"), cat_cols),
            ]
        )
        return Pipeline(steps=[("preprocessor", pre), ("model", regressor)])

    candidates = {
        "GradientBoostingRegressor": _build_pipeline(
            GradientBoostingRegressor(n_estimators=120, learning_rate=0.08, max_depth=4, random_state=42)
        ),
        "RandomForestRegressor": _build_pipeline(
            RandomForestRegressor(n_estimators=120, max_depth=10, random_state=42, n_jobs=-1)
        ),
    }

    best_name = ""
    best_pipe: Optional[Pipeline] = None
    best_r2 = -1e9
    comparison: List[Dict[str, Any]] = []

    for name, pipe in candidates.items():
        pipe.fit(X_train, y_train)
        preds = pipe.predict(X_test)
        mae = float(mean_absolute_error(y_test, preds))
        rmse = float(np.sqrt(mean_squared_error(y_test, preds)))
        r2 = float(r2_score(y_test, preds))
        comparison.append({
            "model_name": name,
            "mae_kg": round(mae, 2),
            "rmse_kg": round(rmse, 2),
            "r2_score": round(r2, 4),
        })
        if r2 > best_r2:
            best_r2 = r2
            best_name = name
            best_pipe = pipe

    artifact = {
        "pipeline": best_pipe,
        "model_name": best_name,
        "metrics": next(c for c in comparison if c["model_name"] == best_name),
        "comparison": comparison,
        "training_samples": len(df),
        "is_synthetic_data": bool(df["is_synthetic"].any()),
        "feature_cols": feature_cols,
    }
    joblib.dump(artifact, MODEL_PATH)
    return {
        "model_name": best_name,
        "metrics": artifact["metrics"],
        "comparison": comparison,
        "training_samples": len(df),
        "is_synthetic_data": artifact["is_synthetic_data"],
    }


def predict_food_demand(
    db: Session,
    days_ahead: int = 14,
    area: Optional[str] = None,
    category: Optional[str] = None,
) -> Dict[str, Any]:
    """Generate future daily demand predictions and historical trend comparison."""
    if not MODEL_PATH.exists():
        train_demand_model(db)
    artifact = joblib.load(MODEL_PATH)
    pipe: Pipeline = artifact["pipeline"]

    df = _load_training_dataframe(db)
    area_label = area.strip() if area and area.strip() else None
    target_areas = [area_label] if area_label else AREAS
    target_categories = [category] if category and category in CATEGORIES else CATEGORIES

    today = date.today()
    rows: List[Dict[str, Any]] = []
    avg_ngos = int(round(df["active_ngos_count"].mean())) if not df.empty else 6

    for d in range(1, days_ahead + 1):
        fdate = today + timedelta(days=d)
        dow = fdate.weekday()
        month = fdate.month
        is_festival = int(month in (10, 11, 12, 3))
        for a in target_areas:
            for c in target_categories:
                rows.append({
                    "forecast_date": fdate.isoformat(),
                    "day_of_week": dow,
                    "month": month,
                    "is_weekend": int(dow >= 5),
                    "is_festival_season": is_festival,
                    "active_ngos_count": avg_ngos,
                    "dow_sin": np.sin(2 * np.pi * dow / 7.0),
                    "dow_cos": np.cos(2 * np.pi * dow / 7.0),
                    "month_sin": np.sin(2 * np.pi * month / 12.0),
                    "month_cos": np.cos(2 * np.pi * month / 12.0),
                    "area": a,
                    "category": c,
                })

    pred_df = pd.DataFrame(rows)
    pred_df["predicted_demand_kg"] = np.clip(pipe.predict(pred_df[artifact["feature_cols"]]), 5.0, None)

    # Aggregate daily forecast
    daily = (
        pred_df.groupby("forecast_date", as_index=False)["predicted_demand_kg"]
        .sum()
        .sort_values("forecast_date")
    )
    daily_forecast = [
        {
            "date": r["forecast_date"],
            "predicted_demand_kg": round(float(r["predicted_demand_kg"]), 1),
            "predicted_meals": int(round(float(r["predicted_demand_kg"]) * 3.0)),
            "lower_bound_kg": round(max(0.0, float(r["predicted_demand_kg"]) * 0.9), 1),
            "upper_bound_kg": round(float(r["predicted_demand_kg"]) * 1.1, 1),
        }
        for _, r in daily.iterrows()
    ]

    # Breakdown by category
    by_cat = (
        pred_df.groupby("category", as_index=False)["predicted_demand_kg"]
        .sum()
        .sort_values("predicted_demand_kg", ascending=False)
    )
    category_forecast = [
        {
            "category": r["category"],
            "predicted_demand_kg": round(float(r["predicted_demand_kg"]), 1),
        }
        for _, r in by_cat.iterrows()
    ]

    # Breakdown by area
    by_area = (
        pred_df.groupby("area", as_index=False)["predicted_demand_kg"]
        .sum()
        .sort_values("predicted_demand_kg", ascending=False)
    )
    area_forecast = [
        {
            "area": r["area"],
            "predicted_demand_kg": round(float(r["predicted_demand_kg"]), 1),
        }
        for _, r in by_area.iterrows()
    ]

    # Recent 14 days historical actual vs supply for trend context
    hist_slice = df.copy()
    if area and area in AREAS:
        hist_slice = hist_slice[hist_slice["area"] == area]
    if category and category in CATEGORIES:
        hist_slice = hist_slice[hist_slice["category"] == category]
    hist_daily = (
        hist_slice.groupby("record_date", as_index=False)[["supply_kg", "demand_kg"]]
        .sum()
        .sort_values("record_date")
        .tail(14)
    )
    historical_trend = [
        {
            "date": str(r["record_date"]),
            "supply_kg": round(float(r["supply_kg"]), 1),
            "demand_kg": round(float(r["demand_kg"]), 1),
        }
        for _, r in hist_daily.iterrows()
    ]

    peak_day = max(daily_forecast, key=lambda x: x["predicted_demand_kg"]) if daily_forecast else None
    total_predicted_kg = round(sum(x["predicted_demand_kg"] for x in daily_forecast), 1)

    return {
        "model_name": artifact["model_name"],
        "metrics": artifact["metrics"],
        "model_comparison": artifact["comparison"],
        "training_samples": artifact["training_samples"],
        "is_synthetic_data": artifact["is_synthetic_data"],
        "data_notice": (
            "Model trained on clearly labelled synthetic sample historical data "
            "(replace with live records once 90+ days of platform history accrue)."
            if artifact["is_synthetic_data"]
            else "Model trained on live platform historical data."
        ),
        "filters": {"days_ahead": days_ahead, "area": area_label or "all", "category": category or "all"},
        "available_areas": sorted(list(set(AREAS + ["Delhi", "Mumbai", "Lucknow", "Hyderabad", "Pune", "Jaipur", "Kolkata", "Chennai"]))),
        "available_categories": CATEGORIES,
        "summary": {
            "total_predicted_demand_kg": total_predicted_kg,
            "total_predicted_meals": int(round(total_predicted_kg * 3.0)),
            "peak_day": peak_day,
            "avg_daily_kg": round(total_predicted_kg / max(days_ahead, 1), 1),
        },
        "daily_forecast": daily_forecast,
        "category_forecast": category_forecast,
        "area_forecast": area_forecast,
        "historical_trend": historical_trend,
    }
