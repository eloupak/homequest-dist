"""#344: the fortress follows the real weather (pure, tested without HA).

The parent's setting lives in state["weather"] = {"enabled": bool, "entity": str | None, "override": kind | None, "until": iso | None}
(missing = on, entity chosen by default, no override). The server reads the weather entity and gives every panel one small answer,
view["weather"] = {"snow": bool, "effect": "snow" | "rain" | "fog" | None, "source": "real" | "test" | "off"}: so a child's account never
needs to read the entity itself and the hysteresis is the same on every phone.

Decisions (explained in #344):
- snowy picture: the entity says snowy / snowy-rainy, or the temperature is <= 0 °C;
- hysteresis: once snowy, the picture stays snowy until the temperature is >= SNOW_OFF_C (+2 °C) and it is not snowing - the snow
  does not melt at +0.1 °C, and a reading flipping around 0 °C does not swap the picture every few minutes;
- effect: snow for snowy / snowy-rainy, rain for rainy / pouring / lightning-rainy, a grey veil for fog, nothing else;
- the parent's test choice (Jasno / Sněží / Prší / Mlha) wins for TEST_HOURS (1 h), then the real weather comes back by itself;
- addendum 1: the parent's persistent "Sníh kolem tvrze" (state["weather"]["ground"] = "auto" | "snow" | "none", missing = auto) fixes
  only the snowy PICTURE - snow can lie around the house while it neither snows nor freezes. It wins over the real weather, the 1-hour
  test and the switch-off; the animated layer (effect) is never changed by it.
"""
from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

DEFAULT_ENTITY = "weather.forecast_home"
SNOW_ON_C = 0.0
SNOW_OFF_C = 2.0
TEST_HOURS = 1
KINDS = ("clear", "snowy", "rainy", "fog")              # the parent's test choices (Jasno, Sněží, Prší, Mlha)
GROUNDS = ("auto", "snow", "none")                       # addendum 1: Sníh kolem tvrze = Automaticky / Zasněženo / Bez sněhu

SNOW_STATES = {"snowy", "snowy-rainy"}
RAIN_STATES = {"rainy", "pouring", "lightning-rainy"}
FOG_STATES = {"fog"}
OFF = {"snow": False, "effect": None, "source": "off"}


def settings(state: dict[str, Any]) -> dict[str, Any]:
    """The saved setting with its defaults (a family that never opened it: on, the default entity, no test)."""
    raw = state.get("weather") or {}
    return {"enabled": raw.get("enabled", True) is not False, "entity": raw.get("entity") or None,
            "override": raw.get("override") if raw.get("override") in KINDS else None, "until": raw.get("until") or None,
            "ground": raw.get("ground") if raw.get("ground") in GROUNDS else "auto"}


def pick_entity(chosen: str | None, entities: list[str]) -> str | None:
    """The entity to read: the parent's choice if HA has it, else weather.forecast_home, else the first weather.*, else None (= off)."""
    if chosen and chosen in entities:
        return chosen
    if DEFAULT_ENTITY in entities:
        return DEFAULT_ENTITY
    return sorted(entities)[0] if entities else None


def effect_of(cond: str | None) -> str | None:
    if cond in SNOW_STATES:
        return "snow"
    if cond in RAIN_STATES:
        return "rain"
    if cond in FOG_STATES:
        return "fog"
    return None


def _num(v: Any) -> float | None:
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return f if f == f else None                          # NaN = unknown


def snowy(cond: str | None, temp: Any, was_snowy: bool) -> bool:
    """Is the fortress snowy: it snows, or it freezes; once snowy it stays until it is >= SNOW_OFF_C and not snowing (unknown temp = it melts)."""
    if cond in SNOW_STATES:
        return True
    t = _num(temp)
    if t is None:
        return False
    if t <= SNOW_ON_C:
        return True
    return was_snowy and t < SNOW_OFF_C


def trial_active(cfg: dict[str, Any], now: datetime) -> bool:
    if not cfg["override"] or not cfg["until"]:
        return False
    try:
        return now < datetime.fromisoformat(cfg["until"])
    except (TypeError, ValueError):
        return False


def decide(cfg: dict[str, Any], entity: str | None, cond: str | None, temp: Any, was_snowy: bool, now: datetime) -> dict[str, Any]:
    """What the panels show. cond/temp = the entity's state and its `temperature` attribute (None when it is missing or unavailable).
    The parent's fixed "Sníh kolem tvrze" replaces only `snow` (the picture), whatever the weather says."""
    out = _decide_weather(cfg, entity, cond, temp, was_snowy, now)
    ground = cfg.get("ground", "auto")
    if ground in ("snow", "none"):
        out["snow"] = ground == "snow"
    return out


def follows_real_snow(cfg: dict[str, Any], out: dict[str, Any]) -> bool:
    """Should the caller remember out["snow"] for the hysteresis: only a real answer that the fixed ground setting did not replace."""
    return out["source"] == "real" and cfg.get("ground", "auto") == "auto"


def _decide_weather(cfg: dict[str, Any], entity: str | None, cond: str | None, temp: Any, was_snowy: bool, now: datetime) -> dict[str, Any]:
    if not cfg["enabled"]:
        return dict(OFF)
    if trial_active(cfg, now):
        kind = cfg["override"]
        return {"snow": kind == "snowy", "effect": effect_of(kind), "source": "test"}
    if not entity or cond in (None, "unknown", "unavailable"):
        return dict(OFF)
    return {"snow": snowy(cond, temp, was_snowy), "effect": effect_of(cond), "source": "real"}


def set_weather(state: dict[str, Any], enabled: Any = None, entity: Any = None, override: Any = None, now: datetime | None = None,
                clear_entity: bool = False, ground: Any = None) -> dict[str, Any]:
    """The parent's change (Rodič -> Nastavení): any of enabled, entity, override; override "real" (or "") ends the test, a kind starts
    one for TEST_HOURS from `now`. Raises ValueError on a bad value (the caller turns it into the HomeQuest error)."""
    cfg = settings(state)
    if enabled is not None:
        if not isinstance(enabled, bool):
            raise ValueError("enabled: true or false")
        cfg["enabled"] = enabled
    if clear_entity:
        cfg["entity"] = None
    elif entity is not None:
        if not isinstance(entity, str) or not entity.startswith("weather.") or len(entity) > 120:
            raise ValueError("entity: a weather.* entity id")
        cfg["entity"] = entity
    if override is not None:
        if override in ("", "real"):
            cfg["override"], cfg["until"] = None, None
        elif override in KINDS:
            if now is None:
                raise ValueError("now is needed for a test override")
            cfg["override"], cfg["until"] = override, (now + timedelta(hours=TEST_HOURS)).isoformat(timespec="seconds")
        else:
            raise ValueError("override: real, clear, snowy, rainy or fog")
    if ground is not None:
        if ground not in GROUNDS:
            raise ValueError("ground: auto, snow or none")
        cfg["ground"] = ground
    state["weather"] = cfg
    return dict(cfg)
