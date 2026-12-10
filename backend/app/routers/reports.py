from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app import crud
from app.database import get_db
from app.schemas import DashboardStats, MovementRead

router = APIRouter(tags=["Reports"])

DB = Annotated[Session, Depends(get_db)]


@router.get("/dashboard", response_model=DashboardStats)
def dashboard(db: DB):
    """Headline numbers: product count, units, stock value, low / out of stock."""
    return crud.dashboard_stats(db)


@router.get("/movements", response_model=list[MovementRead])
def recent_movements(db: DB, limit: Annotated[int, Query(ge=1, le=500)] = 20):
    """Latest stock movements across all products (the activity feed)."""
    return crud.list_movements(db, limit=limit)
