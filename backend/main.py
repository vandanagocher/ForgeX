from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import logging

from .config import settings
from .database import init_db
from .routers import auth, github, agent, settings as settings_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="ForgeX API",
    description="Beyond Code. Into Intelligence. - AI-powered developer workflow platform",
    version="1.0.0"
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL, "http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router)
app.include_router(github.router)
app.include_router(agent.router)
app.include_router(settings_router.router)

@app.on_event("startup")
async def startup_event():
    logger.info("ForgeX API starting up...")
    init_db()
    await seed_demo_users()
    logger.info("ForgeX API ready!")

async def seed_demo_users():
    """Seed demo accounts into the database."""
    from .database import SessionLocal
    from .models.user import User
    from .models.github import UserSettings
    from .auth import get_password_hash
    
    db = SessionLocal()
    try:
        demo_users = [
            {
                "full_name": "Alex Morgan",
                "email": "alex@forgex.demo",
                "password": "ForgeX@123",
                "is_demo": True
            },
            {
                "full_name": "Sarah Chen",
                "email": "sarah@forgex.demo",
                "password": "ForgeX@123",
                "is_demo": True
            }
        ]
        
        for demo in demo_users:
            existing = db.query(User).filter(User.email == demo["email"]).first()
            if not existing:
                user = User(
                    full_name=demo["full_name"],
                    email=demo["email"],
                    hashed_password=get_password_hash(demo["password"]),
                    is_demo=True,
                    is_active=True
                )
                db.add(user)
                db.commit()
                db.refresh(user)
                
                user_settings = UserSettings(user_id=user.id, theme="dark")
                db.add(user_settings)
                db.commit()
                logger.info(f"Demo user seeded: {demo['email']}")
            else:
                logger.info(f"Demo user already exists: {demo['email']}")
    finally:
        db.close()

@app.get("/")
def root():
    return {
        "name": "ForgeX API",
        "tagline": "Beyond Code. Into Intelligence.",
        "version": "1.0.0",
        "status": "operational"
    }

@app.get("/health")
def health():
    return {"status": "healthy"}
