"""Joint actions (#240): a game the children play together that a parent starts when every child is ready at its own phone.

The pattern (the siege of the fortress is the first one, a next cooperative minigame adds an entry to `actions`):
  1. waiting  - the action is due (the siege: the stage is reached, the attack not started); the children see "we are waiting",
                the parents get one notification and a card in Rodič → Přehled with a button,
  2. presence - which child has its panel open right now (a heartbeat of the child's panel, `Presence`, memory only),
  3. start    - the parent's button calls the action's start command (the siege: homequest/siege_start, idempotent),
  4. running  - the card shows the state of the game (lobby / running) until the first game is won; then the action is gone.

Pure functions and a small in-memory tracker; the manager (store.py) feeds them and puts `actions(...)` into the view as `joint`.
"""
from __future__ import annotations

import time
from typing import Any, Callable

HEARTBEAT_S = 20          # a visible child panel says "here" this often while a joint action waits or runs
PRESENT_S = 50            # present = the last "here" at most this long ago (two heartbeats may get lost; a locked iPhone sends none)


class Presence:
    """Which child panel is open now: kid_id -> the time of its last heartbeat (monotonic seconds). Not saved: after a restart of HA the
    panels say "here" again within one heartbeat."""

    def __init__(self, clock: Callable[[], float] = time.monotonic) -> None:
        self.clock = clock
        self.seen: dict[str, float] = {}

    def here(self, kid_id: str) -> bool:
        """A heartbeat. True when the child was not present before (the view should be pushed)."""
        was = self.is_present(kid_id)
        self.seen[kid_id] = self.clock()
        return not was

    def is_present(self, kid_id: str) -> bool:
        t = self.seen.get(kid_id)
        return t is not None and self.clock() - t <= PRESENT_S

    def present(self, kid_ids: list[str]) -> dict[str, bool]:
        return {k: self.is_present(k) for k in kid_ids}

    def next_expiry(self) -> float | None:
        """Seconds until the next present child stops being present (None = nobody is present)."""
        now = self.clock()
        left = [t + PRESENT_S - now for t in self.seen.values() if t + PRESENT_S >= now]
        return min(left) if left else None


def siege_action(info: dict[str, Any] | None, kids: list[dict[str, Any]], present: dict[str, bool], game_phase: str | None) -> dict[str, Any] | None:
    """The siege as a joint action: due while the attack waits for the parent, running while the first attack runs (not a replay).
    kids: [{id, name}] (the children with a hero); game_phase: the phase of the game session of the siege (lobby / running) or None."""
    if not info or info.get("won_at"):
        return None
    if info.get("waiting"):
        state = "waiting"
    elif info.get("active") and not info.get("replay"):
        state = "running"
    else:
        return None
    away = set(info.get("away") or [])
    return {
        "id": f"siege:{info['stage']}", "kind": "siege", "stage": info["stage"], "state": state, "start": "siege_start",
        "game": game_phase if state == "running" else None,
        "kids": [{"id": k["id"], "name": k["name"], "present": bool(present.get(k["id"])), "away": k["id"] in away} for k in kids],
    }


def rebuild_action(info: dict[str, Any] | None, kids: list[dict[str, Any]], present: dict[str, bool]) -> dict[str, Any] | None:
    """#350: the rebuilding of a joint stage while it waits for the parent (addendum 2: the card shows no presence, the button is always on;
    the kids keep `present` for the children's card). After the start it is gone: the panels play it at once."""
    if not info or not info.get("waiting"):
        return None
    return {"id": f"rebuild:{info['waiting']}", "kind": "rebuild", "stage": info["waiting"], "state": "waiting", "start": "joint_start", "game": None,
            "then_game": info.get("then_game") or None,
            "kids": [{"id": k["id"], "name": k["name"], "present": bool(present.get(k["id"])), "away": False} for k in kids]}


def actions(*items: dict[str, Any] | None) -> list[dict[str, Any]]:
    """The joint actions of the view (`view.joint`), the ones that are due or running."""
    return [a for a in items if a]


def notification(kind: str) -> dict[str, str] | None:
    """The one notification to the parents' phones when a joint action becomes due (Czech, as the task notifications)."""
    if kind == "siege":
        return {"title": "HomeQuest: skřeti se blíží", "message": "Skřeti se blíží k tvrzi. Až bude mít každé dítě svůj telefon, zatrubte na poplach v HomeQuestu → Rodič."}
    if kind == "rebuild":
        return {"title": "HomeQuest: přestavba tvrze", "message": "Tvrz má 360 úkolů. Spusťte přestavbu, až budou děti u telefonu."}
    return None
