# Evently — Event Ticket Booking System

An event discovery and ticket-booking application built for the Incubyte Event Ticket Booking assessment. The project contains a FastAPI REST API, a SQLite database, and a React single-page frontend.

## Features

### User features
- Register and log in using email and password.
- JWT-based authentication.
- View upcoming events.
- Search and filter events.
- Book available tickets and view booking details.
- View personal bookings and cancel eligible bookings.
- Booking cancellation restores the event's available seat count.

### Admin features
- Create, update, and delete events.
- Add seats to an existing event.
- Admin-only event management endpoints and dashboard.

### Business rules implemented
- Event codes must be unique.
- Events must be in the future when created.
- Ticket quantities must be valid and cannot exceed available seats.
- Users cannot book past events.
- Booking records store the user, event, ticket quantity, total price, booking time, and status.
- Users can only cancel their own eligible bookings.
- A booking cannot be cancelled more than once or after the event starts.
- Cancelled tickets are returned to the event's available-seat count.

## Technology stack

- **Backend:** Python, FastAPI, SQLAlchemy, Pydantic
- **Authentication:** JWT (`python-jose`), password hashing (`pwdlib`)
- **Database:** SQLite
- **Frontend:** React, Vite, React Router, Axios, Tailwind CSS
- **Testing:** pytest, FastAPI TestClient

## Project structure

```text
event-ticket-booking-system/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── database.py
│   │   └── main.py
│   ├── tests/
│   └── requirements.txt
├── frontend/
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── vite.config.js
├── prompts/
├── screenshots/
├── .gitignore
└── README.md
```

## Prerequisites

- Python 3.10 or newer
- Node.js and npm
- Git

## Setup and run

### 1. Clone the repository

```bash
git clone <YOUR_PUBLIC_REPOSITORY_URL>
cd event-ticket-booking-system
```

Replace the placeholder with the actual public repository URL after publishing the repository.

### 2. Configure the backend secret

Create a `.env` file in the project root. Do not commit this file.

Add a strong random secret:

```env
SECRET_KEY=replace_with_a_long_random_secret
```

Generate a suitable value with:

```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

Copy the generated value after `SECRET_KEY=` in `.env`.

### 3. Install backend dependencies

Windows PowerShell:

```powershell
py -m venv backend\venv
.\backend\venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
```

If PowerShell blocks script activation, use the virtual-environment interpreter directly:

```powershell
.\backend\venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

### 4. Start the backend

Run the backend from its directory:

```powershell
cd backend
..\backend\venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

The API is available at `http://127.0.0.1:8000`.

Useful endpoints:
- `http://127.0.0.1:8000/` — API status
- `http://127.0.0.1:8000/health` — health check
- `http://127.0.0.1:8000/docs` — interactive Swagger API documentation

The SQLite database file is created locally as `backend/event_booking.db` when the application starts. It is intentionally excluded from version control.

### 5. Install and start the frontend

Open a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

For Windows environments where `npm` resolves to a blocked PowerShell script, use:

```powershell
npm.cmd install
npm.cmd run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`).

### 6. Create an administrator

The application uses the `is_admin` property on the user record for admin authorization. For local assessment testing, set the intended administrator user's `is_admin` field to `true` in the local SQLite database using a database client or a controlled database script. Do not expose database files or credentials in the public repository.

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/login` | Authenticate and obtain a JWT |
| GET | `/api/auth/me` | Get the authenticated user's profile |
| GET | `/api/events` | List upcoming events |
| GET | `/api/events/search` | Search/filter events |
| POST | `/api/events` | Create an event (admin) |
| PUT | `/api/events/{event_id}` | Update an event (admin) |
| DELETE | `/api/events/{event_id}` | Delete an event (admin) |
| POST | `/api/events/{event_id}/add-seats` | Add event seats (admin) |
| POST | `/api/events/{event_id}/book` | Book tickets |
| GET | `/api/bookings/me` | List the current user's bookings |
| POST | `/api/bookings/{booking_id}/cancel` | Cancel an eligible booking |

Use `/docs` for request schemas, response schemas, and interactive endpoint testing.

## Running tests

From the project root:

```powershell
.\backend\venv\Scripts\python.exe -m pytest backend\tests -v
```

The backend test suite was run during development and reported **36 passed**. See [TEST_REPORT.md](TEST_REPORT.md) for the recorded test summary.

## Production frontend build

From the frontend directory:

```powershell
npm install
npm run build
```

The production build was verified successfully during development. The generated `frontend/dist/` directory is ignored by Git.

## My AI Usage

ChatGPT was used as an AI assistance tool during development. It helped with:
- Breaking the assessment requirements into backend, frontend, testing, and submission tasks.
- Discussing API structure, validation, authentication, and booking business rules.
- Explaining errors and helping troubleshoot backend tests and frontend build configuration.
- Reviewing implementation changes and suggesting debugging steps.
- Preparing project documentation and organizing the final verification process.

The developer remained responsible for running the commands, integrating the code, checking application behavior, and verifying the test and build results. AI-generated suggestions were reviewed and tested in the local project before being retained.

The complete original AI conversation history should be included separately in the `prompts/` folder in the format required by the assessment. Do not replace the original conversation export with this summary.

## Submission materials checklist

- [ ] Public repository URL added above.
- [ ] Original complete AI conversation export placed in `prompts/`.
- [ ] Application screenshots placed in `screenshots/`.
- [ ] Test report included.
- [ ] Confirm `.env`, local database, virtual environment, `node_modules`, and build output are not committed.

## Security notes

- Never commit `.env`, JWT secrets, passwords, or local database files.
- Use a new strong secret for each deployment.
- Configure production CORS, HTTPS, and deployment environment variables before public production use.
