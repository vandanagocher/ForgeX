import os
import sys
import pytest
from fastapi.testclient import TestClient

# Ensure ForgeX root is on sys.path
ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

# Use an isolated test SQLite database
os.environ["DATABASE_URL"] = "sqlite:///./test_forgex.db"

from backend.main import app  # noqa: E402
from backend.database import engine  # noqa: E402
from backend.services.test_runner import TestExecutionService  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c
    engine.dispose()
    if os.path.exists("test_forgex.db"):
        os.remove("test_forgex.db")


def test_health_and_root(client):
    r_root = client.get("/")
    assert r_root.status_code == 200
    assert r_root.json()["name"] == "ForgeX API"
    assert r_root.json()["tagline"] == "Beyond Code. Into Intelligence."

    r_health = client.get("/health")
    assert r_health.status_code == 200
    assert r_health.json()["status"] == "healthy"


def test_demo_users_not_seeded(client):
    for email in ["alex@forgex.demo", "sarah@forgex.demo"]:
        res = client.post(
            "/api/auth/login",
            json={"email": email, "password": "ForgeX@123"}
        )
        assert res.status_code == 401

def test_register_login_and_validation(client):
    # Password mismatch
    r_mismatch = client.post("/api/auth/register", json={
        "full_name": "Test User",
        "email": "mismatch@example.com",
        "password": "Password123",
        "confirm_password": "Password999"
    })
    assert r_mismatch.status_code == 422

    # Valid registration
    r_reg = client.post("/api/auth/register", json={
        "full_name": "Test Engineer",
        "email": "engineer@example.com",
        "password": "Password123",
        "confirm_password": "Password123"
    })
    assert r_reg.status_code == 201
    assert r_reg.json()["email"] == "engineer@example.com"

    # Duplicate email
    r_dup = client.post("/api/auth/register", json={
        "full_name": "Test Engineer 2",
        "email": "engineer@example.com",
        "password": "Password123",
        "confirm_password": "Password123"
    })
    assert r_dup.status_code == 409

    # Wrong password
    r_bad = client.post("/api/auth/login", json={
        "email": "engineer@example.com",
        "password": "WrongPassword"
    })
    assert r_bad.status_code == 401


def test_user_isolation_and_settings(client):
    users = [
        ("Alex Test", "alex.test@example.com"),
        ("Sarah Test", "sarah.test@example.com")
    ]

    tokens = []

    for name, email in users:
        response = client.post("/api/auth/register", json={
            "full_name": name,
            "email": email,
            "password": "Password123",
            "confirm_password": "Password123"
        })
        assert response.status_code == 201

        login = client.post("/api/auth/login", json={
            "email": email,
            "password": "Password123"
        })
        assert login.status_code == 200
        tokens.append(login.json()["access_token"])

    alex_headers = {"Authorization": f"Bearer {tokens[0]}"}
    sarah_headers = {"Authorization": f"Bearer {tokens[1]}"}

    r_put = client.put(
        "/api/settings",
        json={"theme": "light"},
        headers=alex_headers
    )
    assert r_put.status_code == 200
    assert r_put.json()["theme"] == "light"

    r_sarah = client.get("/api/settings", headers=sarah_headers)
    assert r_sarah.status_code == 200
    assert r_sarah.json()["theme"] == "dark"

    r_invalid = client.put(
        "/api/settings",
        json={"theme": "neon"},
        headers=alex_headers
    )
    assert r_invalid.status_code == 400

def test_input_validation_errors(client):
    registration = client.post("/api/auth/register", json={
        "full_name": "Validation Tester",
        "email": "validation@example.com",
        "password": "Password123",
        "confirm_password": "Password123"
    })
    assert registration.status_code == 201

    login = client.post("/api/auth/login", json={
        "email": "validation@example.com",
        "password": "Password123"
    })
    assert login.status_code == 200

    tok = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {tok}"}

    # Empty code review
    assert client.post("/api/agent/review", json={"code": "   ", "language": "python"}, headers=headers).status_code == 422

    # Short code review
    assert client.post("/api/agent/review", json={"code": "x=1", "language": "python"}, headers=headers).status_code == 422

    # Empty build logs
    assert client.post("/api/agent/diagnose", json={"build_logs": ""}, headers=headers).status_code == 422

    # Too short build logs
    assert client.post("/api/agent/diagnose", json={"build_logs": "err"}, headers=headers).status_code == 400

    # Empty incident
    assert client.post("/api/agent/analyze-incident", json={"incident_text": "   "}, headers=headers).status_code == 422

    # GitHub repos without token
    assert client.get("/api/github/repositories", headers=headers).status_code == 400

def test_restricted_test_runner_safety():
    runner = TestExecutionService()

    # Dangerous code must be rejected
    dangerous_samples = [
        "import os\ndef test_bad():\n    os.system('whoami')",
        "import subprocess\ndef test_bad():\n    subprocess.run(['ls'])",
        "def test_bad():\n    eval('1+1')",
        "def test_bad():\n    open('/etc/passwd')",
        "def test_syntax(:\n    pass",
    ]
    for sample in dangerous_samples:
        res = runner.execute_tests(sample)
        assert res["status"] == "rejected"

    # Safe code must execute and pass
    safe_source = "def add(a, b):\n    return a + b\n"
    safe_test = "from source_module import add\n\ndef test_add():\n    assert add(2, 3) == 5\n"
    res_ok = runner.execute_tests(safe_test, safe_source)
    assert res_ok["status"] == "completed"
    assert res_ok["success"] is True
    assert res_ok["passed"] == 1
    assert res_ok["failed"] == 0
