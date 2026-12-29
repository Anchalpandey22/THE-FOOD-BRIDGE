"""Geolocation distance calculations and expiry urgency helpers."""
from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import Tuple


def utcnow_naive() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance in kilometers between two GPS coordinates."""
    r = 6371.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)
    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return round(r * c, 2)


def compute_urgency(expires_at: datetime, now: datetime | None = None) -> Tuple[str, float]:
    """Return (urgency_level, minutes_remaining) where urgency_level is green/orange/red/expired."""
    ref = now or utcnow_naive()
    if expires_at.tzinfo is not None:
        expires_at = expires_at.astimezone(timezone.utc).replace(tzinfo=None)
    delta_min = (expires_at - ref).total_seconds() / 60.0
    if delta_min <= 0:
        return "expired", 0.0
    if delta_min <= 120:
        return "red", round(delta_min, 1)
    if delta_min <= 360:
        return "orange", round(delta_min, 1)
    return "green", round(delta_min, 1)


def google_maps_directions_url(
    origin_lat: float, origin_lon: float, dest_lat: float, dest_lon: float
) -> str:
    return (
        f"https://www.google.com/maps/dir/?api=1"
        f"&origin={origin_lat},{origin_lon}&destination={dest_lat},{dest_lon}&travelmode=driving"
    )
