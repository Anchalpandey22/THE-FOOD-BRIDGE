"""End-to-end API integration tests for THE FOOD BRIDGE."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def _login(email: str, password: str = "Demo@123") -> str:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_health_and_public_impact():
    assert client.get("/api/health").json()["status"] == "healthy"
    impact = client.get("/api/analytics/impact")
    assert impact.status_code == 200
    data = impact.json()
    assert data["totals"]["total_food_rescued_kg"] > 0
    assert data["environmental_impact"]["co2_saved_kg"] > 0


def test_demand_forecast_ml():
    res = client.get("/api/analytics/demand-forecast?days_ahead=7&area=Koramangala")
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["model_name"] in ("GradientBoostingRegressor", "RandomForestRegressor")
    assert len(body["daily_forecast"]) == 7
    assert body["is_synthetic_data"] is True


def test_full_redistribution_lifecycle():
    # 1. Login all 4 demo roles
    donor_tok = _login("donor@foodbridge.org")
    ngo_tok = _login("ngo@foodbridge.org")
    vol_tok = _login("volunteer@foodbridge.org")
    admin_tok = _login("admin@foodbridge.org")

    # 2. Donor creates a fresh food donation
    now = datetime.now(timezone.utc)
    create_res = client.post(
        "/api/donations",
        headers=_headers(donor_tok),
        json={
            "title": "Pytest Fresh Paneer Wraps",
            "description": "Integration test batch",
            "category": "cooked_meals",
            "food_type": "veg",
            "quantity_kg": 12.0,
            "servings_count": 36,
            "prepared_at": (now - timedelta(minutes=30)).isoformat(),
            "expires_at": (now + timedelta(hours=5)).isoformat(),
            "pickup_address": "80 Feet Road, Koramangala",
            "city": "Bengaluru",
            "latitude": 12.9352,
            "longitude": 77.6245,
        },
    )
    assert create_res.status_code == 201, create_res.text
    donation = create_res.json()
    don_id = donation["id"]
    assert len(donation["matches"]) >= 1

    # 3. AI Smart Matching recommendations endpoint
    rec_res = client.get(f"/api/matching/donations/{don_id}/recommendations", headers=_headers(donor_tok))
    assert rec_res.status_code == 200
    assert rec_res.json()["recommendations"][0]["match_score"] > 0

    # 4. NGO personalized feed contains the new donation
    feed_res = client.get("/api/matching/ngo-feed", headers=_headers(ngo_tok))
    assert feed_res.status_code == 200
    assert any(d["id"] == don_id for d in feed_res.json())

    # 5. NGO claims donation (auto-assigns volunteer + generates OTP/QR)
    claim_res = client.post(
        f"/api/ngos/donations/{don_id}/claim",
        headers=_headers(ngo_tok),
        json={"action": "accept", "notes": "Automated E2E test claim"},
    )
    assert claim_res.status_code == 200, claim_res.text
    delivery = claim_res.json()["delivery"]
    assert delivery is not None
    del_id = delivery["id"]
    pickup_otp = delivery["pickup_verification"]["otp_code"]
    delivery_otp = delivery["delivery_verification"]["otp_code"]

    # 6. Double-claim must fail
    double_claim = client.post(
        f"/api/ngos/donations/{don_id}/claim",
        headers=_headers(ngo_tok),
        json={"action": "accept"},
    )
    assert double_claim.status_code == 400

    # 7. Volunteer verifies WRONG OTP (must fail)
    bad_otp = client.post(
        "/api/verification/verify",
        headers=_headers(vol_tok),
        json={"delivery_id": del_id, "purpose": "pickup", "otp_code": "000000"},
    )
    assert bad_otp.status_code == 400

    # 8. Volunteer verifies PICKUP OTP
    ok_pickup = client.post(
        "/api/verification/verify",
        headers=_headers(vol_tok),
        json={"delivery_id": del_id, "purpose": "pickup", "otp_code": pickup_otp, "notes": "Picked up warm"},
    )
    assert ok_pickup.status_code == 200, ok_pickup.text
    assert ok_pickup.json()["delivery"]["status"] == "picked_up"

    # 9. Volunteer verifies DELIVERY OTP
    ok_delivery = client.post(
        "/api/verification/verify",
        headers=_headers(vol_tok),
        json={"delivery_id": del_id, "purpose": "delivery", "otp_code": delivery_otp, "notes": "Delivered safely"},
    )
    assert ok_delivery.status_code == 200, ok_delivery.text
    assert ok_delivery.json()["delivery"]["status"] == "delivered"

    # 10. Notifications & Admin overview
    notif_res = client.get("/api/notifications", headers=_headers(donor_tok))
    assert notif_res.status_code == 200
    assert notif_res.json()["unread_count"] >= 1

    admin_ov = client.get("/api/admin/overview", headers=_headers(admin_tok))
    assert admin_ov.status_code == 200
    assert admin_ov.json()["total_donations"] >= 1

    # 11. Admin CSV report
    csv_res = client.get("/api/analytics/export-csv", headers=_headers(admin_tok))
    assert csv_res.status_code == 200
    assert "Pytest Fresh Paneer Wraps" in csv_res.text

    # Clean up test donation so demo DB stays tidy
    del_clean = client.delete(f"/api/donations/{don_id}", headers=_headers(admin_tok))
    assert del_clean.status_code == 204


def test_expired_food_cannot_be_claimed():
    ngo_tok = _login("ngo@foodbridge.org")
    all_dons = client.get("/api/donations?include_expired=true", headers=_headers(ngo_tok)).json()
    expired = [d for d in all_dons if d["status"] == "expired"]
    assert len(expired) >= 1
    res = client.post(
        f"/api/ngos/donations/{expired[0]['id']}/claim",
        headers=_headers(ngo_tok),
        json={"action": "accept"},
    )
    assert res.status_code == 400
    assert "expired" in res.json()["detail"].lower()


def test_role_based_access_control():
    donor_tok = _login("donor@foodbridge.org")
    # Donor cannot access admin endpoints
    res = client.get("/api/admin/overview", headers=_headers(donor_tok))
    assert res.status_code == 403
