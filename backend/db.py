"""Database & Storage adapter supporting Supabase (production) and SQLite (local demo)."""

from __future__ import annotations

import base64
import hashlib
import hmac
import html
import json
import logging
import os
import secrets
import sqlite3
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

import jwt
import requests

BASE_DIR = Path(__file__).resolve().parent
LOCAL_DB_PATH = BASE_DIR / "offcampus_local.db"
LOCAL_UPLOAD_DIR = BASE_DIR / "local_uploads"

SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY", "")
SUPABASE_ID_BUCKET = os.getenv("SUPABASE_ID_BUCKET", "college-ids")
USE_SUPABASE = bool(SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY)
_raw_secret = os.getenv("APP_SECRET_KEY", "").strip()
if _raw_secret:
    APP_SECRET_KEY = _raw_secret
elif USE_SUPABASE:
    APP_SECRET_KEY = secrets.token_hex(32)
    logging.warning("APP_SECRET_KEY is not set; using an ephemeral random key for local signing.")
else:
    APP_SECRET_KEY = "offcampus-dev-secret-local-only"


def utcnow_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def hash_password(password: str, salt: Optional[str] = None) -> str:
    s = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), s.encode("utf-8"), 120_000).hex()
    return f"{s}${digest}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt, _ = stored.split("$", 1)
    except ValueError:
        return False
    return hmac.compare_digest(hash_password(password, salt), stored)


def issue_local_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "iss": "offcampus-local",
        "iat": int(time.time()),
        "exp": int(time.time()) + 60 * 60 * 24 * 7,
    }
    return jwt.encode(payload, APP_SECRET_KEY, algorithm="HS256")


def decode_local_token(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, APP_SECRET_KEY, algorithms=["HS256"], issuer="offcampus-local")
    except Exception:
        return None


def sign_local_file_token(storage_path: str, expires_in: int = 900) -> str:
    exp = int(time.time()) + expires_in
    payload = {"path": storage_path, "exp": exp}
    return jwt.encode(payload, APP_SECRET_KEY, algorithm="HS256")


def verify_local_file_token(token: str) -> Optional[str]:
    try:
        data = jwt.decode(token, APP_SECRET_KEY, algorithms=["HS256"])
        return str(data.get("path"))
    except Exception:
        return None


def _sample_id_svg(full_name: str, college: str, branch: str, year: str, code: str) -> bytes:
    full_name = html.escape(str(full_name))
    college = html.escape(str(college))
    branch = html.escape(str(branch))
    year = html.escape(str(year))
    code = html.escape(str(code))
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="680" height="420" viewBox="0 0 680 420">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFDF9"/>
      <stop offset="100%" stop-color="#EDE3D4"/>
    </linearGradient>
  </defs>
  <rect width="680" height="420" rx="22" fill="url(#bg)" stroke="#3D2B22" stroke-width="3"/>
  <rect x="0" y="0" width="680" height="86" rx="20" fill="#2B1E17"/>
  <rect x="0" y="64" width="680" height="22" fill="#2B1E17"/>
  <text x="36" y="42" font-family="Georgia, serif" font-size="24" font-weight="700" fill="#F6F1E9">{college}</text>
  <text x="36" y="68" font-family="sans-serif" font-size="12" letter-spacing="2" fill="#D4C2AF">STUDENT IDENTITY CARD · ACADEMIC YEAR 2026-27</text>
  <rect x="38" y="122" width="150" height="186" rx="14" fill="#DFD2C0" stroke="#B85D3B" stroke-width="2"/>
  <circle cx="113" cy="188" r="34" fill="#6B5546"/>
  <path d="M62 288 C62 246 164 246 164 288" fill="#6B5546"/>
  <text x="220" y="156" font-family="sans-serif" font-size="12" letter-spacing="1.8" fill="#6B6057">STUDENT NAME</text>
  <text x="220" y="190" font-family="Georgia, serif" font-size="30" font-weight="700" fill="#1F1A17">{full_name}</text>
  <text x="220" y="236" font-family="sans-serif" font-size="12" letter-spacing="1.8" fill="#6B6057">PROGRAM &amp; BRANCH</text>
  <text x="220" y="264" font-family="sans-serif" font-size="20" font-weight="600" fill="#2B1E17">{branch}</text>
  <text x="220" y="308" font-family="sans-serif" font-size="12" letter-spacing="1.8" fill="#6B6057">CLASS OF</text>
  <text x="220" y="334" font-family="sans-serif" font-size="20" font-weight="600" fill="#2B1E17">{year}</text>
  <text x="410" y="308" font-family="sans-serif" font-size="12" letter-spacing="1.8" fill="#6B6057">ROLL / ID NUMBER</text>
  <text x="410" y="334" font-family="monospace" font-size="20" font-weight="700" fill="#B85D3B">{code}</text>
  <rect x="38" y="352" width="604" height="2" fill="#D5C7B6"/>
  <text x="38" y="384" font-family="sans-serif" font-size="12" fill="#6B6057">Sample Verification Preview · Private Storage Object</text>
  <text x="534" y="384" font-family="monospace" font-size="12" fill="#4F6F52">VERIFIED FORMAT</text>
</svg>"""
    return svg.encode("utf-8")


class SupabaseClient:
    """Thin PostgREST + Storage + Auth client using Supabase service role key."""

    def __init__(self, url: str, service_key: str, anon_key: str, bucket: str):
        self.url = url
        self.service_key = service_key
        self.anon_key = anon_key or service_key
        self.bucket = bucket

    def _headers(self, prefer: Optional[str] = None, content_type: str = "application/json") -> dict:
        h = {
            "apikey": self.service_key,
            "Authorization": f"Bearer {self.service_key}",
            "Content-Type": content_type,
        }
        if prefer:
            h["Prefer"] = prefer
        return h

    def verify_user_token(self, access_token: str) -> Optional[dict]:
        resp = requests.get(
            f"{self.url}/auth/v1/user",
            headers={"apikey": self.anon_key, "Authorization": f"Bearer {access_token}"},
            timeout=10,
        )
        if resp.status_code != 200:
            return None
        return resp.json()

    def rest_select(self, table: str, params: dict) -> List[dict]:
        resp = requests.get(
            f"{self.url}/rest/v1/{table}",
            headers=self._headers(),
            params=params,
            timeout=15,
        )
        resp.raise_for_status()
        return resp.json()

    def rest_insert(self, table: str, payload: Any) -> List[dict]:
        resp = requests.post(
            f"{self.url}/rest/v1/{table}",
            headers=self._headers(prefer="return=representation"),
            json=payload,
            timeout=15,
        )
        resp.raise_for_status()
        return resp.json()

    def rest_update(self, table: str, params: dict, payload: dict) -> List[dict]:
        resp = requests.patch(
            f"{self.url}/rest/v1/{table}",
            headers=self._headers(prefer="return=representation"),
            params=params,
            json=payload,
            timeout=15,
        )
        resp.raise_for_status()
        return resp.json()

    def rest_delete(self, table: str, params: dict) -> None:
        resp = requests.delete(
            f"{self.url}/rest/v1/{table}",
            headers=self._headers(),
            params=params,
            timeout=15,
        )
        resp.raise_for_status()

    def upload_storage(self, storage_path: str, file_bytes: bytes, mime_type: str) -> str:
        resp = requests.post(
            f"{self.url}/storage/v1/object/{self.bucket}/{storage_path}",
            headers={
                "apikey": self.service_key,
                "Authorization": f"Bearer {self.service_key}",
                "Content-Type": mime_type,
                "x-upsert": "true",
            },
            data=file_bytes,
            timeout=25,
        )
        resp.raise_for_status()
        return storage_path

    def create_signed_url(self, storage_path: str, expires_in: int = 900) -> str:
        resp = requests.post(
            f"{self.url}/storage/v1/object/sign/{self.bucket}/{storage_path}",
            headers=self._headers(),
            json={"expiresIn": expires_in},
            timeout=15,
        )
        resp.raise_for_status()
        data = resp.json()
        signed = data.get("signedURL") or data.get("signedUrl") or ""
        if signed.startswith("http"):
            return signed
        return f"{self.url}/storage/v1{signed}"


class OffCampusStore:
    """Unified repository interface over Supabase or local SQLite demo database."""

    def __init__(self) -> None:
        self.use_supabase = USE_SUPABASE
        self.supa = (
            SupabaseClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY, SUPABASE_ID_BUCKET)
            if self.use_supabase
            else None
        )
        if not self.use_supabase:
            LOCAL_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
            self._init_sqlite()

    # ------------------------------------------------------------------
    # SQLite local setup & rich Pune demo seed
    # ------------------------------------------------------------------
    def _conn(self) -> sqlite3.Connection:
        conn = sqlite3.connect(LOCAL_DB_PATH)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        return conn

    def _init_sqlite(self) -> None:
        with self._conn() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS profiles (
                  id TEXT PRIMARY KEY,
                  email TEXT NOT NULL UNIQUE,
                  password_hash TEXT NOT NULL DEFAULT '',
                  role TEXT NOT NULL DEFAULT 'student',
                  account_status TEXT NOT NULL DEFAULT 'active',
                  full_name TEXT NOT NULL DEFAULT '',
                  display_name TEXT NOT NULL DEFAULT '',
                  college_name TEXT NOT NULL DEFAULT '',
                  branch_degree TEXT NOT NULL DEFAULT '',
                  graduation_year INTEGER,
                  city_area TEXT NOT NULL DEFAULT 'Pune',
                  gender TEXT,
                  preferred_match_mix TEXT NOT NULL DEFAULT 'open_to_all',
                  languages TEXT NOT NULL DEFAULT '["English"]',
                  social_scale INTEGER NOT NULL DEFAULT 3,
                  conversation_style TEXT NOT NULL DEFAULT 'deep_talks',
                  energy_timing TEXT NOT NULL DEFAULT 'evening_chai',
                  interests TEXT NOT NULL DEFAULT '[]',
                  drink_preference TEXT NOT NULL DEFAULT 'coffee',
                  budget_band TEXT NOT NULL DEFAULT '300-500',
                  cafe_vibe TEXT NOT NULL DEFAULT 'quiet_corner',
                  preferred_group_size INTEGER NOT NULL DEFAULT 4,
                  cross_college_diversity INTEGER NOT NULL DEFAULT 1,
                  onboarding_completed INTEGER NOT NULL DEFAULT 0,
                  verification_status TEXT NOT NULL DEFAULT 'unverified',
                  verification_rejection_reason TEXT,
                  bio TEXT NOT NULL DEFAULT '',
                  created_at TEXT NOT NULL,
                  updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS id_verifications (
                  id TEXT PRIMARY KEY,
                  user_id TEXT NOT NULL,
                  storage_path TEXT NOT NULL,
                  status TEXT NOT NULL DEFAULT 'pending',
                  college_name_snapshot TEXT NOT NULL DEFAULT '',
                  reviewed_by TEXT,
                  rejection_reason TEXT,
                  submitted_at TEXT NOT NULL,
                  reviewed_at TEXT
                );

                CREATE TABLE IF NOT EXISTS events (
                  id TEXT PRIMARY KEY,
                  title TEXT NOT NULL,
                  description TEXT NOT NULL DEFAULT '',
                  cafe_name TEXT NOT NULL,
                  cafe_address TEXT NOT NULL DEFAULT '',
                  city_area TEXT NOT NULL DEFAULT 'Pune',
                  event_date TEXT NOT NULL,
                  duration_minutes INTEGER NOT NULL DEFAULT 90 CHECK (duration_minutes > 0),
                  capacity INTEGER NOT NULL DEFAULT 24 CHECK (capacity > 0),
                  budget_band TEXT NOT NULL DEFAULT '300-500',
                  vibe_tag TEXT NOT NULL DEFAULT 'quiet_corner',
                  status TEXT NOT NULL DEFAULT 'open',
                  created_by TEXT,
                  created_at TEXT NOT NULL,
                  updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS registrations (
                  id TEXT PRIMARY KEY,
                  event_id TEXT NOT NULL,
                  user_id TEXT NOT NULL,
                  rsvp_status TEXT NOT NULL DEFAULT 'confirmed',
                  checkin_code TEXT,
                  checked_in INTEGER NOT NULL DEFAULT 0,
                  checked_in_at TEXT,
                  created_at TEXT NOT NULL,
                  UNIQUE(event_id, user_id)
                );

                CREATE TABLE IF NOT EXISTS match_groups (
                  id TEXT PRIMARY KEY,
                  cohort_code TEXT NOT NULL UNIQUE,
                  name TEXT NOT NULL,
                  city_area TEXT NOT NULL DEFAULT 'Pune',
                  cafe_suggestion TEXT NOT NULL DEFAULT '',
                  meetup_slot TEXT NOT NULL DEFAULT '',
                  icebreaker_prompt TEXT NOT NULL DEFAULT '',
                  compatibility_score REAL NOT NULL DEFAULT 0,
                  match_reason TEXT NOT NULL DEFAULT '',
                  status TEXT NOT NULL DEFAULT 'active',
                  created_by TEXT,
                  created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS match_group_members (
                  id TEXT PRIMARY KEY,
                  group_id TEXT NOT NULL,
                  user_id TEXT NOT NULL,
                  poll_response TEXT NOT NULL DEFAULT 'pending',
                  member_reason TEXT NOT NULL DEFAULT '',
                  left_at TEXT,
                  joined_at TEXT NOT NULL,
                  UNIQUE(group_id, user_id)
                );

                CREATE TABLE IF NOT EXISTS group_messages (
                  id TEXT PRIMARY KEY,
                  group_id TEXT NOT NULL,
                  sender_id TEXT,
                  body TEXT NOT NULL,
                  message_type TEXT NOT NULL DEFAULT 'text',
                  created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS moderation_reports (
                  id TEXT PRIMARY KEY,
                  reporter_id TEXT,
                  reported_user_id TEXT,
                  group_id TEXT,
                  category TEXT NOT NULL,
                  reason TEXT NOT NULL,
                  action_type TEXT NOT NULL DEFAULT 'report',
                  status TEXT NOT NULL DEFAULT 'open',
                  admin_notes TEXT,
                  resolved_by TEXT,
                  created_at TEXT NOT NULL,
                  resolved_at TEXT
                );

                CREATE TABLE IF NOT EXISTS user_blocks (
                  id TEXT PRIMARY KEY,
                  blocker_id TEXT NOT NULL,
                  blocked_id TEXT NOT NULL,
                  created_at TEXT NOT NULL,
                  UNIQUE(blocker_id, blocked_id)
                );

                CREATE TABLE IF NOT EXISTS cafe_applications (
                  id TEXT PRIMARY KEY,
                  user_id TEXT,
                  cafe_name TEXT NOT NULL,
                  area_address TEXT NOT NULL,
                  city TEXT NOT NULL DEFAULT 'Pune',
                  contact_name TEXT NOT NULL,
                  contact_email TEXT NOT NULL,
                  contact_phone TEXT NOT NULL DEFAULT '',
                  notes TEXT NOT NULL DEFAULT '',
                  source TEXT NOT NULL DEFAULT 'self_apply',
                  status TEXT NOT NULL DEFAULT 'pending',
                  review_notes TEXT,
                  reviewed_by TEXT,
                  created_at TEXT NOT NULL,
                  reviewed_at TEXT
                );

                CREATE TABLE IF NOT EXISTS admin_invites (
                  id TEXT PRIMARY KEY,
                  email TEXT NOT NULL UNIQUE,
                  intended_role TEXT NOT NULL DEFAULT 'admin',
                  invited_by TEXT,
                  status TEXT NOT NULL DEFAULT 'pending',
                  notes TEXT NOT NULL DEFAULT '',
                  created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS audit_logs (
                  id TEXT PRIMARY KEY,
                  actor_id TEXT,
                  actor_email TEXT NOT NULL DEFAULT '',
                  target_id TEXT,
                  target_email TEXT NOT NULL DEFAULT '',
                  action TEXT NOT NULL,
                  details TEXT NOT NULL DEFAULT '{}',
                  created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS communities (
                  id TEXT PRIMARY KEY,
                  name TEXT NOT NULL,
                  category TEXT NOT NULL DEFAULT 'Culture & Arts',
                  description TEXT NOT NULL DEFAULT '',
                  cadence TEXT NOT NULL DEFAULT '',
                  tags TEXT NOT NULL DEFAULT '[]',
                  created_by TEXT,
                  created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS community_members (
                  id TEXT PRIMARY KEY,
                  community_id TEXT NOT NULL,
                  user_id TEXT NOT NULL,
                  joined_at TEXT NOT NULL,
                  UNIQUE(community_id, user_id)
                );
                """
            )
            # Lightweight migrations for existing local SQLite DBs
            p_cols = {r[1] for r in conn.execute("PRAGMA table_info(profiles)").fetchall()}
            if "account_status" not in p_cols:
                conn.execute("ALTER TABLE profiles ADD COLUMN account_status TEXT NOT NULL DEFAULT 'active'")
            r_cols = {r[1] for r in conn.execute("PRAGMA table_info(registrations)").fetchall()}
            if "checkin_code" not in r_cols:
                conn.execute("ALTER TABLE registrations ADD COLUMN checkin_code TEXT")
            missing_codes = conn.execute("SELECT id FROM registrations WHERE checkin_code IS NULL OR checkin_code = ''").fetchall()
            for row in missing_codes:
                code = f"OC-{secrets.token_hex(2).upper()}{secrets.randbelow(90)+10}"
                conn.execute("UPDATE registrations SET checkin_code = ? WHERE id = ?", (code, row[0]))

            existing = conn.execute("SELECT COUNT(*) FROM profiles").fetchone()[0]
            if existing == 0:
                self._seed_sqlite(conn)
            else:
                self._ensure_partner_seed(conn)

    def _seed_sqlite(self, conn: sqlite3.Connection) -> None:
        now = utcnow_iso()
        demo_pw = hash_password("offcampus123")

        users = [
            ("u-admin", "admin@offcampus.cafe", "admin", "Meera Deshmukh", "Meera", "OffCampus HQ", "Operations", 2024, "Pune", "woman", "open_to_all", ["English", "Marathi", "Hindi"], 4, "deep_talks", "morning_coffee", ["coffee", "design", "books"], "coffee", "300-500", "quiet_corner", 4, 1, 1, "approved", "Co-founder & Community Lead keeping Pune tables warm and safe."),
            ("u-manager", "manager@offcampus.cafe", "event_manager", "Kabir Joshi", "Kabir", "Fergusson Alumni", "Hospitality & Events", 2025, "Pune", "man", "open_to_all", ["English", "Hindi", "Marathi"], 5, "banter_memes", "evening_chai", ["music/indie", "photography", "cinema"], "cold_brew", "300-500", "lively_cafe", 6, 1, 1, "approved", "Curates weekly cafe tables across KP, FC Road, and Baner."),
            ("u-ananya", "ananya@coep.edu", "student", "Ananya Kulkarni", "Ananya", "COEP Technological University", "B.Tech Computer Engineering", 2027, "Pune · Shivajinagar", "woman", "open_to_all", ["English", "Marathi", "Hindi"], 3, "deep_talks", "evening_chai", ["coding/AI", "design", "music/indie", "books"], "matcha", "300-500", "quiet_corner", 4, 1, 1, "approved", "Building tiny AI tools by night, hunting quiet matcha corners by weekend."),
            ("u-rohan", "rohan@pict.edu", "student", "Rohan Nair", "Rohan", "PICT Pune", "B.E. Electronics & Telecom", 2026, "Pune · Dhankawadi", "man", "mixed_cohort", ["English", "Hindi", "Malayalam"], 4, "deep_talks", "evening_chai", ["coding/AI", "startups", "chess", "cricket"], "coffee", "300-500", "quiet_corner", 4, 1, 1, "approved", "Product tinkerer, mediocre blitz chess player, strong filter coffee advocate."),
            ("u-tara", "tara@siu.edu", "student", "Tara Menon", "Tara", "Symbiosis Institute of Design", "B.Des Communication Design", 2027, "Pune · Viman Nagar", "woman", "open_to_all", ["English", "Hindi"], 3, "deep_talks", "morning_coffee", ["design", "cinema", "photography", "music/indie"], "cold_brew", "300-500", "quiet_corner", 4, 1, 1, "approved", "Editorial zines, analog film rolls, and overly specific cafe lighting opinions."),
            ("u-dev", "dev@mitwpu.edu", "student", "Devraj Patil", "Dev", "MIT-WPU", "B.Tech Data Science", 2026, "Pune · Kothrud", "man", "open_to_all", ["English", "Marathi", "Hindi"], 4, "banter_memes", "evening_chai", ["startups", "fitness", "cricket", "gaming"], "tea", "150-300", "lively_cafe", 6, 1, 1, "approved", "Half-marathon runner trying to convince Pune engineers to touch grass."),
            ("u-isha", "isha@vit.edu", "student", "Isha Verma", "Isha", "VIT Pune", "B.Tech AI & Data Science", 2027, "Pune · Bibwewadi", "woman", "open_to_all", ["English", "Hindi"], 2, "quiet_coworking", "morning_coffee", ["coding/AI", "books", "chess", "design"], "matcha", "300-500", "quiet_corner", 4, 1, 1, "pending", "Looking for weekend study tables and calm conversations outside campus."),
            ("u-aarav", "aarav@fc.edu", "student", "Aarav Gokhale", "Aarav", "Fergusson College", "B.Sc Economics", 2026, "Pune · Deccan", "man", "open_to_all", ["English", "Marathi"], 4, "deep_talks", "evening_chai", ["books", "cinema", "startups", "music/indie"], "tea", "150-300", "lively_cafe", 6, 1, 1, "pending", "Film club nerd and policy reader looking to meet builders from tech campuses."),
            ("u-zoya", "zoya@cummins.edu", "student", "Zoya Siddiqui", "Zoya", "Cummins College of Engineering", "B.Tech IT", 2027, "Pune · Karve Nagar", "woman", "mixed_cohort", ["English", "Hindi"], 3, "deep_talks", "evening_chai", ["coding/AI", "photography", "fitness", "books"], "cold_brew", "300-500", "quiet_corner", 4, 1, 1, "approved", "Always carrying a paperback and a disposable camera."),
            ("u-neil", "neil@bmcc.edu", "student", "Neil Bhosale", "Neil", "BMCC Pune", "BBA Entrepreneurship", 2026, "Pune · Shivajinagar", "man", "open_to_all", ["English", "Marathi", "Hindi"], 5, "banter_memes", "morning_coffee", ["startups", "cricket", "gaming", "coffee"], "coffee", "300-500", "lively_cafe", 4, 1, 1, "approved", "D2C side-hustler who never misses an Arsenal or India match."),
        ]

        for u in users:
            conn.execute(
                """INSERT INTO profiles (
                    id, email, password_hash, role, full_name, display_name, college_name, branch_degree,
                    graduation_year, city_area, gender, preferred_match_mix, languages, social_scale,
                    conversation_style, energy_timing, interests, drink_preference, budget_band, cafe_vibe,
                    preferred_group_size, cross_college_diversity, onboarding_completed, verification_status,
                    bio, created_at, updated_at
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    u[0], u[1], demo_pw, u[2], u[3], u[4], u[5], u[6], u[7], u[8], u[9], u[10],
                    json.dumps(u[11]), u[12], u[13], u[14], json.dumps(u[15]), u[16], u[17], u[18],
                    u[19], u[20], u[21], u[22], u[23], now, now,
                ),
            )

        # Sample college ID images for pending & approved queue
        id_samples = [
            ("iv-isha", "u-isha", "pending", "Isha Verma", "VIT Pune", "B.Tech AI & Data Science", "2027", "VIT-23-AI041"),
            ("iv-aarav", "u-aarav", "pending", "Aarav Gokhale", "Fergusson College", "B.Sc Economics", "2026", "FC-23-EC118"),
            ("iv-ananya", "u-ananya", "approved", "Ananya Kulkarni", "COEP Technological University", "B.Tech Computer Engineering", "2027", "COEP-23-CS084"),
        ]
        for iv_id, uid, status, name, college, branch, year, code in id_samples:
            rel_path = f"{uid}/{iv_id}.svg"
            full_path = LOCAL_UPLOAD_DIR / rel_path
            full_path.parent.mkdir(parents=True, exist_ok=True)
            full_path.write_bytes(_sample_id_svg(name, college, branch, year, code))
            conn.execute(
                """INSERT INTO id_verifications (
                    id, user_id, storage_path, status, college_name_snapshot, reviewed_by, submitted_at, reviewed_at
                ) VALUES (?,?,?,?,?,?,?,?)""",
                (iv_id, uid, rel_path, status, college, "u-admin" if status == "approved" else None, now, now if status == "approved" else None),
            )

        # Sample Pune cafe events
        base_dt = datetime.now(timezone.utc)
        events = [
            ("ev-1", "Sunday Morning Pour-Over & Builders Table", "Bring a laptop, a half-baked idea, or just curiosity. Four colleges per table with warm conversation cards.", "Blue Tokai Coffee Roasters", "Lane 6, Koregaon Park, Pune", "Pune", (base_dt + timedelta(days=2)).isoformat(), 120, 20, "300-500", "quiet_corner", "open"),
            ("ev-2", "Indie Cinema, Books & Masala Chai", "Swap one film recommendation and one paperback over bottomless kulhad chai. No small-talk scripts.", "Pagdandi Books Chai Cafe", "Shop 6, Regent Plaza, Baner, Pune", "Pune", (base_dt + timedelta(days=4)).isoformat(), 90, 16, "150-300", "lively_cafe", "open"),
            ("ev-3", "Design × Code Courtyard Jam", "Cross-college hangout pairing SID/MIT designers with COEP/PICT engineers for portfolio feedback and cold brew.", "Subko Courtyard Room", "Kalyani Nagar, Pune", "Pune", (base_dt + timedelta(days=6)).isoformat(), 120, 18, "300-500", "quiet_corner", "open"),
            ("ev-4", "Golden Hour Photo Walk & Espresso", "Start at Prabhat Road lanes, shoot 30 frames on phone or film, end with iced lattes and critiques.", "Aeka Coffee House", "Prabhat Road, Deccan, Pune", "Pune", (base_dt + timedelta(days=8)).isoformat(), 150, 14, "300-500", "lively_cafe", "open"),
        ]
        for ev in events:
            conn.execute(
                """INSERT INTO events (
                    id, title, description, cafe_name, cafe_address, city_area, event_date,
                    duration_minutes, capacity, budget_band, vibe_tag, status, created_by, created_at, updated_at
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (*ev, "u-manager", now, now),
            )

        # Sample RSVPs
        regs = [
            ("reg-1", "ev-1", "u-ananya", "confirmed", 1),
            ("reg-2", "ev-1", "u-rohan", "confirmed", 0),
            ("reg-3", "ev-1", "u-tara", "confirmed", 0),
            ("reg-4", "ev-2", "u-dev", "confirmed", 0),
            ("reg-5", "ev-3", "u-ananya", "confirmed", 0),
        ]
        for r in regs:
            conn.execute(
                """INSERT INTO registrations (id, event_id, user_id, rsvp_status, checked_in, checked_in_at, created_at)
                   VALUES (?,?,?,?,?,?,?)""",
                (r[0], r[1], r[2], r[3], r[4], now if r[4] else None, now),
            )

        # Seeded active cross-college Match Group
        conn.execute(
            """INSERT INTO match_groups (
                id, cohort_code, name, city_area, cafe_suggestion, meetup_slot, icebreaker_prompt,
                compatibility_score, match_reason, status, created_by, created_at
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
            (
                "grp-1",
                "OC-PNQ-2026-01",
                "Koregaon Park Courtyard",
                "Pune",
                "Blue Tokai Coffee Roasters, Lane 6, Koregaon Park",
                f"{(base_dt + timedelta(days=2)).strftime('%a, %d %b')} · 5:30 PM",
                "What's one tiny thing you built, watched, or read this week that stayed with you?",
                91.5,
                "4 colleges represented · shared love for coding/AI & design · evening chai · deep talks in a quiet corner",
                "active",
                "u-admin",
                now,
            ),
        )

        members = [
            ("gm-1", "grp-1", "u-ananya", "going", "Connects you across 3 other campuses · shared interest in coding/AI & design"),
            ("gm-2", "grp-1", "u-rohan", "going", "Connects you across 3 other campuses · shared interest in coding/AI & deep talks"),
            ("gm-3", "grp-1", "u-tara", "maybe", "Connects you across 3 other campuses · shared interest in design & music/indie"),
            ("gm-4", "grp-1", "u-zoya", "going", "Connects you across 3 other campuses · shared interest in coding/AI & books"),
        ]
        for m in members:
            conn.execute(
                """INSERT INTO match_group_members (id, group_id, user_id, poll_response, member_reason, joined_at)
                   VALUES (?,?,?,?,?,?)""",
                (*m, now),
            )

        msgs = [
            ("msg-1", "grp-1", None, "Welcome to OC-PNQ-2026-01! Four Pune campuses, one calm table. Vote in the poll above when you're ready.", "system", (base_dt - timedelta(hours=3)).isoformat()),
            ("msg-2", "grp-1", None, "Icebreaker: What's one tiny thing you built, watched, or read this week that stayed with you?", "icebreaker", (base_dt - timedelta(hours=2, minutes=50)).isoformat()),
            ("msg-3", "grp-1", "u-rohan", "Hey everyone! Finally read Tomorrow, and Tomorrow, and Tomorrow — way more emotional than I expected. Also excited to try Blue Tokai's new cold brew.", "text", (base_dt - timedelta(hours=2, minutes=10)).isoformat()),
            ("msg-4", "grp-1", "u-ananya", "Count me in for Saturday 5:30! I've been obsessed with small editorial web apps lately — Tara would love to hear your font picks.", "text", (base_dt - timedelta(hours=1, minutes=20)).isoformat()),
            ("msg-5", "grp-1", "u-tara", "OMG yes! Bringing my sketchbook + a zine I picked up at FC Road. Might be 10 mins late from Viman Nagar traffic!", "text", (base_dt - timedelta(minutes=32)).isoformat()),
        ]
        for ms in msgs:
            conn.execute(
                """INSERT INTO group_messages (id, group_id, sender_id, body, message_type, created_at)
                   VALUES (?,?,?,?,?,?)""",
                ms,
            )

        # Sample moderation report
        conn.execute(
            """INSERT INTO moderation_reports (
                id, reporter_id, reported_user_id, group_id, category, reason, action_type, status, created_at
            ) VALUES (?,?,?,?,?,?,?,?,?)""",
            (
                "rep-1",
                "u-dev",
                "u-neil",
                None,
                "no_show",
                "RSVP'd for last week's FC Road table twice without cancelling beforehand.",
                "report",
                "open",
                (base_dt - timedelta(hours=6)).isoformat(),
            ),
        )
        self._ensure_partner_seed(conn)
        conn.commit()

    def _ensure_partner_seed(self, conn: sqlite3.Connection) -> None:
        now = utcnow_iso()
        if conn.execute("SELECT COUNT(*) FROM cafe_applications").fetchone()[0] == 0:
            conn.execute(
                """INSERT INTO cafe_applications (
                    id, user_id, cafe_name, area_address, city, contact_name, contact_email,
                    contact_phone, notes, source, status, review_notes, reviewed_by, created_at, reviewed_at
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    "ca-approved-1", "u-manager", "Blue Tokai Coffee Roasters", "Lane 6, Koregaon Park", "Pune",
                    "Kabir Joshi", "manager@offcampus.cafe", "+91 98230 11223",
                    "Hosting weekend morning pour-over & builders tables.", "admin_provisioned", "approved",
                    "Onboarded via Pune campus outreach.", "u-admin", now, now,
                ),
            )
            conn.execute(
                """INSERT INTO cafe_applications (
                    id, user_id, cafe_name, area_address, city, contact_name, contact_email,
                    contact_phone, notes, source, status, created_at
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    "ca-pending-1", None, "Aeka Coffee House", "Prabhat Road, Deccan", "Pune",
                    "Riya Patwardhan", "riya@aekacoffee.in", "+91 97650 44120",
                    "Quiet outdoor courtyard for 16 students; happy to offer 15% student espresso menu.",
                    "self_apply", "pending", now,
                ),
            )
        if conn.execute("SELECT COUNT(*) FROM audit_logs").fetchone()[0] == 0:
            conn.execute(
                """INSERT INTO audit_logs (id, actor_id, actor_email, target_id, target_email, action, details, created_at)
                   VALUES (?,?,?,?,?,?,?,?)""",
                (
                    "aud-1", "u-admin", "admin@offcampus.cafe", "u-manager", "manager@offcampus.cafe",
                    "cafe_partner_provisioned",
                    json.dumps({"cafe_name": "Blue Tokai Coffee Roasters", "role": "event_manager"}),
                    now,
                ),
            )
        # Ensure all seeded registrations have a check-in code
        rows = conn.execute("SELECT id FROM registrations WHERE checkin_code IS NULL OR checkin_code = ''").fetchall()
        for r in rows:
            code = f"OC-{secrets.token_hex(2).upper()}{secrets.randbelow(90)+10}"
            conn.execute("UPDATE registrations SET checkin_code = ? WHERE id = ?", (code, r[0]))
        conn.commit()

    def _row_to_profile(self, row: Any, include_secret: bool = False) -> Optional[dict]:
        if row is None:
            return None
        d = dict(row)
        if not include_secret:
            d.pop("password_hash", None)
        for field in ("interests", "languages"):
            if isinstance(d.get(field), str):
                try:
                    d[field] = json.loads(d[field])
                except Exception:
                    d[field] = []
        for field in ("cross_college_diversity", "onboarding_completed"):
            if field in d and isinstance(d[field], int):
                d[field] = bool(d[field])
        return d

    # ------------------------------------------------------------------
    # Auth helpers
    # ------------------------------------------------------------------
    def authenticate_token(self, token: str) -> Optional[dict]:
        if not token:
            return None
        if self.use_supabase:
            auth_user = self.supa.verify_user_token(token)
            if not auth_user:
                return None
            profile = self.get_profile(auth_user["id"])
        else:
            decoded = decode_local_token(token)
            if not decoded:
                return None
            profile = self.get_profile(decoded["sub"])
        if profile and profile.get("account_status") == "suspended":
            return None
        return profile

    def local_signup(self, email: str, password: str, full_name: str, display_name: str) -> Tuple[Optional[dict], Optional[str], Optional[str]]:
        if self.use_supabase:
            return None, None, "Use Supabase Auth client for signup in production mode."
        email = email.strip().lower()
        with self._conn() as conn:
            exists = conn.execute("SELECT id FROM profiles WHERE lower(email) = ?", (email,)).fetchone()
            if exists:
                return None, None, "An account with this email already exists."
            invite = conn.execute(
                "SELECT * FROM admin_invites WHERE lower(email) = ? AND status = 'pending'",
                (email,),
            ).fetchone()
            assigned_role = invite["intended_role"] if invite else "student"
            uid = str(uuid.uuid4())
            now = utcnow_iso()
            conn.execute(
                """INSERT INTO profiles (
                    id, email, password_hash, role, account_status, full_name, display_name, city_area,
                    languages, interests, verification_status, onboarding_completed, created_at, updated_at
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    uid, email, hash_password(password), assigned_role, "active", full_name.strip(),
                    (display_name or full_name.split(" ")[0] or email.split("@")[0]).strip(),
                    "Pune", json.dumps(["English"]), json.dumps([]),
                    "approved" if assigned_role in ("admin", "event_manager") else "unverified",
                    1 if assigned_role in ("admin", "event_manager") else 0,
                    now, now,
                ),
            )
            if invite:
                conn.execute("UPDATE admin_invites SET status = 'accepted' WHERE id = ?", (invite["id"],))
            conn.execute("UPDATE cafe_applications SET user_id = ? WHERE lower(contact_email) = ? AND user_id IS NULL", (uid, email))
            conn.commit()
        profile = self.get_profile(uid)
        token = issue_local_token(uid, email, profile["role"])
        return profile, token, None

    def local_login(self, email: str, password: str) -> Tuple[Optional[dict], Optional[str], Optional[str]]:
        if self.use_supabase:
            return None, None, "Use Supabase Auth client for login in production mode."
        email = email.strip().lower()
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM profiles WHERE lower(email) = ?", (email,)).fetchone()
        if not row:
            return None, None, "Invalid email or password."
        data = dict(row)
        if not verify_password(password, data.get("password_hash", "")):
            return None, None, "Invalid email or password."
        if data.get("account_status") == "suspended":
            return None, None, "Your account access has been suspended. Please contact an OffCampus admin."
        profile = self._row_to_profile(row)
        token = issue_local_token(profile["id"], profile["email"], profile["role"])
        return profile, token, None

    def local_demo_login(self, role: str) -> Tuple[Optional[dict], Optional[str], Optional[str]]:
        email_map = {
            "student": "ananya@coep.edu",
            "pending_student": "isha@vit.edu",
            "event_manager": "manager@offcampus.cafe",
            "admin": "admin@offcampus.cafe",
        }
        target = email_map.get(role)
        if not target:
            return None, None, "Unknown demo role."
        if self.use_supabase:
            return None, None, "Demo login is disabled when connected to Supabase."
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM profiles WHERE lower(email) = ?", (target,)).fetchone()
        if not row:
            return None, None, "Demo account missing."
        profile = self._row_to_profile(row)
        token = issue_local_token(profile["id"], profile["email"], profile["role"])
        return profile, token, None

    # ------------------------------------------------------------------
    # Profiles
    # ------------------------------------------------------------------
    def get_profile(self, user_id: str) -> Optional[dict]:
        if self.use_supabase:
            rows = self.supa.rest_select("profiles", {"id": f"eq.{user_id}", "select": "*"})
            return rows[0] if rows else None
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM profiles WHERE id = ?", (user_id,)).fetchone()
            return self._row_to_profile(row)

    def update_profile(self, user_id: str, updates: dict) -> Optional[dict]:
        allowed = {
            "full_name", "display_name", "college_name", "branch_degree", "graduation_year",
            "city_area", "gender", "preferred_match_mix", "languages", "social_scale",
            "conversation_style", "energy_timing", "interests", "drink_preference",
            "budget_band", "cafe_vibe", "preferred_group_size", "cross_college_diversity",
            "onboarding_completed", "bio",
        }
        clean = {k: v for k, v in updates.items() if k in allowed}
        if isinstance(clean.get("bio"), str):
            clean["bio"] = clean["bio"].strip()[:500]
        if isinstance(clean.get("full_name"), str):
            clean["full_name"] = clean["full_name"].strip()[:120]
        if isinstance(clean.get("display_name"), str):
            clean["display_name"] = clean["display_name"].strip()[:80]
        if isinstance(clean.get("college_name"), str):
            clean["college_name"] = clean["college_name"].strip()[:160]
        if isinstance(clean.get("drink_preference"), str):
            clean["drink_preference"] = clean["drink_preference"].strip()[:240]
        if isinstance(clean.get("budget_band"), str):
            clean["budget_band"] = clean["budget_band"].strip()[:160]
        if "preferred_group_size" in clean:
            try:
                gs = int(clean["preferred_group_size"])
                clean["preferred_group_size"] = gs if gs in (0, 4, 6) else 4
            except (TypeError, ValueError):
                clean["preferred_group_size"] = 4
        if not clean:
            return self.get_profile(user_id)
        if self.use_supabase:
            rows = self.supa.rest_update("profiles", {"id": f"eq.{user_id}"}, clean)
            return rows[0] if rows else self.get_profile(user_id)
        clean["updated_at"] = utcnow_iso()
        cols = []
        vals = []
        for k, v in clean.items():
            cols.append(f"{k} = ?")
            if k in ("interests", "languages"):
                vals.append(json.dumps(v if isinstance(v, list) else []))
            elif k in ("cross_college_diversity", "onboarding_completed"):
                vals.append(1 if v else 0)
            else:
                vals.append(v)
        vals.append(user_id)
        with self._conn() as conn:
            conn.execute(f"UPDATE profiles SET {', '.join(cols)} WHERE id = ?", vals)
            conn.commit()
        return self.get_profile(user_id)

    def list_profiles(self, role: Optional[str] = None) -> List[dict]:
        if self.use_supabase:
            params: dict = {"select": "*", "order": "created_at.desc"}
            if role:
                params["role"] = f"eq.{role}"
            return self.supa.rest_select("profiles", params)
        with self._conn() as conn:
            if role:
                rows = conn.execute("SELECT * FROM profiles WHERE role = ? ORDER BY created_at DESC", (role,)).fetchall()
            else:
                rows = conn.execute("SELECT * FROM profiles ORDER BY created_at DESC").fetchall()
            return [self._row_to_profile(r) for r in rows]

    def list_active_campuses(self) -> List[dict]:
        """Aggregate non-sensitive campus stats from real active student profiles."""
        from collections import Counter

        students = [
            p
            for p in self.list_profiles(role="student")
            if p.get("account_status", "active") == "active" and (p.get("college_name") or "").strip()
        ]
        buckets: Dict[str, dict] = {}
        for s in students:
            raw_name = (s.get("college_name") or "").strip()
            key = raw_name.lower()
            entry = buckets.get(key)
            if not entry:
                entry = {
                    "name": raw_name,
                    "student_count": 0,
                    "verified_count": 0,
                    "areas": Counter(),
                    "interests": Counter(),
                    "branches": Counter(),
                }
                buckets[key] = entry
            entry["student_count"] += 1
            if s.get("verification_status") == "approved":
                entry["verified_count"] += 1
            area = (s.get("city_area") or "").strip()
            if area:
                entry["areas"][area] += 1
            branch = (s.get("branch_degree") or "").strip()
            if branch:
                entry["branches"][branch] += 1
            for tag in s.get("interests") or []:
                t = str(tag).strip()
                if t:
                    entry["interests"][t] += 1

        out: List[dict] = []
        for idx, (_key, e) in enumerate(sorted(buckets.items(), key=lambda kv: (-kv[1]["student_count"], kv[1]["name"]))):
            words = [w for w in e["name"].replace(",", " ").replace("(", " ").replace(")", " ").split() if w]
            short = "".join(w[0].upper() for w in words[:4] if w[0].isalpha()) or "CC"
            slug = "".join(ch if ch.isalnum() else "-" for ch in e["name"].lower()).strip("-")[:48] or f"campus-{idx}"
            out.append(
                {
                    "id": slug,
                    "name": e["name"],
                    "short": short,
                    "area": e["areas"].most_common(1)[0][0] if e["areas"] else "Pune",
                    "student_count": e["student_count"],
                    "verified_count": e["verified_count"],
                    "top_interests": [k for k, _ in e["interests"].most_common(4)],
                    "branches": [k for k, _ in e["branches"].most_common(3)],
                }
            )
        return out

    # ------------------------------------------------------------------
    # User-Created Communities
    # ------------------------------------------------------------------
    def list_communities(self, viewer_id: Optional[str] = None) -> List[dict]:
        profiles_by_id = {p["id"]: p for p in self.list_profiles()}
        if self.use_supabase:
            try:
                comms = self.supa.rest_select("communities", {"select": "*", "order": "created_at.desc"})
                members = self.supa.rest_select("community_members", {"select": "community_id,user_id"})
            except Exception:
                # Gracefully return empty if new communities migration isn't applied yet in Supabase
                return []
        else:
            with self._conn() as conn:
                comms = [dict(r) for r in conn.execute("SELECT * FROM communities ORDER BY created_at DESC").fetchall()]
                members = [dict(r) for r in conn.execute("SELECT community_id, user_id FROM community_members").fetchall()]

        mem_map: Dict[str, List[str]] = {}
        for m in members:
            mem_map.setdefault(m["community_id"], []).append(m["user_id"])

        out: List[dict] = []
        for c in comms:
            tags = c.get("tags")
            if isinstance(tags, str):
                try:
                    tags = json.loads(tags)
                except Exception:
                    tags = []
            uids = mem_map.get(c["id"], [])
            creator = profiles_by_id.get(c.get("created_by") or "", {})
            preview_names = [
                (profiles_by_id.get(uid) or {}).get("display_name")
                or (profiles_by_id.get(uid) or {}).get("full_name")
                or "Member"
                for uid in uids[:4]
            ]
            out.append(
                {
                    "id": c["id"],
                    "name": c["name"],
                    "category": c.get("category") or "Other",
                    "description": c.get("description") or "",
                    "cadence": c.get("cadence") or "",
                    "tags": tags if isinstance(tags, list) else [],
                    "created_by": c.get("created_by"),
                    "creator_name": creator.get("display_name") or creator.get("full_name") or "Student",
                    "creator_college": creator.get("college_name") or "",
                    "member_count": len(uids),
                    "members_preview": preview_names,
                    "joined": bool(viewer_id and viewer_id in uids),
                    "created_at": c.get("created_at"),
                }
            )
        return out

    def create_community(self, payload: dict, creator: dict) -> Tuple[Optional[dict], Optional[str]]:
        cid = str(uuid.uuid4())
        now = utcnow_iso()
        allowed_cats = {"Tech & Startups", "Culture & Arts", "Creative", "Wellness & Play", "Academics", "Other"}
        category = payload.get("category") if payload.get("category") in allowed_cats else "Other"
        raw_tags = payload.get("tags") or []
        if isinstance(raw_tags, str):
            raw_tags = [t.strip() for t in raw_tags.split(",") if t.strip()]
        tags = [str(t).strip()[:32] for t in raw_tags if str(t).strip()][:8]
        rec = {
            "id": cid,
            "name": payload["name"].strip()[:120],
            "category": category,
            "description": (payload.get("description") or "").strip()[:500],
            "cadence": (payload.get("cadence") or "").strip()[:80],
            "tags": tags,
            "created_by": creator["id"],
            "created_at": now,
        }
        mem_rec = {
            "id": str(uuid.uuid4()),
            "community_id": cid,
            "user_id": creator["id"],
            "joined_at": now,
        }
        if self.use_supabase:
            try:
                rows = self.supa.rest_insert("communities", rec)
                self.supa.rest_insert("community_members", mem_rec)
                created = rows[0] if rows else rec
            except Exception:
                return None, "Communities tables are not initialized in Supabase yet. Run the SQL patch first."
        else:
            with self._conn() as conn:
                conn.execute(
                    """INSERT INTO communities (id, name, category, description, cadence, tags, created_by, created_at)
                       VALUES (?,?,?,?,?,?,?,?)""",
                    (rec["id"], rec["name"], rec["category"], rec["description"], rec["cadence"], json.dumps(rec["tags"]), rec["created_by"], rec["created_at"]),
                )
                conn.execute(
                    "INSERT OR IGNORE INTO community_members (id, community_id, user_id, joined_at) VALUES (?,?,?,?)",
                    (mem_rec["id"], mem_rec["community_id"], mem_rec["user_id"], mem_rec["joined_at"]),
                )
                conn.commit()
            created = rec
        return {
            **created,
            "creator_name": creator.get("display_name") or creator.get("full_name") or "Student",
            "creator_college": creator.get("college_name") or "",
            "member_count": 1,
            "members_preview": [creator.get("display_name") or creator.get("full_name") or "Member"],
            "joined": True,
        }, None

    def set_community_membership(self, community_id: str, user_id: str, action: str = "join") -> Tuple[bool, Optional[str]]:
        if action not in ("join", "leave"):
            return False, "Action must be 'join' or 'leave'."
        if self.use_supabase:
            try:
                exists = self.supa.rest_select("communities", {"id": f"eq.{community_id}", "select": "id"})
                if not exists:
                    return False, "Community not found."
                if action == "leave":
                    self.supa.rest_delete("community_members", {"community_id": f"eq.{community_id}", "user_id": f"eq.{user_id}"})
                    return True, None
                existing_m = self.supa.rest_select("community_members", {"community_id": f"eq.{community_id}", "user_id": f"eq.{user_id}", "select": "id"})
                if not existing_m:
                    self.supa.rest_insert(
                        "community_members",
                        {"id": str(uuid.uuid4()), "community_id": community_id, "user_id": user_id, "joined_at": utcnow_iso()},
                    )
                return True, None
            except Exception:
                return False, "Could not update membership."
        with self._conn() as conn:
            exists = conn.execute("SELECT id FROM communities WHERE id = ?", (community_id,)).fetchone()
            if not exists:
                return False, "Community not found."
            if action == "leave":
                conn.execute("DELETE FROM community_members WHERE community_id = ? AND user_id = ?", (community_id, user_id))
            else:
                conn.execute(
                    "INSERT OR IGNORE INTO community_members (id, community_id, user_id, joined_at) VALUES (?,?,?,?)",
                    (str(uuid.uuid4()), community_id, user_id, utcnow_iso()),
                )
            conn.commit()
        return True, None

    # ------------------------------------------------------------------
    # ID Verification & Signed URL Storage
    # ------------------------------------------------------------------
    def submit_id_verification(self, user_id: str, college_name: str, file_bytes: bytes, ext: str, mime_type: str) -> dict:
        vid = str(uuid.uuid4())
        safe_ext = ext.lstrip(".").lower() if ext else "png"
        if safe_ext not in ("png", "jpg", "jpeg", "webp", "pdf", "svg"):
            safe_ext = "png"
        storage_path = f"{user_id}/{vid}.{safe_ext}"
        now = utcnow_iso()

        if self.use_supabase:
            self.supa.upload_storage(storage_path, file_bytes, mime_type)
            inserted = self.supa.rest_insert(
                "id_verifications",
                {
                    "id": vid,
                    "user_id": user_id,
                    "storage_path": storage_path,
                    "status": "pending",
                    "college_name_snapshot": college_name,
                    "submitted_at": now,
                },
            )
            self.supa.rest_update(
                "profiles",
                {"id": f"eq.{user_id}"},
                {"verification_status": "pending", "verification_rejection_reason": None},
            )
            return inserted[0] if inserted else {"id": vid, "storage_path": storage_path, "status": "pending"}

        full_path = LOCAL_UPLOAD_DIR / storage_path
        full_path.parent.mkdir(parents=True, exist_ok=True)
        full_path.write_bytes(file_bytes)
        with self._conn() as conn:
            conn.execute(
                """INSERT INTO id_verifications (
                    id, user_id, storage_path, status, college_name_snapshot, submitted_at
                ) VALUES (?,?,?,?,?,?)""",
                (vid, user_id, storage_path, "pending", college_name, now),
            )
            conn.execute(
                "UPDATE profiles SET verification_status = 'pending', verification_rejection_reason = NULL, updated_at = ? WHERE id = ?",
                (now, user_id),
            )
            conn.commit()
        return {"id": vid, "user_id": user_id, "storage_path": storage_path, "status": "pending", "submitted_at": now}

    def get_user_latest_verification(self, user_id: str) -> Optional[dict]:
        if self.use_supabase:
            rows = self.supa.rest_select(
                "id_verifications",
                {"user_id": f"eq.{user_id}", "select": "*", "order": "submitted_at.desc", "limit": 1},
            )
            return rows[0] if rows else None
        with self._conn() as conn:
            row = conn.execute(
                "SELECT * FROM id_verifications WHERE user_id = ? ORDER BY submitted_at DESC LIMIT 1",
                (user_id,),
            ).fetchone()
            return dict(row) if row else None

    def create_signed_id_url(self, storage_path: str, base_api_url: str = "") -> str:
        if self.use_supabase:
            return self.supa.create_signed_url(storage_path, expires_in=900)
        token = sign_local_file_token(storage_path, expires_in=900)
        return f"{base_api_url.rstrip('/')}/api/files/id-preview?token={token}"

    def list_id_verifications(self, status_filter: Optional[str] = None, base_api_url: str = "") -> List[dict]:
        if self.use_supabase:
            params: dict = {"select": "*", "order": "submitted_at.desc"}
            if status_filter:
                params["status"] = f"eq.{status_filter}"
            rows = self.supa.rest_select("id_verifications", params)
            profiles_by_id = {p["id"]: p for p in self.list_profiles()}
        else:
            with self._conn() as conn:
                if status_filter:
                    raw = conn.execute("SELECT * FROM id_verifications WHERE status = ? ORDER BY submitted_at DESC", (status_filter,)).fetchall()
                else:
                    raw = conn.execute("SELECT * FROM id_verifications ORDER BY submitted_at DESC").fetchall()
                rows = [dict(r) for r in raw]
            profiles_by_id = {p["id"]: p for p in self.list_profiles()}

        enriched = []
        for r in rows:
            p = profiles_by_id.get(r["user_id"], {})
            signed_url = ""
            try:
                signed_url = self.create_signed_id_url(r["storage_path"], base_api_url)
            except Exception:
                signed_url = ""
            enriched.append(
                {
                    **r,
                    "student_name": p.get("full_name") or p.get("display_name") or "Unknown Student",
                    "student_email": p.get("email", ""),
                    "college_name": r.get("college_name_snapshot") or p.get("college_name", ""),
                    "branch_degree": p.get("branch_degree", ""),
                    "graduation_year": p.get("graduation_year"),
                    "city_area": p.get("city_area", "Pune"),
                    "signed_url": signed_url,
                }
            )
        return enriched

    def review_id_verification(self, verification_id: str, admin_id: str, decision: str, reason: str = "") -> Optional[dict]:
        now = utcnow_iso()
        status = "approved" if decision == "approved" else "rejected"
        if self.use_supabase:
            rows = self.supa.rest_update(
                "id_verifications",
                {"id": f"eq.{verification_id}"},
                {
                    "status": status,
                    "reviewed_by": admin_id,
                    "rejection_reason": reason if status == "rejected" else None,
                    "reviewed_at": now,
                },
            )
            if not rows:
                return None
            rec = rows[0]
            self.supa.rest_update(
                "profiles",
                {"id": f"eq.{rec['user_id']}"},
                {
                    "verification_status": status,
                    "verification_rejection_reason": reason if status == "rejected" else None,
                },
            )
            return rec

        with self._conn() as conn:
            row = conn.execute("SELECT * FROM id_verifications WHERE id = ?", (verification_id,)).fetchone()
            if not row:
                return None
            rec = dict(row)
            conn.execute(
                """UPDATE id_verifications
                   SET status = ?, reviewed_by = ?, rejection_reason = ?, reviewed_at = ?
                   WHERE id = ?""",
                (status, admin_id, reason if status == "rejected" else None, now, verification_id),
            )
            conn.execute(
                """UPDATE profiles
                   SET verification_status = ?, verification_rejection_reason = ?, updated_at = ?
                   WHERE id = ?""",
                (status, reason if status == "rejected" else None, now, rec["user_id"]),
            )
            conn.commit()
            rec["status"] = status
            rec["rejection_reason"] = reason if status == "rejected" else None
            rec["reviewed_at"] = now
            return rec

    # ------------------------------------------------------------------
    # Events & Registrations
    # ------------------------------------------------------------------
    def list_events(self, viewer_id: Optional[str] = None) -> List[dict]:
        if self.use_supabase:
            events = self.supa.rest_select("events", {"select": "*", "order": "event_date.asc"})
            regs = self.supa.rest_select("registrations", {"select": "*"})
        else:
            with self._conn() as conn:
                events = [dict(r) for r in conn.execute("SELECT * FROM events ORDER BY event_date ASC").fetchall()]
                regs = [dict(r) for r in conn.execute("SELECT * FROM registrations").fetchall()]

        by_event: Dict[str, List[dict]] = {}
        for r in regs:
            by_event.setdefault(r["event_id"], []).append(r)

        out = []
        for ev in events:
            ev_regs = [r for r in by_event.get(ev["id"], []) if r.get("rsvp_status") != "cancelled"]
            mine = next((r for r in by_event.get(ev["id"], []) if r["user_id"] == viewer_id), None) if viewer_id else None
            out.append(
                {
                    **ev,
                    "rsvp_count": len(ev_regs),
                    "checked_in_count": sum(1 for r in ev_regs if bool(r.get("checked_in"))),
                    "my_rsvp": mine["rsvp_status"] if mine else None,
                    "my_checkin_code": mine.get("checkin_code") if mine else None,
                    "my_checked_in": bool(mine.get("checked_in")) if mine else False,
                }
            )
        return out

    def create_event(self, payload: dict, creator_id: str) -> dict:
        eid = str(uuid.uuid4())
        now = utcnow_iso()
        rec = {
            "id": eid,
            "title": payload["title"].strip(),
            "description": (payload.get("description") or "").strip(),
            "cafe_name": payload["cafe_name"].strip(),
            "cafe_address": (payload.get("cafe_address") or "").strip(),
            "city_area": (payload.get("city_area") or "Pune").strip(),
            "event_date": payload["event_date"],
            "duration_minutes": int(payload.get("duration_minutes") or 90),
            "capacity": int(payload.get("capacity") or 20),
            "budget_band": payload.get("budget_band") or "300-500",
            "vibe_tag": payload.get("vibe_tag") or "quiet_corner",
            "status": payload.get("status") or "open",
            "created_by": creator_id,
            "created_at": now,
            "updated_at": now,
        }
        if self.use_supabase:
            rows = self.supa.rest_insert("events", rec)
            return rows[0] if rows else rec
        with self._conn() as conn:
            conn.execute(
                """INSERT INTO events (
                    id, title, description, cafe_name, cafe_address, city_area, event_date,
                    duration_minutes, capacity, budget_band, vibe_tag, status, created_by, created_at, updated_at
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    rec["id"], rec["title"], rec["description"], rec["cafe_name"], rec["cafe_address"],
                    rec["city_area"], rec["event_date"], rec["duration_minutes"], rec["capacity"],
                    rec["budget_band"], rec["vibe_tag"], rec["status"], rec["created_by"],
                    rec["created_at"], rec["updated_at"],
                ),
            )
            conn.commit()
        return rec

    def update_event(self, event_id: str, updates: dict) -> Optional[dict]:
        allowed = {
            "title", "description", "cafe_name", "cafe_address", "city_area",
            "event_date", "duration_minutes", "capacity", "budget_band", "vibe_tag", "status",
        }
        clean = {k: v for k, v in updates.items() if k in allowed}
        if isinstance(clean.get("bio"), str):
            clean["bio"] = clean["bio"].strip()[:500]
        if isinstance(clean.get("full_name"), str):
            clean["full_name"] = clean["full_name"].strip()[:120]
        if isinstance(clean.get("display_name"), str):
            clean["display_name"] = clean["display_name"].strip()[:80]
        if isinstance(clean.get("college_name"), str):
            clean["college_name"] = clean["college_name"].strip()[:160]
        if isinstance(clean.get("drink_preference"), str):
            clean["drink_preference"] = clean["drink_preference"].strip()[:240]
        if isinstance(clean.get("budget_band"), str):
            clean["budget_band"] = clean["budget_band"].strip()[:160]
        if "preferred_group_size" in clean:
            try:
                gs = int(clean["preferred_group_size"])
                clean["preferred_group_size"] = gs if gs in (0, 4, 6) else 4
            except (TypeError, ValueError):
                clean["preferred_group_size"] = 4
        if not clean:
            return None
        clean["updated_at"] = utcnow_iso()
        if self.use_supabase:
            rows = self.supa.rest_update("events", {"id": f"eq.{event_id}"}, clean)
            return rows[0] if rows else None
        cols = [f"{k} = ?" for k in clean]
        vals = list(clean.values()) + [event_id]
        with self._conn() as conn:
            conn.execute(f"UPDATE events SET {', '.join(cols)} WHERE id = ?", vals)
            conn.commit()
            row = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
            return dict(row) if row else None

    def rsvp_event(self, event_id: str, user_id: str, action: str = "confirm") -> Tuple[Optional[dict], Optional[str]]:
        if self.use_supabase:
            ev_rows = self.supa.rest_select("events", {"id": f"eq.{event_id}", "select": "*"})
            if not ev_rows:
                return None, "Event not found."
            ev = ev_rows[0]
            regs = self.supa.rest_select("registrations", {"event_id": f"eq.{event_id}", "select": "*"})
            existing = next((r for r in regs if r["user_id"] == user_id), None)
            if action == "cancel":
                if not existing:
                    return None, "No active RSVP found."
                rows = self.supa.rest_update("registrations", {"id": f"eq.{existing['id']}"}, {"rsvp_status": "cancelled"})
                return rows[0] if rows else existing, None
            active_count = sum(1 for r in regs if r.get("rsvp_status") == "confirmed")
            status = "confirmed" if active_count < int(ev.get("capacity") or 20) else "waitlisted"
            if existing:
                rows = self.supa.rest_update("registrations", {"id": f"eq.{existing['id']}"}, {"rsvp_status": status})
                return rows[0] if rows else existing, None
            code = f"OC-{secrets.token_hex(2).upper()}{secrets.randbelow(90)+10}"
            rows = self.supa.rest_insert(
                "registrations",
                {"id": str(uuid.uuid4()), "event_id": event_id, "user_id": user_id, "rsvp_status": status, "checkin_code": code, "checked_in": False},
            )
            return rows[0] if rows else None, None

        now = utcnow_iso()
        with self._conn() as conn:
            ev = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
            if not ev:
                return None, "Event not found."
            existing = conn.execute("SELECT * FROM registrations WHERE event_id = ? AND user_id = ?", (event_id, user_id)).fetchone()
            if action == "cancel":
                if not existing:
                    return None, "No active RSVP found."
                conn.execute("UPDATE registrations SET rsvp_status = 'cancelled' WHERE id = ?", (existing["id"],))
                conn.commit()
                return {**dict(existing), "rsvp_status": "cancelled"}, None
            active_count = conn.execute(
                "SELECT COUNT(*) FROM registrations WHERE event_id = ? AND rsvp_status = 'confirmed'",
                (event_id,),
            ).fetchone()[0]
            status = "confirmed" if active_count < int(ev["capacity"]) else "waitlisted"
            if existing:
                code = existing["checkin_code"] or f"OC-{secrets.token_hex(2).upper()}{secrets.randbelow(90)+10}"
                conn.execute("UPDATE registrations SET rsvp_status = ?, checkin_code = ? WHERE id = ?", (status, code, existing["id"]))
                conn.commit()
                return {**dict(existing), "rsvp_status": status, "checkin_code": code}, None
            rid = str(uuid.uuid4())
            code = f"OC-{secrets.token_hex(2).upper()}{secrets.randbelow(90)+10}"
            conn.execute(
                "INSERT INTO registrations (id, event_id, user_id, rsvp_status, checkin_code, checked_in, created_at) VALUES (?,?,?,?,?,0,?)",
                (rid, event_id, user_id, status, code, now),
            )
            conn.commit()
            return {"id": rid, "event_id": event_id, "user_id": user_id, "rsvp_status": status, "checkin_code": code, "checked_in": False}, None

    def get_event_roster(self, event_id: str) -> List[dict]:
        profiles_by_id = {p["id"]: p for p in self.list_profiles()}
        if self.use_supabase:
            regs = self.supa.rest_select("registrations", {"event_id": f"eq.{event_id}", "select": "*", "order": "created_at.asc"})
        else:
            with self._conn() as conn:
                regs = [dict(r) for r in conn.execute("SELECT * FROM registrations WHERE event_id = ? ORDER BY created_at ASC", (event_id,)).fetchall()]
        out = []
        for r in regs:
            p = profiles_by_id.get(r["user_id"], {})
            out.append(
                {
                    **r,
                    "checked_in": bool(r.get("checked_in")),
                    "full_name": p.get("full_name") or p.get("display_name") or "Student",
                    "email": p.get("email", ""),
                    "college_name": p.get("college_name", ""),
                    "verification_status": p.get("verification_status", "unverified"),
                    "drink_preference": p.get("drink_preference", "coffee"),
                }
            )
        return out

    def toggle_checkin(self, registration_id: str, checked_in: bool) -> Optional[dict]:
        now = utcnow_iso() if checked_in else None
        if self.use_supabase:
            rows = self.supa.rest_update(
                "registrations",
                {"id": f"eq.{registration_id}"},
                {"checked_in": checked_in, "checked_in_at": now},
            )
            return rows[0] if rows else None
        with self._conn() as conn:
            conn.execute(
                "UPDATE registrations SET checked_in = ?, checked_in_at = ? WHERE id = ?",
                (1 if checked_in else 0, now, registration_id),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM registrations WHERE id = ?", (registration_id,)).fetchone()
            if not row:
                return None
            d = dict(row)
            d["checked_in"] = bool(d["checked_in"])
            return d

    # ------------------------------------------------------------------
    # Match Groups, Chat & Polls
    # ------------------------------------------------------------------
    def get_blocked_pairs(self) -> Set[Tuple[str, str]]:
        if self.use_supabase:
            rows = self.supa.rest_select("user_blocks", {"select": "blocker_id,blocked_id"})
        else:
            with self._conn() as conn:
                rows = [dict(r) for r in conn.execute("SELECT blocker_id, blocked_id FROM user_blocks").fetchall()]
        return {(r["blocker_id"], r["blocked_id"]) for r in rows}

    def list_match_groups(self, user_id: Optional[str] = None, include_all: bool = False) -> List[dict]:
        profiles_by_id = {p["id"]: p for p in self.list_profiles()}
        if self.use_supabase:
            groups = self.supa.rest_select("match_groups", {"select": "*", "order": "created_at.desc"})
            members = self.supa.rest_select("match_group_members", {"select": "*"})
            msgs = self.supa.rest_select("group_messages", {"select": "id,group_id,created_at"})
        else:
            with self._conn() as conn:
                groups = [dict(r) for r in conn.execute("SELECT * FROM match_groups ORDER BY created_at DESC").fetchall()]
                members = [dict(r) for r in conn.execute("SELECT * FROM match_group_members").fetchall()]
                msgs = [dict(r) for r in conn.execute("SELECT id, group_id, created_at FROM group_messages").fetchall()]

        active_by_group: Dict[str, List[dict]] = {}
        for m in members:
            if m.get("left_at"):
                continue
            active_by_group.setdefault(m["group_id"], []).append(m)

        msg_count: Dict[str, int] = {}
        for ms in msgs:
            msg_count[ms["group_id"]] = msg_count.get(ms["group_id"], 0) + 1

        out = []
        for g in groups:
            g_members = active_by_group.get(g["id"], [])
            is_member = any(m["user_id"] == user_id for m in g_members) if user_id else False
            if not include_all and not is_member:
                continue
            enriched_members = []
            my_poll = "pending"
            my_reason = ""
            for m in g_members:
                p = profiles_by_id.get(m["user_id"], {})
                if m["user_id"] == user_id:
                    my_poll = m.get("poll_response", "pending")
                    my_reason = m.get("member_reason", "")
                enriched_members.append(
                    {
                        "user_id": m["user_id"],
                        "display_name": p.get("display_name") or p.get("full_name") or "Student",
                        "full_name": p.get("full_name") or p.get("display_name") or "Student",
                        "college_name": p.get("college_name", ""),
                        "branch_degree": p.get("branch_degree", ""),
                        "graduation_year": p.get("graduation_year"),
                        "interests": p.get("interests", []),
                        "drink_preference": p.get("drink_preference", "coffee"),
                        "conversation_style": p.get("conversation_style", "deep_talks"),
                        "bio": p.get("bio", ""),
                        "poll_response": m.get("poll_response", "pending"),
                    }
                )
            poll_counts = {"going": 0, "maybe": 0, "cant_make_it": 0, "pending": 0}
            for em in enriched_members:
                key = em["poll_response"] if em["poll_response"] in poll_counts else "pending"
                poll_counts[key] += 1
            colleges = sorted({em["college_name"] for em in enriched_members if em["college_name"]})
            out.append(
                {
                    **g,
                    "members": enriched_members,
                    "member_count": len(enriched_members),
                    "colleges": colleges,
                    "poll_counts": poll_counts,
                    "my_poll": my_poll,
                    "my_reason": my_reason,
                    "message_count": msg_count.get(g["id"], 0),
                }
            )
        return out

    def create_match_group(self, group_data: dict, creator_id: str) -> dict:
        gid = str(uuid.uuid4())
        now = utcnow_iso()
        rec = {
            "id": gid,
            "cohort_code": group_data["cohort_code"],
            "name": group_data["name"],
            "city_area": group_data.get("city_area", "Pune"),
            "cafe_suggestion": group_data.get("cafe_suggestion", ""),
            "meetup_slot": group_data.get("meetup_slot", ""),
            "icebreaker_prompt": group_data.get("icebreaker_prompt", ""),
            "compatibility_score": group_data.get("compatibility_score", 0),
            "match_reason": group_data.get("match_reason", ""),
            "status": "active",
            "created_by": creator_id,
            "created_at": now,
        }
        member_rows = [
            {
                "id": str(uuid.uuid4()),
                "group_id": gid,
                "user_id": md["user_id"],
                "poll_response": "pending",
                "member_reason": md.get("member_reason", ""),
                "joined_at": now,
            }
            for md in group_data.get("member_details", [])
        ]
        sys_msg = {
            "id": str(uuid.uuid4()),
            "group_id": gid,
            "sender_id": None,
            "body": f"Welcome to {rec['cohort_code']}! You've been matched across campuses: {rec['match_reason']}.",
            "message_type": "system",
            "created_at": now,
        }
        ice_msg = {
            "id": str(uuid.uuid4()),
            "group_id": gid,
            "sender_id": None,
            "body": f"Icebreaker: {rec['icebreaker_prompt']}",
            "message_type": "icebreaker",
            "created_at": (datetime.now(timezone.utc) + timedelta(seconds=1)).isoformat(),
        }

        if self.use_supabase:
            self.supa.rest_insert("match_groups", rec)
            if member_rows:
                self.supa.rest_insert("match_group_members", member_rows)
            self.supa.rest_insert("group_messages", [sys_msg, ice_msg])
            return rec

        with self._conn() as conn:
            conn.execute(
                """INSERT INTO match_groups (
                    id, cohort_code, name, city_area, cafe_suggestion, meetup_slot, icebreaker_prompt,
                    compatibility_score, match_reason, status, created_by, created_at
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    rec["id"], rec["cohort_code"], rec["name"], rec["city_area"], rec["cafe_suggestion"],
                    rec["meetup_slot"], rec["icebreaker_prompt"], rec["compatibility_score"],
                    rec["match_reason"], rec["status"], rec["created_by"], rec["created_at"],
                ),
            )
            for mr in member_rows:
                conn.execute(
                    """INSERT INTO match_group_members (id, group_id, user_id, poll_response, member_reason, joined_at)
                       VALUES (?,?,?,?,?,?)""",
                    (mr["id"], mr["group_id"], mr["user_id"], mr["poll_response"], mr["member_reason"], mr["joined_at"]),
                )
            for ms in (sys_msg, ice_msg):
                conn.execute(
                    "INSERT INTO group_messages (id, group_id, sender_id, body, message_type, created_at) VALUES (?,?,?,?,?,?)",
                    (ms["id"], ms["group_id"], ms["sender_id"], ms["body"], ms["message_type"], ms["created_at"]),
                )
            conn.commit()
        return rec

    def is_group_member(self, group_id: str, user_id: str) -> bool:
        if self.use_supabase:
            rows = self.supa.rest_select(
                "match_group_members",
                {"group_id": f"eq.{group_id}", "user_id": f"eq.{user_id}", "left_at": "is.null", "select": "id"},
            )
            return bool(rows)
        with self._conn() as conn:
            row = conn.execute(
                "SELECT id FROM match_group_members WHERE group_id = ? AND user_id = ? AND left_at IS NULL",
                (group_id, user_id),
            ).fetchone()
            return row is not None

    def get_group_messages(self, group_id: str) -> List[dict]:
        profiles_by_id = {p["id"]: p for p in self.list_profiles()}
        if self.use_supabase:
            rows = self.supa.rest_select(
                "group_messages",
                {"group_id": f"eq.{group_id}", "select": "*", "order": "created_at.asc"},
            )
        else:
            with self._conn() as conn:
                rows = [
                    dict(r)
                    for r in conn.execute(
                        "SELECT * FROM group_messages WHERE group_id = ? ORDER BY created_at ASC",
                        (group_id,),
                    ).fetchall()
                ]
        out = []
        for r in rows:
            p = profiles_by_id.get(r.get("sender_id") or "", {})
            out.append(
                {
                    **r,
                    "sender_name": p.get("display_name") or p.get("full_name") or "OffCampus Host",
                    "sender_college": p.get("college_name", ""),
                }
            )
        return out

    def post_group_message(self, group_id: str, sender_id: Optional[str], body: str, message_type: str = "text") -> dict:
        mid = str(uuid.uuid4())
        now = utcnow_iso()
        rec = {
            "id": mid,
            "group_id": group_id,
            "sender_id": sender_id,
            "body": body.strip(),
            "message_type": message_type,
            "created_at": now,
        }
        if self.use_supabase:
            rows = self.supa.rest_insert("group_messages", rec)
            rec = rows[0] if rows else rec
        else:
            with self._conn() as conn:
                conn.execute(
                    "INSERT INTO group_messages (id, group_id, sender_id, body, message_type, created_at) VALUES (?,?,?,?,?,?)",
                    (mid, group_id, sender_id, rec["body"], message_type, now),
                )
                conn.commit()
        sender = self.get_profile(sender_id) if sender_id else None
        return {
            **rec,
            "sender_name": (sender or {}).get("display_name") or (sender or {}).get("full_name") or "OffCampus Host",
            "sender_college": (sender or {}).get("college_name", ""),
        }

    def update_group_poll(self, group_id: str, user_id: str, response: str) -> bool:
        if response not in ("going", "maybe", "cant_make_it"):
            return False
        if self.use_supabase:
            rows = self.supa.rest_update(
                "match_group_members",
                {"group_id": f"eq.{group_id}", "user_id": f"eq.{user_id}", "left_at": "is.null"},
                {"poll_response": response},
            )
            return bool(rows)
        with self._conn() as conn:
            cur = conn.execute(
                "UPDATE match_group_members SET poll_response = ? WHERE group_id = ? AND user_id = ? AND left_at IS NULL",
                (response, group_id, user_id),
            )
            conn.commit()
            return cur.rowcount > 0

    def leave_group(self, group_id: str, user_id: str, display_name: str) -> bool:
        now = utcnow_iso()
        if self.use_supabase:
            rows = self.supa.rest_update(
                "match_group_members",
                {"group_id": f"eq.{group_id}", "user_id": f"eq.{user_id}", "left_at": "is.null"},
                {"left_at": now},
            )
            if not rows:
                return False
        else:
            with self._conn() as conn:
                cur = conn.execute(
                    "UPDATE match_group_members SET left_at = ? WHERE group_id = ? AND user_id = ? AND left_at IS NULL",
                    (now, group_id, user_id),
                )
                conn.commit()
                if cur.rowcount == 0:
                    return False
        self.post_group_message(group_id, None, f"{display_name} left this cafe table.", "system")
        return True

    # ------------------------------------------------------------------
    # Moderation Reports & Blocks
    # ------------------------------------------------------------------
    def create_report(self, reporter_id: str, payload: dict) -> dict:
        rid = str(uuid.uuid4())
        now = utcnow_iso()
        action_type = "block" if payload.get("action_type") == "block" else "report"
        rec = {
            "id": rid,
            "reporter_id": reporter_id,
            "reported_user_id": payload.get("reported_user_id") or None,
            "group_id": payload.get("group_id") or None,
            "category": payload.get("category") or "other",
            "reason": (payload.get("reason") or "Flagged via OffCampus dashboard").strip(),
            "action_type": action_type,
            "status": "open",
            "created_at": now,
        }
        if self.use_supabase:
            rows = self.supa.rest_insert("moderation_reports", rec)
            if action_type == "block" and rec["reported_user_id"]:
                try:
                    self.supa.rest_insert(
                        "user_blocks",
                        {"blocker_id": reporter_id, "blocked_id": rec["reported_user_id"]},
                    )
                except Exception:
                    pass
            return rows[0] if rows else rec

        with self._conn() as conn:
            conn.execute(
                """INSERT INTO moderation_reports (
                    id, reporter_id, reported_user_id, group_id, category, reason, action_type, status, created_at
                ) VALUES (?,?,?,?,?,?,?,?,?)""",
                (
                    rid, reporter_id, rec["reported_user_id"], rec["group_id"],
                    rec["category"], rec["reason"], action_type, "open", now,
                ),
            )
            if action_type == "block" and rec["reported_user_id"]:
                conn.execute(
                    "INSERT OR IGNORE INTO user_blocks (id, blocker_id, blocked_id, created_at) VALUES (?,?,?,?)",
                    (str(uuid.uuid4()), reporter_id, rec["reported_user_id"], now),
                )
            conn.commit()
        return rec

    def list_reports(self) -> List[dict]:
        profiles_by_id = {p["id"]: p for p in self.list_profiles()}
        if self.use_supabase:
            rows = self.supa.rest_select("moderation_reports", {"select": "*", "order": "created_at.desc"})
        else:
            with self._conn() as conn:
                rows = [dict(r) for r in conn.execute("SELECT * FROM moderation_reports ORDER BY created_at DESC").fetchall()]
        out = []
        for r in rows:
            rep = profiles_by_id.get(r.get("reporter_id") or "", {})
            tgt = profiles_by_id.get(r.get("reported_user_id") or "", {})
            out.append(
                {
                    **r,
                    "reporter_name": rep.get("full_name") or rep.get("display_name") or "Anonymous",
                    "reported_name": tgt.get("full_name") or tgt.get("display_name") or "General / Group",
                    "reported_college": tgt.get("college_name", ""),
                }
            )
        return out

    def update_report(self, report_id: str, admin_id: str, status: str, admin_notes: str = "") -> Optional[dict]:
        if status not in ("open", "reviewing", "resolved", "dismissed"):
            return None
        now = utcnow_iso() if status in ("resolved", "dismissed") else None
        if self.use_supabase:
            rows = self.supa.rest_update(
                "moderation_reports",
                {"id": f"eq.{report_id}"},
                {"status": status, "admin_notes": admin_notes, "resolved_by": admin_id, "resolved_at": now},
            )
            return rows[0] if rows else None
        with self._conn() as conn:
            conn.execute(
                "UPDATE moderation_reports SET status = ?, admin_notes = ?, resolved_by = ?, resolved_at = ? WHERE id = ?",
                (status, admin_notes, admin_id, now, report_id),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM moderation_reports WHERE id = ?", (report_id,)).fetchone()
            return dict(row) if row else None

    def get_admin_stats(self) -> dict:
        profiles = self.list_profiles()
        students = [p for p in profiles if p.get("role") == "student"]
        pending_ids = len([p for p in students if p.get("verification_status") == "pending"])
        approved_ids = len([p for p in students if p.get("verification_status") == "approved"])
        events = self.list_events()
        groups = self.list_match_groups(include_all=True)
        reports = self.list_reports()
        open_reports = len([r for r in reports if r.get("status") in ("open", "reviewing")])
        unique_colleges = len({(p.get("college_name") or "").strip().lower() for p in students if (p.get("college_name") or "").strip()})
        cafe_apps = self.list_cafe_applications()
        pending_cafes = len([a for a in cafe_apps if a.get("status") == "pending"])
        active_admins = len([p for p in profiles if p.get("role") == "admin" and p.get("account_status", "active") == "active"])
        return {
            "total_students": len(students),
            "approved_students": approved_ids,
            "pending_verifications": pending_ids,
            "unique_colleges": unique_colleges,
            "active_events": len([e for e in events if e.get("status") == "open"]),
            "active_match_groups": len([g for g in groups if g.get("status") == "active"]),
            "open_reports": open_reports,
            "total_blocks": len(self.get_blocked_pairs()),
            "pending_cafe_applications": pending_cafes,
            "active_admins": active_admins,
            "event_managers": len([p for p in profiles if p.get("role") == "event_manager" and p.get("account_status", "active") == "active"]),
        }

    # ------------------------------------------------------------------
    # QR / Check-In Code Verification
    # ------------------------------------------------------------------
    def checkin_by_code(self, event_id: str, raw_code: str) -> Tuple[Optional[dict], Optional[str]]:
        code = raw_code.strip().upper()
        if not code:
            return None, "Please enter a check-in code."
        if self.use_supabase:
            rows = self.supa.rest_select(
                "registrations",
                {"event_id": f"eq.{event_id}", "checkin_code": f"eq.{code}", "select": "*"},
            )
            if not rows:
                return None, "No attendee found with that check-in code for this event."
            reg = rows[0]
            if reg.get("rsvp_status") == "cancelled":
                return None, "This RSVP was cancelled."
            updated = self.toggle_checkin(reg["id"], True)
            profile = self.get_profile(reg["user_id"]) or {}
            return {**(updated or reg), "full_name": profile.get("full_name") or profile.get("display_name") or "Student"}, None

        with self._conn() as conn:
            row = conn.execute(
                "SELECT * FROM registrations WHERE event_id = ? AND upper(checkin_code) = ?",
                (event_id, code),
            ).fetchone()
            if not row:
                return None, "No attendee found with that check-in code for this event."
            reg = dict(row)
            if reg.get("rsvp_status") == "cancelled":
                return None, "This RSVP was cancelled."
        updated = self.toggle_checkin(reg["id"], True)
        profile = self.get_profile(reg["user_id"]) or {}
        return {**(updated or reg), "full_name": profile.get("full_name") or profile.get("display_name") or "Student"}, None

    # ------------------------------------------------------------------
    # Audit Logs
    # ------------------------------------------------------------------
    def log_audit(self, actor: dict, target_id: Optional[str], target_email: str, action: str, details: Optional[dict] = None) -> dict:
        rec = {
            "id": str(uuid.uuid4()),
            "actor_id": actor.get("id") if actor else None,
            "actor_email": actor.get("email", "") if actor else "",
            "target_id": target_id,
            "target_email": target_email,
            "action": action,
            "details": details or {},
            "created_at": utcnow_iso(),
        }
        if self.use_supabase:
            try:
                rows = self.supa.rest_insert("audit_logs", rec)
                return rows[0] if rows else rec
            except Exception:
                return rec
        with self._conn() as conn:
            conn.execute(
                """INSERT INTO audit_logs (id, actor_id, actor_email, target_id, target_email, action, details, created_at)
                   VALUES (?,?,?,?,?,?,?,?)""",
                (rec["id"], rec["actor_id"], rec["actor_email"], rec["target_id"], rec["target_email"], rec["action"], json.dumps(rec["details"]), rec["created_at"]),
            )
            conn.commit()
        return rec

    def list_audit_logs(self, limit: int = 60) -> List[dict]:
        if self.use_supabase:
            return self.supa.rest_select("audit_logs", {"select": "*", "order": "created_at.desc", "limit": limit})
        with self._conn() as conn:
            rows = conn.execute("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?", (limit,)).fetchall()
        out = []
        for r in rows:
            d = dict(r)
            if isinstance(d.get("details"), str):
                try:
                    d["details"] = json.loads(d["details"])
                except Exception:
                    d["details"] = {}
            out.append(d)
        return out

    # ------------------------------------------------------------------
    # Cafe Partner Applications & Direct Outreach Provisioning
    # ------------------------------------------------------------------
    def _find_profile_by_email(self, email: str) -> Optional[dict]:
        norm = email.strip().lower()
        if not norm:
            return None
        if self.use_supabase:
            rows = self.supa.rest_select("profiles", {"email": f"eq.{norm}", "select": "*"})
            if rows:
                return rows[0]
            # Escape PostgREST LIKE wildcards in case legacy rows contain mixed case
            escaped = norm.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
            rows = self.supa.rest_select("profiles", {"email": f"ilike.{escaped}", "select": "*"})
            return next((r for r in rows if (r.get("email") or "").lower() == norm), None)
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM profiles WHERE lower(email) = ?", (norm,)).fetchone()
            return self._row_to_profile(row)

    def _set_profile_role_status(self, user_id: str, role: Optional[str] = None, account_status: Optional[str] = None, verification_status: Optional[str] = None) -> Optional[dict]:
        updates: dict = {}
        if role is not None:
            updates["role"] = role
        if account_status is not None:
            updates["account_status"] = account_status
        if verification_status is not None:
            updates["verification_status"] = verification_status
        if not updates:
            return self.get_profile(user_id)
        if self.use_supabase:
            rows = self.supa.rest_update("profiles", {"id": f"eq.{user_id}"}, updates)
            return rows[0] if rows else self.get_profile(user_id)
        updates["updated_at"] = utcnow_iso()
        cols = [f"{k} = ?" for k in updates]
        vals = list(updates.values()) + [user_id]
        with self._conn() as conn:
            conn.execute(f"UPDATE profiles SET {', '.join(cols)} WHERE id = ?", vals)
            conn.commit()
        return self.get_profile(user_id)

    def create_cafe_application(self, payload: dict, user: Optional[dict] = None) -> dict:
        aid = str(uuid.uuid4())
        now = utcnow_iso()
        contact_email = (payload.get("contact_email") or (user or {}).get("email") or "").strip().lower()
        # Only bind user_id when the caller is authenticated to avoid spoofing another user's email
        user_id = user.get("id") if user else None
        rec = {
            "id": aid,
            "user_id": user_id,
            "cafe_name": payload["cafe_name"].strip(),
            "area_address": payload["area_address"].strip(),
            "city": (payload.get("city") or "Pune").strip(),
            "contact_name": (payload.get("contact_name") or (user or {}).get("full_name") or "").strip(),
            "contact_email": contact_email,
            "contact_phone": (payload.get("contact_phone") or "").strip(),
            "notes": (payload.get("notes") or "").strip(),
            "source": "self_apply",
            "status": "pending",
            "review_notes": None,
            "reviewed_by": None,
            "created_at": now,
            "reviewed_at": None,
        }
        if self.use_supabase:
            rows = self.supa.rest_insert("cafe_applications", rec)
            return rows[0] if rows else rec
        with self._conn() as conn:
            conn.execute(
                """INSERT INTO cafe_applications (
                    id, user_id, cafe_name, area_address, city, contact_name, contact_email,
                    contact_phone, notes, source, status, review_notes, reviewed_by, created_at, reviewed_at
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    rec["id"], rec["user_id"], rec["cafe_name"], rec["area_address"], rec["city"],
                    rec["contact_name"], rec["contact_email"], rec["contact_phone"], rec["notes"],
                    rec["source"], rec["status"], rec["review_notes"], rec["reviewed_by"],
                    rec["created_at"], rec["reviewed_at"],
                ),
            )
            conn.commit()
        return rec

    def get_my_cafe_application(self, user: dict) -> Optional[dict]:
        uid = user.get("id")
        email = (user.get("email") or "").strip().lower()
        apps = self.list_cafe_applications()
        for a in apps:
            if (uid and a.get("user_id") == uid) or (email and (a.get("contact_email") or "").lower() == email):
                return a
        return None

    def list_cafe_applications(self, status_filter: Optional[str] = None) -> List[dict]:
        if self.use_supabase:
            params: dict = {"select": "*", "order": "created_at.desc"}
            if status_filter:
                params["status"] = f"eq.{status_filter}"
            return self.supa.rest_select("cafe_applications", params)
        with self._conn() as conn:
            if status_filter:
                rows = conn.execute("SELECT * FROM cafe_applications WHERE status = ? ORDER BY created_at DESC", (status_filter,)).fetchall()
            else:
                rows = conn.execute("SELECT * FROM cafe_applications ORDER BY created_at DESC").fetchall()
            return [dict(r) for r in rows]

    def _upsert_invite(self, email: str, intended_role: str, admin_user: dict, notes: str = "") -> dict:
        norm = email.strip().lower()
        now = utcnow_iso()
        rec = {
            "id": str(uuid.uuid4()),
            "email": norm,
            "intended_role": intended_role,
            "invited_by": admin_user["id"],
            "status": "pending",
            "notes": notes,
            "created_at": now,
        }
        if self.use_supabase:
            existing = self.supa.rest_select("admin_invites", {"email": f"eq.{norm}", "select": "*"})
            if existing:
                rows = self.supa.rest_update("admin_invites", {"id": f"eq.{existing[0]['id']}"}, {"intended_role": intended_role, "status": "pending", "notes": notes})
                return rows[0] if rows else rec
            rows = self.supa.rest_insert("admin_invites", rec)
            return rows[0] if rows else rec
        with self._conn() as conn:
            existing = conn.execute("SELECT id FROM admin_invites WHERE lower(email) = ?", (norm,)).fetchone()
            if existing:
                conn.execute(
                    "UPDATE admin_invites SET intended_role = ?, status = 'pending', notes = ?, invited_by = ? WHERE id = ?",
                    (intended_role, notes, admin_user["id"], existing["id"]),
                )
                conn.commit()
                return {**rec, "id": existing["id"]}
            conn.execute(
                "INSERT INTO admin_invites (id, email, intended_role, invited_by, status, notes, created_at) VALUES (?,?,?,?,?,?,?)",
                (rec["id"], rec["email"], rec["intended_role"], rec["invited_by"], rec["status"], rec["notes"], rec["created_at"]),
            )
            conn.commit()
        return rec

    def review_cafe_application(self, app_id: str, admin_user: dict, decision: str, review_notes: str = "") -> Tuple[Optional[dict], Optional[str]]:
        if decision not in ("approved", "rejected"):
            return None, "Decision must be 'approved' or 'rejected'."
        now = utcnow_iso()
        apps = self.list_cafe_applications()
        target = next((a for a in apps if a["id"] == app_id), None)
        if not target:
            return None, "Cafe application not found."

        if self.use_supabase:
            rows = self.supa.rest_update(
                "cafe_applications",
                {"id": f"eq.{app_id}"},
                {"status": decision, "review_notes": review_notes, "reviewed_by": admin_user["id"], "reviewed_at": now},
            )
            updated_app = rows[0] if rows else {**target, "status": decision, "review_notes": review_notes}
        else:
            with self._conn() as conn:
                conn.execute(
                    "UPDATE cafe_applications SET status = ?, review_notes = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?",
                    (decision, review_notes, admin_user["id"], now, app_id),
                )
                conn.commit()
            updated_app = {**target, "status": decision, "review_notes": review_notes, "reviewed_at": now}

        linked_user = self.get_profile(target["user_id"]) if target.get("user_id") else self._find_profile_by_email(target["contact_email"])
        if decision == "approved":
            if linked_user:
                new_role = linked_user["role"] if linked_user["role"] == "admin" else "event_manager"
                self._set_profile_role_status(linked_user["id"], role=new_role, account_status="active", verification_status="approved")
            else:
                self._upsert_invite(target["contact_email"], "event_manager", admin_user, f"Approved cafe partner: {target['cafe_name']}")

        self.log_audit(
            admin_user,
            linked_user["id"] if linked_user else app_id,
            target["contact_email"],
            f"cafe_application_{decision}",
            {"cafe_name": target["cafe_name"], "review_notes": review_notes, "promoted_existing_user": bool(linked_user)},
        )
        return updated_app, None

    def provision_cafe_partner(self, payload: dict, admin_user: dict) -> Tuple[Optional[dict], Optional[str]]:
        email = (payload.get("contact_email") or "").strip().lower()
        cafe_name = (payload.get("cafe_name") or "").strip()
        contact_name = (payload.get("contact_name") or cafe_name).strip()
        area_address = (payload.get("area_address") or "Pune").strip()
        if not email or "@" not in email or not cafe_name:
            return None, "Cafe name and valid partner email are required."

        now = utcnow_iso()
        temp_password = (payload.get("temp_password") or "offcampus123").strip()
        user = self._find_profile_by_email(email)
        created_new = False

        if user:
            new_role = user["role"] if user["role"] == "admin" else "event_manager"
            user = self._set_profile_role_status(user["id"], role=new_role, account_status="active", verification_status="approved")
        elif not self.use_supabase:
            uid = str(uuid.uuid4())
            with self._conn() as conn:
                conn.execute(
                    """INSERT INTO profiles (
                        id, email, password_hash, role, account_status, full_name, display_name, college_name,
                        city_area, languages, interests, verification_status, onboarding_completed, bio, created_at, updated_at
                    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                    (
                        uid, email, hash_password(temp_password), "event_manager", "active", contact_name,
                        contact_name.split(" ")[0], cafe_name, payload.get("city") or "Pune",
                        json.dumps(["English"]), json.dumps([]), "approved", 1,
                        f"Cafe partner host at {cafe_name}.", now, now,
                    ),
                )
                conn.commit()
            user = self.get_profile(uid)
            created_new = True
        else:
            self._upsert_invite(email, "event_manager", admin_user, f"Provisioned cafe partner: {cafe_name}")

        app_rec = {
            "id": str(uuid.uuid4()),
            "user_id": user["id"] if user else None,
            "cafe_name": cafe_name,
            "area_address": area_address,
            "city": (payload.get("city") or "Pune").strip(),
            "contact_name": contact_name,
            "contact_email": email,
            "contact_phone": (payload.get("contact_phone") or "").strip(),
            "notes": (payload.get("notes") or "Provisioned directly by admin outreach.").strip(),
            "source": "admin_provisioned",
            "status": "approved",
            "review_notes": "Approved via direct outreach onboarding.",
            "reviewed_by": admin_user["id"],
            "created_at": now,
            "reviewed_at": now,
        }
        if self.use_supabase:
            self.supa.rest_insert("cafe_applications", app_rec)
        else:
            with self._conn() as conn:
                conn.execute(
                    """INSERT INTO cafe_applications (
                        id, user_id, cafe_name, area_address, city, contact_name, contact_email,
                        contact_phone, notes, source, status, review_notes, reviewed_by, created_at, reviewed_at
                    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                    (
                        app_rec["id"], app_rec["user_id"], app_rec["cafe_name"], app_rec["area_address"],
                        app_rec["city"], app_rec["contact_name"], app_rec["contact_email"],
                        app_rec["contact_phone"], app_rec["notes"], app_rec["source"], app_rec["status"],
                        app_rec["review_notes"], app_rec["reviewed_by"], app_rec["created_at"],
                        app_rec["reviewed_at"],
                    ),
                )
                conn.commit()

        self.log_audit(
            admin_user,
            user["id"] if user else app_rec["id"],
            email,
            "cafe_partner_provisioned",
            {"cafe_name": cafe_name, "created_local_account": created_new},
        )
        return {
            "application": app_rec,
            "user": user,
            "created_new": created_new,
            "invite_pending": not bool(user),
        }, None

    # ------------------------------------------------------------------
    # Admin & Team Authority (Last-Admin Guard + Audit Logs)
    # ------------------------------------------------------------------
    def count_active_admins(self) -> int:
        profiles = self.list_profiles()
        return sum(1 for p in profiles if p.get("role") == "admin" and p.get("account_status", "active") == "active")

    def list_team_data(self) -> dict:
        profiles = self.list_profiles()
        for p in profiles:
            p.setdefault("account_status", "active")
        if self.use_supabase:
            invites = self.supa.rest_select("admin_invites", {"select": "*", "order": "created_at.desc"})
        else:
            with self._conn() as conn:
                invites = [dict(r) for r in conn.execute("SELECT * FROM admin_invites ORDER BY created_at DESC").fetchall()]
        return {
            "admins": [p for p in profiles if p.get("role") == "admin"],
            "event_managers": [p for p in profiles if p.get("role") == "event_manager"],
            "students": [p for p in profiles if p.get("role") == "student"],
            "members": profiles,
            "invites": invites,
            "audit_logs": self.list_audit_logs(60),
            "active_admin_count": self.count_active_admins(),
        }

    def promote_team_member(self, email: str, role: str, admin_user: dict, notes: str = "") -> Tuple[Optional[dict], Optional[str]]:
        if role not in ("admin", "event_manager"):
            return None, "Role must be 'admin' or 'event_manager'."
        norm = email.strip().lower()
        if not norm or "@" not in norm:
            return None, "Please enter a valid email address."
        existing = self._find_profile_by_email(norm)
        if existing:
            prev_role = existing.get("role")
            updated = self._set_profile_role_status(existing["id"], role=role, account_status="active")
            self.log_audit(
                admin_user, existing["id"], norm,
                "role_promoted" if role == "admin" else "organizer_granted",
                {"from_role": prev_role, "to_role": role, "notes": notes},
            )
            return {"status": "updated", "user": updated}, None
        invite = self._upsert_invite(norm, role, admin_user, notes)
        self.log_audit(
            admin_user, invite["id"], norm,
            "team_invite_created",
            {"intended_role": role, "notes": notes},
        )
        return {"status": "invited", "invite": invite}, None

    def update_team_member_role(
        self,
        target_user_id: str,
        admin_user: dict,
        new_role: Optional[str] = None,
        new_status: Optional[str] = None,
        reason: str = "",
    ) -> Tuple[Optional[dict], Optional[str]]:
        target = self.get_profile(target_user_id)
        if not target:
            return None, "User not found."

        prev_role = target.get("role", "student")
        prev_status = target.get("account_status", "active")
        final_role = new_role if new_role in ("admin", "event_manager", "student") else prev_role
        final_status = new_status if new_status in ("active", "suspended") else prev_status

        if prev_role == "admin" and prev_status == "active" and (final_role != "admin" or final_status != "active"):
            if self.count_active_admins() <= 1:
                return None, "Cannot demote or suspend the last remaining active admin."

        updated = self._set_profile_role_status(target_user_id, role=final_role, account_status=final_status)
        action = "role_updated"
        if final_status == "suspended" and prev_status != "suspended":
            action = "access_suspended"
        elif final_status == "active" and prev_status == "suspended":
            action = "access_restored"
        elif prev_role == "admin" and final_role != "admin":
            action = "admin_demoted"
        elif prev_role != "admin" and final_role == "admin":
            action = "admin_promoted"

        self.log_audit(
            admin_user, target_user_id, target.get("email", ""),
            action,
            {"from_role": prev_role, "to_role": final_role, "from_status": prev_status, "to_status": final_status, "reason": reason},
        )
        return updated, None
