
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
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
    existing_event = db.query(Event).filter(
        Event.event_code == event_data.event_code
    ).first()

    if existing_event:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event code already exists"
        )

    event_date = event_data.event_date

    if event_date.tzinfo is None:
        event_date = event_date.replace(tzinfo=timezone.utc)

    if event_date <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Event date must be in the future"
        )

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


# Search upcoming events using optional filters
@router.get(
    "/search",
    response_model=list[EventResponse]
)
def search_events(
    name: str | None = None,
    venue: str | None = None,
    category: str | None = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    min_price: float | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, ge=0),
    db: Session = Depends(get_db)
):
    current_time = datetime.now(timezone.utc)

    query = db.query(Event).filter(
        Event.event_date > current_time
    )

    # Validate date range
    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Start date cannot be after end date"
        )

    # Validate price range
    if (
        min_price is not None
        and max_price is not None
        and min_price > max_price
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Minimum price cannot exceed maximum price"
        )

    # Filter by event name
    if name:
        query = query.filter(Event.name.ilike(f"%{name}%"))

    # Filter by venue
    if venue:
        query = query.filter(Event.venue.ilike(f"%{venue}%"))

    # Filter by category
    if category:
        query = query.filter(Event.category.ilike(f"%{category}%"))

    # Filter by starting date
    if start_date:
        query = query.filter(Event.event_date >= start_date)

    # Filter by ending date
    if end_date:
        query = query.filter(Event.event_date <= end_date)

    # Filter by minimum ticket price
    if min_price is not None:
        query = query.filter(Event.ticket_price >= min_price)

    # Filter by maximum ticket price
    if max_price is not None:
        query = query.filter(Event.ticket_price <= max_price)

    return query.order_by(Event.event_date.asc()).all()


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
