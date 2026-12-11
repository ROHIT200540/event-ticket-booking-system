
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.event import Event
from app.models.user import User
from app.schemas.event import EventCreate, EventResponse
from app.core.dependencies import get_current_admin


router = APIRouter(
    prefix="/api/events",
    tags=["Events"]
)


# Create a new event (Admin only)
@router.post(
    "",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED
)
def create_event(
    event_data: EventCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    # Check whether the event code already exists
    existing_event = db.query(Event).filter(
        Event.event_code == event_data.event_code
    ).first()

    if existing_event:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event code already exists"
        )

    # Ensure the event date is in the future
    event_date = event_data.event_date

    if event_date.tzinfo is None:
        event_date = event_date.replace(tzinfo=timezone.utc)

    if event_date <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Event date must be in the future"
        )

    # Create and save the event
    new_event = Event(
        event_code=event_data.event_code,
        name=event_data.name,
        venue=event_data.venue,
        category=event_data.category,
        event_date=event_date,
        ticket_price=event_data.ticket_price,
        available_seats=event_data.available_seats
    )

    db.add(new_event)
    db.commit()
    db.refresh(new_event)

    return new_event


# Get all upcoming events
@router.get(
    "",
    response_model=list[EventResponse]
)
def list_upcoming_events(
    db: Session = Depends(get_db)
):
    current_time = datetime.now(timezone.utc)

    events = (
        db.query(Event)
        .filter(Event.event_date > current_time)
        .order_by(Event.event_date.asc())
        .all()
    )

    return events
