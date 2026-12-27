<div align="center">

# OffCampus

**Small-batch cross-college cafe meetups for verified students.**

Connects students from different campuses into curated **4–6 person cafe cohorts** based on shared interests, social rhythm, cafe vibe, and campus diversity—backed by college ID verification, approval-gated cafe partners, QR check-in passes, and private group chat.

<p>
  <img src="https://img.shields.io/badge/Frontend-React%2018%20%2B%20Vite-2B1E17?style=flat-square&logo=react&logoColor=F6F1E9" alt="React 18 + Vite" />
  <img src="https://img.shields.io/badge/Backend-Flask%203.1%20%2B%20Gunicorn-4F6F52?style=flat-square&logo=flask&logoColor=FFFFFF" alt="Flask 3.1 + Gunicorn" />
  <img src="https://img.shields.io/badge/Database-Supabase%20Postgres-B85D3B?style=flat-square&logo=supabase&logoColor=FFFFFF" alt="Supabase Postgres" />
  <img src="https://img.shields.io/badge/Deploy-Vercel%20%2B%20Render-3D2B22?style=flat-square" alt="Vercel + Render" />
</p>

[Features](#-features) · [Architecture](#-architecture) · [Local Quickstart](#-local-quickstart) · [Deployment](#-production-deployment) · [API Reference](#-api-overview) · [Security](#-security-highlights)

</div>

---

## ✨ Why OffCampus?

College networking events are awkward, noisy, and usually stuck inside one campus bubble. OffCampus flips the format into **calm, verified, small-batch tables** (4–6 students from different Pune colleges) matched on conversation style, timing, drink order, budget band, and interests—so every meetup actually feels worth showing up to.

---

## 🧩 Features

| Role | Capabilities |
| :--- | :--- |
| **Students** (`/onboarding`, `/student`) | 4-step vibe onboarding wizard · private college ID upload (PNG/JPG/WebP/PDF) · explainable cohort match cards ("Why you matched") · group chat with icebreakers (Supabase Realtime or 4s auto-sync) · attendance polls (`Going` / `Maybe` / `Can't make it`) · event RSVPs with **scannable QR check-in passes** · private report & block controls |
| **Cafe Partners / Organizers** (`/partner`, `/organizer`) | Approval-gated cafe partner application flow · create, edit, close, and reopen cafe meetup slots · live attendee rosters · one-click or code/QR check-in verification |
| **Admins** (`/admin`) | KPI operations pulse · private **ID Verification Queue** via short-lived signed URLs (images & PDFs) · **Cafe Partner Approvals** & direct outreach provisioning · one-click **Cross-College Cohort Matching** · moderation & reports queue · **Team Authority** console with pending partner invites, audit logs, and last-admin protection |
| **Public & Trust Pages** | Editorial landing page with live upcoming slots (`/`) · auth with forgot/reset password (`/auth`) · Privacy Policy (`/privacy`), Terms (`/terms`), and Community Safety (`/safety`) · React ErrorBoundary & custom 404 |

---

## 🏗 Architecture

```mermaid
flowchart LR
    U["Browser (React 18 + Vite)"] -->|REST + Bearer JWT| API["Flask API (Gunicorn on Render)"]
    U -.->|Auth + Realtime Chat| SUPA["Supabase (Auth / Postgres / Storage)"]
    API -->|Service Role Key| SUPA
    API -->|Local Dev Fallback| SQLITE["SQLite + Local Uploads"]
```

- **Dual-Mode Backend:** When `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are blank, the Flask server automatically boots in **Local Demo Mode** using a pre-seeded SQLite database (`backend/offcampus_local.db`) with sample Pune students, cafe slots, pending ID cards, an active cohort chat, and a moderation report.
- **Production Mode:** Connects to Supabase Postgres (12 tables with RLS), Supabase Auth, Supabase Realtime (`group_messages`), and a private `college-ids` storage bucket served exclusively via short-lived signed URLs.

---

## 🛠 Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, React Router v7, Vite 6, Lucide Icons, `qrcode`, `@supabase/supabase-js`, custom Warm Editorial CSS design system |
| **Backend** | Python 3.11+, Flask 3.1, Flask-CORS, Gunicorn, PyJWT, Requests, `python-dotenv` |
| **Data & Auth** | Supabase (Postgres, Auth, Realtime, Private Storage) · SQLite (zero-config local demo fallback) |
| **Hosting** | Vercel (SPA rewrite via `frontend/vercel.json`) · Render Blueprint (`backend/render.yaml`) |

---

## 📁 Project Structure

```text
off-campus/
├── frontend/
│   ├── index.html                  # Fonts, SEO/Open Graph metadata, inline SVG favicon
│   ├── vercel.json                 # SPA catch-all rewrite
│   ├── vite.config.js              # Local /api proxy -> 127.0.0.1:5001
│   └── src/
│       ├── api/client.js           # Typed fetch wrapper with Bearer token handling
│       ├── context/AuthContext.jsx # Supabase + local demo auth, password reset, session sync
│       ├── components/             # AppShell, Avatar, ErrorBoundary, IdPreview, Modal, QrPass, StatusBadge
│       ├── lib/                    # Constants & Supabase client initializer
│       └── pages/                  # Landing, Auth, Onboarding, Student, Organizer, Admin, Partner, Legal, 404
├── backend/
│   ├── app.py                      # Flask routes, RBAC decorators, rate limiting, security headers
│   ├── db.py                       # Unified Supabase + SQLite repository & signed preview storage
│   ├── matching.py                 # Explainable cross-college cohort matching engine
│   ├── test_smoke.py               # 11-step isolated API smoke test suite
│   ├── render.yaml                 # Render web service blueprint
│   └── requirements.txt
└── supabase/
    └── schema.sql                  # Schema, indexes, triggers, privilege-escalation guard, RLS policies
```

---

## 🚀 Local Quickstart

### Prerequisites
- **Node.js 18+** and `npm`
- **Python 3.11+**

### 1. Start the Backend (`http://localhost:5001`)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env               # Leave Supabase vars blank for Local Demo Mode
python app.py
```

### 2. Start the Frontend (`http://localhost:5173`)
```bash
cd frontend
npm install
cp .env.example .env               # Optional: set VITE_DEMO_MODE=true for one-click preview buttons
npm run dev
```

### Demo Accounts *(Local Demo Mode — password: `offcampus123`)*

| Role | Email | Landing Route |
| :--- | :--- | :--- |
| Verified Student | `ananya@coep.edu` | `/student` |
| Pending Verification Student | `isha@vit.edu` | `/student` |
| Event Manager / Cafe Host | `manager@offcampus.cafe` | `/organizer` |
| Admin | `admin@offcampus.cafe` | `/admin` |

> **Tip:** Vite automatically proxies `/api/*` requests to `http://127.0.0.1:5001` during local development, so you can leave `VITE_API_URL` empty when running locally.

---

## 🧪 Testing & Build

```bash
# Backend smoke tests (uses an isolated temporary SQLite DB)
backend/.venv/bin/python backend/test_smoke.py

# Frontend production build check
cd frontend && npm run build
```

The smoke suite verifies health & security headers, signup/RBAC, verification gating, PDF ID upload & signed preview, admin approval, event RSVP & code check-in, input validation, cafe-application spoofing prevention, cohort matching, last-admin protection, and group chat.

---

## ☁️ Production Deployment

### 1. Supabase (Database, Auth & Private Storage)
1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**, paste [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
3. Open **Storage → New bucket**:
   - Name: `college-ids`
   - **Public bucket:** **OFF** (private)
   - Uncomment and run the `storage.objects` policies at the bottom of `supabase/schema.sql`.
4. *(Optional real-time chat)* Run:
   ```sql
   alter publication supabase_realtime add table public.group_messages;
   ```
   *(If skipped, chat gracefully falls back to 4-second polling.)*
5. Copy **Project URL**, **anon public key**, and **service_role secret key** from **Settings → API**.

### 2. Backend on Render
1. Push this repository to GitHub.
2. In [Render](https://render.com), choose **New → Blueprint** and select `backend/render.yaml`.
   *(Or create a Web Service with Root Directory `backend`, Build `pip install -r requirements.txt`, Start `gunicorn app:app --bind 0.0.0.0:$PORT --workers 2 --threads 4 --timeout 60`.)*
3. Configure environment variables (see [Environment Variables](#-environment-variables)).
4. Verify `https://<your-render-service>.onrender.com/api/health` returns `"mode": "supabase"`.

### 3. Frontend on Vercel
1. Import the same repository in [Vercel](https://vercel.com) with **Root Directory** set to `frontend`.
2. Framework preset: **Vite** (`npm run build` → `dist`). `frontend/vercel.json` handles SPA routing automatically.
3. Configure frontend environment variables (keep `VITE_DEMO_MODE=false` in production).
4. Add your final Vercel domain to:
   - Render's `FRONTEND_ORIGINS` (no trailing slash, comma-separated if multiple)
   - **Supabase → Authentication → URL Configuration** (**Site URL** + `https://<your-domain>/auth?mode=reset` in **Redirect URLs**)

### 4. Bootstrap Your First Admin
Sign up through the live site with your own email, then promote your account in Supabase SQL Editor:
```sql
update public.profiles
   set role = 'admin',
       verification_status = 'approved',
       onboarding_completed = true
 where email = 'you@domain.com';
```

---

## ⚙️ Environment Variables

<details>
<summary><strong>Backend (<code>backend/.env</code> / Render)</strong></summary>

| Variable | Required | Description |
| :--- | :---: | :--- |
| `PORT` | No | Server port (default `5001`) |
| `APP_SECRET_KEY` | Prod | Secret for signing local JWTs & preview tokens (auto-generated in `render.yaml`) |
| `FRONTEND_ORIGINS` | Yes | Comma-separated allowed CORS origins (e.g. `https://offcampus.vercel.app`) |
| `SUPABASE_URL` | Prod | Supabase project URL (leave blank for Local Demo Mode) |
| `SUPABASE_SERVICE_ROLE_KEY` | Prod | Server-side only Supabase service role key |
| `SUPABASE_ANON_KEY` | Prod | Supabase anon public key (used for `/auth/v1/user` verification) |
| `SUPABASE_ID_BUCKET` | No | Private storage bucket name (default `college-ids`) |
| `DEMO_MODE` | No | Must be `false` in production |
| `FLASK_DEBUG` | No | Keep `false` in production (`true` only for local dev) |

</details>

<details>
<summary><strong>Frontend (<code>frontend/.env</code> / Vercel)</strong></summary>

| Variable | Required | Description |
| :--- | :---: | :--- |
| `VITE_API_URL` | Prod | Deployed Flask API base URL (leave blank in dev to use Vite proxy) |
| `VITE_SUPABASE_URL` | Prod | Supabase project URL for browser Auth & Realtime |
| `VITE_SUPABASE_ANON_KEY` | Prod | Supabase anon public key |
| `VITE_DEMO_MODE` | No | Strictly `false` in production; `true` shows local preview role buttons |

</details>

---

## 🔌 API Overview

| Group | Endpoints | Access |
| :--- | :--- | :--- |
| **Health & Public** | `GET /api/health` · `GET /api/public/events` · `POST /api/cafe-applications` | Public (rate-limited) |
| **Auth & Profile** | `POST /api/auth/signup` · `POST /api/auth/login` · `POST /api/auth/demo` · `GET /api/me` · `PUT/PATCH /api/profile` | Public / Auth |
| **ID Verification** | `POST /api/verifications/upload` · `GET /api/files/id-preview` | Auth / Signed URL |
| **Events & RSVPs** | `GET /api/events` · `POST /api/events/:id/rsvp` | Auth / Verified |
| **Organizer Studio** | `POST /api/organizer/events` · `PATCH /api/organizer/events/:id` · `GET /api/organizer/events/:id/roster` · `PATCH /api/organizer/registrations/:id/checkin` · `POST /api/organizer/events/:id/checkin-code` | `event_manager`, `admin` |
| **Groups & Safety** | `GET /api/groups` · `GET/POST /api/groups/:id/messages` · `POST /api/groups/:id/poll` · `POST /api/groups/:id/leave` · `POST /api/reports` | Auth / Verified Member |
| **Admin Console** | `GET /api/admin/overview` · `GET /api/admin/verifications` · `POST /api/admin/verifications/:id/review` · `POST /api/admin/matching/run` · `PATCH /api/admin/reports/:id` · `GET/PATCH /api/admin/cafe-applications` · `POST /api/admin/cafe-applications/provision` · `GET /api/admin/team` · `POST /api/admin/team/promote` · `PATCH /api/admin/team/:id/role` | `admin` |

*(Legacy `/api/manager/*` aliases remain mounted alongside `/api/organizer/*`.)*

---

## 🛡 Security Highlights

- **RLS + Trigger Guard:** Postgres Row Level Security is enabled on all 12 tables, plus a `BEFORE UPDATE` trigger prevents direct client-side tampering with `role`, `account_status`, `verification_status`, or `email`.
- **Private ID Storage:** College IDs never live in a public bucket; previews are served through expiring signed URLs (`15 min`) and PDF-safe viewers, with `Content-Security-Policy: sandbox` on local SVG previews.
- **API Protections:** Explicit RBAC & verification decorators, per-IP sliding-window rate limiting on public auth/application routes, strict path-traversal checks (`is_relative_to`), security response headers (`nosniff`, `SAMEORIGIN`, `strict-origin-when-cross-origin`), wildcard-safe email lookups, and unauthenticated application anti-spoofing.
- **Team Safeguards:** Last-active-admin deletion/demotion protection and immutable `audit_logs` for every role or partner status change.
- **Repo Hygiene:** `.gitignore` blocks `.env*`, virtualenvs, `node_modules`, build output, SQLite databases, and local uploaded ID files.

---

## 🧠 How Matching Works

The cohort engine (`backend/matching.py`) pairs verified, onboarded students into **4–6 person cross-college tables** using an explainable 0–100 score:

- **Shared interests** (up to 30 pts)
- **Cross-college diversity** (up to 20 pts, plus group-level campus-spread bonus)
- **Conversation style** (12 pts — deep talks / banter & memes / quiet co-working)
- **Social scale proximity** (up to 10 pts)
- **Energy timing** (8 pts — morning coffee / evening chai)
- **Cafe vibe, drink & budget alignment** (up to 12 pts)
- **Common languages** (up to 6 pts)
- **Comfort mix & safety** (up to 2 pts mixed-cohort bonus; hard exclusion for incompatible `same_gender` preferences or any active `user_blocks` pair)

Each generated group receives a cohort code (e.g. `OC-PNQ-2026-01`), matched cafe suggestion, upcoming slot, icebreaker prompt, and human-readable match explanation.

---

## 🗺 Roadmap

- [ ] Email notifications (ID approved/rejected, new cohort match, RSVP confirmation)
- [ ] Self-service account deletion & automatic ID purge post-verification
- [ ] Cursor pagination & server-side SQL/PostgREST joins for large student pools
- [ ] Error monitoring & privacy-first analytics (e.g. Sentry / Plausible)
