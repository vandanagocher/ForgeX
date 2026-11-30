from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
import secrets

from ..database import get_db
from ..auth import (
    verify_password,
    get_password_hash,
    create_access_token,
    get_current_user
)
from ..models.user import User
from ..models.github import UserSettings
from ..schemas import UserRegister, UserLogin, Token, UserResponse
from ..config import settings
from ..models.task import AgentTask
from ..models.review import (
    CodeReview,
    PullRequestAnalysis,
    GeneratedTest,
    IncidentReport
)
from ..models.build import BuildDiagnosis

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=UserResponse, status_code=201)
def register(data: UserRegister, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == data.email).first()

    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists"
        )

    hashed = get_password_hash(data.password)

    user = User(
        full_name=data.full_name,
        email=data.email,
        hashed_password=hashed
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    user_settings = UserSettings(user_id=user.id, theme="dark")
    db.add(user_settings)
    db.commit()

    return user


@router.post("/login", response_model=Token)
def login(data: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()

    if not user or not verify_password(data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is disabled"
        )

    token = create_access_token(
        data={"sub": user.email},
        expires_delta=timedelta(
            minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
        )
    )

    return {"access_token": token, "token_type": "bearer"}


def seed_judge_demo_data(db: Session, user: User):
    # Prevent duplicate demo records on subsequent logins
    existing = db.query(AgentTask).filter(
        AgentTask.user_id == user.id
    ).first()

    if existing:
        python_review = db.query(CodeReview).filter(
            CodeReview.user_id == user.id,
            CodeReview.repository_name == "forgex-demo/sample-api"
        ).first()

        typescript_review = db.query(CodeReview).filter(
            CodeReview.user_id == user.id,
            CodeReview.repository_name == "forgex-demo/sample-frontend"
        ).first()

        if python_review:
            python_review.issues = [
                {
                    "id": 1,
                    "severity": "high",
                    "category": "Security",
                    "title": "Missing password verification",
                    "explanation": "The login function does not verify whether the supplied password matches the stored password. This could allow unauthorized users to access accounts.",
                    "suggestion": "Use bcrypt or Argon2 to verify the submitted password against the stored password hash.",
                    "code_snippet": "def login(username, password):\n    return True",
                    "corrected_code": "def login(username, password, stored_hash):\n    return verify_password(password, stored_hash)",
                    "line_reference": "Line 1"
                },
                {
                    "id": 2,
                    "severity": "medium",
                    "category": "Validation",
                    "title": "Missing input validation",
                    "explanation": "The function does not check whether the username and password are empty or contain invalid values before processing the login request.",
                    "suggestion": "Validate both fields, enforce reasonable length limits, and reject invalid input before authentication.",
                    "code_snippet": "def login(username, password):",
                    "corrected_code": "def login(username, password):\n    if not username or not password:\n        raise ValueError('Username and password are required')",
                    "line_reference": "Line 1"
                }
            ]

        if typescript_review:
            typescript_review.issues = [
                {
                    "id": 3,
                    "severity": "low",
                    "category": "Error Handling",
                    "title": "Missing error handling",
                    "explanation": "The fetch request does not check whether the server returned an unsuccessful HTTP response. The application may continue as though the request succeeded.",
                    "suggestion": "Check response.ok and handle unsuccessful responses with an appropriate error message or exception.",
                    "code_snippet": "async function fetchData() {\n    return fetch('/api/data');\n}",
                    "corrected_code": "async function fetchData() {\n    const response = await fetch('/api/data');\n    if (!response.ok) {\n        throw new Error(`Request failed: ${response.status}`);\n    }\n    return response.json();\n}",
                    "line_reference": "Line 1"
                }
            ]

        db.commit()
        return

    now = datetime.utcnow()

    tasks = [
        AgentTask(
            user_id=user.id,
            task_type="code_review",
            task_description="[DEMO] Review authentication module",
            status="completed",
            tools_used=["Code Analyzer", "Security Scanner"],
            output_data={
                "summary": "Found 2 issues. Suggested secure input validation."
            },
            created_at=now - timedelta(hours=5),
            completed_at=now - timedelta(hours=5)
        ),
        AgentTask(
            user_id=user.id,
            task_type="pr_analysis",
            task_description="[DEMO] Analyze pull request #12",
            status="completed",
            tools_used=["GitHub Analyzer"],
            output_data={"recommendation": "comment"},
            created_at=now - timedelta(hours=4),
            completed_at=now - timedelta(hours=4)
        ),
        AgentTask(
            user_id=user.id,
            task_type="build_diagnosis",
            task_description="[DEMO] Diagnose failed CI build",
            status="completed",
            tools_used=["Build Log Analyzer"],
            output_data={"root_cause": "Missing dependency"},
            created_at=now - timedelta(hours=3),
            completed_at=now - timedelta(hours=3)
        ),
        AgentTask(
            user_id=user.id,
            task_type="test_generation",
            task_description="[DEMO] Generate authentication tests",
            status="completed",
            tools_used=["Test Generator", "pytest"],
            output_data={"summary": "Generated sample test cases."},
            created_at=now - timedelta(hours=2),
            completed_at=now - timedelta(hours=2)
        )
    ]

    db.add_all(tasks)
    db.flush()

    db.add_all([
        CodeReview(
            user_id=user.id,
            task_id=tasks[0].id,
            language="Python",
            repository_name="forgex-demo/sample-api",
            file_path="src/auth.py",
            source_code="def login(username, password): return True",
            summary="[DEMO] Authentication review identified security improvements.",
            overall_score=72,
            issues=[
    {
        "id": 1,
        "severity": "high",
        "category": "Security",
        "title": "Missing password verification",
        "explanation": "The login function accepts the username and password but does not verify whether the supplied password matches the stored password. This could allow unauthorized users to access accounts.",
        "suggestion": "Use a secure password-hashing library such as bcrypt or Argon2 to verify the submitted password against the stored password hash.",
        "code_snippet": "def login(username, password):\n    return True",
        "corrected_code": "def login(username, password, stored_hash):\n    return verify_password(password, stored_hash)",
        "line_reference": "Line 1"
    },
    {
        "id": 2,
        "severity": "medium",
        "category": "Validation",
        "title": "Missing input validation",
        "explanation": "The function does not check whether the username and password are empty or contain invalid values before processing the login request.",
        "suggestion": "Validate that both fields are present, enforce reasonable length limits, and reject invalid input before authentication.",
        "code_snippet": "def login(username, password):",
        "corrected_code": "def login(username, password):\n    if not username or not password:\n        raise ValueError('Username and password are required')",
        "line_reference": "Line 1"
    }
]
        ),
        CodeReview(
            user_id=user.id,
            language="TypeScript",
            repository_name="forgex-demo/sample-frontend",
            file_path="src/api.ts",
            source_code="async function fetchData() { return fetch('/api/data'); }",
            summary="[DEMO] API review recommends improved error handling.",
            overall_score=85,
            issues=[
    {
        "id": 3,
        "severity": "low",
        "category": "Error Handling",
        "title": "Missing error handling",
        "explanation": "The fetch request does not check whether the server returned an unsuccessful HTTP response. If the API returns an error such as 404 or 500, the application may continue as though the request succeeded.",
        "suggestion": "Check the response.ok property and handle unsuccessful responses with an appropriate error message or exception.",
        "code_snippet": "async function fetchData() {\n    return fetch('/api/data');\n}",
        "corrected_code": "async function fetchData() {\n    const response = await fetch('/api/data');\n    if (!response.ok) {\n        throw new Error(`Request failed: ${response.status}`);\n    }\n    return response.json();\n}",
        "line_reference": "Line 1"
    }
]
        ),
        PullRequestAnalysis(
            user_id=user.id,
            task_id=tasks[1].id,
            repository_name="forgex-demo/sample-api",
            pr_number=12,
            pr_title="[DEMO] Improve authentication validation",
            pr_url="https://github.com/",
            summary="[DEMO] Sample PR analysis with validation findings.",
            findings=[
                {
                    "severity": "medium",
                    "title": "Input validation needed"
                }
            ],
            recommendation="comment"
        ),
        PullRequestAnalysis(
            user_id=user.id,
            repository_name="forgex-demo/sample-api",
            pr_number=15,
            pr_title="[DEMO] Add API error handling",
            summary="[DEMO] Sample PR with a positive recommendation.",
            findings=[],
            recommendation="approve"
        ),
        BuildDiagnosis(
            user_id=user.id,
            task_id=tasks[2].id,
            repository_name="forgex-demo/sample-api",
            build_logs="[DEMO] ModuleNotFoundError: No module named 'requests'",
            build_status="failed",
            error_category="Dependency Error",
            root_cause="The requests dependency is missing from the environment.",
            suggested_fix="Add requests to requirements.txt and reinstall dependencies.",
            confidence_level="High",
            relevant_log_section="ModuleNotFoundError: No module named 'requests'",
            full_analysis={"demo": True}
        ),
        GeneratedTest(
            user_id=user.id,
            task_id=tasks[3].id,
            language="python",
            framework="pytest",
            source_code="def add(a, b): return a + b",
            generated_code="def test_add():\n    assert add(2, 3) == 5",
            test_cases=[
                {"name": "Normal addition", "status": "passed"},
                {"name": "Negative numbers", "status": "passed"}
            ],
            execution_result={
                "status": "simulated",
                "message": "Illustrative demo result; tests were not executed."
            }
        ),
        IncidentReport(
            user_id=user.id,
            task_id=tasks[2].id,
            incident_text="[DEMO] API response times increased above 5 seconds.",
            severity="high",
            root_cause="Database connection pool exhaustion (simulated).",
            impact="Users experienced delayed API responses.",
            immediate_steps=[
                "Inspect active database connections.",
                "Check application response times."
            ],
            recovery_actions=[
                "Restore available database connections.",
                "Restart affected application workers."
            ],
            prevention_measures=[
                "Monitor connection pool utilization.",
                "Configure connection pool limits."
            ],
            full_report={"demo": True}
        )
    ])

    db.commit()


@router.post("/demo-login", response_model=Token)
def demo_login(db: Session = Depends(get_db)):
    demo_email = "judge@forgex.demo"

    user = db.query(User).filter(User.email == demo_email).first()

    if user and not user.is_demo:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo account is unavailable"
        )

    if not user:
        user = User(
            full_name="Judge Account",
            email=demo_email,
            hashed_password=get_password_hash(secrets.token_urlsafe(32)),
            is_demo=True,
            is_active=True
        )

        db.add(user)
        db.commit()
        db.refresh(user)

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo account is disabled"
        )

    # Get or create default demo settings
    user_settings = db.query(UserSettings).filter(
        UserSettings.user_id == user.id
    ).first()

    if not user_settings:
        db.add(UserSettings(user_id=user.id, theme="dark"))
        db.commit()

    # Seed sample data for the judge account
    seed_judge_demo_data(db, user)

    token = create_access_token(
        data={"sub": user.email},
        expires_delta=timedelta(
            minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
        )
    )

    return {"access_token": token, "token_type": "bearer"}


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.post("/logout")
def logout(current_user: User = Depends(get_current_user)):
    # JWT is stateless; client removes token
    return {"message": "Logged out successfully"}
