from pydantic import BaseModel, EmailStr, validator
from typing import Optional, List, Any, Dict
from datetime import datetime

# Auth schemas
class UserRegister(BaseModel):
    full_name: str
    email: EmailStr
    password: str
    confirm_password: str

    @validator('full_name')
    def name_must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError('Full name cannot be empty')
        return v.strip()

    @validator('password')
    def password_must_be_strong(cls, v):
        if len(v) < 6:
            raise ValueError('Password must be at least 6 characters')
        return v

    @validator('confirm_password')
    def passwords_must_match(cls, v, values):
        if 'password' in values and v != values['password']:
            raise ValueError('Passwords do not match')
        return v

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str

class UserResponse(BaseModel):
    id: int
    full_name: str
    email: str
    is_active: bool
    is_demo: bool
    created_at: datetime

    class Config:
        from_attributes = True

# Task schemas
class TaskCreate(BaseModel):
    task_type: str
    task_description: str
    input_data: Optional[Dict[str, Any]] = {}

class TaskResponse(BaseModel):
    id: int
    user_id: int
    task_type: str
    task_description: str
    status: str
    tools_used: List[str]
    input_data: Dict[str, Any]
    output_data: Dict[str, Any]
    error_message: Optional[str]
    started_at: Optional[datetime]
    completed_at: Optional[datetime]
    created_at: datetime

    class Config:
        from_attributes = True

class ExecutionStepResponse(BaseModel):
    id: int
    task_id: int
    step_number: int
    step_name: str
    description: Optional[str]
    status: str
    result: Optional[Any]
    error_details: Optional[str]
    started_at: Optional[datetime]
    completed_at: Optional[datetime]

    class Config:
        from_attributes = True

# Code Review schemas
class CodeReviewRequest(BaseModel):
    code: str
    language: str
    repository_name: Optional[str] = None
    file_path: Optional[str] = None

    @validator('code')
    def code_must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError('Code cannot be empty')
        if len(v.strip()) < 10:
            raise ValueError('Code is too short to analyze')
        return v

class CodeReviewResponse(BaseModel):
    id: int
    language: str
    summary: Optional[str]
    issues: List[Any]
    overall_score: Optional[float]
    created_at: datetime
    task_id: Optional[int]

    class Config:
        from_attributes = True

# PR Analysis schemas
class PRAnalysisRequest(BaseModel):
    repository_name: str
    pr_number: int

class PRAnalysisResponse(BaseModel):
    id: int
    repository_name: str
    pr_number: int
    pr_title: Optional[str]
    pr_url: Optional[str]
    summary: Optional[str]
    findings: List[Any]
    recommendation: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True

# Build Diagnosis schemas
class BuildDiagnosisRequest(BaseModel):
    build_logs: str
    repository_name: Optional[str] = None

    @validator('build_logs')
    def logs_must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError('Build logs cannot be empty')
        return v

class BuildDiagnosisResponse(BaseModel):
    id: int
    build_status: Optional[str]
    error_category: Optional[str]
    root_cause: Optional[str]
    suggested_fix: Optional[str]
    confidence_level: Optional[str]
    relevant_log_section: Optional[str]
    full_analysis: Optional[Any]
    created_at: datetime

    class Config:
        from_attributes = True

# Test Generation schemas
class TestGenerationRequest(BaseModel):
    source_code: str
    language: Optional[str] = "python"
    framework: Optional[str] = "pytest"
    repository_name: Optional[str] = None
    file_path: Optional[str] = None

    @validator('source_code')
    def code_must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError('Source code cannot be empty')
        return v

class TestGenerationResponse(BaseModel):
    id: int
    language: str
    framework: str
    generated_code: Optional[str]
    test_cases: List[Any]
    created_at: datetime

    class Config:
        from_attributes = True

# Incident schemas
class IncidentRequest(BaseModel):
    incident_text: str

    @validator('incident_text')
    def text_must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError('Incident description cannot be empty')
        return v

class IncidentResponse(BaseModel):
    id: int
    severity: Optional[str]
    root_cause: Optional[str]
    impact: Optional[str]
    immediate_steps: List[Any]
    recovery_actions: List[Any]
    prevention_measures: List[Any]
    full_report: Optional[Any]
    created_at: datetime

    class Config:
        from_attributes = True

# GitHub schemas
class GitHubConnectRequest(BaseModel):
    token: str
    repo_full_name: str

class RepositoryResponse(BaseModel):
    id: int
    repo_full_name: str
    repo_description: Optional[str]
    default_branch: str
    language: Optional[str]
    is_private: bool
    created_at: datetime

    class Config:
        from_attributes = True

# Settings schemas
class SettingsUpdate(BaseModel):
    theme: Optional[str] = None
    github_token: Optional[str] = None
    groq_model_override: Optional[str] = None
    notifications_enabled: Optional[bool] = None

class SettingsResponse(BaseModel):
    theme: str
    notifications_enabled: bool
    groq_model_override: Optional[str]
    has_github_token: bool

    class Config:
        from_attributes = True
