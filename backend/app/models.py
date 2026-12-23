"""ORM models for EyeROV Equipment Tracker."""

import enum
from datetime import datetime, timezone

from sqlalchemy import DateTime, Enum, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class EquipmentType(str, enum.Enum):
    ROV = "ROV"
    SENSOR = "Sensor"
    TETHER = "Tether"
    BATTERY = "Battery"
    CONTROLLER = "Controller"
    OTHER = "Other"


class EquipmentStatus(str, enum.Enum):
    AVAILABLE = "Available"
    IN_USE = "In Use"
    MAINTENANCE = "Maintenance"
    OFFLINE = "Offline"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[str] = mapped_column(String(40), nullable=False, default="operator")
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )


class Equipment(Base):
    __tablename__ = "equipment"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    type: Mapped[EquipmentType] = mapped_column(
        Enum(EquipmentType, values_callable=lambda obj: [e.value for e in obj]),
        nullable=False,
        index=True,
    )
    status: Mapped[EquipmentStatus] = mapped_column(
        Enum(EquipmentStatus, values_callable=lambda obj: [e.value for e in obj]),
        nullable=False,
        default=EquipmentStatus.AVAILABLE,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )
