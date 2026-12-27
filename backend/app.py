"""OffCampus Flask API — Cross-college student matching & cafe meetup backend."""

from __future__ import annotations

import mimetypes
import os
import threading
import time
from collections import defaultdict, deque
from functools import wraps
from pathlib import Path
from typing import Callable

from dotenv import load_dotenv
from flask import Flask, Response, g, jsonify, request, send_file
from flask_cors import CORS

load_dotenv()

from db import LOCAL_UPLOAD_DIR, OffCampusStore, verify_local_file_token  # noqa: E402
from matching import run_cohort_matching  # noqa: E402

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 * 1024  # 8 MB ID upload limit

raw_origins = os.getenv(
    "FRONTEND_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
)
allowed_origins = [o.strip() for o in raw_origins.split(",") if o.strip()]
CORS(
    app,
    resources={r"/api/*": {"origins": allowed_origins}},
    supports_credentials=True,
    allow_headers=["Content-Type", "Authorization"],
    methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
)

store = OffCampusStore()
DEMO_MODE = os.getenv("DEMO_MODE", "true" if not store.use_supabase else "false").lower() == "true"

# Lightweight per-IP sliding-window rate limiter for public auth/form routes
_RATE_LOCK = threading.Lock()
_RATE_BUCKETS: dict[str, deque[float]] = defaultdict(deque)


def _client_ip() -> str:
    forwarded = request.headers.get("X-Forwarded-For", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.remote_addr or "unknown"


def rate_limit(max_requests: int, window_seconds: int, key_prefix: str) -> Callable:
    def decorator(fn: Callable) -> Callable:
        @wraps(fn)
        def wrapper(*args, **kwargs):
            now = time.monotonic()
            bucket_key = f"{key_prefix}:{_client_ip()}"
            with _RATE_LOCK:
                dq = _RATE_BUCKETS[bucket_key]
                cutoff = now - window_seconds
                while dq and dq[0] < cutoff:
                    dq.popleft()
                if len(dq) >= max_requests:
                    return jsonify({"error": "Too many requests. Please wait a moment and try again."}), 429
                dq.append(now)
            return fn(*args, **kwargs)

        return wrapper

    return decorator


@app.after_request
def add_security_headers(response: Response) -> Response:
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return response


def _safe_int(value, default: int, min_val: int, max_val: int) -> int | None:
    if value is None or value == "":
        return default
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        return None
    if parsed < min_val or parsed > max_val:
        return None
    return parsed


def _bearer_token() -> str:
    auth = request.headers.get("Authorization", "")
    if auth.lower().startswith("bearer "):
        return auth[7:].strip()
    return ""


def require_auth(fn: Callable) -> Callable:
    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = _bearer_token()
        user = store.authenticate_token(token)
        if not user:
            return jsonify({"error": "Authentication required or account suspended. Please sign in again."}), 401
        if user.get("account_status") == "suspended":
            return jsonify({"error": "Your account access has been suspended."}), 403
        g.user = user
        return fn(*args, **kwargs)

    return wrapper


def _optional_user():
    token = _bearer_token()
    if not token:
        return None
    return store.authenticate_token(token)


def require_roles(*roles: str) -> Callable:
    def decorator(fn: Callable) -> Callable:
        @wraps(fn)
        @require_auth
        def wrapper(*args, **kwargs):
            if g.user.get("role") not in roles:
                return jsonify({"error": "You do not have permission to access this resource."}), 403
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def require_verified(fn: Callable) -> Callable:
    @wraps(fn)
    @require_auth
    def wrapper(*args, **kwargs):
        if g.user.get("role") in ("admin", "event_manager"):
            return fn(*args, **kwargs)
        if g.user.get("verification_status") != "approved":
            return (
                jsonify(
                    {
                        "error": "Your college ID must be approved before accessing matching or event RSVPs.",
                        "code": "VERIFICATION_REQUIRED",
                        "verification_status": g.user.get("verification_status", "unverified"),
                    }
                ),
                403,
            )
        return fn(*args, **kwargs)

    return wrapper


def _base_url() -> str:
    return request.host_url.rstrip("/")


# ----------------------------------------------------------------------------
# Health & Config
# ----------------------------------------------------------------------------
@app.get("/api/health")
def health():
    return jsonify(
        {
            "status": "ok",
            "service": "offcampus-api",
            "mode": "supabase" if store.use_supabase else "local_demo",
            "demo_mode": DEMO_MODE and not store.use_supabase,
        }
    )


# ----------------------------------------------------------------------------
# Auth (Local Demo fallback; production uses Supabase Auth on client)
# ----------------------------------------------------------------------------
@app.post("/api/auth/signup")
@rate_limit(10, 60, "signup")
def auth_signup():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip()
    password = data.get("password") or ""
    full_name = (data.get("full_name") or "").strip()
    display_name = (data.get("display_name") or "").strip()
    if not email or "@" not in email:
        return jsonify({"error": "Please enter a valid email address."}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters."}), 400
    profile, token, err = store.local_signup(email, password, full_name, display_name)
    if err:
        return jsonify({"error": err}), 400
    return jsonify({"user": profile, "access_token": token}), 201


@app.post("/api/auth/login")
@rate_limit(15, 60, "login")
def auth_login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip()
    password = data.get("password") or ""
    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400
    profile, token, err = store.local_login(email, password)
    if err:
        return jsonify({"error": err}), 401
    return jsonify({"user": profile, "access_token": token})


@app.post("/api/auth/demo")
def auth_demo():
    if not (DEMO_MODE and not store.use_supabase):
        return jsonify({"error": "Demo login is disabled in this environment."}), 403
    data = request.get_json(silent=True) or {}
    role = (data.get("role") or "student").strip()
    profile, token, err = store.local_demo_login(role)
    if err:
        return jsonify({"error": err}), 400
    return jsonify({"user": profile, "access_token": token})


@app.get("/api/me")
@require_auth
def get_me():
    latest = store.get_user_latest_verification(g.user["id"])
    if latest and latest.get("storage_path"):
        try:
            latest["signed_url"] = store.create_signed_id_url(latest["storage_path"], _base_url())
        except Exception:
            latest["signed_url"] = ""
    cafe_app = store.get_my_cafe_application(g.user)
    return jsonify({"user": g.user, "latest_verification": latest, "cafe_application": cafe_app})


# ----------------------------------------------------------------------------
# Profile & Student ID Verification Upload
# ----------------------------------------------------------------------------
@app.put("/api/profile")
@app.patch("/api/profile")
@require_auth
def update_my_profile():
    data = request.get_json(silent=True) or {}
    # Profile editing is always allowed, including while pending/rejected review.
    updated = store.update_profile(g.user["id"], data)
    return jsonify({"user": updated})


@app.post("/api/verifications/upload")
@require_auth
def upload_college_id():
    if "file" not in request.files:
        return jsonify({"error": "Please attach your college ID image (PNG, JPG, WebP, or PDF)."}), 400
    file = request.files["file"]
    if not file.filename:
        return jsonify({"error": "No file selected."}), 400
    ext = Path(file.filename).suffix.lower()
    if ext not in (".png", ".jpg", ".jpeg", ".webp", ".pdf"):
        return jsonify({"error": "Supported formats: PNG, JPG, JPEG, WebP, or PDF."}), 400
    file_bytes = file.read()
    if not file_bytes:
        return jsonify({"error": "Uploaded file is empty."}), 400
    mime_type = file.mimetype or mimetypes.guess_type(file.filename)[0] or "application/octet-stream"
    college_name = (request.form.get("college_name") or g.user.get("college_name") or "").strip()

    rec = store.submit_id_verification(g.user["id"], college_name, file_bytes, ext, mime_type)
    try:
        rec["signed_url"] = store.create_signed_id_url(rec["storage_path"], _base_url())
    except Exception:
        rec["signed_url"] = ""
    updated_user = store.get_profile(g.user["id"])
    return jsonify({"verification": rec, "user": updated_user}), 201


@app.get("/api/files/id-preview")
def preview_local_id_file():
    token = request.args.get("token", "")
    storage_path = verify_local_file_token(token)
    if not storage_path:
        return jsonify({"error": "Signed URL is invalid or expired."}), 403
    upload_root = LOCAL_UPLOAD_DIR.resolve()
    target = (LOCAL_UPLOAD_DIR / storage_path).resolve()
    if not target.is_relative_to(upload_root) or not target.exists():
        return jsonify({"error": "File not found."}), 404
    mime = mimetypes.guess_type(str(target))[0] or "application/octet-stream"
    if target.suffix.lower() == ".svg":
        resp = Response(target.read_bytes(), mimetype="image/svg+xml")
        resp.headers["Content-Security-Policy"] = "sandbox"
        return resp
    return send_file(target, mimetype=mime, as_attachment=False)


# ----------------------------------------------------------------------------
# Events (Students view/RSVP; Event Managers & Admins manage + check-in)
# ----------------------------------------------------------------------------
@app.get("/api/events")
@require_auth
def get_events():
    events = store.list_events(viewer_id=g.user["id"])
    return jsonify({"events": events})


@app.get("/api/public/events")
def get_public_events():
    events = store.list_events(viewer_id=None)
    return jsonify({"events": [e for e in events if e.get("status") == "open"][:4]})


@app.post("/api/events/<event_id>/rsvp")
@require_verified
def rsvp_event(event_id: str):
    data = request.get_json(silent=True) or {}
    action = data.get("action", "confirm")
    reg, err = store.rsvp_event(event_id, g.user["id"], action=action)
    if err:
        return jsonify({"error": err}), 400
    return jsonify({"registration": reg})


@app.post("/api/manager/events")
@app.post("/api/organizer/events")
@require_roles("event_manager", "admin")
def manager_create_event():
    data = request.get_json(silent=True) or {}
    if not (data.get("title") and data.get("cafe_name") and data.get("event_date")):
        return jsonify({"error": "Title, cafe name, and date/time are required."}), 400
    capacity = _safe_int(data.get("capacity"), 20, 1, 500)
    duration = _safe_int(data.get("duration_minutes"), 90, 15, 720)
    if capacity is None or duration is None:
        return jsonify({"error": "Capacity must be 1–500 and duration 15–720 minutes."}), 400
    ev = store.create_event({**data, "capacity": capacity, "duration_minutes": duration}, g.user["id"])
    return jsonify({"event": ev}), 201


@app.patch("/api/manager/events/<event_id>")
@app.patch("/api/organizer/events/<event_id>")
@require_roles("event_manager", "admin")
def manager_update_event(event_id: str):
    data = dict(request.get_json(silent=True) or {})
    if "capacity" in data:
        capacity = _safe_int(data.get("capacity"), 20, 1, 500)
        if capacity is None:
            return jsonify({"error": "Capacity must be between 1 and 500."}), 400
        data["capacity"] = capacity
    if "duration_minutes" in data:
        duration = _safe_int(data.get("duration_minutes"), 90, 15, 720)
        if duration is None:
            return jsonify({"error": "Duration must be between 15 and 720 minutes."}), 400
        data["duration_minutes"] = duration
    ev = store.update_event(event_id, data)
    if not ev:
        return jsonify({"error": "Event not found or no valid changes."}), 404
    return jsonify({"event": ev})


@app.get("/api/manager/events/<event_id>/roster")
@app.get("/api/organizer/events/<event_id>/roster")
@require_roles("event_manager", "admin")
def manager_event_roster(event_id: str):
    roster = store.get_event_roster(event_id)
    return jsonify({"roster": roster})


@app.patch("/api/manager/registrations/<reg_id>/checkin")
@app.patch("/api/organizer/registrations/<reg_id>/checkin")
@require_roles("event_manager", "admin")
def manager_toggle_checkin(reg_id: str):
    data = request.get_json(silent=True) or {}
    checked_in = bool(data.get("checked_in", True))
    reg = store.toggle_checkin(reg_id, checked_in)
    if not reg:
        return jsonify({"error": "Registration not found."}), 404
    return jsonify({"registration": reg})


@app.post("/api/manager/events/<event_id>/checkin-code")
@app.post("/api/organizer/events/<event_id>/checkin-code")
@require_roles("event_manager", "admin")
def manager_checkin_by_code(event_id: str):
    data = request.get_json(silent=True) or {}
    code = (data.get("code") or "").strip()
    reg, err = store.checkin_by_code(event_id, code)
    if err:
        return jsonify({"error": err}), 400
    return jsonify({"registration": reg})


# ----------------------------------------------------------------------------
# Cafe Partner Applications (Approval-Gated Organizer Flow)
# ----------------------------------------------------------------------------
@app.post("/api/cafe-applications")
@rate_limit(6, 300, "cafe_apply")
def submit_cafe_application():
    user = _optional_user()
    data = request.get_json(silent=True) or {}
    cafe_name = (data.get("cafe_name") or "").strip()
    area_address = (data.get("area_address") or "").strip()
    contact_name = (data.get("contact_name") or (user or {}).get("full_name") or "").strip()
    contact_email = (data.get("contact_email") or (user or {}).get("email") or "").strip().lower()
    if not (cafe_name and area_address and contact_name and contact_email and "@" in contact_email):
        return jsonify({"error": "Cafe name, area/address, contact name, and valid contact email are required."}), 400
    rec = store.create_cafe_application(
        {**data, "cafe_name": cafe_name, "area_address": area_address, "contact_name": contact_name, "contact_email": contact_email},
        user=user,
    )
    return jsonify({"application": rec}), 201


@app.get("/api/cafe-applications/me")
@require_auth
def my_cafe_application():
    return jsonify({"application": store.get_my_cafe_application(g.user)})


# ----------------------------------------------------------------------------
# Match Groups, Online Group Chat, Poll, Leave & Safety Controls
# ----------------------------------------------------------------------------
@app.get("/api/groups")
@require_auth
def get_my_groups():
    if g.user.get("role") == "admin":
        groups = store.list_match_groups(user_id=g.user["id"], include_all=True)
    else:
        groups = store.list_match_groups(user_id=g.user["id"], include_all=False)
    return jsonify({"groups": groups})


@app.get("/api/groups/<group_id>/messages")
@require_auth
def get_messages(group_id: str):
    if g.user.get("role") != "admin" and not store.is_group_member(group_id, g.user["id"]):
        return jsonify({"error": "You are not a member of this group."}), 403
    messages = store.get_group_messages(group_id)
    return jsonify({"messages": messages})


@app.post("/api/groups/<group_id>/messages")
@require_verified
def post_message(group_id: str):
    if g.user.get("role") != "admin" and not store.is_group_member(group_id, g.user["id"]):
        return jsonify({"error": "You are not a member of this group."}), 403
    data = request.get_json(silent=True) or {}
    body = (data.get("body") or "").strip()
    if not body:
        return jsonify({"error": "Message cannot be empty."}), 400
    msg_type = "icebreaker" if data.get("message_type") == "icebreaker" else "text"
    msg = store.post_group_message(group_id, g.user["id"], body, message_type=msg_type)
    return jsonify({"message": msg}), 201


@app.post("/api/groups/<group_id>/poll")
@require_verified
def vote_group_poll(group_id: str):
    data = request.get_json(silent=True) or {}
    response = data.get("response", "")
    ok = store.update_group_poll(group_id, g.user["id"], response)
    if not ok:
        return jsonify({"error": "Could not update poll response."}), 400
    return jsonify({"ok": True, "response": response})


@app.post("/api/groups/<group_id>/leave")
@require_auth
def leave_match_group(group_id: str):
    display = g.user.get("display_name") or g.user.get("full_name") or "A student"
    ok = store.leave_group(group_id, g.user["id"], display)
    if not ok:
        return jsonify({"error": "You are not currently in this group."}), 400
    return jsonify({"ok": True})


@app.post("/api/reports")
@require_auth
def create_report_or_block():
    data = request.get_json(silent=True) or {}
    if not data.get("category") and data.get("action_type") == "block":
        data["category"] = "safety"
    if not data.get("reason"):
        return jsonify({"error": "Please include a short reason for your report."}), 400
    rec = store.create_report(g.user["id"], data)
    return jsonify({"report": rec}), 201


# ----------------------------------------------------------------------------
# Admin Dashboard: KPIs, ID Queue, Cohort Matching, Moderation Queue
# ----------------------------------------------------------------------------
@app.get("/api/admin/overview")
@require_roles("admin")
def admin_overview():
    return jsonify(
        {
            "stats": store.get_admin_stats(),
            "verifications": store.list_id_verifications(base_api_url=_base_url()),
            "groups": store.list_match_groups(include_all=True),
            "reports": store.list_reports(),
            "students": store.list_profiles(role="student"),
            "cafe_applications": store.list_cafe_applications(),
        }
    )


@app.get("/api/admin/cafe-applications")
@require_roles("admin")
def admin_list_cafe_applications():
    status = request.args.get("status")
    return jsonify({"applications": store.list_cafe_applications(status_filter=status)})


@app.patch("/api/admin/cafe-applications/<app_id>")
@require_roles("admin")
def admin_review_cafe_application(app_id: str):
    data = request.get_json(silent=True) or {}
    decision = (data.get("status") or data.get("decision") or "").strip()
    review_notes = (data.get("review_notes") or data.get("reason") or "").strip()
    if decision == "rejected" and not review_notes:
        return jsonify({"error": "Please include a short rejection note for the cafe partner."}), 400
    updated, err = store.review_cafe_application(app_id, g.user, decision, review_notes)
    if err:
        return jsonify({"error": err}), 400 if "Decision" in err else 404
    return jsonify({"application": updated})


@app.post("/api/admin/cafe-applications/provision")
@require_roles("admin")
def admin_provision_cafe_partner():
    data = request.get_json(silent=True) or {}
    res, err = store.provision_cafe_partner(data, g.user)
    if err:
        return jsonify({"error": err}), 400
    return jsonify(res), 201


@app.get("/api/admin/team")
@require_roles("admin")
def admin_get_team():
    return jsonify(store.list_team_data())


@app.post("/api/admin/team/promote")
@require_roles("admin")
def admin_promote_team():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip()
    role = (data.get("role") or "admin").strip()
    notes = (data.get("notes") or "").strip()
    res, err = store.promote_team_member(email, role, g.user, notes)
    if err:
        return jsonify({"error": err}), 400
    return jsonify(res), 201


@app.patch("/api/admin/team/<user_id>/role")
@require_roles("admin")
def admin_update_team_role(user_id: str):
    data = request.get_json(silent=True) or {}
    new_role = data.get("role")
    new_status = data.get("account_status")
    reason = (data.get("reason") or "").strip()
    updated, err = store.update_team_member_role(user_id, g.user, new_role=new_role, new_status=new_status, reason=reason)
    if err:
        status_code = 409 if "last remaining" in err.lower() else 404 if "not found" in err.lower() else 400
        return jsonify({"error": err}), status_code
    return jsonify({"user": updated})


@app.get("/api/admin/verifications")
@require_roles("admin")
def admin_list_verifications():
    status = request.args.get("status")
    items = store.list_id_verifications(status_filter=status, base_api_url=_base_url())
    return jsonify({"verifications": items})


@app.post("/api/admin/verifications/<verification_id>/review")
@require_roles("admin")
def admin_review_verification(verification_id: str):
    data = request.get_json(silent=True) or {}
    decision = data.get("decision", "")
    reason = (data.get("reason") or "").strip()
    if decision not in ("approved", "rejected"):
        return jsonify({"error": "Decision must be 'approved' or 'rejected'."}), 400
    if decision == "rejected" and not reason:
        return jsonify({"error": "Please provide a clear rejection reason so the student can re-upload."}), 400
    rec = store.review_id_verification(verification_id, g.user["id"], decision, reason)
    if not rec:
        return jsonify({"error": "Verification request not found."}), 404
    return jsonify({"verification": rec})


@app.post("/api/admin/matching/run")
@require_roles("admin")
def admin_run_matching():
    data = request.get_json(silent=True) or {}
    city_area = (data.get("city_area") or "Pune").strip()
    target_size = _safe_int(data.get("target_size"), 4, 2, 6)
    if target_size is None:
        return jsonify({"error": "Target table size must be between 2 and 6."}), 400
    cohort_label = (data.get("cohort_label") or "").strip()
    include_existing = bool(data.get("include_existing", True))

    all_students = store.list_profiles(role="student")
    approved_students = [
        s
        for s in all_students
        if s.get("verification_status") == "approved" and s.get("onboarding_completed")
    ]
    existing_groups = store.list_match_groups(include_all=True)
    if not include_existing:
        active_member_ids = {
            m["user_id"]
            for g_item in existing_groups
            if g_item.get("status") == "active"
            for m in g_item.get("members", [])
        }
        approved_students = [s for s in approved_students if s["id"] not in active_member_ids]

    if len(approved_students) < 2:
        return jsonify({"error": "Need at least 2 approved, onboarded students to form a cafe cohort."}), 400

    blocked = store.get_blocked_pairs()
    proposals = run_cohort_matching(
        approved_students,
        blocked_pairs=blocked,
        existing_count=len(existing_groups),
        city_area=city_area,
        target_size=target_size,
        cohort_label=cohort_label,
    )
    created = [store.create_match_group(p, g.user["id"]) for p in proposals]
    return jsonify({"created_count": len(created), "groups": store.list_match_groups(include_all=True)}), 201


@app.patch("/api/admin/reports/<report_id>")
@require_roles("admin")
def admin_update_report(report_id: str):
    data = request.get_json(silent=True) or {}
    status = data.get("status", "resolved")
    notes = (data.get("admin_notes") or "").strip()
    rec = store.update_report(report_id, g.user["id"], status, notes)
    if not rec:
        return jsonify({"error": "Report not found or invalid status."}), 404
    return jsonify({"report": rec})


if __name__ == "__main__":
    port = int(os.getenv("PORT", "5001"))
    debug_enabled = os.getenv("FLASK_DEBUG", "false").lower() == "true"
    app.run(host="0.0.0.0", port=port, debug=debug_enabled)
