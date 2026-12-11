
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


def create_admin(client):
    client.post(
        "/api/auth/register",
        json={
            "name": "Admin",
            "email": "admin@example.com",
            "password": "StrongPass123"
        }
    )

    db = TestingSessionLocal()
    admin = db.query(User).filter(
        User.email == "admin@example.com"
    ).first()
    admin.is_admin = True
    db.commit()
    db.close()

    response = client.post(
        "/api/auth/login",
        data={
            "username": "admin@example.com",
            "password": "StrongPass123"
        }
    )

    return response.json()["access_token"]


def test_admin_can_create_event(client):
    token = create_admin(client)

    response = client.post(
        "/api/events",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "event_code": "EVT001",
            "name": "Python Conference",
            "venue": "Chennai Trade Centre",
            "category": "Technology",
            "event_date": (
                datetime.now(timezone.utc) + timedelta(days=30)
            ).isoformat(),
            "ticket_price": 499.0,
            "available_seats": 100
        }
    )

    assert response.status_code == 201
    assert response.json()["event_code"] == "EVT001"


def test_normal_user_cannot_create_event(client):
    client.post(
        "/api/auth/register",
        json={
            "name": "Customer",
            "email": "customer@example.com",
            "password": "StrongPass123"
        }
    )

    login = client.post(
        "/api/auth/login",
        data={
            "username": "customer@example.com",
            "password": "StrongPass123"
        }
    )

    token = login.json()["access_token"]

    response = client.post(
        "/api/events",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "event_code": "EVT002",
            "name": "Music Festival",
            "venue": "Chennai",
            "category": "Music",
            "event_date": (
                datetime.now(timezone.utc) + timedelta(days=20)
            ).isoformat(),
            "ticket_price": 299.0,
            "available_seats": 50
        }
    )

    assert response.status_code == 403


def test_duplicate_event_code_rejected(client):
    token = create_admin(client)
    headers = {"Authorization": f"Bearer {token}"}

    event_data = {
        "event_code": "EVT003",
        "name": "Tech Meetup",
        "venue": "Chennai",
        "category": "Technology",
        "event_date": (
            datetime.now(timezone.utc) + timedelta(days=15)
        ).isoformat(),
        "ticket_price": 199.0,
        "available_seats": 40
    }

    first = client.post(
        "/api/events",
        headers=headers,
        json=event_data
    )

    second = client.post(
        "/api/events",
        headers=headers,
        json=event_data
    )

    assert first.status_code == 201
    assert second.status_code == 409

def test_list_upcoming_events(client):
    token = create_admin(client)
    headers = {"Authorization": f"Bearer {token}"}

    event_data = {
        "event_code": "EVT100",
        "name": "Python Conference",
        "venue": "Chennai",
        "category": "Technology",
        "event_date": (
            datetime.now(timezone.utc) + timedelta(days=10)
        ).isoformat(),
        "ticket_price": 499.0,
        "available_seats": 100
    }

    client.post("/api/events", headers=headers, json=event_data)

    response = client.get("/api/events")

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["name"] == "Python Conference"


def test_list_events_excludes_past_events(client):
    token = create_admin(client)
    headers = {"Authorization": f"Bearer {token}"}

    event_data = {
        "event_code": "EVT101",
        "name": "Past Conference",
        "venue": "Chennai",
        "category": "Technology",
        "event_date": (
            datetime.now(timezone.utc) + timedelta(days=5)
        ).isoformat(),
        "ticket_price": 299.0,
        "available_seats": 50
    }

    client.post("/api/events", headers=headers, json=event_data)

    db = TestingSessionLocal()
    event = db.query(Event).filter(
        Event.event_code == "EVT101"
    ).first()

    event.event_date = datetime.now(timezone.utc) - timedelta(days=1)
    db.commit()
    db.close()

    response = client.get("/api/events")

    assert response.status_code == 200
    assert len(response.json()) == 0

def test_search_events_by_name(client):
    token = create_admin(client)
    headers = {"Authorization": f"Bearer {token}"}

    event_data = {
        "event_code": "SEARCH001",
        "name": "Python Developer Conference",
        "venue": "Chennai",
        "category": "Technology",
        "event_date": (
            datetime.now(timezone.utc) + timedelta(days=10)
        ).isoformat(),
        "ticket_price": 499.0,
        "available_seats": 100
    }

    client.post("/api/events", headers=headers, json=event_data)

    response = client.get(
        "/api/events/search",
        params={"name": "Python"}
    )

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["event_code"] == "SEARCH001"


def test_search_events_by_venue_and_category(client):
    token = create_admin(client)
    headers = {"Authorization": f"Bearer {token}"}

    event_data = {
        "event_code": "SEARCH002",
        "name": "Music Night",
        "venue": "Chennai Trade Centre",
        "category": "Music",
        "event_date": (
            datetime.now(timezone.utc) + timedelta(days=12)
        ).isoformat(),
        "ticket_price": 299.0,
        "available_seats": 50
    }

    client.post("/api/events", headers=headers, json=event_data)

    response = client.get(
        "/api/events/search",
        params={
            "venue": "Chennai",
            "category": "Music"
        }
    )

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["name"] == "Music Night"


def test_search_events_by_price_range(client):
    token = create_admin(client)
    headers = {"Authorization": f"Bearer {token}"}

    event_data = {
        "event_code": "SEARCH003",
        "name": "Affordable Tech Meetup",
        "venue": "Chennai",
        "category": "Technology",
        "event_date": (
            datetime.now(timezone.utc) + timedelta(days=15)
        ).isoformat(),
        "ticket_price": 299.0,
        "available_seats": 40
    }

    client.post("/api/events", headers=headers, json=event_data)

    response = client.get(
        "/api/events/search",
        params={
            "min_price": 200,
            "max_price": 400
        }
    )

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["ticket_price"] == 299.0


def test_search_events_by_date_range(client):
    token = create_admin(client)
    headers = {"Authorization": f"Bearer {token}"}

    event_date = datetime.now(timezone.utc) + timedelta(days=20)

    event_data = {
        "event_code": "SEARCH004",
        "name": "Future Conference",
        "venue": "Chennai",
        "category": "Technology",
        "event_date": event_date.isoformat(),
        "ticket_price": 399.0,
        "available_seats": 60
    }

    client.post("/api/events", headers=headers, json=event_data)

    response = client.get(
        "/api/events/search",
        params={
            "start_date": (
                datetime.now(timezone.utc) + timedelta(days=10)
            ).isoformat(),
            "end_date": (
                datetime.now(timezone.utc) + timedelta(days=30)
            ).isoformat()
        }
    )

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["name"] == "Future Conference"

def test_admin_can_update_event(client):
    token = create_admin(client)
    headers = {"Authorization": f"Bearer {token}"}

    event_data = {
        "event_code": "UPDATE001",
        "name": "Original Event",
        "venue": "Chennai",
        "category": "Technology",
        "event_date": (
            datetime.now(timezone.utc) + timedelta(days=20)
        ).isoformat(),
        "ticket_price": 299.0,
        "available_seats": 50
    }

    created = client.post(
        "/api/events", headers=headers, json=event_data
    )
    event_id = created.json()["id"]

    updated_data = {
        "event_code": "UPDATE001",
        "name": "Updated Event",
        "venue": "Bangalore",
        "category": "Technology",
        "event_date": (
            datetime.now(timezone.utc) + timedelta(days=30)
        ).isoformat(),
        "ticket_price": 499.0,
        "available_seats": 100
    }

    response = client.put(
        f"/api/events/{event_id}",
        headers=headers,
        json=updated_data
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Updated Event"
    assert response.json()["ticket_price"] == 499.0


def test_normal_user_cannot_update_event(client):
    admin_token = create_admin(client)
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    event_data = {
        "event_code": "UPDATE002",
        "name": "Protected Event",
        "venue": "Chennai",
        "category": "Technology",
        "event_date": (
            datetime.now(timezone.utc) + timedelta(days=20)
        ).isoformat(),
        "ticket_price": 299.0,
        "available_seats": 50
    }

    created = client.post(
        "/api/events", headers=admin_headers, json=event_data
    )
    event_id = created.json()["id"]

    client.post("/api/auth/register", json={
        "name": "Customer",
        "email": "customer@example.com",
        "password": "StrongPass123"
    })

    login = client.post("/api/auth/login", data={
        "username": "customer@example.com",
        "password": "StrongPass123"
    })

    user_headers = {
        "Authorization": f"Bearer {login.json()['access_token']}"
    }

    response = client.put(
        f"/api/events/{event_id}",
        headers=user_headers,
        json=event_data
    )

    assert response.status_code == 403


def test_update_rejects_duplicate_event_code(client):
    token = create_admin(client)
    headers = {"Authorization": f"Bearer {token}"}

    first_event = {
        "event_code": "UPDATE003",
        "name": "First Event",
        "venue": "Chennai",
        "category": "Technology",
        "event_date": (
            datetime.now(timezone.utc) + timedelta(days=20)
        ).isoformat(),
        "ticket_price": 299.0,
        "available_seats": 50
    }

    second_event = {
        **first_event,
        "event_code": "UPDATE004",
        "name": "Second Event"
    }

    first = client.post(
        "/api/events", headers=headers, json=first_event
    )

    client.post(
        "/api/events", headers=headers, json=second_event
    )

    update_data = {
        **first_event,
        "event_code": "UPDATE004",
        "name": "Changed Event"
    }

    response = client.put(
        f"/api/events/{first.json()['id']}",
        headers=headers,
        json=update_data
    )

    assert response.status_code == 409


def test_update_nonexistent_event(client):
    token = create_admin(client)
    headers = {"Authorization": f"Bearer {token}"}

    update_data = {
        "event_code": "MISSING001",
        "name": "Missing Event",
        "venue": "Chennai",
        "category": "Technology",
        "event_date": (
            datetime.now(timezone.utc) + timedelta(days=20)
        ).isoformat(),
        "ticket_price": 299.0,
        "available_seats": 50
    }

    response = client.put(
        "/api/events/9999",
        headers=headers,
        json=update_data
    )

    assert response.status_code == 404


def test_admin_can_delete_event(client):
    token = create_admin(client)
    headers = {"Authorization": f"Bearer {token}"}

    event_data = {
        "event_code": "DELETE001",
        "name": "Event To Delete",
        "venue": "Chennai",
        "category": "Technology",
        "event_date": (
            datetime.now(timezone.utc) + timedelta(days=20)
        ).isoformat(),
        "ticket_price": 299.0,
        "available_seats": 50
    }

    created = client.post(
        "/api/events", headers=headers, json=event_data
    )
    event_id = created.json()["id"]

    response = client.delete(
        f"/api/events/{event_id}",
        headers=headers
    )

    assert response.status_code == 204

    check = client.get("/api/events")
    assert len(check.json()) == 0


def test_normal_user_cannot_delete_event(client):
    admin_token = create_admin(client)
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    event_data = {
        "event_code": "DELETE002",
        "name": "Protected Event",
        "venue": "Chennai",
        "category": "Technology",
        "event_date": (
            datetime.now(timezone.utc) + timedelta(days=20)
        ).isoformat(),
        "ticket_price": 299.0,
        "available_seats": 50
    }

    created = client.post(
        "/api/events", headers=admin_headers, json=event_data
    )
    event_id = created.json()["id"]

    client.post("/api/auth/register", json={
        "name": "Customer",
        "email": "customer@example.com",
        "password": "StrongPass123"
    })

    login = client.post("/api/auth/login", data={
        "username": "customer@example.com",
        "password": "StrongPass123"
    })

    user_headers = {
        "Authorization": f"Bearer {login.json()['access_token']}"
    }

    response = client.delete(
        f"/api/events/{event_id}",
        headers=user_headers
    )

    assert response.status_code == 403


def test_delete_nonexistent_event(client):
    token = create_admin(client)
    headers = {"Authorization": f"Bearer {token}"}

    response = client.delete(
        "/api/events/9999",
        headers=headers
    )

    assert response.status_code == 404

def test_admin_can_add_seats(client):
    token = create_admin(client)
    headers = {"Authorization": f"Bearer {token}"}

    event_data = {
        "event_code": "SEATS001",
        "name": "Technology Conference",
        "venue": "Chennai",
        "category": "Technology",
        "event_date": (
            datetime.now(timezone.utc) + timedelta(days=20)
        ).isoformat(),
        "ticket_price": 299.0,
        "available_seats": 50
    }

    created = client.post(
        "/api/events", headers=headers, json=event_data
    )
    event_id = created.json()["id"]

    response = client.post(
        f"/api/events/{event_id}/add-seats",
        headers=headers,
        json={"seats": 25}
    )

    assert response.status_code == 200
    assert response.json()["available_seats"] == 75


def test_normal_user_cannot_add_seats(client):
    admin_token = create_admin(client)
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    event_data = {
        "event_code": "SEATS002",
        "name": "Music Festival",
        "venue": "Chennai",
        "category": "Music",
        "event_date": (
            datetime.now(timezone.utc) + timedelta(days=20)
        ).isoformat(),
        "ticket_price": 299.0,
        "available_seats": 50
    }

    created = client.post(
        "/api/events", headers=admin_headers, json=event_data
    )
    event_id = created.json()["id"]

    client.post("/api/auth/register", json={
        "name": "Customer",
        "email": "customer@example.com",
        "password": "StrongPass123"
    })

    login = client.post("/api/auth/login", data={
        "username": "customer@example.com",
        "password": "StrongPass123"
    })

    user_headers = {
        "Authorization": f"Bearer {login.json()['access_token']}"
    }

    response = client.post(
        f"/api/events/{event_id}/add-seats",
        headers=user_headers,
        json={"seats": 10}
    )

    assert response.status_code == 403


def test_add_seats_rejects_zero(client):
    token = create_admin(client)
    headers = {"Authorization": f"Bearer {token}"}

    event_data = {
        "event_code": "SEATS003",
        "name": "Developer Meetup",
        "venue": "Chennai",
        "category": "Technology",
        "event_date": (
            datetime.now(timezone.utc) + timedelta(days=20)
        ).isoformat(),
        "ticket_price": 299.0,
        "available_seats": 50
    }

    created = client.post(
        "/api/events", headers=headers, json=event_data
    )

    response = client.post(
        f"/api/events/{created.json()['id']}/add-seats",
        headers=headers,
        json={"seats": 0}
    )

    assert response.status_code == 422
