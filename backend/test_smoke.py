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

        # 10. Last remaining active admin cannot be demoted
        admin_id = client.get("/api/me", headers=admin_headers).get_json()["user"]["id"]
        r = client.patch(f"/api/admin/team/{admin_id}/role", headers=admin_headers, json={"role": "student"})
        assert r.status_code == 409

        # 11. Group chat + poll work on active group
        groups = client.get("/api/groups", headers=admin_headers).get_json()["groups"]
        assert len(groups) >= 1
        gid = groups[0]["id"]
        r = client.post(f"/api/groups/{gid}/messages", headers=admin_headers, json={"body": "Hello table!"})
        assert r.status_code == 201

    print("ALL 11 SMOKE TESTS PASSED")


if __name__ == "__main__":
    run_smoke_tests()
