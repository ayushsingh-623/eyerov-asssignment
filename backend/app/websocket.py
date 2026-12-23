"""Async-safe native WebSocket ConnectionManager."""

import asyncio
from datetime import datetime, timezone
from typing import Any

from fastapi import WebSocket


def _iso_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class ConnectionManager:
    """Tracks active WebSocket clients and broadcasts JSON events safely."""

    def __init__(self) -> None:
        self._active: set[WebSocket] = set()
        self._lock = asyncio.Lock()

    @property
    def count(self) -> int:
        return len(self._active)

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        async with self._lock:
            self._active.add(websocket)
            current_count = len(self._active)

        await self._safe_send(
            websocket,
            {
                "event": "connected",
                "data": {
                    "active_connections": current_count,
                    "message": "Connected to EyeROV live equipment stream",
                },
                "timestamp": _iso_now(),
            },
        )
        await self.broadcast(
            {
                "event": "presence",
                "data": {"active_connections": current_count},
                "timestamp": _iso_now(),
            }
        )

    async def disconnect(self, websocket: WebSocket) -> None:
        removed = False
        async with self._lock:
            if websocket in self._active:
                self._active.remove(websocket)
                removed = True
            current_count = len(self._active)

        if removed:
            await self.broadcast(
                {
                    "event": "presence",
                    "data": {"active_connections": current_count},
                    "timestamp": _iso_now(),
                }
            )

    async def _safe_send(self, websocket: WebSocket, payload: dict[str, Any]) -> bool:
        try:
            await websocket.send_json(payload)
            return True
        except Exception:
            return False

    async def broadcast(self, payload: dict[str, Any]) -> None:
        async with self._lock:
            targets = list(self._active)

        dead: list[WebSocket] = []
        for client in targets:
            ok = await self._safe_send(client, payload)
            if not ok:
                dead.append(client)

        if dead:
            async with self._lock:
                for client in dead:
                    self._active.discard(client)


manager = ConnectionManager()
