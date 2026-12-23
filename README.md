# EyeROV Equipment Tracker

I built this as a take-home submission for tracking lab hardware (ROVs, sensors, tethers, batteries, and controllers). It keeps all open browser tabs in sync over WebSockets so if someone changes a unit's status on one screen, everyone else sees it right away without refreshing.

Anyone can view the inventory and filter/search items. Adding, editing, changing status, or deleting requires signing in first.

## What's in it

- Live updates using native WebSockets (`/ws/equipment`) with automatic reconnect if the connection drops.
- Login and registration backed by JWT tokens so only signed-in users can edit records.
- Search by name, serial number, location, or ID (press `/` to jump to the search box, `N` to add a new item).
- Filter by status (click the status counts at the top) and by category, sort table columns, or switch to a card grid.
- Click any row to open a side panel with serial number, location, notes, and timestamps.
- Quick inline status dropdowns right in the table so you don't have to open the edit form just to mark something as `In Use` or `Maintenance`.
- Activity tab that keeps a log of who added, updated, or deleted each item.
- CSV export from both the main page and Settings.
- Walkthrough video of the app under Settings (`/eyerov-walkthrough.mp4`).
- Docker Compose setup for running the FastAPI backend and React frontend together.

## Demo login

On first startup the app seeds a demo account so you don't have to register first:

- Email: `operator@eyerov.com`
- Password: `eyerov123`

There is also a one-click demo sign-in button in the login popup. You can create a new account from the Register tab too.

## How the folders are laid out

```text
backend/                 FastAPI + SQLAlchemy + WebSockets + JWT
  app/
    main.py              App setup, CORS, startup seed, /ws/equipment
    database.py          SQLAlchemy engine (SQLite by default, swap via DATABASE_URL)
    models.py            User and Equipment tables
    schemas.py           Pydantic validation schemas
    auth.py              Password hashing (bcrypt) and JWT helpers
    websocket.py         ConnectionManager for active sockets
    routers/
      auth.py            login, register, me
      equipment.py       CRUD endpoints + broadcasts
  tests/test_api.py      pytest tests
  Dockerfile
  requirements.txt
frontend/                Dockerfile + nginx config (proxies /api and /ws)
src/                     React + Vite + TypeScript + Tailwind UI
server.ts                Node + Express + node:sqlite + ws mirror server
docker-compose.yml       Runs backend + frontend together
```

## Running with Docker (FastAPI + React)

If you have Docker installed, this is the quickest way to run the full FastAPI stack:

```bash
docker compose up --build
```

- App: http://localhost:3000
- Swagger docs: http://localhost:8000/docs
- Health check: http://localhost:8000/api/health

## Running the FastAPI backend locally

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

To run the backend tests:

```bash
cd backend
pytest -v
```

## Running the Node preview server

If Python isn't set up in your environment, the repo root has an Express server (`server.ts`) using Node's built-in SQLite (`node:sqlite`) and `ws`. It implements the same REST routes and WebSocket messages so the frontend works identically:

```bash
npm install
npm run dev
```

## Switching to PostgreSQL

The FastAPI backend uses SQLite by default so there's nothing to configure. To point it at Postgres instead, change `DATABASE_URL` in `backend/.env` or `docker-compose.yml`:

```env
DATABASE_URL=postgresql://eyerov:eyerov@localhost:5432/eyerov
```

Tables are created automatically when the backend starts up.

## API endpoints

Auth:
- `POST /api/auth/login` - returns a JWT token
- `POST /api/auth/register` - creates a new user and returns a JWT token
- `GET /api/auth/me` - returns the signed-in user (needs Bearer token)

Equipment:
- `GET /api/equipment` - list items (optional query params: `status`, `type`, `search`)
- `GET /api/equipment/{id}` - single item (`404` if not found)
- `POST /api/equipment` - create item (needs Bearer token, sends `equipment_created`)
- `PUT /api/equipment/{id}` or `PATCH /api/equipment/{id}` - update item (needs Bearer token, sends `equipment_updated`)
- `DELETE /api/equipment/{id}` - delete item (needs Bearer token, sends `equipment_deleted`)

Other:
- `GET /api/activity` - recent change history (Node server)
- `GET /api/health` - database status and open WebSocket count
- `WS /ws/equipment` - broadcasts JSON updates when items change

Example WebSocket message:

```json
{
  "event": "equipment_updated",
  "data": {
    "id": 4,
    "name": "Multibeam Sonar Module A",
    "type": "Sensor",
    "status": "Maintenance",
    "created_at": "2026-12-20T10:12:00Z",
    "updated_at": "2026-12-22T15:24:11Z"
  },
  "previous_status": "Available",
  "actor": "operator@eyerov.com",
  "timestamp": "2026-12-22T15:24:11Z"
}
```

## Notes and tradeoffs

- I kept the JWT token in React state (in memory) instead of `localStorage` so it isn't exposed to scripts if something went wrong. That means refreshing the page signs you out, which is fine for an internal lab tool / demo.
- Every signed-in user currently has the same `operator` role. If a real lab needed separate viewer/admin permissions, I'd add a role check on the delete route and user management endpoints.
- In production I'd set a strong `JWT_SECRET` environment variable and lock CORS down to the actual deployed domain.
