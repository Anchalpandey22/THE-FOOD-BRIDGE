"""Universal geocoding routes using OpenStreetMap Nominatim with instant offline fallback."""
from __future__ import annotations

from typing import Any, Dict, List

import requests
from fastapi import APIRouter, Query

router = APIRouter(prefix="/geo", tags=["Geocoding & Locations"])

HEADERS = {"User-Agent": "TheFoodBridge/1.0 (https://github.com/Anchalpandey22/THE-FOOD-BRIDGE)"}

# Fast built-in fallback cities in case Nominatim is unreachable or rate-limited
FALLBACK_CITIES: List[Dict[str, Any]] = [
    {"city": "Delhi", "display_name": "New Delhi, Delhi, India", "latitude": 28.6139, "longitude": 77.2090},
    {"city": "Mumbai", "display_name": "Mumbai, Maharashtra, India", "latitude": 19.0760, "longitude": 72.8777},
    {"city": "Bengaluru", "display_name": "Bengaluru, Karnataka, India", "latitude": 12.9716, "longitude": 77.5946},
    {"city": "Lucknow", "display_name": "Lucknow, Uttar Pradesh, India", "latitude": 26.8467, "longitude": 80.9462},
    {"city": "Hyderabad", "display_name": "Hyderabad, Telangana, India", "latitude": 17.3850, "longitude": 78.4867},
    {"city": "Chennai", "display_name": "Chennai, Tamil Nadu, India", "latitude": 13.0827, "longitude": 80.2707},
    {"city": "Kolkata", "display_name": "Kolkata, West Bengal, India", "latitude": 22.5726, "longitude": 88.3639},
    {"city": "Pune", "display_name": "Pune, Maharashtra, India", "latitude": 18.5204, "longitude": 73.8567},
    {"city": "Jaipur", "display_name": "Jaipur, Rajasthan, India", "latitude": 26.9124, "longitude": 75.7873},
    {"city": "Ahmedabad", "display_name": "Ahmedabad, Gujarat, India", "latitude": 23.0225, "longitude": 72.5714},
    {"city": "Patna", "display_name": "Patna, Bihar, India", "latitude": 25.5941, "longitude": 85.1376},
    {"city": "Varanasi", "display_name": "Varanasi, Uttar Pradesh, India", "latitude": 25.3176, "longitude": 82.9739},
    {"city": "Noida", "display_name": "Noida, Uttar Pradesh, India", "latitude": 28.5355, "longitude": 77.3910},
    {"city": "Gurugram", "display_name": "Gurugram, Haryana, India", "latitude": 28.4595, "longitude": 77.0266},
    {"city": "Bhopal", "display_name": "Bhopal, Madhya Pradesh, India", "latitude": 23.2599, "longitude": 77.4126},
    {"city": "Indore", "display_name": "Indore, Madhya Pradesh, India", "latitude": 22.7196, "longitude": 75.8577},
    {"city": "Chandigarh", "display_name": "Chandigarh, India", "latitude": 30.7333, "longitude": 76.7794},
    {"city": "Kochi", "display_name": "Kochi, Kerala, India", "latitude": 9.9312, "longitude": 76.2673},
    {"city": "Surat", "display_name": "Surat, Gujarat, India", "latitude": 21.1702, "longitude": 72.8311},
    {"city": "Nagpur", "display_name": "Nagpur, Maharashtra, India", "latitude": 21.1458, "longitude": 79.0882},
    {"city": "London", "display_name": "London, United Kingdom", "latitude": 51.5072, "longitude": -0.1276},
    {"city": "New York", "display_name": "New York, NY, United States", "latitude": 40.7128, "longitude": -74.0060},
]


@router.get("/search")
def search_locations(q: str = Query(..., min_length=2, max_length=120)):
    """Search any city, area, pincode, or street address worldwide via OpenStreetMap Nominatim."""
    query = q.strip()
    results: List[Dict[str, Any]] = []

    try:
        resp = requests.get(
            "https://nominatim.openstreetmap.org/search",
            params={"q": query, "format": "jsonv2", "addressdetails": 1, "limit": 6},
            headers=HEADERS,
            timeout=5,
        )
        if resp.ok:
            for item in resp.json():
                addr = item.get("address", {})
                city = (
                    addr.get("city")
                    or addr.get("town")
                    or addr.get("village")
                    or addr.get("state_district")
                    or addr.get("county")
                    or addr.get("state")
                    or query
                )
                results.append({
                    "display_name": item.get("display_name", city),
                    "city": city,
                    "latitude": round(float(item["lat"]), 5),
                    "longitude": round(float(item["lon"]), 5),
                    "source": "openstreetmap",
                })
    except Exception:
        pass

    if not results:
        q_low = query.lower()
        for c in FALLBACK_CITIES:
            if q_low in c["city"].lower() or q_low in c["display_name"].lower():
                results.append({**c, "source": "built-in"})

    return {"query": query, "results": results}


@router.get("/reverse")
def reverse_geocode(lat: float = Query(...), lon: float = Query(...)):
    """Convert latitude/longitude coordinates into a readable address and city name."""
    try:
        resp = requests.get(
            "https://nominatim.openstreetmap.org/reverse",
            params={"lat": lat, "lon": lon, "format": "jsonv2", "addressdetails": 1},
            headers=HEADERS,
            timeout=5,
        )
        if resp.ok:
            data = resp.json()
            addr = data.get("address", {})
            city = (
                addr.get("city")
                or addr.get("town")
                or addr.get("village")
                or addr.get("state_district")
                or addr.get("county")
                or addr.get("state")
                or "Selected Area"
            )
            return {
                "display_name": data.get("display_name", f"{lat:.4f}, {lon:.4f}"),
                "city": city,
                "latitude": round(lat, 5),
                "longitude": round(lon, 5),
            }
    except Exception:
        pass
    return {
        "display_name": f"{lat:.4f}, {lon:.4f}",
        "city": "Selected Area",
        "latitude": round(lat, 5),
        "longitude": round(lon, 5),
    }


@router.get("/popular-cities")
def popular_cities():
    return {"cities": FALLBACK_CITIES[:12]}
