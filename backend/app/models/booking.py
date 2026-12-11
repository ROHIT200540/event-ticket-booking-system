
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey
from datetime import datetime, timezone

from app.database import Base


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    event_id = Column(
        Integer,
        ForeignKey("events.id"),
        nullable=False,
        index=True
    )

    tickets = Column(Integer, nullable=False)
    total_price = Column(Float, nullable=False)

    booking_date = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    status = Column(
        String(20),
        default="confirmed",
        nullable=False
    )
