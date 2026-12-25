"""Hlídka na hradbách (wall watch, #348): a PoC co-op game on the engine of the minigames (test only, never in production).

Side view. The scene is the x axis -1000..1000 (integers), the ground y = 0, the top of the low wall y = wall_h. The tower stands at tower_x,
the gate tower at gate_x (#362, owner 2026-12-15: the gate with its low tower on the LEFT, the tall round tower on the right; the code takes
either side from the sign of gate_x). Goblins come along the ground from both
edges, stop at their ladder, put it up (build_ms), climb (climb_ms) and run along the top of the wall to the gate player; there they stand
hit_ms and get past unless the gate player knocks them off with "Švih". Both players shoot arrows (direction only: the arrow
always reaches; the target = the active goblin closest to the aimed direction within the shooter's tolerance). After a round the heroes swap
places (swap_ms); one player always stands on the gate and gets fewer goblins.

#362 addendum 1 (owner 2026-12-17): lives as in Obrana brány - every hero has his own `lives`, not shown; a goblin that gets past costs the
gate player one (the big one big.life_cost). A hero without lives is out for the rest of the game (his game ends, as a child who left
Obrana with the cross, #118): the other one stays on the gate, the goblins of the out hero's lane that had not come yet stay away; the game
is lost when every hero is out. Two new kinds (spec "kind", default "basic"): the big goblin (big.*) jumps onto the wall without a ladder
and takes big.hits hits, stopping big.pause_ms after each but the last (its time stands still: `held`); the thrower (thrower.*) runs to a
place in the middle of the meadow and, after a visible wind-up, throws stones at its hero: a stone stuns him (no shot, no Švih) for
thrower.stun_ms and costs no life.

#362 addendum 2 (owner 2026-12-18): a goblin on the wall climbs the face of the gate tower (scale, at the speed of its ladder climb, from wall_h
to gate_top, climb_in nearer) and walks on its top (ledge) up to gate_reach from the gate player; only there (gate) the hit_ms count. All from
gate_top and wall_h, so a hero raised later still gets his goblins. The arrow flies a gentle arc (arc: the drop at 1000 units of its way,
growing with the square of it); the hit uses the same arc (arrow_at / aim_error, ported 1:1).

#362 addendum 4 (owner 2026-12-18): the arrow starts at the bow hand of the drawn pose (nock_dx towards the goblins, hero_y above the feet),
flies slower (arrow_len units in arrow_ms) along a plainly visible arc; the tolerance grows with the arc's drop (arc_tol_pm), so a child
aiming straight at a far goblin still hits. A hit is decided when the arrow leaves (as before), the goblin stops there and falls when the
arrow gets to it: `land` (the shot's 6th field, the dead entry's 4th). single_swap: one player swaps too - every other round he plays from
the tower (gate_lane -1: nobody on the gate; a goblin that gets past then costs no life, there is no Švih on the tower).

#362 addendum 6 (owner 2026-12-19): the guard swap is a real move: down into the gate tower, a slower run along the wall walk, into the round
tower, ~2 s on the stairs inside, up onto its top (and back). Its length (swap_total, ported in timeline_ww.js) is the pause before the next
round; the client draws the way (swapPath). Addendum 9 (owner 2026-12-19): at the gate the hero runs on its top and jumps down onto the
wall walk (back: jumps up onto it) instead of going inside; the rounds about twice as long (rounds[].thrower / big: that round's count).

#436 (owner 2026-12-22): a landed stone costs a life too (B1); a goblin at a living gate hero strikes every strike_ms until it is shot,
knocked off or the hero is out, a hit hero staggers hurt_ms and cannot be hit again then (B2); a hero who is out leaves the wall until the
end of the round and comes back with full lives at the guard swap, the other one stays where he is, every goblin still comes (B3); a goblin
on an undefended gate (its hero out, or one child on the tower) walks above the doors and stamps on a common rhythm (stamp.*), stamp.hp
stamps in the whole game break the gate = lost (B4); a round (and the game) ends only fall_ms + settle_ms after the last goblin's fall (B6);
the arrow's flight time follows its way on the screen (arrow_way, B7).

Like engine_v2: the state is a pure replay of the sorted action log ({lane, action, t, aim}) in steps of step_ms; the positions of the goblins
are a pure function of the spec, the start of their round and the time (`pos`, ported 1:1 in frontend/games/lib/timeline_ww.js), so a client
draws them without the network; hits, falls and lives come from the server (public()).
"""
from __future__ import annotations

import math
from typing import Any

from .engine import Mulberry32

ACTIONS = ("shoot", "swing")
KINDS = ("basic", "big", "thrower")


def _lvl(cfg: dict, level: str) -> dict:
    return cfg["levels"].get(level) or cfg["levels"]["normal"]


def kind(spec: dict) -> str:
    return spec.get("kind", "basic")


def first_round(cfg: dict, part: dict) -> int:
    """The first round (index) of a new kind: from_round (1 = the first) whenever the game has that round (addendum 7: also when it is the
    last one; before, only with more rounds), else (fewer rounds) the last last_n."""
    n, fr = len(cfg["rounds"]), int(part.get("from_round", 1))
    return fr - 1 if n >= fr else max(0, n - int(part.get("last_n", 1)))


def generate(cfg: dict, seed: int, players: list[dict]) -> list[dict]:
    """The goblins of every round: {id, round, side (-1 left / 1 right), lane (whose difficulty), spawn (ms after the round start), ladder,
    kind}. ladder = where it leaves the ground (the big one jumps there) or, for a thrower, where it stands to throw."""
    rnd = Mulberry32(seed)
    n = max(1, len(players))
    out = []
    span_l = int(cfg["ladder_max"]) - int(cfg["ladder_min"])
    for r, rd in enumerate(cfg["rounds"]):
        count = rd["count"] if n > 1 else max(2, rd["count"] * int(cfg["single_pm"]) // 1000)
        t0 = t = int(rd.get("start_ms", 1000))
        for i in range(count):
            side = -1 if rnd.below(2) == 0 else 1
            lane = (i % n)
            ladder = int(cfg["ladder_min"]) + rnd.below(span_l + 1)
            out.append({"id": f"g{r}_{i}", "round": r, "side": side, "lane": lane, "spawn": t, "ladder": ladder, "kind": "basic"})
            t += int(rd["gap_ms"]) + rnd.below(int(rd.get("jitter_ms", 400)) + 1)
        j = count
        for k in ("big", "thrower"):                      # #362 addendum 1: later in the round, anywhere within its goblins
            part = cfg.get(k)
            if not part or r < first_round(cfg, part):
                continue
            for _ in range(int(rd.get(k, part.get("count", 1)))):      # addendum 9: a round's own thrower / big count
                side = -1 if rnd.below(2) == 0 else 1
                if k == "thrower":                        # only the middle part of the meadow, never at its edges
                    z0, z1 = int(part["zone"][0]), int(part["zone"][1])
                    x = z0 + rnd.below(z1 - z0 + 1)
                else:
                    x = int(cfg["ladder_min"]) + rnd.below(span_l + 1)
                spawn = t0 + rnd.below(max(1, t - t0))
                out.append({"id": f"g{r}_{j}", "round": r, "side": side, "lane": j % n, "spawn": spawn, "ladder": x, "kind": k})
                j += 1
    return out


def timeline_check(specs: list[dict]) -> int:
    """FNV-1a over the specs (as engine_v2): a client that generated other goblins knows it at once."""
    h = 2166136261
    for s in specs:
        for v in (s["round"], s["side"] + 2, s["lane"], s["spawn"], s["ladder"] + 5000, KINDS.index(kind(s))):
            h ^= v & 0xFFFFFFFF
            h = (h * 16777619) & 0xFFFFFFFF
    return h


def toward(cfg: dict) -> int:
    """The direction (x) a goblin on the wall walks: towards the gate player (#362: the gate may be left or right)."""
    return 1 if int(cfg["gate_x"]) > 0 else -1


def gate_stop_x(cfg: dict) -> int:
    """Where a goblin on the wall reaches the gate tower: gate_stop before the gate player, on the side of the wall."""
    return int(cfg["gate_x"]) - toward(cfg) * int(cfg["gate_stop"])


def climb_up(cfg: dict) -> int:
    """Addendum 2: how much higher the gate player stands than the wall (gate_top - wall_h; 0 without a gate tower)."""
    return max(0, int(cfg.get("gate_top", cfg["wall_h"])) - int(cfg["wall_h"]))


def scale_x(cfg: dict) -> int:
    """Addendum 2: where a goblin is when it got up the face of the gate tower (climb_in nearer to the gate; no tower: where it stopped)."""
    return gate_stop_x(cfg) + (toward(cfg) * int(cfg.get("climb_in", 0)) if climb_up(cfg) else 0)


def ledge_x(cfg: dict) -> int:
    """Addendum 2: where a goblin stands next to the gate player (gate_reach before him; never behind where it got up)."""
    gx, tw = int(cfg["gate_x"]), toward(cfg)
    reach = min(int(cfg.get("gate_reach", cfg["gate_stop"])), abs(scale_x(cfg) - gx))
    return gx - tw * reach


def speed_pm(cfg: dict, players: list[dict], spec: dict) -> int:
    lane = spec["lane"] if spec["lane"] < len(players) else 0
    return int(_lvl(cfg, players[lane]["level"] if players else "normal")["speed_pm"])


def times(cfg: dict, spec: dict, start: int, spm: int) -> dict[str, int]:
    """The phase boundaries of a goblin (absolute sim ms): at the ladder, ladder up, on top, at the gate. The big one has no ladder to put
    up (up = ladder) and jumps (big.jump_ms) instead of the climb; a thrower stops at its place (ladder) and stays there."""
    k = kind(spec)
    t0 = start + spec["spawn"]
    edge = int(cfg["edge_x"]) * spec["side"]
    run_ms = abs(edge - spec["ladder"]) * 1_000_000 // (int(cfg["run_speed"]) * spm)
    build = 0 if k != "basic" else int(cfg["build_ms"]) * 1000 // spm
    climb = (int(cfg["big"]["jump_ms"]) if k == "big" else int(cfg["climb_ms"])) * 1000 // spm
    stop = gate_stop_x(cfg)
    top_ms = abs(stop - spec["ladder"]) * 1_000_000 // (int(cfg["top_speed"]) * spm)
    scale = climb_up(cfg) * int(cfg["climb_ms"]) // int(cfg["wall_h"]) * 1000 // spm     # addendum 2: as fast as on its ladder
    ledge = abs(ledge_x(cfg) - scale_x(cfg)) * 1_000_000 // (int(cfg["top_speed"]) * spm)
    t_ladder = t0 + run_ms
    t_up = t_ladder + build
    t_top = t_up + climb
    t_stop = t_top + top_ms
    t_scaled = t_stop + scale
    return {"spawn": t0, "ladder": t_ladder, "up": t_up, "top": t_top, "stop": t_stop, "scaled": t_scaled, "gate": t_scaled + ledge}


def held(cfg: dict, hits: list[int] | tuple, T: int) -> int:
    """How long a big goblin has stood still by T: big.pause_ms after each hit it took (the hits before its last); a hit during a pause
    extends it (the union of the pauses, so it never goes back)."""
    if not hits:
        return 0
    p, out, end = int(cfg["big"]["pause_ms"]), 0, None
    for h in sorted(hits):
        if h >= T:
            break
        s = h if end is None else max(h, end)
        e = min(h + p, T)
        if e > s:
            out += e - s
        end = h + p if end is None else max(end, h + p)
    return out


def throw_times(cfg: dict, spec: dict, start: int, spm: int) -> dict[str, int]:
    """A thrower's rhythm (absolute sim ms): the first wind-up starts at `first`, each lasts `windup`, the next one `interval` later; the
    stone leaves at the end of a wind-up and lands `flight` later. Slower for an easy lane (speed_pm), as the goblins' steps."""
    p = cfg["thrower"]
    stand = times(cfg, spec, start, spm)["ladder"]
    windup = int(p["windup_ms"]) * 1000 // spm
    return {"stand": stand, "first": stand + int(p["first_ms"]) * 1000 // spm, "windup": windup,
            "interval": max(windup + 1, int(p["interval_ms"]) * 1000 // spm), "flight": int(p["flight_ms"])}


def pos(cfg: dict, spec: dict, start: int, spm: int, T: int, hits: list[int] | tuple = ()) -> tuple[str, int, int]:
    """(phase, x, y) of a goblin at T: wait | run | build | climb | jump | top | scale | ledge | gate, a thrower stand | windup (integers).
    Addendum 2: top = along the wall, scale = up the face of the gate tower, ledge = on its top to the gate player, gate = next to him.
    hits: the times a big goblin was hit (its pauses)."""
    k = kind(spec)
    tt = times(cfg, spec, start, spm)
    edge = int(cfg["edge_x"]) * spec["side"]
    wall = int(cfg["wall_h"])
    if T < tt["spawn"]:
        return "wait", edge, 0
    if k == "big":
        T -= held(cfg, hits, T)
    if T < tt["ladder"]:
        span = tt["ladder"] - tt["spawn"]
        return "run", edge + (spec["ladder"] - edge) * (T - tt["spawn"]) // max(1, span), 0
    if k == "thrower":
        th = throw_times(cfg, spec, start, spm)
        up = T >= th["first"] and (T - th["first"]) % th["interval"] < th["windup"]
        return ("windup" if up else "stand"), spec["ladder"], 0
    if T < tt["up"]:
        return "build", spec["ladder"], 0
    if T < tt["top"]:
        num, den = T - tt["up"], max(1, tt["top"] - tt["up"])
        if k == "big":                                     # one jump: up onto the wall in an arc
            return "jump", spec["ladder"], wall * num // den + int(cfg["big"]["jump_h"]) * 4 * num * (den - num) // (den * den)
        return "climb", spec["ladder"], wall * num // den
    stop = gate_stop_x(cfg)
    if T < tt["stop"]:
        return "top", spec["ladder"] + (stop - spec["ladder"]) * (T - tt["top"]) // max(1, tt["stop"] - tt["top"]), wall
    up, x1, xl = climb_up(cfg), scale_x(cfg), ledge_x(cfg)
    if T < tt["scaled"]:
        num, den = T - tt["stop"], max(1, tt["scaled"] - tt["stop"])
        return "scale", stop + (x1 - stop) * num // den, wall + up * num // den
    if T < tt["gate"]:
        return "ledge", x1 + (xl - x1) * (T - tt["scaled"]) // max(1, tt["gate"] - tt["scaled"]), wall + up
    return "gate", xl, wall + up


def goblin_h(cfg: dict, spec: dict) -> int:
    """The height of a goblin for the aim (its middle): the big one is big.size_pm bigger."""
    return int(cfg["goblin_h"]) * (int(cfg["big"]["size_pm"]) if kind(spec) == "big" else 1000) // 1000


def gate_lane(n_players: int, rnd: int, out: list | None = None, single_swap: bool = False) -> int:
    """Who stands on the gate in round rnd: one player always (addendum 4, single_swap: only in the even rounds, -1 = nobody, he is on the
    tower); two swap after every round (round 0: the second player). #436 B3: a hero who is out does not hand the gate over any more (the
    other one stays where he is; the gate is empty until the swap); `out` is kept for the callers."""
    if n_players < 2:
        return -1 if single_swap and rnd % 2 else 0
    return 1 if rnd % 2 == 0 else 0


def door_x(cfg: dict) -> int:
    """#436 B4: where a goblin stamps on an undefended gate: above the doors (stamp.door_dx from the gate player's place)."""
    return int(cfg["gate_x"]) + int((cfg.get("stamp") or {}).get("door_dx", 0))


def door_walk_ms(cfg: dict) -> int:
    """#436 B4: how long a goblin walks from its place at the gate player (ledge_x) to above the doors."""
    sp = int((cfg.get("stamp") or {}).get("walk_speed", cfg["top_speed"]))
    return abs(door_x(cfg) - ledge_x(cfg)) * 1000 // sp


def door_jumps(cfg: dict, door_t: int, stamps: list | tuple, nxt: int | None) -> list[int]:
    """#436 B4: the stamp times (past ones and the next) a goblin that got onto the undefended gate at door_t jumps for: those whose jump
    starts when it already stands above the doors."""
    st = cfg["stamp"]
    ready = door_t + door_walk_ms(cfg) + int(st["jump_ms"])
    ts = [int(x[0]) for x in stamps] + ([int(nxt)] if nxt is not None else [])
    return [t for t in ts if t >= ready]


def door_pos(cfg: dict, door_t: int, jumps: list[int], T: int) -> tuple[str, int, int]:
    """#436 B4: (phase, x, y) of a goblin on the undefended gate: "door" while it walks above the doors and stands there, "stamp" in the air
    of a jump that lands at a stamp time (stamp.jump_h higher at its top). Ported 1:1 in timeline_ww.js (doorPos)."""
    st = cfg["stamp"]
    x0, x1, y = ledge_x(cfg), door_x(cfg), int(cfg["wall_h"]) + climb_up(cfg)
    walk = door_walk_ms(cfg)
    if T < door_t + walk:
        return "door", x0 + (x1 - x0) * (T - door_t) // max(1, walk), y
    j = int(st["jump_ms"])
    for s in jumps:
        if s - j <= T < s:
            num = T - (s - j)
            return "stamp", x1, y + int(st["jump_h"]) * 4 * num * (j - num) // (j * j)
    return "door", x1, y


def stand_y(cfg: dict, at_gate: bool) -> int:
    """#362: where a hero's feet stand: on the top of the gate tower (gate_top) or of the round tower (tower_top), as in the picture; else the wall."""
    return int(cfg.get("gate_top" if at_gate else "tower_top", cfg["wall_h"]))


def single_swap(cfg: dict) -> bool:
    """Addendum 4: one player swaps places too (the knob single_swap)."""
    return bool(cfg.get("single_swap", False))


def stand_at(cfg: dict, n_players: int, rnd: int, lane: int, out: list | None = None) -> tuple[int, int]:
    """Addendum 4: where a hero's feet are in round rnd: (x, y) on the gate tower or on the round tower."""
    at_gate = lane == gate_lane(n_players, rnd, out, single_swap(cfg))
    return (int(cfg["gate_x"]) if at_gate else int(cfg["tower_x"])), stand_y(cfg, at_gate)


def swap_run_ms(cfg: dict) -> int:
    """Addendum 6: how long the run along the wall walk takes; addendum 9: from where the jump lands (jump_to_x) to hide_dx inside the
    round tower's edge."""
    sw = cfg["swap"]
    dist = int(sw["tower_edge_x"]) + int(sw["hide_dx"]) - int(sw["jump_to_x"])
    return dist * 1000 // int(sw["run_speed"])


def swap_top_ms(cfg: dict) -> int:
    """Addendum 9: the run on the gate tower's top, from the gate player's place to where the jump leaves it (jump_from_x)."""
    sw = cfg["swap"]
    return abs(int(sw["jump_from_x"]) - int(cfg["gate_x"])) * 1000 // int(sw["run_speed"])


def swap_total(cfg: dict, n_players: int) -> int:
    """How long the guard swap between rounds takes (the next round starts after it). Addendum 6: the run along the wall walk, the stairs
    inside the round tower and up onto it (or back); addendum 9: at the gate a run on its top and a jump down / up instead of going inside;
    swap_ms without the `swap` knobs or when nobody swaps."""
    sw = cfg.get("swap")
    if not sw or (n_players < 2 and not single_swap(cfg)):
        return int(cfg["swap_ms"])
    return swap_top_ms(cfg) + int(sw["jump_ms"]) + swap_run_ms(cfg) + int(sw["stairs_ms"]) + int(sw["rise_ms"])


def aim_aspect(cfg: dict) -> float:
    """Addendum 10: how much narrower a scene unit is across than up on the screen (kx / ky of the picture's lines, as the client maps them)."""
    a = cfg.get("art") or {}
    W, H = (a.get("front") or {}).get("size") or [1536, 1024]
    if not (a.get("tower", 0) > a.get("gate", 0)) or not (a.get("ground", 0) > a.get("wall", 0)):
        return 1
    return (((a["tower"] - a["gate"]) * W) / (cfg["tower_x"] - cfg["gate_x"])) / (((a["ground"] - a["wall"]) * H) / cfg["wall_h"])


def bow_pose(cfg: dict, ax: float | None, ay: float | None) -> tuple[str, float]:
    """Addendum 10 (owner 2026-12-19): Lov's bow pose for an aim (scene units, y up; None = level): the nearest pose angle to the aim's angle
    on the screen, and the bow's angle (deg, up positive): the pose's angle and a small tilt (at most bow_poses.tilt); aiming down (Lov has no
    such poses) the lowest pose with the bow turned down, at most down_max. Ported in timeline_ww.js (bowPose)."""
    bp = cfg["bow_poses"]
    A = 0 if ax is None else math.atan2(ay, abs(ax) * aim_aspect(cfg)) * 180 / math.pi
    best, bd, low = None, math.inf, math.inf
    for k, p in bp["poses"].items():
        d = abs(p["angle"] - A)
        if d < bd:
            best, bd = k, d
        low = min(low, p["angle"])
    p = bp["poses"][best]
    rot = max(-bp["down_max"] if p["angle"] == low else -bp["tilt"], min(bp["tilt"], A - p["angle"]))
    return best, p["angle"] + rot


def bow_at(cfg: dict, x: int, y: int, ax: float | None = None, ay: float | None = None) -> tuple[int, int]:
    """Addendum 4: the bow hand of a hero whose feet are at (x, y): nock_dx towards the goblins (the hero left of the middle looks right),
    hero_y up. Addendum 10: with bow_poses, the point of the pose drawn for the aim (ax, ay): its grip and `nock` further along the bow."""
    s = 1 if x < 0 else -1
    bp = cfg.get("bow_poses")
    if not bp:
        return x + s * int(cfg.get("nock_dx", 0)), y + int(cfg["hero_y"])
    pose, angle = bow_pose(cfg, ax, ay)
    g, a = bp["poses"][pose]["grip"], angle * math.pi / 180
    return x + s * math.floor(g[0] + (bp["nock"] * math.cos(a)) / aim_aspect(cfg) + 0.5), y + math.floor(g[1] + bp["nock"] * math.sin(a) + 0.5)


def shooter(cfg: dict, n_players: int, rnd: int, lane: int, out: list | None = None, aim: list | tuple | None = None) -> tuple[int, int]:
    """Where a hero's arrow starts: at his bow (addendum 4; addendum 10: of the pose for this aim)."""
    return bow_at(cfg, *stand_at(cfg, n_players, rnd, lane, out), *(aim or (None, None)))


def arrow_at(cfg: dict, sx: float, sy: float, ax: float, ay: float, d: float) -> tuple[float, float]:
    """Addendum 2: the point of an arrow's flight d units along its aim (ax, ay) from the shooter: a gentle arc, `arc` units lower at 1000
    units, growing with d squared (the aim line of the client draws the same)."""
    ln = math.sqrt(ax * ax + ay * ay) or 1.0
    return sx + ax * d / ln, sy + ay * d / ln - int(cfg.get("arc", 0)) * d * d / 1_000_000


def along(sx: float, sy: float, ax: float, ay: float, tx: float, ty: float) -> float:
    """How far along the aim (ax, ay) from (sx, sy) the target (tx, ty) is (its projection; negative behind the shooter)."""
    ln = math.sqrt(ax * ax + ay * ay) or 1.0
    return ((tx - sx) * ax + (ty - sy) * ay) / ln


def aim_error(cfg: dict, sx: float, sy: float, ax: float, ay: float, tx: float, ty: float) -> float:
    """Addendum 2: how far (degrees) the arc of a shot (ax, ay) from (sx, sy) misses the target (tx, ty), seen from the shooter: the angle
    between the target and the arc's point as far along the aim. Behind the shooter: 180."""
    d = along(sx, sy, ax, ay, tx, ty)
    if d <= 0:
        return 180.0
    px, py = arrow_at(cfg, sx, sy, ax, ay, d)
    e = abs((math.atan2(ty - sy, tx - sx) - math.atan2(py - sy, px - sx) + math.pi) % (2 * math.pi) - math.pi)
    return math.degrees(e)


def arc_slack(cfg: dict, d: float) -> float:
    """Addendum 4: how many degrees more the hit forgives d units away: arc_tol_pm permille of the arc's drop seen from the shooter (a child
    aiming straight at a far goblin still hits it; aiming along the arc hits exactly)."""
    if d <= 0:
        return 0.0
    return math.degrees(math.atan(int(cfg.get("arc", 0)) * d / 1_000_000)) * int(cfg.get("arc_tol_pm", 0)) / 1000


def arrow_way(cfg: dict, ax: float, ay: float, d: float, n: int = 16) -> float:
    """#436 B7: the length of an arrow's way d units along its aim (ax, ay), along its arc, as it shows on the screen (a scene unit across is
    aim_aspect of one up), counted in units across: a level shot about d, a steep one up to d / aim_aspect. Ported in timeline_ww.js."""
    if d <= 0:
        return 0.0
    asp = aim_aspect(cfg)
    ln = math.sqrt(ax * ax + ay * ay) or 1.0
    arc = int(cfg.get("arc", 0))
    out, px, py = 0.0, 0.0, 0.0
    for i in range(1, n + 1):
        e = d * i / n
        x, y = ax * e / ln * asp, ay * e / ln - arc * e * e / 1_000_000
        out += math.hypot(x - px, y - py)
        px, py = x, y
    return out / asp


def arrow_land(cfg: dict, d: float, aim: list | tuple | None = None) -> int:
    """Addendum 4: ms after the shot when the arrow gets d units along its way (arrow_len units in arrow_ms; the client draws the same).
    #436 B7 (owner 2026-12-22): with the aim and arrow_screen, by the way's length on the screen (arrow_way): the same speed on the screen in
    every direction, a level shot across the wall about as before."""
    if aim is not None and cfg.get("arrow_screen"):
        d = arrow_way(cfg, aim[0], aim[1], d)
    return max(0, int(d)) * int(cfg.get("arrow_ms", 320)) // int(cfg.get("arrow_len", 1800))


def event_key(ev: dict) -> tuple:
    return (ev["t"], ev["lane"], ACTIONS.index(ev["action"]))


class Sim:
    def __init__(self, cfg: dict, specs: list[dict], players: list[dict]) -> None:
        self.cfg, self.specs, self.players = cfg, specs, players
        self.step_ms = int(cfg["step_ms"])
        self.events: list[dict] = []
        self.reset()

    def reset(self) -> None:
        self.cursor = -1
        self.status = "running"
        n = len(self.players)
        self.lives = [int(self.cfg["lives"])] * n      # addendum 1: per hero (#436 A3: not shown, kept in the state)
        self.out: list = [None] * n                     # [T, round] while the hero is out (#436 B3: until the guard swap), else None
        self.downs: list[list] = []                     # #436 B3: [lane, T out, round, T back or None] of every time a hero went out
        self.hurt_at = [-(10 ** 9)] * n                 # #436 B2: when a hero last lost a life (he staggers hurt_ms, no other hit then)
        self.stun = [-1] * n                            # a stone: no shot and no Švih until this T
        self.hits: dict[str, list[int]] = {}            # a big goblin: the T of each hit it took and survived
        self.stones: list[list] = []                    # [T it left, thrower id, target lane] (the client draws it)
        self.round = 0
        self.round_starts = [0]
        self.dead: dict[str, list] = {}           # id -> [T, by lane (-1 = nobody), "arrow" | "sword", T it falls]
        self.passed: list[str] = []               # before #436 a goblin got past the gate; kept empty for the clients
        self.kills = [0] * len(self.players)
        self.shots: list[list] = []               # [T, lane, aim_x, aim_y, hit id or "", land] (the client draws the arrow)
        self.shots_total = 0                      # #362 addendum 12: every shot so far (the list keeps the last 12: its length stops changing)
        self.cool = {}                            # (lane, action) -> T of the last accepted one
        self.at_gate: dict[str, int] = {}         # id -> T it got to the gate player (its strikes count from there, #436 B2)
        self.strikes: dict[str, int] = {}         # id -> how many times it struck the gate hero
        self.door: dict[str, int] = {}            # #436 B4: id -> T it stood on the undefended gate (it walks above the doors)
        self.stamps: list[list] = []              # #436 B4: [T, [ids that jumped]] of every stamp on the doors (one damage each)
        self.stamp_next: int | None = None        # the next stamp of the common rhythm (None: nobody on the undefended gate)
        self.broken: int | None = None            # T the gate broke (stamp.hp stamps): the game is lost

    def add_event(self, ev: dict) -> bool:
        if ev["action"] not in ACTIONS:
            return False
        self.events.append(ev)
        self.events.sort(key=event_key)
        return True

    def run_to(self, t: int) -> None:
        T = self.cursor + 1 if self.cursor >= 0 else 0
        T -= T % self.step_ms
        while T <= t and self.status == "running":
            if T > self.cursor:
                self._step(T)
                self.cursor = T
            T += self.step_ms

    def _round_specs(self) -> list[dict]:
        return [s for s in self.specs if s["round"] == self.round]

    def skipped(self, s: dict) -> bool:
        """#436 B3: every goblin of the round comes, also those of a hero who is out (before: they stayed away)."""
        return False

    def gate(self) -> int:
        return gate_lane(len(self.players), self.round, self.out, single_swap(self.cfg))

    def defended(self) -> bool:
        """#436 B4: somebody stands on the gate and is not out."""
        g = self.gate()
        return g >= 0 and self.out[g] is None

    def _active(self, T: int) -> list[tuple[dict, str, int, int]]:
        start = self.round_starts[self.round]
        out = []
        for s in self._round_specs():
            if s["id"] in self.dead or s["id"] in self.passed:
                continue
            ph, x, y = pos(self.cfg, s, start, speed_pm(self.cfg, self.players, s), T, self.hits.get(s["id"], ()))
            if ph == "gate" and s["id"] in self.door and self.cfg.get("stamp"):                 # #436 B4: on the undefended gate, above the doors
                ph, x, y = door_pos(self.cfg, self.door[s["id"]], door_jumps(self.cfg, self.door[s["id"]], self.stamps, self.stamp_next), T)
            if ph != "wait":
                out.append((s, ph, x, y))
        return out

    def _hurt(self, lane: int, cost: int, T: int) -> None:
        """A goblin's blow or a stone (#436 B1, B2): lives less, unless the hero still staggers from the last one (hurt_ms); none left = he is
        out until the guard swap (B3)."""
        if lane < 0 or lane >= len(self.out) or self.out[lane] is not None:
            return
        if T - self.hurt_at[lane] < int(self.cfg.get("hurt_ms", 0)):
            return
        self.hurt_at[lane] = T
        self.lives[lane] = max(0, self.lives[lane] - cost)
        if self.lives[lane] == 0:
            self.out[lane] = [T, self.round]
            self.downs.append([lane, T, self.round, None])

    def _throws(self, T: int) -> None:
        """The throwers of the round: a stone leaves at the end of each wind-up (a thrower shot before it does not throw) and stuns its hero
        (the other one when he is out) where it lands; #436 B1: and costs him a life."""
        if "thrower" not in self.cfg:
            return
        start, step, n = self.round_starts[self.round], self.step_ms, len(self.players)
        for s in self._round_specs():
            if kind(s) != "thrower" or s["id"] in self.passed:
                continue
            th = throw_times(self.cfg, s, start, speed_pm(self.cfg, self.players, s))
            k = (T - th["first"] - th["windup"]) // th["interval"]
            rel = th["first"] + th["windup"] + k * th["interval"]
            d = self.dead.get(s["id"])
            if k >= 0 and T - step < rel <= T and (d is None or d[0] > rel):
                lanes = [x for x in ([s["lane"]] + [i for i in range(n) if i != s["lane"]]) if x < n and self.out[x] is None]
                if lanes:
                    self.stones.append([rel, s["id"], lanes[0]])
                    del self.stones[:-12]
        for rel, _id, lane in self.stones:
            land = rel + int(self.cfg["thrower"]["flight_ms"])
            if T - step < land <= T and self.out[lane] is None:
                self.stun[lane] = max(self.stun[lane], land + int(self.cfg["thrower"]["stun_ms"]))
                if self.cfg.get("stone_life", True):
                    self._hurt(lane, 1, land)

    def _gate(self, T: int) -> None:
        """#436 B2 / B4: the goblins at the gate. A living gate hero: each strikes him hit_ms after it got there and then every strike_ms (a
        big one not while it stands still after a hit). Nobody defends the gate: they walk above the doors and stamp on ONE rhythm (the first
        stamp.first_ms after the first of them got there, then every stamp.every_ms; only those already standing there jump); each stamp is
        one damage, stamp.hp of them in the whole game break the gate."""
        cfg = self.cfg
        defended, g = self.defended(), self.gate()
        present = []
        for s, ph, _x, _y in self._active(T):
            if ph not in ("gate", "door", "stamp"):
                continue
            sid = s["id"]
            since = self.at_gate.setdefault(sid, T)
            if not int(cfg.get("strike_ms", 0)):                      # strike_ms 0: the rule before #436 (one blow, then past; the e2e of
                if T - since >= int(cfg["hit_ms"]):                   # the rounds and the swap end their rounds so)
                    self.passed.append(sid)
                    if defended:
                        self._hurt(g, int(cfg["big"]["life_cost"]) if kind(s) == "big" else 1, T)
                continue
            if defended and sid not in self.door:
                k = self.strikes.get(sid, 0)
                due = since + int(cfg["hit_ms"]) + k * int(cfg.get("strike_ms", cfg["hit_ms"]))
                hs = self.hits.get(sid)
                still = kind(s) == "big" and hs and T - hs[-1] < int(cfg["big"]["pause_ms"])
                if T >= due and not still:
                    self.strikes[sid] = k + 1
                    self._hurt(g, int(cfg["big"]["life_cost"]) if kind(s) == "big" else 1, T)
            elif cfg.get("stamp"):
                self.door.setdefault(sid, T)
                present.append(sid)
        if not cfg.get("stamp"):
            return
        if not present:
            self.stamp_next = None
            return
        st = cfg["stamp"]
        first = min(self.door[i] for i in present) + int(st["first_ms"])
        if self.stamp_next is None:
            self.stamp_next = first
        if T < self.stamp_next:
            return
        at = self.stamp_next
        ready = at - int(st["jump_ms"]) - door_walk_ms(cfg)
        jumpers = sorted(i for i in present if self.door[i] <= ready)
        if not jumpers:
            self.stamp_next = max(T + self.step_ms, first)
            return
        self.stamps.append([at, jumpers])
        self.stamp_next = at + int(st["every_ms"])
        if len(self.stamps) >= int(st["hp"]):
            self.broken = at
            self.stamp_next = None
            self.status = "lost"

    def _settled(self, T: int) -> bool:
        """#436 B6: every goblin of the round is down (dead) and has finished its fall: the arrow got to it (its land) or Švih knocked it off,
        fall_ms + settle_ms ago."""
        last = 0
        for s in self._round_specs():
            d = self.dead.get(s["id"])
            if d is None:
                if s["id"] in self.passed:
                    continue
                return False
            last = max(last, d[3] if len(d) > 3 else d[0])
        return not self._round_specs() or T >= last + int(self.cfg.get("fall_ms", 0)) + int(self.cfg.get("settle_ms", 0))

    def _step(self, T: int) -> None:
        if T < self.round_starts[self.round]:
            return                                                    # the heroes swap places
        for ev in [e for e in self.events if e["t"] - e["t"] % self.step_ms == T]:
            self._act(ev, T)
        self._throws(T)
        self._gate(T)
        if self.status != "running":
            return
        if all(o is not None for o in self.out):
            self.status = "lost"
            return
        if self._settled(T):
            if self.round + 1 >= len(self.cfg["rounds"]):
                self.status = "won"
                return
            self.round += 1
            self.round_starts.append(T + swap_total(self.cfg, len(self.players)))     # addendum 6: the whole swap via the towers
            for lane, o in enumerate(self.out):                       # #436 B3: back with full lives at the swap
                if o is not None:
                    self.out[lane] = None
                    self.lives[lane] = int(self.cfg["lives"])
                    for dn in self.downs:
                        if dn[0] == lane and dn[3] is None:
                            dn[3] = T

    def _ready(self, lane: int, action: str, T: int, cd: int) -> bool:
        last = self.cool.get((lane, action))
        if last is not None and T - last < cd:
            return False
        self.cool[(lane, action)] = T
        return True

    def _act(self, ev: dict, T: int) -> None:
        lane = ev["lane"]
        if lane >= len(self.players) or self.out[lane] is not None or T < self.stun[lane]:
            return                                                    # out of the game, or stunned by a stone
        n = len(self.players)
        if ev["action"] == "swing":
            if lane != self.gate() or not self._ready(lane, "swing", T, int(self.cfg["swing_cd_ms"])):
                return
            gx = int(self.cfg["gate_x"])
            for s, ph, x, _y in self._active(T):
                if ph in ("top", "scale", "ledge", "gate") and abs(gx - x) <= int(self.cfg["reach"]):
                    self._hit(s, T, lane, "sword")
            return
        aim = ev.get("aim") or [0, 0]
        ax, ay = int(aim[0]), int(aim[1])
        if (ax == 0 and ay == 0) or not self._ready(lane, "shoot", T, int(self.cfg["shoot_cd_ms"])):
            return
        sx, sy = shooter(self.cfg, n, self.round, lane, self.out, (ax, ay))   # addendum 10: from the bow of the pose for this aim
        tol = int(_lvl(self.cfg, self.players[lane]["level"])["tol_deg10"]) / 10.0
        best, bd, land = None, None, 0
        for s, _ph, x, y in self._active(T):
            ty = y + goblin_h(self.cfg, s) // 2
            d = aim_error(self.cfg, sx, sy, ax, ay, x, ty)                # addendum 2: along the arc
            far = along(sx, sy, ax, ay, x, ty)
            if d <= tol + arc_slack(self.cfg, far) and (bd is None or d < bd):     # addendum 4: more forgiving with the drop
                best, bd, land = s, d, T + arrow_land(self.cfg, far, (ax, ay))    # #436 B7: by the way on the screen
        if best is not None:
            self._hit(best, T, lane, "arrow", land)
        self.shots_total += 1
        self.shots.append([T, lane, ax, ay, best["id"] if best else "", land])
        del self.shots[:-12]

    def _hit(self, s: dict, T: int, lane: int, how: str, land: int | None = None) -> None:
        """An arrow or Švih: the goblin falls; a big one only at its big.hits-th hit, before that it stops for big.pause_ms. Addendum 4: it is
        out of the game at T (stands still there) and falls at `land` (the arrow got to it; Švih at once)."""
        if kind(s) == "big":
            hs = self.hits.setdefault(s["id"], [])
            if len(hs) < int(self.cfg["big"]["hits"]) - 1:
                hs.append(T)
                return
        self.dead[s["id"]] = [T, lane, how, T if land is None else land]
        self.kills[lane] += 1

    def signature(self) -> tuple:
        return (self.status, tuple(self.lives), tuple(o is not None for o in self.out), tuple(self.stun), self.round, len(self.dead), len(self.passed),
                self.shots_total, sum(len(v) for v in self.hits.values()), len(self.stones),   # add. 12: not len(shots), capped at 12
                len(self.at_gate), len(self.door), len(self.stamps), self.stamp_next)          # #436

    def public(self) -> dict[str, Any]:
        return {"status": self.status, "lives": list(self.lives), "out": [list(o) if o else None for o in self.out], "stun": list(self.stun),
                "round": self.round, "rounds": len(self.cfg["rounds"]), "round_starts": list(self.round_starts),
                "gate_lane": self.gate(), "dead": dict(self.dead), "passed": list(self.passed), "hits": {k: list(v) for k, v in self.hits.items()},
                "stones": [list(x) for x in self.stones], "kills": list(self.kills), "shots": [list(x) for x in self.shots], "cursor": self.cursor,
                "downs": [list(x) for x in self.downs], "at_gate": dict(self.at_gate), "door": dict(self.door),
                "stamps": [[t, list(ids)] for t, ids in self.stamps], "stamp_next": self.stamp_next, "broken": self.broken}
