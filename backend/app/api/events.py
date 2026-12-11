
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.event import Event
from app.models.user import User
from app.schemas.event import (
    EventCreate,
    EventUpdate,
    EventResponse,
    SeatAddition
)
from app.core.dependencies import get_current_admin


router = APIRouter(tags=["Events"])


def validate_future_date(event_date: datetime):
    """Ensure that an event is scheduled in the future."""
    if event_date.tzinfo is None:
        event_date = event_date.replace(tzinfo=timezone.utc)
    else:
        event_date = event_date.astimezone(timezone.utc)

    if event_date <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=400,
            detail="Event date must be in the future"
        )


def get_utc_datetime(value: datetime) -> datetime:
    """Convert a datetime value to UTC."""
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)

    return value.astimezone(timezone.utc)


# --------------------------------------------------
# CREATE EVENT - ADMIN ONLY
# --------------------------------------------------

@router.post(
    "/api/events",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED
)
def create_event(
    event_data: EventCreate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    validate_future_date(event_data.event_date)

    existing_event = db.query(Event).filter(
        Event.event_code == event_data.event_code
    ).first()

    if existing_event:
        raise HTTPException(
            status_code=409,
            detail="Event code already exists"
        )

    new_event = Event(**event_data.model_dump())

    db.add(new_event)
    db.commit()
    db.refresh(new_event)

    return new_event


# --------------------------------------------------
# SEARCH EVENTS
# --------------------------------------------------

@router.get(
    "/api/events/search",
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
    now = datetime.now(timezone.utc)

    query = db.query(Event).filter(
        Event.event_date > now
    )

    if start_date and end_date:
        if get_utc_datetime(start_date) > get_utc_datetime(end_date):
            raise HTTPException(
                status_code=400,
                detail="Start date cannot be after end date"
            )

    if min_price is not None and max_price is not None:
        if min_price > max_price:
            raise HTTPException(
                status_code=400,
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


# --------------------------------------------------
# LIST UPCOMING EVENTS
# --------------------------------------------------

@router.get(
    "/api/events",
    response_model=list[EventResponse]
)
def list_upcoming_events(
    db: Session = Depends(get_db)
):
    now = datetime.now(timezone.utc)

    return (
        db.query(Event)
        .filter(Event.event_date > now)
        .order_by(Event.event_date.asc())
        .all()
    )


# --------------------------------------------------
# UPDATE EVENT - ADMIN ONLY
# --------------------------------------------------

@router.put(
    "/api/events/{event_id}",
    response_model=EventResponse
)
def update_event(
    event_id: int,
    event_data: EventUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    event = db.query(Event).filter(
        Event.id == event_id
    ).first()

    if event is None:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    validate_future_date(event_data.event_date)

    existing_event = db.query(Event).filter(
        Event.event_code == event_data.event_code,
        Event.id != event_id
    ).first()

    if existing_event:
        raise HTTPException(
            status_code=409,
            detail="Event code already exists"
        )

    for field, value in event_data.model_dump().items():
        setattr(event, field, value)

    db.commit()
    db.refresh(event)

    return event


# --------------------------------------------------
# DELETE EVENT - ADMIN ONLY
# --------------------------------------------------

@router.delete(
    "/api/events/{event_id}",
    status_code=status.HTTP_204_NO_CONTENT
)
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    event = db.query(Event).filter(
        Event.id == event_id
    ).first()

    if event is None:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    db.delete(event)
    db.commit()

    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --------------------------------------------------
# ADD SEATS - ADMIN ONLY
# --------------------------------------------------

@router.post(
    "/api/events/{event_id}/add-seats",
    response_model=EventResponse
)
def add_event_seats(
    event_id: int,
    seat_data: SeatAddition,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    event = db.query(Event).filter(
        Event.id == event_id
    ).first()

    if event is None:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    event.available_seats += seat_data.seats

    db.commit()
    db.refresh(event)

    return event
