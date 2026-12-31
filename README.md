# THE FOOD BRIDGE

> **Bridging Extra Food to Empty Plates.**

A complete, end-to-end full-stack web application for smart surplus food waste redistribution — built as a final-year B.Tech CSE capstone project. Connects restaurants, hotels, grocery stores, and event organizers with verified NGOs, food banks, shelters, and volunteer delivery partners before food expires.

---

## 1. Key Features

- **Role-Based Dashboards (JWT + RBAC)**
  - **Donor Dashboard:** Add food donations with image uploads (Cloudinary / Supabase / local fallback), preparation & expiry times, interactive OpenStreetMap location picker, AI NGO match breakdown, active pickup QR/OTP display, donation history, and feedback submission.
  - **NGO Dashboard:** AI-ranked nearby available food, filters by distance/category/quantity, live expiry urgency badges, accept/reject claims, daily food requirements management, live map, and delivery OTP/QR confirmation.
  - **Volunteer Dashboard:** Availability toggle, active pickup-to-delivery route map with Google Maps directions, delivery status tracking, and QR/OTP verification form.
  - **Admin Console:** Verify/reject NGO registrations, manage users, monitor donations & deliveries, view OTP logs, resolve complaints/feedback, retrain the ML demand model, and export CSV impact reports.
- **AI Smart Matching Engine (`backend/app/services/matching.py`)**
  - Explainable 0–100 weighted scoring + NumPy cosine similarity vector fit: Proximity (**30%**), Category & Dietary Preference (**25%**), Quantity & Capacity Fit (**20%**), Expiry Urgency Alignment (**15%**), and Active Requirement / Verification / Cosine Alignment (**10%**).
- **Food Expiry Safeguards**
  - Live ticking countdown pills (**Green** > 6h, **Orange** 2–6h, **Red** < 2h, **Expired** locked), automatic expiry sweep notifications, and backend validation blocking claims on expired food.
- **AI Demand Prediction (`backend/app/services/ml_demand.py`)**
  - Real **Scikit-learn** pipeline comparing `GradientBoostingRegressor` and `RandomForestRegressor` with `ColumnTransformer`, cyclical day/month encodings, train/test split evaluation (`MAE`, `RMSE`, `R²`), `joblib` persistence, and 7/14/30-day interactive forecasts.
  - Trained on **clearly labelled synthetic sample data** (`is_synthetic=True`, disclosed directly in the UI) until real platform history accrues.
- **Live Maps (`Leaflet + OpenStreetMap`)**
  - Displays donors, verified NGOs, and active food pins color-coded by expiry urgency, active route polylines, Haversine distance calculation, and one-click Google Maps driving directions.
- **Notifications & Verification**
  - In-app database-backed notification bell with unread badges + optional SMTP email dispatch.
  - Unique 6-digit OTP and scannable QR codes (`qrcode.react`) for both pickup and delivery confirmation with timestamps.

---

## 2. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, TypeScript, Tailwind CSS, Vite, React Router, Axios, Recharts, Leaflet + React-Leaflet, `qrcode.react`, Lucide Icons |
| **Backend** | Python 3.11+, FastAPI, Uvicorn, SQLAlchemy 2.x, Pydantic v2, PyJWT, bcrypt |
| **Database** | **PostgreSQL** (`schema.sql` + `docker-compose.yml` + `render.yaml`; automatic local SQLite fallback when `DATABASE_URL` is unset for instant zero-config testing) |
| **AI / ML** | Scikit-learn, Pandas, NumPy, joblib |
| **Media & Email** | Cloudinary / Supabase Storage (with local `/uploads` fallback), SMTP email notifications |

---

## 3. Demo Accounts (Password: `Demo@123`)

| Role | Email | Organization / Notes |
| --- | --- | --- |
| **Donor** | `donor@foodbridge.org` | Harvest Table Bistro (Koramangala) |
| **Donor** | `hotel@foodbridge.org` | The Verandah Grand Hotel (MG Road) |
| **NGO (Verified)** | `ngo@foodbridge.org` | Asha Anna Community Kitchen |
| **NGO (Pending)** | `pendingngo@foodbridge.org` | Seva Meals Foundation (ready for Admin verification demo) |
| **Volunteer** | `volunteer@foodbridge.org` | Arjun Verma (Scooter, active assigned pickup) |
| **Admin** | `admin@foodbridge.org` | Ananya Sharma (Full platform access) |

> On the Login page, click any of the **One-click Demo Account** buttons to jump straight in!

---

## 4. Database Schema (PostgreSQL)

The full PostgreSQL DDL is available at [`backend/app/db/schema.sql`](backend/app/db/schema.sql) and mirrored in SQLAlchemy models at [`backend/app/models/entities.py`](backend/app/models/entities.py):

`users`, `donors`, `ngos`, `volunteers`, `food_donations`, `ngo_requirements`, `donation_claims`, `matching_records`, `delivery_assignments`, `otp_verifications`, `notifications`, `analytics_snapshots`, `historical_demand_records`, `feedback_complaints`.

---

## 5. Quick Start (Local Development)

### Option A — Instant Run (Zero DB Setup)
**Backend:**
```bash
cd backend
pip install -r requirements.txt
python seed_db.py
uvicorn app.main:app --reload --port 8000
```
API docs: `http://localhost:8000/docs`

**Frontend (new terminal):**
```bash
cd frontend
npm install
npm run dev
```
App: `http://localhost:5173`

### Option B — Full Stack with PostgreSQL via Docker Compose
```bash
docker compose up --build
```
Starts PostgreSQL 16, FastAPI backend (`:8000`), and Nginx React frontend (`:5173`).

---

## 6. Running Automated Tests

```bash
cd backend
python -m pytest -v tests/test_end_to_end.py
```
Covers health/impact metrics, Scikit-learn demand prediction, full Donor → AI Match → NGO Claim → Auto-Volunteer Assignment → Wrong/Right Pickup OTP → Delivery OTP → Notifications → Admin Overview → CSV Export lifecycle, expiry claim blocking, and RBAC enforcement.

---

## 7. Production Deployment Guide

### A. Database — Neon / Supabase / Render PostgreSQL
1. Create a free PostgreSQL database on [Neon](https://neon.tech) or [Supabase](https://supabase.com).
2. Copy the connection string (`postgresql://...`).
3. Tables are created automatically on FastAPI startup (or execute `backend/app/db/schema.sql`).

### B. Backend — Render
1. Push this repository to GitHub.
2. In Render, choose **New → Blueprint** and select `render.yaml` (or create a Web Service with Root Directory `backend`, Build Command `pip install -r requirements.txt`, Start Command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`).
3. Configure environment variables from `backend/.env.example`: `DATABASE_URL`, `SECRET_KEY`, `CORS_ORIGINS`, optional `CLOUDINARY_*` / `SUPABASE_*` / `SMTP_*`.

### C. Frontend — Vercel
1. Import the repo into [Vercel](https://vercel.com) with Root Directory `frontend`.
2. Add Environment Variable: `VITE_API_BASE_URL=https://your-render-backend.onrender.com`.
3. Deploy (SPA rewrites are preconfigured in `frontend/vercel.json`).
4. Update `CORS_ORIGINS` on Render with your live Vercel URL.

---

## 8. Environment Variables

See:
- [`backend/.env.example`](backend/.env.example)
- [`frontend/.env.example`](frontend/.env.example)

---

## 9. Project Structure

```
├── backend/
│   ├── app/
│   │   ├── api/routes/       # REST API endpoints (auth, donations, ngos, matching, deliveries, verification, notifications, analytics, feedback, admin)
│   │   ├── core/             # Config, JWT/bcrypt security, RBAC deps
│   │   ├── db/               # SQLAlchemy session, declarative base, schema.sql
│   │   ├── models/           # 14 relational SQLAlchemy ORM models
│   │   ├── schemas/          # Pydantic v2 validation schemas
│   │   ├── services/         # AI matching, Scikit-learn ML, geo, storage, notifications, seed
│   │   └── main.py           # FastAPI entrypoint
│   ├── tests/                # End-to-end pytest suite
│   ├── Dockerfile
│   ├── requirements.txt
│   └── seed_db.py
├── frontend/
│   ├── src/
│   │   ├── components/       # Layout, LiveMap, DonationCard, ExpiryCountdown, QrBadge, UI helpers
│   │   ├── lib/              # Axios client, AuthContext, formatters
│   │   ├── pages/            # Landing, Auth, Donor, NGO, Volunteer, Admin, MapExplorer, Analytics, Profile
│   │   └── types/            # TypeScript interfaces
│   ├── Dockerfile
│   └── vercel.json
├── docker-compose.yml
├── render.yaml
└── README.md
```
live link = "https://the-food-bridge-1.onrender.com/"
