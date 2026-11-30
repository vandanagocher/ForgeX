from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from ..database import get_db
from ..auth import get_current_user
from ..models.user import User
from ..models.github import ConnectedRepository, UserSettings
from ..integrations.github import GitHubService
from ..schemas import GitHubConnectRequest, RepositoryResponse

router = APIRouter(prefix="/api/github", tags=["github"])


def _get_user_token(db: Session, user_id: int) -> Optional[str]:
    user = db.query(User).filter(User.id == user_id).first()

    if user and user.is_demo:
        return None

    settings = db.query(UserSettings).filter(
        UserSettings.user_id == user_id
    ).first()

    return settings.github_token if settings else None


def _block_demo_github_access(current_user: User):
    if current_user.is_demo:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="GitHub account connections are disabled for the shared judge demo."
        )
@router.post("/validate-token")
async def validate_github_token(
    request: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    token = request.get("token", "").strip()
    if not token:
        raise HTTPException(status_code=400, detail="Token is required")
    _block_demo_github_access(current_user)
    
    try:
        gh = GitHubService(token)
        user_data = await gh.validate_token()
        return {
            "valid": True,
            "github_username": user_data.get("login"),
            "github_name": user_data.get("name"),
            "public_repos": user_data.get("public_repos"),
            "private_repos": user_data.get("total_private_repos", 0)
        }
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to validate token: {str(e)}")

@router.post("/connect")
async def connect_github(
    request: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    token = request.get("token", "").strip()
    if not token:
        raise HTTPException(status_code=400, detail="GitHub token is required")
    _block_demo_github_access(current_user)
    try:
        gh = GitHubService(token)
        await gh.validate_token()
        
        # Save token in user settings
        user_settings = db.query(UserSettings).filter(
            UserSettings.user_id == current_user.id
        ).first()
        if not user_settings:
            user_settings = UserSettings(user_id=current_user.id)
            db.add(user_settings)
        user_settings.github_token = token
        db.commit()
        
        return {"message": "GitHub account connected successfully"}
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))

@router.delete("/disconnect")
def disconnect_github(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    _block_demo_github_access(current_user)
    user_settings = db.query(UserSettings).filter(
        UserSettings.user_id == current_user.id
    ).first()
    if user_settings:
        user_settings.github_token = None
        db.commit()
    
    # Also remove connected repos
    db.query(ConnectedRepository).filter(
        ConnectedRepository.user_id == current_user.id
    ).delete()
    db.commit()
    
    return {"message": "GitHub account disconnected"}

@router.get("/repositories")
async def list_repositories(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    token = _get_user_token(db, current_user.id)
    if not token:
        raise HTTPException(status_code=400, detail="No GitHub token configured. Please connect GitHub first.")
    
    try:
        gh = GitHubService(token)
        repos = await gh.get_repositories()
        return [
            {
                "full_name": r["full_name"],
                "name": r["name"],
                "description": r.get("description"),
                "language": r.get("language"),
                "private": r["private"],
                "default_branch": r.get("default_branch", "main"),
                "stargazers_count": r.get("stargazers_count", 0),
                "updated_at": r.get("updated_at"),
                "html_url": r.get("html_url"),
            }
            for r in repos
        ]
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch repositories: {str(e)}")

@router.get("/repositories/{owner}/{repo}")
async def get_repository(
    owner: str,
    repo: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    token = _get_user_token(db, current_user.id)
    if not token:
        raise HTTPException(status_code=400, detail="No GitHub token configured")
    
    try:
        gh = GitHubService(token)
        repo_data = await gh.get_repository(f"{owner}/{repo}")
        branches = await gh.get_branches(f"{owner}/{repo}")
        commits = await gh.get_commits(f"{owner}/{repo}", per_page=5)
        return {
            "repository": repo_data,
            "branches": branches,
            "recent_commits": commits
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/repositories/{owner}/{repo}/contents")
async def get_contents(
    owner: str,
    repo: str,
    path: str = "",
    ref: str = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    token = _get_user_token(db, current_user.id)
    if not token:
        raise HTTPException(status_code=400, detail="No GitHub token configured")
    
    try:
        gh = GitHubService(token)
        contents = await gh.get_contents(f"{owner}/{repo}", path, ref)
        return contents
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/repositories/{owner}/{repo}/file")
async def get_file(
    owner: str,
    repo: str,
    path: str,
    ref: str = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    token = _get_user_token(db, current_user.id)
    if not token:
        raise HTTPException(status_code=400, detail="No GitHub token configured")
    
    try:
        gh = GitHubService(token)
        content = await gh.get_file_content(f"{owner}/{repo}", path, ref)
        return {"content": content, "path": path}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/repositories/{owner}/{repo}/pulls")
async def get_pull_requests(
    owner: str,
    repo: str,
    state: str = "open",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    token = _get_user_token(db, current_user.id)
    if not token:
        raise HTTPException(status_code=400, detail="No GitHub token configured")
    
    try:
        gh = GitHubService(token)
        prs = await gh.get_pull_requests(f"{owner}/{repo}", state)
        return prs
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/repositories/{owner}/{repo}/pulls/{pr_number}")
async def get_pull_request_detail(
    owner: str,
    repo: str,
    pr_number: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    token = _get_user_token(db, current_user.id)
    if not token:
        raise HTTPException(status_code=400, detail="No GitHub token configured")
    
    try:
        gh = GitHubService(token)
        pr_data = await gh.get_pull_request(f"{owner}/{repo}", pr_number)
        files = await gh.get_pr_files(f"{owner}/{repo}", pr_number)
        return {"pull_request": pr_data, "files": files}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/status")
def github_status(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    token = _get_user_token(db, current_user.id)
    return {"connected": bool(token)}
