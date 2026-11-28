from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, ForeignKey, JSON
from datetime import datetime
from ..database import Base

class BuildDiagnosis(Base):
    __tablename__ = "build_diagnoses"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, nullable=False)
    task_id = Column(Integer, nullable=True)
    build_logs = Column(Text, nullable=False)
    repository_name = Column(String(255), nullable=True)
    build_status = Column(String(50), nullable=True)
    error_category = Column(String(100), nullable=True)
    root_cause = Column(Text, nullable=True)
    suggested_fix = Column(Text, nullable=True)
    confidence_level = Column(String(50), nullable=True)
    relevant_log_section = Column(Text, nullable=True)
    full_analysis = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
