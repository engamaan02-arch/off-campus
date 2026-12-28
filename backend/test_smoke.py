"""Smoke tests for OffCampus Flask API using an isolated temporary SQLite DB."""

from __future__ import annotations

import io
import os
import sys
import tempfile
from pathlib import Path

os.environ.pop("SUPABASE_URL", None)
os.environ.pop("SUPABASE_SERVICE_ROLE_KEY", None)
os.environ["DEMO_MODE"] = "true"
os.environ["APP_SECRET_KEY"] = "smoke-test-secret-key-0123456789"

BACKEND_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(BACKEND_DIR))

import db as db_mod  # noqa: E402
import app as app_mod  # noqa: E402


def run_smoke_tests() -> None:
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp_path = Path(tmpdir)
        db_mod.LOCAL_DB_PATH = tmp_path / "test.db"
        db_mod.LOCAL_UPLOAD_DIR = tmp_path / "uploads"
        app_mod.LOCAL_UPLOAD_DIR = tmp_path / "uploads"
        app_mod.store = db_mod.OffCampusStore()

        client = app_mod.app.test_client()

        # 1. Health & security headers
        r = client.get("/api/health")
        assert r.status_code == 200, r.get_data(as_text=True)
        assert r.headers.get("X-Content-Type-Options") == "nosniff"
        assert r.get_json()["mode"] == "local_demo"

        # 2. Signup new student & verify RBAC blocks admin route
        r = client.post(
            "/api/auth/signup",
            json={"email": "new@coep.edu", "password": "password123", "full_name": "New Student"},
        )
        assert r.status_code == 201, r.get_data(as_text=True)
        student_token = r.get_json()["access_token"]
        student_headers = {"Authorization": f"Bearer {student_token}"}

        r = client.get("/api/admin/overview", headers=student_headers)
        assert r.status_code == 403

        # 3. Unverified student cannot RSVP
        events = client.get("/api/events", headers=student_headers).get_json()["events"]
        assert len(events) >= 1
        ev_id = events[0]["id"]
        r = client.post(f"/api/events/{ev_id}/rsvp", headers=student_headers, json={"action": "confirm"})
        assert r.status_code == 403
        assert r.get_json()["code"] == "VERIFICATION_REQUIRED"

        # 4. Upload PDF college ID & preview with signed URL
        r = client.post(
            "/api/verifications/upload",
            headers=student_headers,
            data={"file": (io.BytesIO(b"%PDF-1.4 sample"), "student_id.pdf"), "college_name": "COEP"},
            content_type="multipart/form-data",
        )
        assert r.status_code == 201, r.get_data(as_text=True)
        ver_id = r.get_json()["verification"]["id"]
        signed_url = r.get_json()["verification"]["signed_url"]
        preview_path = signed_url.split("localhost", 1)[-1] if "localhost" in signed_url else signed_url
        if preview_path.startswith("http"):
            preview_path = "/" + preview_path.split("/", 3)[3]
        pr = client.get(preview_path)
        assert pr.status_code == 200
        assert pr.mimetype == "application/pdf"

        # 5. Admin approves ID
        admin_tok = client.post("/api/auth/demo", json={"role": "admin"}).get_json()["access_token"]
        admin_headers = {"Authorization": f"Bearer {admin_tok}"}
        r = client.post(
            f"/api/admin/verifications/{ver_id}/review",
            headers=admin_headers,
            json={"decision": "approved"},
        )
        assert r.status_code == 200

        # 6. Verified student can RSVP & gets check-in code
        r = client.post(f"/api/events/{ev_id}/rsvp", headers=student_headers, json={"action": "confirm"})
        assert r.status_code == 200, r.get_data(as_text=True)
        code = r.get_json()["registration"]["checkin_code"]
        assert code.startswith("OC-")

        # 7. Organizer checks in student by code & validates numeric input
        mgr_tok = client.post("/api/auth/demo", json={"role": "event_manager"}).get_json()["access_token"]
        mgr_headers = {"Authorization": f"Bearer {mgr_tok}"}
        r = client.post(f"/api/organizer/events/{ev_id}/checkin-code", headers=mgr_headers, json={"code": code})
        assert r.status_code == 200, r.get_data(as_text=True)
        assert r.get_json()["registration"]["checked_in"] is True

        r = client.post(
            "/api/organizer/events",
            headers=mgr_headers,
            json={"title": "Bad", "cafe_name": "Cafe", "event_date": "2027-01-01T10:00:00Z", "capacity": -5},
        )
        assert r.status_code == 400

        # 8. Unauthenticated cafe application does NOT hijack another user's user_id
        r = client.post(
            "/api/cafe-applications",
            json={
                "cafe_name": "Spoof Cafe",
                "area_address": "FC Road",
                "contact_name": "Someone",
                "contact_email": "new@coep.edu",
            },
        )
        assert r.status_code == 201
        assert r.get_json()["application"]["user_id"] is None

        # 9. Admin matching handles invalid target_size & valid run
        r = client.post("/api/admin/matching/run", headers=admin_headers, json={"target_size": "abc"})
        assert r.status_code == 400
        r = client.post("/api/admin/matching/run", headers=admin_headers, json={"city_area": "Pune", "target_size": 4})
        assert r.status_code == 201
        assert r.get_json()["created_count"] >= 1

        # 10. Admin cannot self-demote (400) and DB layer blocks last-admin demotion (409 guard)
        admin_id = client.get("/api/me", headers=admin_headers).get_json()["user"]["id"]
        r = client.patch(f"/api/admin/team/{admin_id}/role", headers=admin_headers, json={"role": "student"})
        assert r.status_code == 400
        _, guard_err = app_mod.store.update_team_member_role(
            admin_id, {"id": "other-admin", "email": "other@offcampus.cafe"}, new_role="student"
        )
        assert guard_err and "last remaining" in guard_err.lower()

        # 11. Group chat + poll work on active group + length limit enforced
        groups = client.get("/api/groups", headers=admin_headers).get_json()["groups"]
        assert len(groups) >= 1
        gid = groups[0]["id"]
        r = client.post(f"/api/groups/{gid}/messages", headers=admin_headers, json={"body": "x" * 1501})
        assert r.status_code == 400
        r = client.post(f"/api/groups/{gid}/messages", headers=admin_headers, json={"body": "Hello table!"})
        assert r.status_code == 201

        # 12. Security headers, missing-Origin ACAO stripped, valid Origin preserved & clean JSON 404
        r404 = client.get("/api/does-not-exist")
        assert r404.status_code == 404
        assert r404.is_json
        assert r404.headers.get("X-Frame-Options") == "DENY"
        assert r404.headers.get("X-Content-Type-Options") == "nosniff"
        assert "default-src 'none'" in (r404.headers.get("Content-Security-Policy") or "")
        assert r404.headers.get("Access-Control-Allow-Origin") is None
        assert r404.headers.get("Access-Control-Allow-Credentials") is None
        r_cors = client.get("/api/health", headers={"Origin": "http://localhost:5173"})
        assert r_cors.headers.get("Access-Control-Allow-Origin") == "http://localhost:5173"

        # 13. Fake PNG / extension mismatch rejected by magic-byte sniffing
        r_fake = client.post(
            "/api/verifications/upload",
            headers=student_headers,
            data={"file": (io.BytesIO(b"<script>alert(1)</script>"), "fake.png"), "college_name": "COEP"},
            content_type="multipart/form-data",
        )
        assert r_fake.status_code == 400
        r_mismatch = client.post(
            "/api/verifications/upload",
            headers=student_headers,
            data={"file": (io.BytesIO(b"%PDF-1.4 fake"), "fake.png"), "college_name": "COEP"},
            content_type="multipart/form-data",
        )
        assert r_mismatch.status_code == 400

        # 14. Admin self-suspend/demote blocked even before last-admin check
        r_self = client.patch(f"/api/admin/team/{admin_id}/role", headers=admin_headers, json={"account_status": "suspended"})
        assert r_self.status_code == 400

        # 15. Optional ADMIN_EMAIL_ALLOWLIST locks out non-allowlisted admins
        old_allow = app_mod.ADMIN_EMAIL_ALLOWLIST
        try:
            app_mod.ADMIN_EMAIL_ALLOWLIST = {"owner@offcampus.cafe"}
            r_deny = client.get("/api/admin/overview", headers=admin_headers)
            assert r_deny.status_code == 403
        finally:
            app_mod.ADMIN_EMAIL_ALLOWLIST = old_allow

        # 16. Production mode hard-locks demo & local auth routes
        old_prod = app_mod.IS_PRODUCTION
        try:
            app_mod.IS_PRODUCTION = True
            assert client.post("/api/auth/demo", json={"role": "admin"}).status_code == 403
            assert client.post("/api/auth/login", json={"email": "a@b.com", "password": "password123"}).status_code == 403
            assert client.post("/api/auth/signup", json={"email": "a@b.com", "password": "password123"}).status_code == 403
        finally:
            app_mod.IS_PRODUCTION = old_prod

        # 17. Multi-select drink/budget + custom values + preferred_group_size=0 (Any size)
        r_pref = client.patch(
            "/api/profile",
            headers=student_headers,
            json={
                "drink_preference": "coffee, matcha, Hot chocolate",
                "budget_band": "150-300, Any budget",
                "preferred_group_size": 0,
            },
        )
        assert r_pref.status_code == 200
        pu = r_pref.get_json()["user"]
        assert pu["drink_preference"] == "coffee, matcha, Hot chocolate"
        assert pu["budget_band"] == "150-300, Any budget"
        assert pu["preferred_group_size"] == 0

        # 18. Live /api/campuses returns aggregate real campuses only (no PII)
        r_camp = client.get("/api/campuses", headers=student_headers)
        assert r_camp.status_code == 200
        camps = r_camp.get_json()["campuses"]
        assert len(camps) >= 1
        assert "student_count" in camps[0]
        assert "email" not in camps[0]

        # 19. User-created communities: starts empty, create & leave/join work
        assert client.get("/api/communities", headers=student_headers).get_json()["communities"] == []
        r_comm = client.post(
            "/api/communities",
            headers=student_headers,
            json={"name": "Pune Indie Films", "category": "Culture & Arts", "description": "Weekend cinema talks", "tags": "cinema,indie"},
        )
        assert r_comm.status_code == 201
        comm = r_comm.get_json()["community"]
        assert comm["joined"] is True and comm["member_count"] == 1
        assert client.post(f"/api/communities/{comm['id']}/membership", headers=student_headers, json={"action": "leave"}).status_code == 200
        assert client.get("/api/communities", headers=student_headers).get_json()["communities"][0]["member_count"] == 0

    print("ALL 19 SECURITY & SMOKE TESTS PASSED")


if __name__ == "__main__":
    run_smoke_tests()
