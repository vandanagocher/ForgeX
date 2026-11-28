from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, Float, ForeignKey, JSON
from sqlalchemy.orm import relationship
from datetime import datetime
from ..database import Base

class CodeReview(Base):
    __tablename__ = "code_reviews"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    task_id = Column(Integer, ForeignKey("agent_tasks.id"), nullable=True)
    language = Column(String(100), nullable=False)
    source_code = Column(Text, nullable=False)
    repository_name = Column(String(255), nullable=True)
    file_path = Column(String(500), nullable=True)
    summary = Column(Text, nullable=True)
    issues = Column(JSON, default=list)
    overall_score = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="code_reviews")


class PullRequestAnalysis(Base):
    __tablename__ = "pull_request_analyses"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    task_id = Column(Integer, ForeignKey("agent_tasks.id"), nullable=True)
    repository_name = Column(String(255), nullable=False)
    pr_number = Column(Integer, nullable=False)
    pr_title = Column(String(500), nullable=True)
    pr_url = Column(String(500), nullable=True)
    summary = Column(Text, nullable=True)
    findings = Column(JSON, default=list)
    recommendation = Column(String(100), nullable=True)  # approve, request_changes, comment
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="pr_analyses")


class GeneratedTest(Base):
    __tablename__ = "generated_tests"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    task_id = Column(Integer, ForeignKey("agent_tasks.id"), nullable=True)
    source_code = Column(Text, nullable=False)
    language = Column(String(100), default="python")
    framework = Column(String(100), default="pytest")
    generated_code = Column(Text, nullable=True)
    test_cases = Column(JSON, default=list)
    execution_result = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="generated_tests")


class IncidentReport(Base):
    __tablename__ = "incident_reports"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    task_id = Column(Integer, ForeignKey("agent_tasks.id"), nullable=True)
    incident_text = Column(Text, nullable=False)
    severity = Column(String(50), nullable=True)  # critical, high, medium, low
    root_cause = Column(Text, nullable=True)
    impact = Column(Text, nullable=True)
    immediate_steps = Column(JSON, default=list)
    recovery_actions = Column(JSON, default=list)
    prevention_measures = Column(JSON, default=list)
    full_report = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="incident_reports")
