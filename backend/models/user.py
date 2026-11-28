from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from ..database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(255), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    is_active = Column(Boolean, default=True)
    is_demo = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    tasks = relationship("AgentTask", back_populates="user", cascade="all, delete-orphan")
    repositories = relationship("ConnectedRepository", back_populates="user", cascade="all, delete-orphan")
    code_reviews = relationship("CodeReview", back_populates="user", cascade="all, delete-orphan")
    pr_analyses = relationship("PullRequestAnalysis", back_populates="user", cascade="all, delete-orphan")
    generated_tests = relationship("GeneratedTest", back_populates="user", cascade="all, delete-orphan")
    incident_reports = relationship("IncidentReport", back_populates="user", cascade="all, delete-orphan")
    settings = relationship("UserSettings", back_populates="user", uselist=False, cascade="all, delete-orphan")
