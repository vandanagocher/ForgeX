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
    init_db()
    logger.info("ForgeX API ready!")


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
