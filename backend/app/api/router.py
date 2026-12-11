from fastapi import APIRouter

from app.api.routes import admin, cron, health, requests

api_router = APIRouter(prefix="/api")
api_router.include_router(health.router)
api_router.include_router(requests.router)
api_router.include_router(admin.router)
api_router.include_router(cron.router)
