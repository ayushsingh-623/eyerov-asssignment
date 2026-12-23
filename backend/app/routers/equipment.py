"""Equipment CRUD routes with WebSocket event broadcasting."""

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, or_
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import Equipment, EquipmentStatus, EquipmentType, User
from app.schemas import DeleteResponse, EquipmentCreate, EquipmentOut, EquipmentUpdate
from app.websocket import manager

router = APIRouter(prefix="/api/equipment", tags=["Equipment"])


def _serialize_equipment(item: Equipment) -> dict:
    return EquipmentOut.model_validate(item).model_dump(mode="json")


@router.get("", response_model=list[EquipmentOut])
def list_equipment(
    status_filter: Optional[EquipmentStatus] = Query(default=None, alias="status"),
    type_filter: Optional[EquipmentType] = Query(default=None, alias="type"),
    search: Optional[str] = Query(default=None, max_length=120),
    db: Session = Depends(get_db),
) -> list[Equipment]:
    query = db.query(Equipment)
    if status_filter is not None:
        query = query.filter(Equipment.status == status_filter)
    if type_filter is not None:
        query = query.filter(Equipment.type == type_filter)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(or_(Equipment.name.ilike(term)))
    return query.order_by(desc(Equipment.updated_at), desc(Equipment.id)).all()


@router.get("/{equipment_id}", response_model=EquipmentOut)
def get_equipment(equipment_id: int, db: Session = Depends(get_db)) -> Equipment:
    item = db.query(Equipment).filter(Equipment.id == equipment_id).first()
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Equipment item not found.",
        )
    return item


@router.post("", response_model=EquipmentOut, status_code=status.HTTP_201_CREATED)
async def create_equipment(
    payload: EquipmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Equipment:
    now = datetime.now(timezone.utc)
    item = Equipment(
        name=payload.name,
        type=payload.type,
        status=payload.status,
        created_at=now,
        updated_at=now,
    )
    db.add(item)
    db.commit()
    db.refresh(item)

    await manager.broadcast(
        {
            "event": "equipment_created",
            "data": _serialize_equipment(item),
            "actor": current_user.email,
            "timestamp": now.isoformat(),
        }
    )
    return item


async def _update_equipment_impl(
    equipment_id: int,
    payload: EquipmentUpdate,
    db: Session,
    current_user: User,
) -> Equipment:
    item = db.query(Equipment).filter(Equipment.id == equipment_id).first()
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Equipment item not found.",
        )

    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="At least one field (name, type, or status) must be provided.",
        )

    previous_status = item.status.value
    for key, value in updates.items():
        if value is not None:
            setattr(item, key, value)

    now = datetime.now(timezone.utc)
    item.updated_at = now
    db.commit()
    db.refresh(item)

    await manager.broadcast(
        {
            "event": "equipment_updated",
            "data": _serialize_equipment(item),
            "previous_status": previous_status,
            "actor": current_user.email,
            "timestamp": now.isoformat(),
        }
    )
    return item


@router.put("/{equipment_id}", response_model=EquipmentOut)
async def put_equipment(
    equipment_id: int,
    payload: EquipmentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Equipment:
    return await _update_equipment_impl(equipment_id, payload, db, current_user)


@router.patch("/{equipment_id}", response_model=EquipmentOut)
async def patch_equipment(
    equipment_id: int,
    payload: EquipmentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Equipment:
    return await _update_equipment_impl(equipment_id, payload, db, current_user)


@router.delete("/{equipment_id}", response_model=DeleteResponse)
async def delete_equipment(
    equipment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DeleteResponse:
    item = db.query(Equipment).filter(Equipment.id == equipment_id).first()
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Equipment item not found.",
        )

    deleted_meta = {"id": item.id, "name": item.name, "type": item.type.value}
    db.delete(item)
    db.commit()

    await manager.broadcast(
        {
            "event": "equipment_deleted",
            "data": deleted_meta,
            "actor": current_user.email,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )
    return DeleteResponse(deleted=True, id=equipment_id)
