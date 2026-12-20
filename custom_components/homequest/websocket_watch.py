"""Websocket commands of Hlídka na hradbách for the children (#362): homequest/watch_* for a child (and a parent acting as a child,
kid_id/panel_kid). Registered everywhere, like the siege (websocket_siege.py): the sign "Na hradby" and the end of stage 4 start it. The one
game hub (hass.data[DOMAIN + "_games"]) is shared with the siege and the minigames of the test panel; the end of a game (first game, reward)
is handled by the one on_finish of websocket_siege.async_register."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from .game import watch
from .game.session import GameError
from .store import HomeQuestManager, Identity, get_manager
from .websocket import KID, _handler
from .websocket_siege import get_hub

SCHEMAS: dict[str, dict] = {
    "ping": {},
    "state": {},
    "join": {vol.Optional("level"): vol.In(watch.LEVELS)},
    "level": {vol.Required("level"): vol.In(watch.LEVELS)},
    "leave": {},
    "ready": {},
    "event": {vol.Required("t"): int, vol.Optional("action"): vol.In(("shoot", "swing")), vol.Optional("aim"): [int]},
}


def _owner(connection: Any) -> str:
    return f"c{id(connection)}"


def _command(cmd: str):
    @websocket_api.websocket_command({vol.Required("type"): f"homequest/watch_{cmd}", **KID, **SCHEMAS[cmd]})
    @_handler()
    async def run(mgr: HomeQuestManager, ident: Identity, connection: Any, msg: dict) -> Any:
        kid_id = mgr.require_kid(ident)
        try:
            return watch.handle(get_hub(mgr.hass), _owner(connection), cmd, msg, kid_id, mgr.catalog["kids"], mgr.watch_for_game())
        except GameError as err:
            connection.send_error(msg["id"], err.code, err.message)
            return None

    run.__name__ = f"ws_watch_{cmd}"
    return run


@websocket_api.websocket_command({vol.Required("type"): "homequest/watch_subscribe", **KID})
@_handler()
async def ws_watch_subscribe(mgr: HomeQuestManager, ident: Identity, connection: Any, msg: dict) -> Any:
    """Events {kind: "session", session: snapshot|None} (only a watch session) and {kind: "state", ...} of the watch game."""
    mgr.require_kid(ident)
    hub, owner = get_hub(mgr.hass), _owner(connection)

    def push(kind: str, payload: dict) -> None:
        if kind == "session":
            payload = watch.view(hub)
        elif watch.watch_session(hub) is None:
            return
        connection.send_message(websocket_api.event_message(msg["id"], {"kind": kind, "me": owner, **payload}))

    lid = hub.add_listener(push)

    def unsub() -> None:
        hub.remove_listener(lid)
        hub.drop_owner(owner)

    connection.subscriptions[msg["id"]] = unsub
    connection.send_result(msg["id"])
    push("session", {})
    return None


@websocket_api.websocket_command({vol.Required("type"): "homequest/watch_win", **KID})
@_handler()
async def ws_watch_win(mgr: HomeQuestManager, ident: Identity, connection: Any, msg: dict) -> Any:
    """TEST only: "Vyhrát" ends the running watch as won. Registered only with env_test, and refused without it."""
    if not mgr.env_test:
        connection.send_error(msg["id"], "forbidden", "only on the test instance")
        return None
    try:
        return watch.win_test(get_hub(mgr.hass), mgr.require_kid(ident))
    except GameError as err:
        connection.send_error(msg["id"], err.code, err.message)
        return None


def async_register(hass: HomeAssistant) -> None:
    mgr = get_manager(hass)
    for cmd in SCHEMAS:
        websocket_api.async_register_command(hass, _command(cmd))
    websocket_api.async_register_command(hass, ws_watch_subscribe)
    if mgr.env_test:                                     # "Vyhrát" exists only on TEST (the flag file is not in production)
        websocket_api.async_register_command(hass, ws_watch_win)
