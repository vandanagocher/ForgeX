from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import timedelta
import secrets
from ..database import get_db
from ..auth import (verify_password, get_password_hash, create_access_token,
                    get_current_user)
from ..models.user import User
from ..models.github import UserSettings
from ..schemas import UserRegister, UserLogin, Token, UserResponse
from ..config import settings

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
    
    # Create default settings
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
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    return {"access_token": token, "token_type": "bearer"}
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

    user_settings = db.query(UserSettings).filter(
        UserSettings.user_id == user.id
    ).first()

    if not user_settings:
        db.add(UserSettings(user_id=user.id, theme="dark"))
        db.commit()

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
