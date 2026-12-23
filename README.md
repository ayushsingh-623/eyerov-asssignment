# EyeROV Equipment Tracker

A real-time full-stack marine ROV equipment tracking dashboard built for an R&D internship take-home assignment. Track ROVs, sensors, tethers, batteries, and controllers across browser tabs with instant native WebSocket synchronization, JWT-protected write operations, SQLite persistence (swappable to PostgreSQL), and Docker Compose packaging.

## Features

- **Real-time multi-tab sync** via native WebSockets (`/ws/equipment`) with exponential backoff auto-reconnect, heartbeat pings, active tab counter, and live toast notifications.
- **JWT-protected write operations** (`POST`, `PUT`/`PATCH`, `DELETE`) with bcrypt (FastAPI) / scrypt (Node runtime) password hashing, register/login endpoints, and a seeded demo operator account (`operator@eyerov.com` / `eyerov123`).
- **Live operational dashboard** with clickable status summary strip (`Available`, `In Use`, `Maintenance`, `Offline`), inline status dropdown updates, search & type filtering, table/card layout toggle, CSV export, and a real-time WebSocket event feed.
- **Zero-config SQLite persistence** ready to switch to PostgreSQL via a single `DATABASE_URL` environment variable.
- **Containerized stack** with `docker-compose.yml` running FastAPI + nginx-served React Vite frontend.

## Project Structure

```text
eyerov-equipment-tracker/
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI app, CORS, startup seed, WS route
│   │   ├── database.py      # SQLAlchemy engine & session (SQLite / PostgreSQL)
│   │   ├── models.py        # User & Equipment ORM models
│   │   ├── schemas.py       # Pydantic v2 validation schemas
│   │   ├── auth.py          # bcrypt hashing & JWT helpers
│   │   ├── websocket.py     # Async-safe ConnectionManager
│   │   └── routers/
│   │       ├── auth.py      # /api/auth/login, /register, /me
│   │       └── equipment.py # /api/equipment CRUD + WS broadcast
│   ├── tests/test_api.py    # pytest integration test suite
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   ├── Dockerfile           # Multi-stage Vite build + nginx proxy
│   ├── nginx.conf           # Proxies /api and /ws to backend:8000
│   └── .env.example
├── src/                     # React + Vite + TypeScript + Tailwind CSS UI
├── server.ts                # Express + node:sqlite + ws live preview server
├── docker-compose.yml
└── README.md
```

## Demo Credentials

- **Email:** `operator@eyerov.com`
- **Password:** `eyerov123`

Read-only inventory browsing and live WebSocket updates work immediately. Clicking **Add Equipment**, **Edit**, **Delete**, or any inline **Status** dropdown opens the Sign In dialog with one-click demo access.

## Running with Docker Compose (FastAPI + React)

```bash
docker compose up --build
```

- **Frontend:** http://localhost:3000
- **FastAPI Docs (Swagger):** http://localhost:8000/docs
- **Health Check:** http://localhost:8000/api/health

## Running Locally (FastAPI Backend)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Run backend tests:

```bash
cd backend
pytest -v
```

## Running the Live Preview Server (Node.js + SQLite + WebSockets)

For zero-Python environments, the repository root includes an API-compatible Express + native `node:sqlite` + `ws` server that mirrors every REST route and WebSocket broadcast:

```bash
npm install
npm run dev
```

## Switching from SQLite to PostgreSQL

Update `DATABASE_URL` in `backend/.env` or `docker-compose.yml`:

```env
DATABASE_URL=postgresql://eyerov:eyerov@localhost:5432/eyerov
```

SQLAlchemy creates tables automatically on startup (`Base.metadata.create_all`).

## REST API & WebSocket Contract

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Public | Returns JWT `access_token` |
| `POST` | `/api/auth/register` | Public | Creates operator account & returns JWT |
| `GET` | `/api/auth/me` | Bearer JWT | Returns current authenticated operator |
| `GET` | `/api/equipment` | Public | Supports `status`, `type`, and `search` filters |
| `GET` | `/api/equipment/{id}` | Public | Returns a single item (`404` if missing) |
| `POST` | `/api/equipment` | Bearer JWT | Creates item (`201`) and broadcasts `equipment_created` |
| `PUT` / `PATCH` | `/api/equipment/{id}` | Bearer JWT | Updates fields and broadcasts `equipment_updated` |
| `DELETE` | `/api/equipment/{id}` | Bearer JWT | Deletes item and broadcasts `equipment_deleted` |
| `GET` | `/api/health` | Public | Service, database, and WebSocket connection health |
| `WS` | `/ws/equipment` | Public | Real-time JSON event stream |

### WebSocket Event Payload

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
