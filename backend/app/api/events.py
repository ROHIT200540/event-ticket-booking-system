
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.event import Event
from app.models.user import User
from app.schemas.event import EventCreate, EventUpdate, EventResponse
from app.core.dependencies import get_current_admin


router = APIRouter(
    prefix="/api/events",
    tags=["Events"]
)


def validate_future_date(event_date: datetime) -> datetime:
    """Ensure the event date is in the future and timezone-aware."""
    if event_date.tzinfo is None:
        event_date = event_date.replace(tzinfo=timezone.utc)

    if event_date <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Event date must be in the future"
        )

    return event_date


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

    event_date = validate_future_date(event_data.event_date)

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

    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Start date cannot be after end date"
        )

    if (
        min_price is not None
        and max_price is not None
        and min_price > max_price
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Minimum price cannot exceed maximum price"
        )

    if name:
        query = query.filter(Event.name.ilike(f"%{name}%"))

    if venue:
        query = query.filter(Event.venue.ilike(f"%{venue}%"))

    if category:
        query = query.filter(Event.category.ilike(f"%{category}%"))

    if start_date:
        query = query.filter(Event.event_date >= start_date)

    if end_date:
        query = query.filter(Event.event_date <= end_date)

    if min_price is not None:
        query = query.filter(Event.ticket_price >= min_price)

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

    return (
        db.query(Event)
        .filter(Event.event_date > current_time)
        .order_by(Event.event_date.asc())
        .all()
    )


# Update an event (Admin only)
@router.put(
    "/{event_id}",
    response_model=EventResponse
)
def update_event(
    event_id: int,
    event_data: EventUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    event = db.query(Event).filter(
        Event.id == event_id
    ).first()

    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found"
        )

    duplicate_event = db.query(Event).filter(
        Event.event_code == event_data.event_code,
        Event.id != event_id
    ).first()

    if duplicate_event:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event code already exists"
        )

    event_date = validate_future_date(event_data.event_date)

    event.event_code = event_data.event_code
    event.name = event_data.name
    event.venue = event_data.venue
    event.category = event_data.category
    event.event_date = event_date
    event.ticket_price = event_data.ticket_price
    event.available_seats = event_data.available_seats

    db.commit()
    db.refresh(event)

    return event


# Delete an event (Admin only)
@router.delete(
    "/{event_id}",
    status_code=status.HTTP_204_NO_CONTENT
)
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    event = db.query(Event).filter(
        Event.id == event_id
    ).first()

    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found"
        )

    db.delete(event)
    db.commit()

    return Response(status_code=status.HTTP_204_NO_CONTENT)
