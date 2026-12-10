"""Application entry point: creates the FastAPI app and wires everything together.

Run from the backend folder:  uvicorn app.main:app --reload
"""

from typing import Annotated

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.crud import ConflictError, NotFoundError
from app.database import get_db
from app.routers import products, reports

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Track products, stock movements and low-stock alerts.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Translate business errors into HTTP responses in one place.
@app.exception_handler(NotFoundError)
def not_found_handler(_: Request, exc: NotFoundError):
    return JSONResponse(status_code=404, content={"detail": str(exc)})


@app.exception_handler(ConflictError)
def conflict_handler(_: Request, exc: ConflictError):
    return JSONResponse(status_code=409, content={"detail": str(exc)})


app.include_router(products.router, prefix="/api")
app.include_router(reports.router, prefix="/api")


@app.get("/api/health", tags=["System"])
def health(db: Annotated[Session, Depends(get_db)]):
    """Used by hosting platforms / monitoring to check the API and database are up."""
    db.execute(text("SELECT 1"))
    return {"status": "ok"}
