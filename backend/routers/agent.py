from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from ..database import get_db
from ..auth import get_current_user
from ..models.user import User
from ..models.task import AgentTask, AgentExecutionStep
from ..schemas import TaskResponse, ExecutionStepResponse
from ..agent.controller import AgentController
from ..schemas import (CodeReviewRequest, BuildDiagnosisRequest,
                        TestGenerationRequest, IncidentRequest, PRAnalysisRequest)

router = APIRouter(prefix="/api/agent", tags=["agent"])

def _get_model_override(db: Session, user_id: int) -> Optional[str]:
    from ..models.github import UserSettings
    s = db.query(UserSettings).filter(UserSettings.user_id == user_id).first()
    return s.groq_model_override if s else None

@router.get("/tasks", response_model=List[TaskResponse])
def list_tasks(
    task_type: Optional[str] = None,
    status: Optional[str] = None,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(AgentTask).filter(AgentTask.user_id == current_user.id)
    if task_type:
        query = query.filter(AgentTask.task_type == task_type)
    if status:
        query = query.filter(AgentTask.status == status)
    tasks = query.order_by(AgentTask.created_at.desc()).limit(limit).all()
    return tasks

@router.get("/tasks/{task_id}", response_model=TaskResponse)
def get_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    task = db.query(AgentTask).filter(
        AgentTask.id == task_id,
        AgentTask.user_id == current_user.id
    ).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task

@router.get("/tasks/{task_id}/steps", response_model=List[ExecutionStepResponse])
def get_task_steps(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    task = db.query(AgentTask).filter(
        AgentTask.id == task_id,
        AgentTask.user_id == current_user.id
    ).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    steps = db.query(AgentExecutionStep).filter(
        AgentExecutionStep.task_id == task_id
    ).order_by(AgentExecutionStep.step_number).all()
    return steps

@router.post("/review")
async def run_code_review(
    request: CodeReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    model = _get_model_override(db, current_user.id)
    agent = AgentController(db, current_user.id, model_override=model)
    try:
        result = await agent.run_code_review(
            code=request.code,
            language=request.language,
            repository_name=request.repository_name,
            file_path=request.file_path
        )
        review = result["review"]
        analysis = result["analysis"]
        return {
            "task_id": result["task_id"],
            "review_id": review.id,
            "summary": analysis.get("summary"),
            "overall_score": analysis.get("overall_score"),
            "issues": analysis.get("issues", []),
            "created_at": review.created_at.isoformat()
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Code review failed: {str(e)}")

@router.post("/diagnose")
async def run_build_diagnosis(
    request: BuildDiagnosisRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    model = _get_model_override(db, current_user.id)
    agent = AgentController(db, current_user.id, model_override=model)
    try:
        result = await agent.run_build_diagnosis(
            build_logs=request.build_logs,
            repository_name=request.repository_name
        )
        diagnosis = result["diagnosis"]
        analysis = result["analysis"]
        return {
            "task_id": result["task_id"],
            "diagnosis_id": diagnosis.id,
            "build_status": analysis.get("build_status"),
            "error_category": analysis.get("error_category"),
            "root_cause": analysis.get("root_cause"),
            "suggested_fix": analysis.get("suggested_fix"),
            "confidence_level": analysis.get("confidence_level"),
            "relevant_log_section": analysis.get("relevant_log_section"),
            "regression_tests": analysis.get("regression_tests", []),
            "summary": analysis.get("summary"),
            "created_at": diagnosis.created_at.isoformat()
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Build diagnosis failed: {str(e)}")

@router.post("/generate-tests")
async def run_test_generation(
    request: TestGenerationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    model = _get_model_override(db, current_user.id)
    agent = AgentController(db, current_user.id, model_override=model)
    try:
        result = await agent.run_test_generation(
            source_code=request.source_code,
            language=request.language,
            framework=request.framework,
            repository_name=request.repository_name,
            file_path=request.file_path
        )
        gen_test = result["generated_test"]
        analysis = result["analysis"]
        return {
            "task_id": result["task_id"],
            "test_id": gen_test.id,
            "generated_code": analysis.get("generated_code"),
            "test_cases": analysis.get("test_cases", []),
            "coverage_summary": analysis.get("coverage_summary"),
            "setup_instructions": analysis.get("setup_instructions"),
            "created_at": gen_test.created_at.isoformat()
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Test generation failed: {str(e)}")

@router.post("/execute-tests")
async def execute_tests(
    request: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    test_code = request.get("test_code", "")
    source_code = request.get("source_code")
    if not test_code.strip():
        raise HTTPException(status_code=400, detail="Test code is required")
    
    from ..services.test_runner import TestExecutionService
    runner = TestExecutionService()
    result = runner.execute_tests(test_code, source_code)
    return result

@router.post("/analyze-incident")
async def run_incident_analysis(
    request: IncidentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    model = _get_model_override(db, current_user.id)
    agent = AgentController(db, current_user.id, model_override=model)
    try:
        result = await agent.run_incident_analysis(request.incident_text)
        report = result["report"]
        analysis = result["analysis"]
        return {
            "task_id": result["task_id"],
            "report_id": report.id,
            "severity": analysis.get("severity"),
            "root_cause": analysis.get("root_cause"),
            "impact": analysis.get("impact"),
            "immediate_steps": analysis.get("immediate_steps", []),
            "recovery_actions": analysis.get("recovery_actions", []),
            "prevention_measures": analysis.get("prevention_measures", []),
            "timeline": analysis.get("timeline"),
            "affected_components": analysis.get("affected_components", []),
            "summary": analysis.get("summary"),
            "created_at": report.created_at.isoformat()
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Incident analysis failed: {str(e)}")

@router.post("/analyze-pr")
async def run_pr_analysis(
    request: PRAnalysisRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    model = _get_model_override(db, current_user.id)
    agent = AgentController(db, current_user.id, model_override=model)
    try:
        result = await agent.run_pr_analysis(request.repository_name, request.pr_number)
        pr_analysis = result["pr_analysis"]
        analysis = result["analysis"]
        pr_data = result["pr_data"]
        return {
            "task_id": result["task_id"],
            "analysis_id": pr_analysis.id,
            "pr_title": pr_data.get("title"),
            "pr_url": pr_data.get("html_url"),
            "pr_author": pr_data.get("user", {}).get("login"),
            "summary": analysis.get("summary"),
            "recommendation": analysis.get("recommendation"),
            "risk_level": analysis.get("risk_level"),
            "findings": analysis.get("findings", []),
            "positive_aspects": analysis.get("positive_aspects", []),
            "concerns": analysis.get("concerns", []),
            "review_comment": analysis.get("review_comment"),
            "created_at": pr_analysis.created_at.isoformat()
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PR analysis failed: {str(e)}")

@router.get("/stats")
def get_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from sqlalchemy import func
    from ..models.github import ConnectedRepository, UserSettings
    from ..models.review import CodeReview, PullRequestAnalysis, IncidentReport
    
    total = db.query(func.count(AgentTask.id)).filter(
        AgentTask.user_id == current_user.id
    ).scalar() or 0
    successful = db.query(func.count(AgentTask.id)).filter(
        AgentTask.user_id == current_user.id,
        AgentTask.status == "completed"
    ).scalar() or 0
    failed = db.query(func.count(AgentTask.id)).filter(
        AgentTask.user_id == current_user.id,
        AgentTask.status == "failed"
    ).scalar() or 0
    running = db.query(func.count(AgentTask.id)).filter(
        AgentTask.user_id == current_user.id,
        AgentTask.status == "running"
    ).scalar() or 0
    requires_approval = db.query(func.count(AgentTask.id)).filter(
        AgentTask.user_id == current_user.id,
        AgentTask.status == "requires_approval"
    ).scalar() or 0

    reviews = db.query(CodeReview).filter(CodeReview.user_id == current_user.id).all()
    pr_analyses = db.query(PullRequestAnalysis).filter(PullRequestAnalysis.user_id == current_user.id).all()
    incidents_count = db.query(func.count(IncidentReport.id)).filter(IncidentReport.user_id == current_user.id).scalar() or 0
    issues_detected = (
        sum(len(r.issues or []) for r in reviews)
        + sum(len(p.findings or []) for p in pr_analyses)
        + incidents_count
    )
    
    settings = db.query(UserSettings).filter(UserSettings.user_id == current_user.id).first()
    has_github = bool(settings and settings.github_token)
    
    return {
        "total_tasks": total,
        "successful_tasks": successful,
        "failed_tasks": failed,
        "running_tasks": running,
        "requires_approval_tasks": requires_approval,
        "issues_detected": issues_detected,
        "connected_repos": 1 if has_github else 0,
        "github_connected": has_github
    }

@router.get("/activity")
def get_activity(
    limit: int = 20,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    tasks = db.query(AgentTask).filter(
        AgentTask.user_id == current_user.id
    ).order_by(AgentTask.created_at.desc()).limit(limit).all()
    return tasks

@router.get("/reviews")
def list_reviews(
    limit: int = 20,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from ..models.review import CodeReview
    return db.query(CodeReview).filter(
        CodeReview.user_id == current_user.id
    ).order_by(CodeReview.created_at.desc()).limit(limit).all()

@router.get("/diagnoses")
def list_diagnoses(
    limit: int = 20,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from ..models.build import BuildDiagnosis
    return db.query(BuildDiagnosis).filter(
        BuildDiagnosis.user_id == current_user.id
    ).order_by(BuildDiagnosis.created_at.desc()).limit(limit).all()

@router.get("/tests")
def list_tests(
    limit: int = 20,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from ..models.review import GeneratedTest
    return db.query(GeneratedTest).filter(
        GeneratedTest.user_id == current_user.id
    ).order_by(GeneratedTest.created_at.desc()).limit(limit).all()

@router.get("/incidents")
def list_incidents(
    limit: int = 20,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from ..models.review import IncidentReport
    return db.query(IncidentReport).filter(
        IncidentReport.user_id == current_user.id
    ).order_by(IncidentReport.created_at.desc()).limit(limit).all()

@router.get("/pr-analyses")
def list_pr_analyses(
    limit: int = 20,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from ..models.review import PullRequestAnalysis
    return db.query(PullRequestAnalysis).filter(
        PullRequestAnalysis.user_id == current_user.id
    ).order_by(PullRequestAnalysis.created_at.desc()).limit(limit).all()
