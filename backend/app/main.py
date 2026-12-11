
from fastapi import FastAPI

from app.database import Base, engine
from app.models import User, Event, Booking

from app.api.auth import router as auth_router
from app.api.events import router as events_router
from app.api.bookings import router as bookings_router


Base.metadata.create_all(bind=engine)


app = FastAPI(
    title="Event Ticket Booking System",
    description="Incubyte Event Ticket Booking API",
    version="1.0.0"
)

app.include_router(auth_router)
app.include_router(events_router)
app.include_router(bookings_router)


@app.get("/")
def home():
    return {
        "message": "Event Ticket Booking System API is running"
    }


@app.get("/health")
def health():
    return {"status": "healthy"}
