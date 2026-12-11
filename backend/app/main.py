from fastapi import FastAPI

from app.api.auth import router as auth_router
from app.database import Base, engine
from app.models.user import User

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Event Ticket Booking System",
    description="Incubyte Event Ticket Booking API",
    version="1.0.0"
)

app.include_router(auth_router)


@app.get("/")
def home():
    return {
        "message": "Event Ticket Booking System API is running"
    }


@app.get("/health")
def health():
    return {"status": "healthy"}