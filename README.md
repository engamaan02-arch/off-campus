# OffCampus — Cross-College Student Matching & Cafe Meetups

OffCampus connects verified students from different colleges (seeded with Pune campuses) into small-batch **4–6 person cafe cohorts** based on shared interests, social rhythm, cafe vibe, and cross-college diversity.

## Project Structure

- `frontend/` — React + Vite app styled with a **Warm Editorial Cafe** design system, role-based routes (`/onboarding`, `/student`, `/organizer`, `/admin`, `/partner`, `/privacy`, `/terms`, `/safety`), QR check-in passes, `VITE_API_URL` client, and `vercel.json` SPA rewrite.
- `backend/` — Flask + Gunicorn API (`app.py`, `db.py`, `matching.py`, `test_smoke.py`, `requirements.txt`, `render.yaml`) with token & RBAC checks, rate limiting, security headers, signed-URL ID previews (images & PDFs), explainable cohort matching, group chat endpoints, and env-based CORS.
- `supabase/schema.sql` — Postgres schema, indexes, auto-profile trigger (with `admin_invites` & `cafe_applications` linking), privilege-escalation guard trigger, RLS policies, and private `college-ids` storage bucket instructions.

> **Instant Local Demo Mode:** When `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are left blank, the Flask backend automatically runs on a seeded SQLite database (`backend/offcampus_local.db`) with sample Pune students, cafe slots, pending ID cards (signed preview URLs), an active match group with messages, and one-click preview role buttons on `/auth`.

---

## 1. Local Development

### Backend
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # optional — leave Supabase blank for local demo mode
python app.py          # runs on http://localhost:5001
```

### Frontend
```bash
cd frontend
npm install
npm run dev            # runs on http://localhost:5173 (proxies /api -> 127.0.0.1:5001)
```

Demo accounts (password `offcampus123` in local demo mode):
- **Verified Student:** `ananya@coep.edu`
- **Pending Student:** `isha@vit.edu`
- **Event Manager:** `manager@offcampus.cafe`
- **Admin:** `admin@offcampus.cafe`

---

## 2. Supabase Setup (Database + Auth + Private `college-ids` Bucket)

1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**, paste the contents of `supabase/schema.sql`, and click **Run**.
3. Open **Storage → New bucket**:
   - Name: `college-ids`
   - **Public bucket:** **OFF** (private)
   - Uncomment and run the `storage.objects` policies at the bottom of `supabase/schema.sql` so authenticated users can upload only inside their own `<auth.uid()>/` path.
4. *(Optional live chat)* Run:
   ```sql
   alter publication supabase_realtime add table public.group_messages;
   ```
   (The frontend automatically falls back to 4-second polling if Realtime isn't configured.)
5. Copy **Project URL**, **anon public key**, and **service_role secret key** from **Settings → API**.
6. Promote your first admin / event manager in SQL Editor:
   ```sql
   update public.profiles set role = 'admin', verification_status = 'approved' where email = 'you@domain.com';
   update public.profiles set role = 'event_manager' where email = 'host@domain.com';
   ```

---

## 3. Deploy Backend on Render

1. Push this repo to GitHub.
2. In Render, click **New → Blueprint** and select `backend/render.yaml` (or **New → Web Service** with Root Directory `backend`, Build `pip install -r requirements.txt`, Start `gunicorn app:app --bind 0.0.0.0:$PORT --workers 2 --threads 4 --timeout 60`).
3. Set environment variables:
   - `SUPABASE_URL` — your Supabase project URL
   - `SUPABASE_SERVICE_ROLE_KEY` — service_role key (server-side only!)
   - `SUPABASE_ANON_KEY` — anon public key
   - `SUPABASE_ID_BUCKET` — `college-ids`
   - `FRONTEND_ORIGINS` — `https://your-app.vercel.app` (comma-separated if multiple)
   - `DEMO_MODE` — `false`
4. Verify health at `https://<your-render-service>.onrender.com/api/health`.

---

## 4. Deploy Frontend on Vercel

1. In Vercel, import the same repo and set **Root Directory** to `frontend`.
2. Framework Preset: **Vite** (`npm run build`, output `dist`). `frontend/vercel.json` handles SPA route rewrites automatically.
3. Add environment variables:
   - `VITE_API_URL` — `https://<your-render-service>.onrender.com`
   - `VITE_SUPABASE_URL` — your Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` — your Supabase anon key
   - `VITE_DEMO_MODE` — `false`
4. Deploy, then add your final Vercel URL to `FRONTEND_ORIGINS` on Render and to **Supabase → Authentication → URL Configuration**.

---

## 5. Run Smoke Tests

```bash
backend/.venv/bin/python backend/test_smoke.py
```
