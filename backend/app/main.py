"""FastAPI application entry point with CORS, startup seed, and WebSocket route."""

import os
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.auth import hash_password
from app.database import Base, SessionLocal, engine, get_db
from app.models import Equipment, EquipmentStatus, EquipmentType, User
from app.routers import auth as auth_router
from app.routers import equipment as equipment_router
from app.websocket import manager

load_dotenv()


def seed_initial_data() -> None:
    """Seed the default demo operator and sample ROV fleet records on first boot."""
    db = SessionLocal()
    try:
        demo_email = os.getenv("DEMO_OPERATOR_EMAIL", "operator@eyerov.com").lower()
        demo_password = os.getenv("DEMO_OPERATOR_PASSWORD", "eyerov123")

        if not db.query(User).filter(User.email == demo_email).first():
            db.add(
                User(
                    email=demo_email,
                    full_name="Demo Operator",
                    role="operator",
                    password_hash=hash_password(demo_password),
                )
            )
            db.commit()

        if db.query(Equipment).count() == 0:
            now = datetime.now(timezone.utc)
            samples = [
                ("TUNA-X Micro ROV Unit #01", EquipmentType.ROV, EquipmentStatus.IN_USE, 12),
                ("TUNA-X Micro ROV Unit #02", EquipmentType.ROV, EquipmentStatus.AVAILABLE, 48),
                ("iROV-300 Inspection Vehicle", EquipmentType.ROV, EquipmentStatus.MAINTENANCE, 115),
                ("Multibeam Sonar Module A", EquipmentType.SENSOR, EquipmentStatus.AVAILABLE, 31),
                ("Doppler Velocity Log (DVL-1000)", EquipmentType.SENSOR, EquipmentStatus.IN_USE, 22),
                ("ROV Tether 100m Neutrally Buoyant", EquipmentType.TETHER, EquipmentStatus.IN_USE, 14),
                ("ROV Tether 250m Armored Spool", EquipmentType.TETHER, EquipmentStatus.AVAILABLE, 190),
                ("Li-Ion Subsea Battery Pack A1", EquipmentType.BATTERY, EquipmentStatus.AVAILABLE, 65),
                ("Surface Power Bank SP-48V", EquipmentType.BATTERY, EquipmentStatus.OFFLINE, 720),
                ("Topside Control Console MK-IV", EquipmentType.CONTROLLER, EquipmentStatus.IN_USE, 9),
                ("Subsea LED Floodlight Array", EquipmentType.OTHER, EquipmentStatus.AVAILABLE, 88),
            ]
            for name, eq_type, eq_status, mins_ago in samples:
                updated = now - timedelta(minutes=mins_ago)
                db.add(
                    Equipment(
                        name=name,
                        type=eq_type,
                        status=eq_status,
                        created_at=updated - timedelta(days=2),
                        updated_at=updated,
                    )
                )
            db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    seed_initial_data()
    yield


app = FastAPI(
    title="EyeROV Equipment Tracker API",
    version="1.0.0",
    description="Real-time REST and WebSocket API for tracking marine ROV fleet equipment.",
    lifespan=lifespan,
)

cors_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost:5173").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth_router.router)
app.include_router(equipment_router.router)


@app.get("/api/health", tags=["Health"])
def health_check(db: Session = Depends(get_db)) -> dict:
    return {
        "status": "ok",
        "service": "eyerov-equipment-tracker",
        "database": engine.dialect.name,
        "equipment_count": db.query(Equipment).count(),
        "active_ws_connections": manager.count,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.websocket("/ws/equipment")
async def equipment_websocket(websocket: WebSocket) -> None:
    await manager.connect(websocket)
    try:
        while True:
            message = await websocket.receive_json()
            if isinstance(message, dict) and message.get("type") == "ping":
                await websocket.send_json(
                    {
                        "event": "pong",
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    }
                )
    except WebSocketDisconnect:
        await manager.disconnect(websocket)
    except Exception:
        await manager.disconnect(websocket)
