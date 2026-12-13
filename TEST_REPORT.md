# Evently — Backend Test Report

**Project:** Event Ticket Booking System  
**Test framework:** pytest 9.2.0  
**Backend:** FastAPI TestClient  
**Recorded run:** 13 December 2026

## Result

**36 passed, 0 failed, 1 warning**

Recorded command:

```powershell
.\backend\venv\Scripts\python.exe -m pytest -v
```

Recorded duration: 16.35 seconds.

## Test coverage

### Authentication — 5 tests
- Successful user registration.
- Duplicate email registration rejected.
- Password stored as a hash.
- Successful login.
- Invalid password rejected.

### Booking — 12 tests
- User can book tickets.
- Booking decreases available seats.
- Booking rejects quantities above availability.
- Booking rejects zero tickets.
- User can view their own bookings.
- User can cancel their own booking and seats are restored.
- User cannot cancel another user's booking.
- Booking cannot be cancelled twice.
- Booking of a past event is rejected.
- Cancellation after event start is rejected.
- Booking for a nonexistent event is rejected.
- Unauthenticated booking is rejected.

### Event management — 19 tests
- Admin can create an event.
- Normal user cannot create an event.
- Duplicate event code is rejected.
- Upcoming events can be listed.
- Past events are excluded from listing.
- Search by event name.
- Search by venue and category.
- Search by price range.
- Search by date range.
- Admin can update an event.
- Normal user cannot update an event.
- Duplicate event code on update is rejected.
- Updating a nonexistent event is rejected.
- Admin can delete an event.
- Normal user cannot delete an event.
- Deleting a nonexistent event is rejected.
- Admin can add seats.
- Normal user cannot add seats.
- Adding zero seats is rejected.

## Warning

The recorded run displayed a `StarletteDeprecationWarning` related to using `httpx` with `starlette.testclient`. The test run completed successfully despite this warning.

## Frontend build verification

The frontend production build was also run with:

```powershell
cd frontend
npm.cmd run build
```

Recorded result:
- Vite production build completed successfully.
- 2,271 modules transformed.
- CSS output: 17.94 kB.
- JavaScript output: 325.11 kB.
- No build errors.

## Manual application checks recorded during development

The following workflows were manually exercised:
- User registration and login.
- Event display and search.
- Booking two tickets; available seats decreased from 100 to 98.
- Viewing the booking in My Bookings.
- Cancelling the booking; available seats restored to 100.
- Admin event creation, editing, adding seats, and deletion.
- Event time display verified after correcting the local datetime handling.

This report records the observed development verification. It is not a claim of an independent audit or production deployment.
