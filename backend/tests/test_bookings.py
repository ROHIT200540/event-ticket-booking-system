
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.database import Base, get_db
from app.models.user import User
from app.models.event import Event


TEST_DATABASE_URL = "sqlite://"

test_engine = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool
)

TestingSessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=test_engine
)


@pytest.fixture
def client():
    Base.metadata.create_all(bind=test_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)


def create_user(client, name, email):
    client.post("/api/auth/register", json={
        "name": name,
        "email": email,
        "password": "StrongPass123"
    })

    response = client.post("/api/auth/login", data={
        "username": email,
        "password": "StrongPass123"
    })

    return response.json()["access_token"]


def create_admin(client):
    create_user(client, "Admin", "admin@example.com")

    db = TestingSessionLocal()
    admin = db.query(User).filter(
        User.email == "admin@example.com"
    ).first()

    admin.is_admin = True
    db.commit()
    db.close()

    response = client.post("/api/auth/login", data={
        "username": "admin@example.com",
        "password": "StrongPass123"
    })

    return response.json()["access_token"]


def create_event(client, seats=50):
    admin_token = create_admin(client)

    response = client.post(
        "/api/events",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "event_code": "BOOK001",
            "name": "Python Conference",
            "venue": "Chennai",
            "category": "Technology",
            "event_date": (
                datetime.now(timezone.utc) + timedelta(days=20)
            ).isoformat(),
            "ticket_price": 250.0,
            "available_seats": seats
        }
    )

    assert response.status_code == 201
    return response.json()["id"]


def test_user_can_book_tickets(client):
    event_id = create_event(client)
    user_token = create_user(
        client, "Customer", "customer@example.com"
    )

    response = client.post(
        f"/api/events/{event_id}/book",
        headers={"Authorization": f"Bearer {user_token}"},
        json={"tickets": 2}
    )

    assert response.status_code == 201
    assert response.json()["tickets"] == 2
    assert response.json()["total_price"] == 500.0
    assert response.json()["status"] == "confirmed"


def test_booking_decreases_available_seats(client):
    event_id = create_event(client, seats=10)
    user_token = create_user(
        client, "Customer", "customer@example.com"
    )

    client.post(
        f"/api/events/{event_id}/book",
        headers={"Authorization": f"Bearer {user_token}"},
        json={"tickets": 3}
    )

    db = TestingSessionLocal()
    event = db.query(Event).filter(Event.id == event_id).first()

    assert event.available_seats == 7
    db.close()


def test_booking_rejects_more_tickets_than_available(client):
    event_id = create_event(client, seats=2)
    user_token = create_user(
        client, "Customer", "customer@example.com"
    )

    response = client.post(
        f"/api/events/{event_id}/book",
        headers={"Authorization": f"Bearer {user_token}"},
        json={"tickets": 3}
    )

    assert response.status_code == 400


def test_booking_rejects_zero_tickets(client):
    event_id = create_event(client)
    user_token = create_user(
        client, "Customer", "customer@example.com"
    )

    response = client.post(
        f"/api/events/{event_id}/book",
        headers={"Authorization": f"Bearer {user_token}"},
        json={"tickets": 0}
    )

    assert response.status_code == 422


def test_user_can_view_own_bookings(client):
    event_id = create_event(client)
    user_token = create_user(
        client, "Customer", "customer@example.com"
    )

    client.post(
        f"/api/events/{event_id}/book",
        headers={"Authorization": f"Bearer {user_token}"},
        json={"tickets": 2}
    )

    response = client.get(
        "/api/bookings/me",
        headers={"Authorization": f"Bearer {user_token}"}
    )

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["tickets"] == 2


def test_user_can_cancel_own_booking_and_restore_seats(client):
    event_id = create_event(client, seats=10)
    user_token = create_user(
        client, "Customer", "customer@example.com"
    )

    headers = {"Authorization": f"Bearer {user_token}"}

    booking = client.post(
        f"/api/events/{event_id}/book",
        headers=headers,
        json={"tickets": 3}
    )

    booking_id = booking.json()["id"]

    response = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers=headers
    )

    assert response.status_code == 200
    assert response.json()["status"] == "cancelled"

    db = TestingSessionLocal()
    event = db.query(Event).filter(Event.id == event_id).first()

    assert event.available_seats == 10
    db.close()


def test_user_cannot_cancel_another_users_booking(client):
    event_id = create_event(client)

    first_token = create_user(
        client, "First User", "first@example.com"
    )

    second_token = create_user(
        client, "Second User", "second@example.com"
    )

    booking = client.post(
        f"/api/events/{event_id}/book",
        headers={"Authorization": f"Bearer {first_token}"},
        json={"tickets": 1}
    )

    booking_id = booking.json()["id"]

    response = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers={"Authorization": f"Bearer {second_token}"}
    )

    assert response.status_code == 403


def test_booking_cannot_be_cancelled_twice(client):
    event_id = create_event(client)

    user_token = create_user(
        client, "Customer", "customer@example.com"
    )

    headers = {"Authorization": f"Bearer {user_token}"}

    booking = client.post(
        f"/api/events/{event_id}/book",
        headers=headers,
        json={"tickets": 2}
    )

    booking_id = booking.json()["id"]

    first_cancel = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers=headers
    )

    second_cancel = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers=headers
    )

    assert first_cancel.status_code == 200
    assert second_cancel.status_code == 400

def test_cannot_book_past_event(client):
    event_id = create_event(client)
    user_token = create_user(
        client, "Customer", "customer@example.com"
    )

    db = TestingSessionLocal()
    event = db.query(Event).filter(Event.id == event_id).first()
    event.event_date = datetime.now(timezone.utc) - timedelta(days=1)
    db.commit()
    db.close()

    response = client.post(
        f"/api/events/{event_id}/book",
        headers={"Authorization": f"Bearer {user_token}"},
        json={"tickets": 1}
    )

    assert response.status_code == 400


def test_cannot_cancel_booking_after_event_starts(client):
    event_id = create_event(client)
    user_token = create_user(
        client, "Customer", "customer@example.com"
    )

    headers = {"Authorization": f"Bearer {user_token}"}

    booking = client.post(
        f"/api/events/{event_id}/book",
        headers=headers,
        json={"tickets": 2}
    )

    booking_id = booking.json()["id"]

    db = TestingSessionLocal()
    event = db.query(Event).filter(Event.id == event_id).first()
    event.event_date = datetime.now(timezone.utc) - timedelta(minutes=1)
    db.commit()
    db.close()

    response = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers=headers
    )

    assert response.status_code == 400


def test_booking_nonexistent_event(client):
    user_token = create_user(
        client, "Customer", "customer@example.com"
    )

    response = client.post(
        "/api/events/9999/book",
        headers={"Authorization": f"Bearer {user_token}"},
        json={"tickets": 1}
    )

    assert response.status_code == 404


def test_unauthenticated_user_cannot_book(client):
    event_id = create_event(client)

    response = client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 1}
    )

    assert response.status_code == 401
