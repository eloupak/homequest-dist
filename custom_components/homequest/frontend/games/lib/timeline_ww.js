/* Hlídka na hradbách (#348): the goblins' specs and positions, a 1:1 port of game/engine_ww.py (generate, timeline_check, times, held,
 * throw_times, pos, goblin_h, gate_lane, skipped, shooter). Whole numbers only; floor division as Python's //. The hits, falls, lives, stones
 * and who is out come from the server. #362 addendum 1: the big goblin (jumps onto the wall, big.hits hits with pauses) and the thrower.
 * Addendum 2: up the face of the gate tower (scale) and on its top to the gate player (ledge); the arrow's arc (arrowAt, aimError).
 * Addendum 4: the arrow starts at the bow (bowAt, standAt), one player swaps too (single_swap: gateLane -1 = nobody on the gate). The hit's
 * slack and the arrow's landing (arc_slack, arrow_land) stay on the server: it sends `land` with the shot and the dead goblin. */
import { Mulberry32 } from "./timeline.js";

const fdiv = (a, b) => Math.floor(a / b);
const lvl = (cfg, level) => cfg.levels[level] || cfg.levels.normal;
const KINDS = ["basic", "big", "thrower"];
export const kindOf = (spec) => spec.kind || "basic";

/** The first round (index) of a new kind: from_round whenever the game has that round (addendum 7), else the last last_n (as Python). */
export function firstRound(cfg, part) {
  const n = cfg.rounds.length, fr = part.from_round ?? 1;
  return n >= fr ? fr - 1 : Math.max(0, n - (part.last_n ?? 1));
}

export function generate(cfg, seed, players) {
  const rnd = new Mulberry32(seed);
  const n = Math.max(1, players.length);
  const out = [];
  const spanL = cfg.ladder_max - cfg.ladder_min;
  cfg.rounds.forEach((rd, r) => {
    const count = n > 1 ? rd.count : Math.max(2, fdiv(rd.count * cfg.single_pm, 1000));
    const t0 = rd.start_ms ?? 1000;
    let t = t0;
    for (let i = 0; i < count; i++) {
      const side = rnd.below(2) === 0 ? -1 : 1;
      const lane = i % n;
      const ladder = cfg.ladder_min + rnd.below(spanL + 1);
      out.push({ id: `g${r}_${i}`, round: r, side, lane, spawn: t, ladder, kind: "basic" });
      t += rd.gap_ms + rnd.below((rd.jitter_ms ?? 400) + 1);
    }
    let j = count;
    for (const k of ["big", "thrower"]) {
      const part = cfg[k];
      if (!part || r < firstRound(cfg, part)) continue;
      for (let c = 0; c < (rd[k] ?? part.count ?? 1); c++) {      // addendum 9: a round's own thrower / big count
        const side = rnd.below(2) === 0 ? -1 : 1;
        let x;
        if (k === "thrower") { const [z0, z1] = part.zone; x = z0 + rnd.below(z1 - z0 + 1); }
        else x = cfg.ladder_min + rnd.below(spanL + 1);
        const spawn = t0 + rnd.below(Math.max(1, t - t0));
        out.push({ id: `g${r}_${j}`, round: r, side, lane: j % n, spawn, ladder: x, kind: k });
        j++;
      }
    }
  });
  return out;
}

export function timelineCheck(specs) {
  let h = 2166136261;
  for (const s of specs) {
    for (const v of [s.round, s.side + 2, s.lane, s.spawn, s.ladder + 5000, KINDS.indexOf(kindOf(s))]) { h = (h ^ (v >>> 0)) >>> 0; h = Math.imul(h, 16777619) >>> 0; }
  }
  return h;
}

/** The direction (x) a goblin on the wall walks: towards the gate player. */
export const toward = (cfg) => (cfg.gate_x > 0 ? 1 : -1);
/** #362: where a goblin on the wall reaches the gate tower (gate_stop before the gate player; the gate may be left or right). */
export const gateStopX = (cfg) => cfg.gate_x - toward(cfg) * cfg.gate_stop;
/** Addendum 2: how much higher the gate player stands than the wall; where a goblin is up the face; where it stands next to him. */
export const climbUp = (cfg) => Math.max(0, (cfg.gate_top ?? cfg.wall_h) - cfg.wall_h);
export const scaleX = (cfg) => gateStopX(cfg) + (climbUp(cfg) ? toward(cfg) * (cfg.climb_in ?? 0) : 0);
export function ledgeX(cfg) {
  const reach = Math.min(cfg.gate_reach ?? cfg.gate_stop, Math.abs(scaleX(cfg) - cfg.gate_x));
  return cfg.gate_x - toward(cfg) * reach;
}

export function speedPm(cfg, players, spec) {
  const lane = spec.lane < players.length ? spec.lane : 0;
  return lvl(cfg, players.length ? players[lane].level : "normal").speed_pm;
}

export function times(cfg, spec, start, spm) {
  const k = kindOf(spec);
  const t0 = start + spec.spawn;
  const edge = cfg.edge_x * spec.side;
  const runMs = fdiv(Math.abs(edge - spec.ladder) * 1000000, cfg.run_speed * spm);
  const build = k !== "basic" ? 0 : fdiv(cfg.build_ms * 1000, spm);
  const climb = fdiv((k === "big" ? cfg.big.jump_ms : cfg.climb_ms) * 1000, spm);
  const stop = gateStopX(cfg);
  const topMs = fdiv(Math.abs(stop - spec.ladder) * 1000000, cfg.top_speed * spm);
  const scale = fdiv(fdiv(climbUp(cfg) * cfg.climb_ms, cfg.wall_h) * 1000, spm);
  const ledge = fdiv(Math.abs(ledgeX(cfg) - scaleX(cfg)) * 1000000, cfg.top_speed * spm);
  const tl = t0 + runMs, tu = tl + build, tt = tu + climb, ts = tt + topMs, tsc = ts + scale;
  return { spawn: t0, ladder: tl, up: tu, top: tt, stop: ts, scaled: tsc, gate: tsc + ledge };
}

/** How long a big goblin has stood still by T (the union of its pauses after the hits). */
export function held(cfg, hits, T) {
  if (!hits || !hits.length) return 0;
  const p = cfg.big.pause_ms;
  let out = 0, end = null;
  for (const h of [...hits].sort((a, b) => a - b)) {
    if (h >= T) break;
    const s = end === null ? h : Math.max(h, end);
    const e = Math.min(h + p, T);
    if (e > s) out += e - s;
    end = end === null ? h + p : Math.max(end, h + p);
  }
  return out;
}

export function throwTimes(cfg, spec, start, spm) {
  const p = cfg.thrower;
  const stand = times(cfg, spec, start, spm).ladder;
  const windup = fdiv(p.windup_ms * 1000, spm);
  return { stand, first: stand + fdiv(p.first_ms * 1000, spm), windup, interval: Math.max(windup + 1, fdiv(p.interval_ms * 1000, spm)), flight: p.flight_ms };
}

/** [phase, x, y]: wait | run | build | climb | jump | top | scale | ledge | gate, a thrower stand | windup. hits: when a big goblin was hit. */
export function pos(cfg, spec, start, spm, T, hits = []) {
  const k = kindOf(spec);
  const tt = times(cfg, spec, start, spm);
  const edge = cfg.edge_x * spec.side, wall = cfg.wall_h;
  if (T < tt.spawn) return ["wait", edge, 0];
  if (k === "big") T -= held(cfg, hits, T);
  if (T < tt.ladder) return ["run", edge + fdiv((spec.ladder - edge) * (T - tt.spawn), Math.max(1, tt.ladder - tt.spawn)), 0];
  if (k === "thrower") {
    const th = throwTimes(cfg, spec, start, spm);
    const up = T >= th.first && (T - th.first) % th.interval < th.windup;
    return [up ? "windup" : "stand", spec.ladder, 0];
  }
  if (T < tt.up) return ["build", spec.ladder, 0];
  if (T < tt.top) {
    const num = T - tt.up, den = Math.max(1, tt.top - tt.up);
    if (k === "big") return ["jump", spec.ladder, fdiv(wall * num, den) + fdiv(cfg.big.jump_h * 4 * num * (den - num), den * den)];
    return ["climb", spec.ladder, fdiv(wall * num, den)];
  }
  const stop = gateStopX(cfg);
  if (T < tt.stop) return ["top", spec.ladder + fdiv((stop - spec.ladder) * (T - tt.top), Math.max(1, tt.stop - tt.top)), wall];
  const up = climbUp(cfg), x1 = scaleX(cfg), xl = ledgeX(cfg);
  if (T < tt.scaled) {
    const num = T - tt.stop, den = Math.max(1, tt.scaled - tt.stop);
    return ["scale", stop + fdiv((x1 - stop) * num, den), wall + fdiv(up * num, den)];
  }
  if (T < tt.gate) return ["ledge", x1 + fdiv((xl - x1) * (T - tt.scaled), Math.max(1, tt.gate - tt.scaled)), wall + up];
  return ["gate", xl, wall + up];
}

/** Addendum 2: a point of the arrow's flight d units along its aim: a gentle arc (cfg.arc lower at 1000 units, growing with d squared). */
export function arrowAt(cfg, sx, sy, ax, ay, d) {
  const ln = Math.sqrt(ax * ax + ay * ay) || 1;
  return [sx + (ax * d) / ln, sy + (ay * d) / ln - ((cfg.arc ?? 0) * d * d) / 1000000];
}

/** Addendum 2: how far (degrees) the arc of a shot misses the target, seen from the shooter (the server's hit test). Behind: 180. */
export function aimError(cfg, sx, sy, ax, ay, tx, ty) {
  const ln = Math.sqrt(ax * ax + ay * ay) || 1;
  const d = ((tx - sx) * ax + (ty - sy) * ay) / ln;
  if (d <= 0) return 180;
  const [px, py] = arrowAt(cfg, sx, sy, ax, ay, d);
  const m = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);    // Python's % (always >= 0)
  const e = Math.abs(m(Math.atan2(ty - sy, tx - sx) - Math.atan2(py - sy, px - sx) + Math.PI) - Math.PI);
  return e * (180 / Math.PI);                                            // as Python math.degrees
}

/** #436 B7: the length of an arrow's way d units along its aim on the screen (units across; a level shot about d), as Python arrow_way. */
export function arrowWay(cfg, ax, ay, d, n = 16) {
  if (d <= 0) return 0;
  const asp = aimAspect(cfg), ln = Math.sqrt(ax * ax + ay * ay) || 1, arc = cfg.arc ?? 0;
  let out = 0, px = 0, py = 0;
  for (let i = 1; i <= n; i++) {
    const e = (d * i) / n, x = ((ax * e) / ln) * asp, y = (ay * e) / ln - (arc * e * e) / 1000000;
    out += Math.hypot(x - px, y - py); px = x; py = y;
  }
  return out / asp;
}
/** #436 B7: ms of an arrow's flight to d units along its aim (by its way on the screen with cfg.arrow_screen), as Python arrow_land. */
export function arrowLand(cfg, d, aim = null) {
  const way = aim && cfg.arrow_screen ? arrowWay(cfg, aim[0], aim[1], d) : d;
  return fdiv(Math.max(0, Math.trunc(way)) * (cfg.arrow_ms ?? 320), cfg.arrow_len ?? 1800);
}

export const goblinH = (cfg, spec) => fdiv(cfg.goblin_h * (kindOf(spec) === "big" ? cfg.big.size_pm : 1000), 1000);

/** Who stands on the gate: one player always (addendum 4, single: only in the even rounds, else -1 = on the tower); two swap after every
 * round. #436 B3: a hero who is out does not hand the gate over (the gate stays empty until the swap); `out` kept for the callers. */
export function gateLane(n, round, out = null, single = false) {
  if (n < 2) return single && round % 2 ? -1 : 0;
  return round % 2 === 0 ? 1 : 0;
}

/** #436 B3: every goblin of the round comes, also those of a hero who is out (before: they stayed away). */
export function skipped() { return false; }

/** #436 B4: above the doors of the gate (stamp.door_dx from the gate player's place); the walk there from ledgeX (ms). As Python. */
export const doorX = (cfg) => cfg.gate_x + ((cfg.stamp && cfg.stamp.door_dx) || 0);
export const doorWalkMs = (cfg) => fdiv(Math.abs(doorX(cfg) - ledgeX(cfg)) * 1000, (cfg.stamp && cfg.stamp.walk_speed) || cfg.top_speed);
/** #436 B4: the stamp times (past [T, ids] and the next) a goblin that got onto the undefended gate at doorT jumps for. */
export function doorJumps(cfg, doorT, stamps, next) {
  const ready = doorT + doorWalkMs(cfg) + cfg.stamp.jump_ms;
  return [...(stamps || []).map((x) => x[0]), ...(next != null ? [next] : [])].filter((t) => t >= ready);
}
/** #436 B4: [phase, x, y] of a goblin on the undefended gate: "door" (walking above the doors / standing) or "stamp" (in the air of a jump
 * that lands at a stamp time). 1:1 as Python door_pos. */
export function doorPos(cfg, doorT, jumps, T) {
  const st = cfg.stamp, x0 = ledgeX(cfg), x1 = doorX(cfg), y = cfg.wall_h + climbUp(cfg), walk = doorWalkMs(cfg);
  if (T < doorT + walk) return ["door", x0 + fdiv((x1 - x0) * (T - doorT), Math.max(1, walk)), y];
  const j = st.jump_ms;
  for (const s of jumps) if (s - j <= T && T < s) { const num = T - (s - j); return ["stamp", x1, y + fdiv(st.jump_h * 4 * num * (j - num), j * j)]; }
  return ["door", x1, y];
}

/** #362: where a hero's feet stand: on the top of the gate tower (gate_top) or of the round tower (tower_top), as in the picture; else the wall. */
export const standY = (cfg, atGate) => (atGate ? cfg.gate_top : cfg.tower_top) ?? cfg.wall_h;
/** Addendum 4: one player swaps places too (the knob single_swap). */
export const singleSwap = (cfg) => !!cfg.single_swap;
/** Addendum 4: where a hero's feet are in a round: [x, y] on the gate tower or on the round tower. */
export const standAt = (cfg, n, round, lane, out = null) => {
  const atGate = lane === gateLane(n, round, out, singleSwap(cfg));
  return [atGate ? cfg.gate_x : cfg.tower_x, standY(cfg, atGate)];
};
/** Addendum 6: the run along the wall walk (ms); addendum 9: from where the jump lands (jump_to_x) to hide_dx inside the round tower (as Python). */
export function swapRunMs(cfg) {
  const sw = cfg.swap;
  const dist = sw.tower_edge_x + sw.hide_dx - sw.jump_to_x;
  return fdiv(dist * 1000, sw.run_speed);
}
/** Addendum 9: the run on the gate tower's top, from the gate player's place to where the jump leaves it (as Python swap_top_ms). */
export function swapTopMs(cfg) {
  const sw = cfg.swap;
  return fdiv(Math.abs(sw.jump_from_x - cfg.gate_x) * 1000, sw.run_speed);
}
/** The guard swap's length (the pause before the next round, as Python swap_total): via the towers (addendum 6) or swap_ms. */
export function swapTotal(cfg, n) {
  const sw = cfg.swap;
  if (!sw || (n < 2 && !singleSwap(cfg))) return cfg.swap_ms;
  return swapTopMs(cfg) + sw.jump_ms + swapRunMs(cfg) + sw.stairs_ms + sw.rise_ms;
}
/** Addendum 6: a hero's way e ms into the swap, from the gate tower to the round tower (fromGate) or back.
 * {x, y (feet), hide (inside a tower), clipR (x: nothing right of it shows), clipB (y: nothing below it shows), face ("r"/"l" while running
 * or jumping, else null), jump (addendum 9: in the air)}. Gate -> tower (addendum 9): a run on the gate tower's top to jump_from_x, a short
 * jump down on an arc onto the wall walk (jump_to_x), the run (small hops), into the round tower at its edge, the stairs, up behind its
 * merlons. Back = the same way backwards: the jump goes up onto the gate tower. */
export function swapPath(cfg, fromGate, e) {
  const sw = cfg.swap, total = swapTotal(cfg, 2), run = swapRunMs(cfg);
  const t = fromGate ? e : total - e;
  const gt = standY(cfg, true), tt = standY(cfg, false), D = sw.depth;
  const ease = (p) => p * p * (3 - 2 * p);
  const face = fromGate ? "r" : "l";
  const hopAt = (x, x0) => Math.abs(Math.sin(((x - x0) / sw.hop_len) * Math.PI)) * sw.hop;
  const p1 = swapTopMs(cfg), p2 = p1 + sw.jump_ms, p3 = p2 + run, p4 = p3 + sw.stairs_ms;
  if (t <= 0) return { x: cfg.gate_x, y: gt, hide: false, face: null };
  if (t < p1) {                                                   // on the gate tower's top, behind its merlons
    const x = cfg.gate_x + (sw.jump_from_x - cfg.gate_x) * (t / p1);
    return { x, y: gt + hopAt(x, cfg.gate_x), hide: false, face };
  }
  if (t < p2) {                                                   // the jump: down onto the wall walk (backwards: up onto the gate tower)
    const f = (t - p1) / sw.jump_ms;
    return { x: sw.jump_from_x + (sw.jump_to_x - sw.jump_from_x) * f, y: gt + (cfg.wall_h - gt) * f + sw.jump_h * 4 * f * (1 - f), hide: false, face, jump: true };
  }
  if (t < p3) {
    const x0 = sw.jump_to_x, x1 = sw.tower_edge_x + sw.hide_dx, x = x0 + (x1 - x0) * ((t - p2) / run);
    return { x, y: cfg.wall_h + hopAt(x, x0), hide: false, clipR: sw.tower_edge_x, face };
  }
  if (t < p4) return { x: cfg.tower_x, y: tt - D, hide: true, face: null };
  if (t < total) return { x: cfg.tower_x, y: tt - D * (1 - ease((t - p4) / sw.rise_ms)), hide: false, clipB: sw.tower_clip_y, face: null };
  return { x: cfg.tower_x, y: tt, hide: false, face: null };
}
/** Addendum 10: how much narrower a scene unit is across than up on the screen (kx / ky of the picture's lines, as wallFit maps them). */
export function aimAspect(cfg) {
  const a = cfg.art || {}, [W, H] = (a.front && a.front.size) || [1536, 1024];
  if (!(a.tower > a.gate) || !(a.ground > a.wall)) return 1;
  return (((a.tower - a.gate) * W) / (cfg.tower_x - cfg.gate_x)) / (((a.ground - a.wall) * H) / cfg.wall_h);
}
/** Addendum 10 (owner 2026-12-19): the bow pose of Lov for an aim [ax, ay] (scene units, y up; null = level), picked as Lov does (the
 * nearest pose angle to the aim's angle on the screen): {pose (key of cfg.bow_poses.poses), angle (deg on the screen, up positive: the
 * pose's angle and a small tilt of the bow, at most bow_poses.tilt; aiming down - Lov has no such poses - the lowest pose with the bow
 * turned down, at most down_max)}. Same in Python (bow_pose). */
export function bowPose(cfg, ax, ay) {
  const bp = cfg.bow_poses;
  const A = ax == null ? 0 : (Math.atan2(ay, Math.abs(ax) * aimAspect(cfg)) * 180) / Math.PI;
  let best = null, bd = Infinity, low = Infinity;
  for (const [k, p] of Object.entries(bp.poses)) {
    const d = Math.abs(p.angle - A);
    if (d < bd) { bd = d; best = k; }
    low = Math.min(low, p.angle);
  }
  const p = bp.poses[best];
  const rot = Math.max(p.angle === low ? -bp.down_max : -bp.tilt, Math.min(bp.tilt, A - p.angle));
  return { pose: best, angle: p.angle + rot };
}
/** Addendum 4: the bow hand of a hero whose feet are at (x, y): nock_dx towards the goblins, hero_y up. Addendum 10: with bow_poses, the
 * point of the pose drawn for the aim [ax, ay]: its grip (feet-relative units) and `nock` further along the bow's direction. */
export function bowAt(cfg, x, y, ax = null, ay = null) {
  const s = x < 0 ? 1 : -1, bp = cfg.bow_poses;
  if (!bp) return [x + s * (cfg.nock_dx ?? 0), y + cfg.hero_y];
  const { pose, angle } = bowPose(cfg, ax, ay), g = bp.poses[pose].grip, a = (angle * Math.PI) / 180;
  return [x + s * Math.floor(g[0] + (bp.nock * Math.cos(a)) / aimAspect(cfg) + 0.5), y + Math.floor(g[1] + bp.nock * Math.sin(a) + 0.5)];
}
/** Where a hero's arrow starts: at his bow (addendum 10: of the pose for this aim). */
export const shooter = (cfg, n, round, lane, out = null, aim = null) => bowAt(cfg, ...standAt(cfg, n, round, lane, out), ...(aim || [null, null]));
