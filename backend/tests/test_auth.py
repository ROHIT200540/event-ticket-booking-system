
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.database import Base, get_db
from app.models.user import User


# Create an isolated test database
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


def test_user_registration_success(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Rohit",
            "email": "rohit@example.com",
            "password": "StrongPass123"
        }
    )

    assert response.status_code == 201
    assert response.json()["email"] == "rohit@example.com"


def test_duplicate_email_registration(client):
    user_data = {
        "name": "Rohit",
        "email": "rohit@example.com",
        "password": "StrongPass123"
    }

    client.post("/api/auth/register", json=user_data)
    response = client.post("/api/auth/register", json=user_data)

    assert response.status_code == 409


def test_password_is_hashed(client):
    client.post(
        "/api/auth/register",
        json={
            "name": "Rohit",
            "email": "rohit@example.com",
            "password": "StrongPass123"
        }
    )

    db = TestingSessionLocal()
    user = db.query(User).filter(
        User.email == "rohit@example.com"
    ).first()

    assert user.hashed_password != "StrongPass123"

    db.close()


def test_login_success(client):
    client.post(
        "/api/auth/register",
        json={
            "name": "Rohit",
            "email": "rohit@example.com",
            "password": "StrongPass123"
        }
    )

    response = client.post(
        "/api/auth/login",
        data={
            "username": "rohit@example.com",
            "password": "StrongPass123"
        }
    )

    assert response.status_code == 200
    assert "access_token" in response.json()
    assert response.json()["token_type"] == "bearer"


def test_login_invalid_password(client):
    client.post(
        "/api/auth/register",
        json={
            "name": "Rohit",
            "email": "rohit@example.com",
            "password": "StrongPass123"
        }
    )

    response = client.post(
        "/api/auth/login",
        data={
            "username": "rohit@example.com",
            "password": "WrongPassword"
        }
    )

    assert response.status_code == 401
