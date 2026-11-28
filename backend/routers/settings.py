from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..auth import get_current_user
from ..models.user import User
from ..models.github import UserSettings
from ..schemas import SettingsUpdate, SettingsResponse

router = APIRouter(prefix="/api/settings", tags=["settings"])

@router.get("", response_model=SettingsResponse)
def get_settings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    settings = db.query(UserSettings).filter(
        UserSettings.user_id == current_user.id
    ).first()
    if not settings:
        settings = UserSettings(user_id=current_user.id)
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return SettingsResponse(
        theme=settings.theme,
        notifications_enabled=settings.notifications_enabled,
        groq_model_override=settings.groq_model_override,
        has_github_token=bool(settings.github_token)
    )

@router.put("", response_model=SettingsResponse)
def update_settings(
    data: SettingsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    settings = db.query(UserSettings).filter(
        UserSettings.user_id == current_user.id
    ).first()
    if not settings:
        settings = UserSettings(user_id=current_user.id)
        db.add(settings)
    
    if data.theme is not None:
        if data.theme not in ["light", "dark"]:
            raise HTTPException(status_code=400, detail="Theme must be 'light' or 'dark'")
        settings.theme = data.theme
    if data.github_token is not None:
        settings.github_token = data.github_token if data.github_token.strip() else None
    if data.groq_model_override is not None:
        settings.groq_model_override = data.groq_model_override if data.groq_model_override.strip() else None
    if data.notifications_enabled is not None:
        settings.notifications_enabled = data.notifications_enabled
    
    db.commit()
    db.refresh(settings)
    return SettingsResponse(
        theme=settings.theme,
        notifications_enabled=settings.notifications_enabled,
        groq_model_override=settings.groq_model_override,
        has_github_token=bool(settings.github_token)
    )
