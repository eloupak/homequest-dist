"""Hlídka na hradbách for the children (#362): one or two children play the wall watch together from their own panels (the sign "Na hradby"
in Quest, or right after the scene of stage 4, story.yaml then_game). The commands once for both transports (the HA websocket and
tools/mock_ha.py): handle(hub, owner, command, message, kid, kids, watch) -> result.

Unlike the siege (siege.py) nobody is waited for: the first child that comes opens the lobby, a second one may join it (lanes_max = 2); the
game starts when every child in the lobby pressed Start (one alone plays alone, on the gate). A child acts only as itself (pid = its kid id),
so a child who reopens the panel during the game takes its hero back. `watch` is what the state allows (store.watch_for_game): {game, kids,
looks} while the watch is open for the children (stage 4 reached and its rebuilding started), else None; then nothing can be joined.
The cross in a running game: the child is out of this game (no result, no reward for it); the hero stays on the wall and the other child plays
on; when every child left, the game ends without a result ("left")."""

from __future__ import annotations

from typing import Any

from .session import GameError, GameHub, GameSession

GAME = "wall_watch"
LEVELS = ("normal", "easy")


def watch_session(hub: GameHub) -> GameSession | None:
    s = hub.session
    return s if s is not None and s.watch is not None else None


def view(hub: GameHub) -> dict[str, Any]:
    """What a child's panel sees: only a watch session (a siege or a test game of the games panel is not shown)."""
    hub.sweep()
    s = watch_session(hub)
    return {"session": s.snapshot() if s else None, "server_ms": hub.clock()}


def _other_busy(hub: GameHub) -> bool:
    """Another game holds the one session of the instance: a running one, or a siege lobby with a child in it."""
    s = hub.session
    if s is None or s.watch is not None or s.phase == "finished":
        return False
    return s.phase == "running" or bool(s.players)


def handle(hub: GameHub, owner: str, cmd: str, msg: dict, kid_id: str, kids: dict, watch: dict | None) -> dict[str, Any]:
    """kids: the catalog's kids {id: {name, ...}}. Raises GameError."""
    if cmd == "ping":
        return {"t": hub.clock()}
    if cmd == "state":
        return {**view(hub), "me": owner}
    s = watch_session(hub)
    if cmd == "join":
        if watch is None:
            raise GameError("not_active", "the watch on the walls is not open")
        if kid_id not in watch["kids"]:
            raise GameError("forbidden", "this child has no hero")
        level = msg.get("level") if msg.get("level") in LEVELS else "normal"
        if s is not None and s.phase == "running":
            if kid_id in s.watch["left"]:
                raise GameError("left", "this child left the running watch")
            if any(p["pid"] == kid_id for p in s.players):
                return {"pid": kid_id, "looks": watch.get("looks") or {}}       # back in the running game (the panel was reopened)
            raise GameError("busy", "the watch has already started")
        if s is None or s.phase == "finished":
            if _other_busy(hub):
                raise GameError("busy", "another game is running")
            s = hub.create(owner, watch.get("game") or GAME, watch={"left": []})
        mine = next((p for p in s.players if p["pid"] == kid_id), None)
        if mine is not None:
            mine["owner"] = owner                         # the same child from a new connection (another phone or a reload)
            mine["level"] = level
        else:
            s.join(owner, "kid", kid_id, kids.get(kid_id, {}).get("name") or kid_id, level)
        hub.emit()
        return {"pid": kid_id, "looks": watch.get("looks") or {}}
    if s is None:
        raise GameError("not_found", "there is no watch to join")
    if cmd == "level":                                    # the child's own difficulty in the lobby ("Lehčí skřeti")
        mine = next((p for p in s.players if p["pid"] == kid_id), None)
        if s.phase != "lobby" or mine is None:
            raise GameError("not_found", "join the watch first")
        mine["level"] = msg.get("level") if msg.get("level") in LEVELS else "normal"
        hub.emit()
        return {"level": mine["level"]}
    if cmd == "leave":
        if s.phase == "running" and any(p["pid"] == kid_id for p in s.players):
            if kid_id not in s.watch["left"]:
                s.watch["left"].append(kid_id)
            if all(p["pid"] in s.watch["left"] for p in s.players):
                end_left(hub, s)
            else:
                hub.emit()
            return {"left": True}
        s.leave(kid_id)
        hub.emit()
        return {}
    if cmd == "ready":
        if s.phase != "lobby" or not any(p["pid"] == kid_id for p in s.players):
            raise GameError("not_found", "join the watch first")
        if kid_id not in s.ready:
            s.ready.append(kid_id)
        if not start_when_ready(hub, s, owner):
            hub.emit()
        return {"started": s.phase == "running"}
    if cmd == "event":
        if kid_id in s.watch["left"]:
            raise GameError("left", "this child left the running watch")
        res = s.event(kid_id, int(msg["t"]), msg.get("action"), msg.get("aim"))
        hub.emit("state")
        if s.phase == "finished":
            hub.finished(s)
            hub.emit()
        return res
    raise GameError("invalid", f"unknown watch command '{cmd}'")


def start_when_ready(hub: GameHub, s: GameSession, owner: str | None = None) -> bool:
    """The lobby starts when every child in it pressed Start (the last one starts it; emits). True when it started."""
    joined = {p["pid"] for p in s.players}
    if s.phase != "lobby" or not joined or not joined <= set(s.ready):
        return False
    hub.start(s.id, owner or s.players[0]["owner"])
    return True


def end_left(hub: GameHub, s: GameSession) -> None:
    """Every child left the running game with the cross: it ends without a result."""
    s.phase, s.finished_ms = "finished", hub.clock()
    if s.state and s.state.get("status") == "running":
        s.state["status"] = "left"
    hub.finished(s)
    hub.emit()


def win_test(hub: GameHub, kid_id: str) -> dict[str, Any]:
    """TEST only ("Vyhrát", the caller checks env_test): the running watch ends as won by the real path (on_finish -> the first game, reward)."""
    s = watch_session(hub)
    if s is None or s.phase != "running" or not any(p["pid"] == kid_id for p in s.players):
        raise GameError("not_running", "no running watch of this child")
    hub.win_test(s)
    return {"won": True}


def result(s: GameSession) -> tuple[str, list[str]] | None:
    """(status, kids) of a finished watch for the state, or None (not a watch, ended early, everybody left). A child who left with the cross is
    not among the kids: it has not finished the game (no first game, no reward)."""
    if s.watch is None or not s.state or s.state.get("status") not in ("won", "lost"):
        return None
    kids = [p["pid"] for p in s.players if p.get("kind") == "kid" and p["pid"] not in s.watch["left"]]
    return s.state["status"], kids
