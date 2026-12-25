/* Hlídka na hradbách (#348 PoC, #362 the game for the children): one canvas for the scene, the goblins, the ladders and the arrows, the
 * heroes from the layered art over it. Landscape only. #362 (owner 2026-12-15): the gate with its low gate tower on the LEFT, the tall round
 * tower on the RIGHT; goblins on the wall run left towards the gate player. One player always stands on the gate.
 * Bow (both players) as in Lov: put a finger anywhere on the scene, pull, let go - the arrow flies away from the pull; only the direction
 * counts (it always reaches). "Švih" (the gate player only, bottom left by the gate) knocks off a goblin that reached him on the wall.
 * The goblins' positions are computed here from the specs (lib/timeline_ww.js), the hits, falls, lives and rounds come from the server.
 *
 * Art (each piece falls back on its own): the wall picture bg_<cfg.art.bg> (snowy bg_<..>_snow, #344) from the art manifest or assets/story,
 * the game's lines in it from cfg.art (fractions; wallFit keeps the tower hero and the meadow visible, mirrored edges on a wide phone);
 * without it the shapes of the PoC. The heroes stand on the top of the gate tower / the round tower (cfg.gate_top / tower_top, as the
 * server's shooter). Goblins: the artist's sprites goblin_wall_carry, goblin_wall_climb_1/2, goblin_wall_fall (#361, brief-036) where the art
 * manifest has them, else Obrana's goblin_basic_walk_a/b, else a green box. The ladder:
 * ladder_short or drawn lines. Heroes: the child's hero in the hunting gear with the Lov bow poses (aim0_relaxed / aim0_drawn) where they
 * exist, else its own picture; mirrored to face the goblins; the Švih is a lunge of the picture.
 *
 * #362 addendum 1 (owner 2026-12-17): the hero gets a light outline and a soft shadow (art.outline / shadow; the background is not lightened)
 * and stands BEHIND the battlements: a second canvas over the heroes draws the merlons in front of them cut from the wall picture itself
 * (art.front rectangles, the snowy picture with its caps), and the arrows, the stones and the aim over that. The arrow is bigger (art.arrow)
 * with a light outline and a fading trail (art.trail_ms). The big goblin (bigger, darker, jumps onto the wall, flashes and staggers in its
 * pauses after a hit) and the thrower (the middle of the meadow, a visible wind-up with the stone over its head, the stone flies at its
 * hero; a hit hero wobbles and cannot shoot or swing). A hero without lives leaves the wall and his child sees the result, the other one
 * plays on. Addendum 11 (owner 2026-12-20): my hero's lives as hearts in the bar; a goblin at the gate hero raises its club and strikes,
 * the hero blinks and staggers, a heart goes, the goblin falls off; nobody on the gate: it runs off past the gate tower.
 *
 * #362 addendum 2 (owner 2026-12-18): a goblin on the wall climbs the gate tower and walks on its top to the hero (scale / ledge, from the
 * engine); the ladder goblin walks: its upper body (carry) over the legs of Obrana's walk cycle (composite canvases, art.carry_legs); the big
 * one lighter (big.tint_pm); the arrow thicker with a dark and a light outline, a large light head, the fletching in the hero's colour and a
 * brighter trail; the aim line softer (art.aim); the arrow and the aim line fly the server's gentle arc (cfg.arc, arrowAt).
 *
 * #362 addendum 4 (owner 2026-12-18): the aim line and the arrow start at the bow hand (bowAt: cfg.nock_dx / hero_y, as the server); the arrow
 * is bigger again and slower (cfg.arrow_len units in cfg.arrow_ms) on a plainly visible arc; it stops at the goblin it hit, which stands still
 * from the shot and falls when the arrow gets there (the server's `land`). One player swaps too (cfg.single_swap): he runs to the tower
 * after "Výměna stráží!" and back after the next round.
 *
 * #362 addendum 5 (owner 2026-12-19, real iPhone): my arrow flies from the release on this phone (shotsNow; the server's shot came ~0.4 s
 * late, nearly the whole flight), about a second long (arrow_ms 1000) and toned down to read as an arrow (smaller glow and trail). The hit
 * goblin walks on until the arrow gets to it (instead of standing still from the shot) and the arrow's end bends gently to it there.
 *
 * #362 addendum 6 (owner 2026-12-19): the guard swap via the towers (heroWay = swapPath of lib/timeline_ww.js, cfg.swap): down behind the
 * gate tower's parapet, out at its edge, a slower run on the wall walk behind its merlons (art.front), into the round tower at its edge,
 * ~2 s on the stairs, up behind its merlons; back the other way. Cut at the edges and parapets with a clip-path on the hero box.
 *
 * #362 addendum 8 (owner 2026-12-19): no PoC shapes while the wall picture loads (preloadWall, a calm sky colour until it is decoded).
 *
 * #362 addendum 9 (owner 2026-12-19): a plain wooden arrow of a normal size (about 0.57 of the hero; brown shaft, small metal head, small
 * fletching, a thin dark edge, no glow, a short faint trail); at the gate the hero runs on its top and jumps down onto the wall walk (back:
 * up onto it) instead of disappearing there (swapPath).
 *
 * #362 addendum 12 (owner 2026-12-20, two real phones): the other player's arrow flies its whole flight from when this phone sees it
 * (shotsNow: remoteShots), not from the server's shot time, which lay ~0.35-0.6 s back - a near hit was over before it arrived.
 *
 * #436 (owner 2026-12-22): no hearts in the bar (A3; the lives stay in data-lives for the tests); a goblin at the living gate hero raises its
 * club and strikes again every strike_ms (gateAttack, the server's at_gate); a hero who is out is off the wall until the swap and his child
 * sees the game with "Odpočíváš. Vrátíš se při výměně stráží." (B3); on an undefended gate the goblins walk above the doors and jump on the
 * server's common rhythm (doorPos), each stamp shakes the gate, throws dust and splinters and leaves the doors more damaged (cracks and
 * holes drawn here, art.doors); the third: a big cloud of dust, the broken gate (the overlay bg_<art.gate_broken>[_snow] once it exists,
 * preloaded with the wall), the result ~1.5 s later (B4, B5); the arrow flies at one speed on the screen along the way it is drawn (B7). */

import { h } from "../../lib/dom.js";
import { heroSpec } from "../../views/common.js";
import { findEntry, hasPose, poseGrip } from "../../lib/layers.js";
import { bowArtPlace } from "../lib/scene.js";
import { bgUrl } from "../../lib/story.js";
import { ctxWeather, weatherLayer } from "../../lib/weather.js";
import { arrowAt, arrowLand, bowAt, bowPose, doorJumps, doorPos, gateLane, generate, goblinH, kindOf, pos, singleSwap, speedPm, standAt, standY, swapPath, swapTotal, throwTimes, timelineCheck, times } from "../lib/timeline_ww.js";

export const WW_CSS = `
.ww { position: absolute; inset: 0; display: flex; flex-direction: column; background: #8fc0ea; touch-action: none; user-select: none; -webkit-user-select: none; }
.ww-top { display: flex; gap: 10px; align-items: center; padding: calc(4px + env(safe-area-inset-top, 0px)) calc(64px + env(safe-area-inset-right, 0px)) 4px calc(10px + env(safe-area-inset-left, 0px));
  font-weight: 800; color: #2a1808; background: #ffffffb0; font-size: 15px; position: relative; z-index: 3; }
.ww-top .grow { flex: 1; }
.ww-stage { position: relative; flex: 1 1 auto; min-height: 0; overflow: hidden; }
.ww canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
.ww-heroes { position: absolute; inset: 0; pointer-events: none; }
.ww-fg { pointer-events: none; }
/* addendum 1: a light outline (2 px all round) and a soft shadow, so the hero stands out of the picture */
.ww-hero { position: absolute; left: 0; top: 0; width: var(--hs, 80px); height: var(--hs, 80px); will-change: transform;
  filter: drop-shadow(0 1.5px 0 var(--ol, #FBF5E6)) drop-shadow(0 -1.5px 0 var(--ol, #FBF5E6)) drop-shadow(1.5px 0 0 var(--ol, #FBF5E6)) drop-shadow(-1.5px 0 0 var(--ol, #FBF5E6))
    drop-shadow(0 3px 5px color-mix(in srgb, var(--sh, #2B1D14) 70%, transparent)); }
.ww-hero.out { display: none; }
.ww-hero.stun .ww-flip { animation: ww-stun .5s ease-in-out infinite; }
@keyframes ww-stun { 0%, 100% { rotate: 0deg; } 25% { rotate: -9deg; } 75% { rotate: 9deg; } }
/* addendum 11: hurt by a goblin at the gate - a red flash, blinking and a stagger back (as the hurt heroes of Obrana) */
.ww-hero.hurt { animation: ww-hurt-blink .9s steps(1, end); }
.ww-hero.hurt .ww-flip { animation: ww-hurt-stagger .45s ease-in-out 2; }
@keyframes ww-hurt-blink { 0%, 22%, 44%, 66%, 88% { opacity: 1; } 11%, 33%, 55%, 77% { opacity: .25; } }
@keyframes ww-hurt-stagger { 0%, 100% { translate: 0 0; rotate: 0deg; } 30% { translate: -9% 0; rotate: -12deg; } 65% { translate: 4% 0; rotate: 6deg; } }
.ww-hero.hurt .ww-pose.on { filter: drop-shadow(0 0 calc(var(--hs, 80px) * .06) #e0332b) sepia(1) saturate(4) hue-rotate(-35deg); }
.ww-top [data-id="ww-lives"] { display: none; }
.ww-rest { position: absolute; left: 50%; bottom: calc(14px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); z-index: 5; pointer-events: none;
  padding: 8px 16px; border-radius: 12px; background: #1c1a2ee0; color: #fff; font-weight: 800; font-size: 17px; text-align: center; white-space: nowrap; }
.ww-rest[hidden] { display: none; }
.ww-hero .ww-stars { position: absolute; left: 30%; top: 2%; width: 40%; text-align: center; font-size: calc(var(--hs, 80px) * .16); display: none; }
.ww-hero.stun .ww-stars { display: block; }
.ww-hero .ww-flip { position: absolute; inset: 0; transform-origin: 50% 94%; transition: transform .12s; }
.ww-hero .ww-flip[data-face="l"] { transform: scaleX(-1); }
.ww-hero .ww-pose { position: absolute; inset: 0; opacity: 0; }
.ww-hero .ww-pose.on { opacity: 1; }
.ww-hero .ww-pose > * { position: absolute; inset: 0; width: 100%; height: 100%; }
.ww-hero.lunge .ww-pose.on { animation: ww-lunge .26s ease-out; }
@keyframes ww-lunge { 0% { transform: none; } 35% { transform: translateX(18%) rotate(10deg); } 100% { transform: none; } }
.ww-hero .guest { position: absolute; left: 25%; top: 30%; width: 50%; height: 60%; border-radius: 40%; display: flex; align-items: center; justify-content: center; font-weight: 900; color: #fff; background: var(--lc, #2f6fd0); font-size: 20px; }
.ww-hero .ww-bow { position: absolute; display: none; }
.ww-hero .ww-bowr { position: absolute; left: 0; top: 0; width: 0; height: 0; transform-origin: 0 0; }
.ww-swing { position: absolute; left: calc(12px + env(safe-area-inset-left, 0px)); bottom: calc(12px + env(safe-area-inset-bottom, 0px)); width: 76px; height: 76px; border-radius: 50%; border: 3px solid #2a1808; z-index: 4;
  background: #e8b33ad9; font-weight: 900; font-size: 18px; color: #2a1808; touch-action: none; }
.ww-swing[disabled] { opacity: .35; }
.ww-over { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; flex-direction: column; gap: 10px; background: #000a; color: #fff; text-align: center; padding: 16px; z-index: 6; }
.ww-over.on { display: flex; }
.ww-over .res-t { font-size: 26px; font-weight: 900; }
.ww-over .sg-row { display: flex; gap: 12px; flex-wrap: wrap; justify-content: center; }
.ww-ann { position: absolute; left: 0; right: 0; top: 38%; text-align: center; font-size: 26px; font-weight: 900; color: #fff; text-shadow: 0 2px 4px #000; pointer-events: none; z-index: 5; }
.ww .wx { z-index: 2; pointer-events: none; }
`;

const LANE_COLORS = ["#2f6fd0", "#c0392b"];
const FALL_MS = 700, MIN_PULL = 14, DRAWN_MS = 220, STEP_MS = 180;
const FOOT = 958 / 1024;                       // the feet of the hero canvas
const GOB_FOOT = 960 / 1024;                   // the feet of the goblin sprite canvas (Obrana, #101)
const HUNT_OUTFIT = "outfit_hunter_1";         // on the wall the heroes wear the hunting gear with the Lov bow poses (as hunt.yaml)
// the artist's brief-036 goblins are imported as sprite_goblin_wall_<pose> (group goblin_wall of design/sprites.json, the scale of goblin_basic)
// addendum 11: the blow at the gate hero with Obrana's goblin_basic_raise / _strike (same scale)
const GOBLIN_ART = { walk_a: "goblin_basic_walk_a", walk_b: "goblin_basic_walk_b", carry: "goblin_wall_carry", climb_1: "goblin_wall_climb_1", climb_2: "goblin_wall_climb_2", fall: "goblin_wall_fall",
  raise: "goblin_basic_raise", strike: "goblin_basic_strike" };
// addendum 11 (owner 2026-12-20): a goblin at the gate hero raises its club this long before the server lets it past, strikes for the
// last STRIKE_MS of it; after the server's `passed` the hero is hurt (HURT_MS) and the goblin falls off the wall (FALL_MS). Nobody on
// the gate (one player on the tower): it runs off past the gate tower instead (RUNOFF_PAST units beyond gate_x, top_speed).
const RAISE_MS = 600, STRIKE_MS = 250, HURT_MS = 900, RUNOFF_PAST = 420;
// #436 B5: a stamp on the doors - the gate shakes SHAKE_MS, dust and splinters fly DUST_MS; the third: the cloud, the broken gate from
// BROKEN_SHOW_MS, the result at BROKEN_RESULT_MS after it
const SHAKE_MS = 320, DUST_MS = 900, BROKEN_SHOW_MS = 650, BROKEN_RESULT_MS = 1500;

/** The pictures of the game from the art manifest (ctx.stage.ix): {sprites: {key: url}, ladder: url|null}; nothing without art. */
export function wallArt(ctx) {
  const ix = ctx.stage && ctx.stage.ix;
  const out = { sprites: {}, ladder: null };
  if (!ix || !ctx.stage.url) return out;
  for (const [k, id] of Object.entries(GOBLIN_ART)) {
    const e = findEntry(ix, "sprite", null, id, null, null);
    if (e) out.sprites[k] = ctx.stage.url(e.file);
  }
  const l = findEntry(ix, "sprite", null, "ladder_short", null, null);
  if (l) out.ladder = ctx.stage.url(l.file);
  return out;
}

/** A file of the HomeQuest assets (relative, as hunt.yaml art) -> URL. */
const assetUrl = (ctx, f) => (/^(\/|https?:|data:)/.test(String(f)) ? f : `${ctx.assets || "/homequest_assets"}/${f}`);

/** The wall picture candidates, best first: the snowy one when it snows (#344), then the summer one; the art manifest before assets/story. */
export function wallBgCandidates(ctx, cfg) {
  const id = (cfg.art && cfg.art.bg) || "wall_watch";
  const ids = ctxWeather(ctx).snow ? [`${id}_snow`, id] : [id];
  const ix = ctx.stage && ctx.stage.ix;
  const out = [];
  for (const b of ids) {
    const e = ix ? findEntry(ix, "bg", null, b, null, null) : null;
    if (e) out.push({ bg: b, src: ctx.stage.url(e.file) });
    out.push({ bg: b, src: bgUrl(ctx.assets || "/homequest_assets", b) });
  }
  return out;
}

/* #362 addendum 8 (owner 2026-12-19, real phone): the PoC shapes flashed for ~1 s before the wall picture came. The picture and the sprites
 * are loaded once per page into a module cache, as early as the session's config is known (preloadWall: the lobby, the turning phone), and
 * the game shows a calm sky colour (BG_SKY, no shapes) until the picture is decoded; the shapes only when every candidate failed, or after
 * BG_TIMEOUT_MS on this screen (and the picture still replaces them when it comes later). */
export const BG_SKY = "#8fc0ea";
export const BG_TIMEOUT_MS = 8000;
const BG_FADE_MS = 180;
const BG_CACHE = new Map();                        // the candidates' URLs -> {state: loading | ok | failed, img, bg, subs}
const SPRITE_CACHE = new Map();                    // url -> Image

/** The wall picture along its candidates (the first that loads, decoded): a shared entry {state, img, bg, subs}; subs get it on a change.
 * A chain that failed is dropped from the cache, so the next game tries again. */
export function loadWallBg(cands) {
  const key = cands.map((c) => c.src).join("|");
  let e = BG_CACHE.get(key);
  if (e) return e;
  e = { state: "loading", img: null, bg: null, subs: new Set() };
  BG_CACHE.set(key, e);
  const done = (state) => {
    e.state = state;
    if (state === "failed") BG_CACHE.delete(key);
    for (const f of [...e.subs]) f(e);
  };
  if (!cands.length) { done("failed"); return e; }
  let i = 0;
  const im = new Image();
  im.decoding = "async";
  im.onload = () => {
    const fin = () => { e.img = im; e.bg = cands[i].bg; done("ok"); };
    if (im.decode) im.decode().then(fin, fin); else fin();
  };
  im.onerror = () => { i++; if (i < cands.length) im.src = cands[i].src; else done("failed"); };
  im.src = cands[0].src;
  return e;
}

/** A sprite from the cache (one Image per URL for the page; a failed one is dropped, so the next game tries again). */
function spriteImage(url) {
  let im = SPRITE_CACHE.get(url);
  if (im) return im;
  im = new Image();
  im.decoding = "async";
  im.addEventListener("error", () => SPRITE_CACHE.delete(url));
  im.src = url;
  SPRITE_CACHE.set(url, im);
  return im;
}

/** Addendum 8: start loading the wall picture (summer or snow by the snow rule) and the sprites; called when the config is known, before
 * the game. Returns the picture's cache entry. */
export function preloadWall(ctx, cfg) {
  const pics = wallArt(ctx);
  for (const url of Object.values(pics.sprites)) spriteImage(url);
  if (pics.ladder) spriteImage(pics.ladder);
  preloadBroken(ctx, cfg);
  return loadWallBg(wallBgCandidates(ctx, cfg));
}

/** #436 B5: the broken gate overlay (one transparent picture in the coordinates of the wall picture), loaded with the wall; missing = the
 * dust stays (no broken image: it is drawn on the canvas only once loaded). */
export function preloadBroken(ctx, cfg) {
  const id = cfg.art && cfg.art.gate_broken;
  return id ? loadWallBg(wallBgCandidates(ctx, { art: { bg: id } })) : null;
}

/** #436 B5: the doors of the gate in a picture of art.front.size (art.doors: [x0, y0, x1, y1] px, `arch` px the arch's top above the sides),
 * on a frame D of wallFit -> {x, y, w, h, arch} in px of the stage. Pure: tested in node. */
export function doorRect(art, D) {
  const d = art && art.doors;
  if (!d || !D || !d.rect) return null;
  const [fw, fh] = (art.front && art.front.size) || [1536, 1024], kx = D.dw / fw, ky = D.dh / fh;
  const [x0, y0, x1, y1] = d.rect;
  return { x: D.left + x0 * kx, y: D.top + y0 * ky, w: (x1 - x0) * kx, h: (y1 - y0) * ky, arch: (d.arch || 0) * ky };
}

/** #436 B5: the damage drawn on the doors after n stamps (0..hp-1): cracks [[fx, fy]...] and holes (polygons) in fractions of the doors.
 * More stamps add to it. Pure: tested in node. */
export function doorDamage(n) {
  const cracks = [], holes = [];
  if (n >= 1) {
    cracks.push([[0.5, 0.32], [0.44, 0.45], [0.47, 0.56], [0.4, 0.7]], [[0.5, 0.5], [0.58, 0.6], [0.55, 0.72]]);
    holes.push([[0.3, 0.62], [0.36, 0.58], [0.39, 0.66], [0.33, 0.7]]);
  }
  if (n >= 2) {
    cracks.push([[0.22, 0.3], [0.3, 0.42], [0.26, 0.52], [0.31, 0.63]], [[0.72, 0.36], [0.66, 0.48], [0.7, 0.6], [0.64, 0.8]], [[0.5, 0.78], [0.42, 0.88], [0.46, 0.98]]);
    holes.push([[0.56, 0.4], [0.64, 0.37], [0.66, 0.47], [0.6, 0.52], [0.55, 0.47]], [[0.18, 0.82], [0.27, 0.8], [0.25, 0.92], [0.17, 0.95]]);
  }
  return { cracks, holes };
}

/** Addendum 8 (tests): empty the caches. */
export function _resetWallCache() { BG_CACHE.clear(); SPRITE_CACHE.clear(); }

/** #362: where the wall picture lies on a stage W x H: {left, top, dw, dh}. It covers the width while the band art.view_top..view_bottom (the
 * hero on the tower .. a strip of the meadow) fits the height, the meadow line kept near 90 % of the height; a stage too wide for it shows the
 * band whole (left > 0: the sides get the mirrored edges, drawEdges). #361 addendum 3: a widened picture is fitted by its core
 * (art.core_l..core_r, the old picture in its middle) exactly as the old one was, its painted sides fill a wider phone; mirrored edges
 * only past the whole picture. Pure: tested in node. */
export function wallFit(W, H, iw, ih, art) {
  const vt = art.view_top ?? 0, vb = art.view_bottom ?? 1;
  const cl = art.core_l ?? 0, cr = art.core_r ?? 1, cw = iw * (cr - cl);
  let sc = Math.max(W / cw, H / ih);
  if ((vb - vt) * ih * sc > H) sc = H / ((vb - vt) * ih);
  const dw = iw * sc, dh = ih * sc;
  const lo = Math.max(H - dh, -vt * dh), hi = Math.min(0, H - vb * dh);
  const top = lo > hi ? lo : Math.min(hi, Math.max(lo, H * 0.9 - art.ground * dh));
  return { left: (W - cw * sc) / 2 - cl * dw, top, dw, dh };
}

/** #361 addendum 3: the size the scene is mapped by and where the loaded picture itself is drawn. The config is measured on the widened
 * picture (art.front.size); a picture of the old width (its core: a cached or not yet updated one) is the core of that frame, so the game
 * lines stay right. -> {size: [w, h] of the frame, core: true when the picture is drawn in the core only}. Pure: tested in node. */
export function wallFrame(art, nw, nh) {
  const fs = art.front && art.front.size, cl = art.core_l, cr = art.core_r;
  if (fs && cl != null && cr != null && nw && nh) {
    const ra = nw / nh, rf = fs[0] / fs[1];
    if (Math.abs(ra - rf) > 0.03 && Math.abs(ra - rf * (cr - cl)) <= 0.03) return { size: fs, core: true };
  }
  return { size: [nw, nh], core: false };
}

/** #361 addendum 3: where the picture is drawn in a frame D of wallFit ({left, top, dw, dh}): the whole frame, or its core. */
export function wallPic(art, D, core) {
  if (!core) return D;
  return { left: D.left + art.core_l * D.dw, top: D.top, dw: (art.core_r - art.core_l) * D.dw, dh: D.dh };
}

/** Which goblin picture a phase shows: carrying the ladder while it runs (or the walk cycle), climbing 1/2, the fall; null = draw the box.
 * Addendum 1: the big one and the thrower carry no ladder (the walk cycle); the big one jumps with climb_1 (arms up, a knee up), the
 * thrower stands still with walk_a and winds up with climb_2 (an arm up, the stone in it). Addendum 2: the ladder goblin steps with
 * carry_a / carry_b (the composites, when the walk pictures are there), it climbs the gate tower (scale) as its ladder and walks on it. */
export function goblinPose(art, ph, t, kind = "basic", stepMs = 260) {
  const sp = art.sprites;
  const step = Math.floor(t / stepMs) % 2;
  const walk = sp.walk_a && sp.walk_b ? (step ? "walk_b" : "walk_a") : null;
  if (ph === "fall") return sp.fall ? "fall" : walk && "walk_a";
  if (ph === "run" && kind === "basic" && sp.carry_a && sp.carry_b) return step ? "carry_b" : "carry_a";
  if (ph === "run") return kind === "basic" && sp.carry ? "carry" : walk || (sp.carry ? "carry" : null);
  if (ph === "climb" || ph === "scale") return sp.climb_1 && sp.climb_2 ? (Math.floor(t / STEP_MS) % 2 ? "climb_2" : "climb_1") : walk;
  if (ph === "jump") return sp.climb_1 ? "climb_1" : walk;
  if (ph === "raise") return sp.raise ? "raise" : sp.climb_2 ? "climb_2" : walk;       // addendum 11: the blow at the gate hero
  if (ph === "strike") return sp.strike ? "strike" : sp.climb_1 ? "climb_1" : walk;
  if (ph === "windup") return sp.climb_2 ? "climb_2" : walk;
  if (ph === "stand") return walk && "walk_a";
  return walk;                                                    // build, top, ledge, gate
}

/** Addendum 11: the attack of a goblin standing at the gate player (phase "gate" from gateAt): the server lets it past at the first step
 * hit_ms after the step it got there (engine_ww `_step`). -> {passT, pose: null | "raise" | "strike"} at T. Pure: tested in node. */
export function gateAttack(cfg, gateAt, T, since = null) {
  const step = cfg.step_ms || 50, s0 = since ?? Math.ceil(gateAt / step) * step, passT = s0 + (cfg.hit_ms || 0);
  // #436 B2: it stays and strikes again every strike_ms (each blow at passT + k * strike_ms; after one the club comes down shortly)
  const every = cfg.strike_ms || 0, rel = T - passT;
  const k = !every || rel <= 150 ? 0 : Math.ceil((rel - 150) / every);
  const due = passT + k * every, d = due - T;
  if (d > RAISE_MS) return { passT, due, pose: null };
  return { passT, due, pose: d > STRIKE_MS ? "raise" : "strike" };
}

/** Addendum 11: a goblin the server let past, dT after it was seen as passed: falls off the wall away from the hero (a hero on the gate)
 * or, nobody on the gate, runs off past the gate tower. -> null (gone) | {ph, dx (units from where it stood, + = towards the gate side),
 * dy (units down), alpha, rot}. Pure: tested in node. */
export function passedPose(cfg, guarded, dT, xl) {
  if (dT < 0) return null;
  if (guarded) {
    if (dT < STRIKE_MS) return { ph: "strike", dx: 0, dy: 0, alpha: 1, rot: 0 };
    const f = (dT - STRIKE_MS) / FALL_MS;
    return f < 1 ? { ph: "fall", dx: -120 * f, dy: f * f, alpha: 1 - f * 0.6, rot: -f * 1.6 } : null;
  }
  const way = Math.abs(cfg.gate_x - xl) + RUNOFF_PAST, d = ((cfg.top_speed || 230) * dT) / 1000;
  if (d >= way) return null;
  return { ph: "run_off", dx: d, dy: 0, alpha: Math.min(1, (way - d) / 120), rot: 0 };
}

/** Addendum 2: the arrow d units along its arc from the bow: {head: [x, y] (units), angle (of its tangent, y up), at(d)}. */
export function arrowPath(cfg, hx, hy, ax, ay, d) {
  const ln = Math.sqrt(ax * ax + ay * ay) || 1;
  const head = arrowAt(cfg, hx, hy, ax, ay, d);
  const angle = Math.atan2(ay / ln - (2 * (cfg.arc ?? 0) * d) / 1000000, ax / ln);
  return { head, angle, at: (e) => arrowAt(cfg, hx, hy, ax, ay, e) };
}

/** #436 B7: the distance along the aim (units) whose flight time (arrowLand by the way on the screen) is ms - the inverse of the server's
 * land for a hit (bisection; without arrow_screen the old linear rule). Pure: tested in node. */
export function hitWay(cfg, ax, ay, ms, alen = cfg.arrow_len || 1800, ams = cfg.arrow_ms || 320) {
  if (!cfg.arrow_screen) return (ms * alen) / ams;
  let lo = 0, hi = alen * 4;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (arrowLand(cfg, mid, [ax, ay]) < ms) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

/** #436 B7: the distance d along a drawn way P(d) -> [px, py] (0..Lend) at which the drawn length is the fraction f of the whole: the
 * arrow moves at one speed on the screen, the bend to its goblin included. Pure: tested in node. */
export function evenAlong(P, Lend, f, n = 32) {
  if (!(Lend > 0)) return 0;
  const cum = [0];
  let prev = P(0);
  for (let i = 1; i <= n; i++) { const q = P((Lend * i) / n); cum.push(cum[i - 1] + Math.hypot(q[0] - prev[0], q[1] - prev[1])); prev = q; }
  const want = f * cum[n];
  for (let i = 1; i <= n; i++) {
    if (cum[i] >= want) { const seg = cum[i] - cum[i - 1] || 1; return (Lend * (i - 1 + (want - cum[i - 1]) / seg)) / n; }
  }
  return Lend;
}

/** Addendum 2: the points (px) of the aim line along the same arc: n + 1 points over `len` units, mapped by map.sx / map.sy. */
export function aimLine(cfg, map, hx, hy, ax, ay, len, n = 16) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const [x, y] = arrowAt(cfg, hx, hy, ax, ay, (len * i) / n);
    out.push([map.sx(x), map.sy(y)]);
  }
  return out;
}

/** Addendum 2: the ladder goblin's walk without a new picture: its upper body (carry) over the legs of a walk picture (art.carry_legs, px
 * of the 1024 sprite: carry above `cut` and right of hand_x down to hand_y, the walk picture from cut - over down). A canvas. */
export function carryComposite(carry, walk, o = {}) {
  const w = carry.naturalWidth || carry.width, hh = carry.naturalHeight || carry.height, k = w / 1024;
  const cut = (o.cut ?? 750) * k, hx = (o.hand_x ?? 650) * k, hy = (o.hand_y ?? 800) * k, over = (o.over ?? 40) * k;
  const c = document.createElement("canvas");
  c.width = w; c.height = hh;
  const x = c.getContext("2d");
  x.drawImage(walk, 0, cut - over, w, hh - cut + over, 0, cut - over, w, hh - cut + over);
  x.save();
  x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0); x.lineTo(w, hy); x.lineTo(hx, hy); x.lineTo(hx, cut); x.lineTo(0, cut); x.closePath(); x.clip();
  x.drawImage(carry, 0, 0, w, hh);
  x.restore();
  Object.assign(c, { complete: true, naturalWidth: w, naturalHeight: hh });   // drawn like a loaded picture
  return c;
}

/** Addendum 1: the rectangles of art.front on a picture drawn at D ({left, top, dw, dh}): [x, y, w, h] in px of the stage; the snowy
 * picture's merlons (not the bands under them) reach snow_cap higher and a little wider for their caps. Pure: tested in node. */
export function frontRects(front, D, snow) {
  if (!front || !front.rects || !D) return [];
  const [fw, fh] = front.size || [1536, 1024];
  const kx = D.dw / fw, ky = D.dh / fh, cap = snow ? front.snow_cap || 0 : 0;
  return front.rects.map(([x0, y0, x1, y1]) => {
    const c = x1 - x0 > 120 ? 0 : cap;                              // the stone bands under the merlons get no cap
    const a = x0 - c, w = x1 - x0 + c * 2;
    return { x: D.left + a * kx, y: D.top + (y0 - c) * ky, w: w * kx, h: (y1 - y0 + c) * ky, r: c * ky };     // r: the round top of a cap
  });
}

/** {node, poses: {relaxed, drawn, <bow pose key>...}}: the hero of a lane in the hunting gear (no weapon) with the Lov bow poses where the
 * outfit has them. Addendum 10: the drawn pose of every bow_poses key (aim0 = "drawn", aim25, aim50) that exists, with its grip. */
function heroEl(ctx, p, lane, bowKeys = []) {
  const kid = p.kid_id && ctx.kids && ctx.kids[p.kid_id];
  const wrap = (el, key) => { const d = h("div", { class: "ww-pose", "data-pose": key }); d.append(el); return d; };
  if (kid && kid.hero && ctx.stage && ctx.stage.illustrated) {
    try {
      const equipped = { ...(kid.equipped || {}) };
      delete equipped.offhand;
      delete equipped.weapon;
      if (ctx.hctx && ctx.hctx.items && ctx.hctx.items[HUNT_OUTFIT]) equipped.outfit = HUNT_OUTFIT;
      const spec = heroSpec(ctx.hctx, kid, { scale: 4, equipped });
      const mk = (pose, key) => {
        const el = ctx.stage.hero(`ww-${lane}-${key}`, pose ? { ...spec, pose } : spec);
        el.style.setProperty("--delay", "0s");
        return wrap(el, key);
      };
      const bow = hasPose(ctx.stage.ix, spec, "aim0_relaxed") && hasPose(ctx.stage.ix, spec, "aim0_drawn");
      const poses = bow ? { relaxed: mk("aim0_relaxed", "relaxed"), drawn: mk("aim0_drawn", "drawn") } : { relaxed: mk(null, "relaxed") };
      poses.relaxed.classList.add("on");
      // the fist of each bow pose (px of the 1024 hero canvas): the Lov bow goes there
      const grips = bow ? { relaxed: poseGrip(ctx.stage.ix, spec, "aim0_relaxed"), drawn: poseGrip(ctx.stage.ix, spec, "aim0_drawn") } : {};
      if (bow) for (const k of bowKeys) {                                     // addendum 10: the other angles of Lov (aim25, aim50)
        if (k === "aim0" || !hasPose(ctx.stage.ix, spec, `${k}_drawn`)) continue;
        poses[k] = mk(`${k}_drawn`, k);
        grips[k] = poseGrip(ctx.stage.ix, spec, `${k}_drawn`);
      }
      return { els: Object.values(poses), poses, grips, art: true };
    } catch (e) { /* the placeholder below */ }
  }
  const g = h("div", { class: "guest", style: `--lc:${LANE_COLORS[lane % 2]}` }, (p.name || "?").slice(0, 1));
  const one = wrap(g, "relaxed");
  one.classList.add("on");
  return { els: [one], poses: { relaxed: one }, grips: {}, art: false };
}

export function mountWallWatch(ctx, host) {
  const s = ctx.session;
  const cfg = s.config;
  const art = cfg.art || {};
  const specs = generate(cfg, s.seed, s.players);
  const mismatch = timelineCheck(specs) !== s.check;
  const n = s.players.length;
  const myLane = s.players.findIndex((p) => p.pid === ctx.mypid);
  const stats = (ctx.stats = ctx.stats || { taps: [], acks: [], rebuilds: 0 });
  const pics = wallArt(ctx);
  const imgs = {};
  const ready = (k) => imgs[k] && imgs[k].complete && imgs[k].naturalWidth;
  const compose = () => {                                     // addendum 2: the ladder goblin's two steps, once its pictures are loaded
    if (pics.sprites.carry_a || !(ready("carry") && ready("walk_a") && ready("walk_b"))) return;
    try {
      imgs.carry_a = carryComposite(imgs.carry, imgs.walk_a, art.carry_legs);
      imgs.carry_b = carryComposite(imgs.carry, imgs.walk_b, art.carry_legs);
      pics.sprites.carry_a = pics.sprites.carry_b = "composite";
    } catch (e) { /* the carry picture alone */ }
  };
  for (const [k, url] of Object.entries({ ...pics.sprites, ...(pics.ladder ? { ladder: pics.ladder } : {}) })) {
    const im = spriteImage(url);                              // addendum 8: from the cache (preloadWall), often loaded already
    const fail = () => { delete pics.sprites[k]; if (k === "ladder") pics.ladder = null; };
    if (im.complete && !im.naturalWidth) fail();
    else if (!im.complete) { im.addEventListener("error", fail, { once: true }); im.addEventListener("load", compose, { once: true }); }
    imgs[k] = im;
  }
  compose();
  const canvas = h("canvas", { "data-id": "ww-canvas" });
  const fgCanvas = h("canvas", { class: "ww-fg", "data-id": "ww-fg" });      // addendum 1: the merlons over the heroes, the arrows, the stones
  const heroLayer = h("div", { class: "ww-heroes" });
  const roundTxt = h("span", { "data-id": "ww-round" });
  const livesTxt = h("span", { "data-id": "ww-lives", hidden: "" });         // addendum 11: my hero's lives as hearts (add. 1: hidden); the tests read it
  const rtt = ctx.showRtt === false ? null : h("span", { "data-id": "rtt" });
  const hud = h("div", { class: "ww-top" }, h("span", {}, s.players.map((p) => p.name).join(" · ")), h("span", { class: "grow" }), roundTxt, livesTxt, rtt,
    ctx.winTest ? h("button", { class: "btn", "data-act": "win-test", onclick: (e) => { e.currentTarget.disabled = true; ctx.winTest(); } }, "Vyhrát") : null);
  const swing = myLane >= 0 ? h("button", { class: "ww-swing", "data-act": "swing", "aria-label": "Švih" }, "Švih") : null;
  const ann = h("div", { class: "ww-ann", "data-id": "ww-ann" });
  const rest = h("div", { class: "ww-rest", "data-id": "ww-rest", hidden: "" }, "Odpočíváš. Vrátíš se při výměně stráží.");   // #436 B3
  const over = h("div", { class: "ww-over", "data-id": "ww-over" });
  const style = h("style", {}, WW_CSS);
  const stage = h("div", { class: "ww-stage" }, canvas, heroLayer, fgCanvas, weatherLayer(h, ctxWeather(ctx), "wx-game"), ann, rest);   // #344: falling snow / rain over the wall
  const root = h("div", { class: "ww", "data-game": "wall_watch", "data-lane": String(myLane), "data-bg": "loading" }, style, hud, stage, swing, over);
  host.replaceChildren(root);
  const g = canvas.getContext("2d");
  const fg = fgCanvas.getContext("2d");
  const tintCache = new Map();
  let raf = 0, dead = false, W = 0, H = 0, drag = null, lastOver = "";
  // the mapping scene units -> px: x = ox + x * kx, y = gy - y * ky (with the picture its lines from cfg.art, else the PoC's uniform scale)
  const M = { ox: 0, kx: 1, ky: 1, gy: 0, bg: null };

  // the wall picture (falls back along its candidates; none = the shapes). Addendum 8: from the cache of preloadWall; while it loads a calm
  // sky colour and the scene already mapped by the picture's known size (art.front.size), so the heroes and goblins stand where they will
  let bgState = "loading";
  const bgEntry = preloadWall(ctx, cfg);
  const onBg = (e) => {
    if (dead) return;
    if (e.state === "ok") { M.bg = e.img; M.snow = e.bg.endsWith("_snow"); M.bgAt = bgState === "loading" ? performance.now() : 0; bgState = "ok"; root.dataset.bg = e.bg; }
    else if (e.state === "failed" && bgState === "loading") { bgState = "failed"; root.dataset.bg = "shapes"; }
    measure();
  };
  const bgTimer = setTimeout(() => { if (bgState === "loading") { bgState = "failed"; root.dataset.bg = "shapes"; measure(); } }, ctx.bgTimeoutMs ?? BG_TIMEOUT_MS);
  if (bgEntry.state === "ok") { M.bg = bgEntry.img; M.snow = bgEntry.bg.endsWith("_snow"); M.bgAt = 0; bgState = "ok"; root.dataset.bg = bgEntry.bg; }
  else if (bgEntry.state === "failed") { bgState = "failed"; root.dataset.bg = "shapes"; }
  else { root.dataset.bg = "loading"; bgEntry.subs.add(onBg); }
  const brokenEntry = preloadBroken(ctx, cfg);                  // #436 B5: the broken gate overlay (summer / snow), when it exists
  const brokenPic = () => (brokenEntry && brokenEntry.state === "ok" ? brokenEntry.img : null);

  if (ctx.stage && ctx.stage.begin) ctx.stage.begin("games");
  const heroes = s.players.map((p, i) => {
    const he = heroEl(ctx, p, i, Object.keys((cfg.bow_poses && cfg.bow_poses.poses) || {}));
    const bow = art.bow && he.grips.relaxed ? h("img", { class: "ww-bow", alt: "", draggable: "false", src: assetUrl(ctx, art.bow.file), onerror: (e) => e.target.remove() }) : null;
    // addendum 10: the bow turns in the fist with the aim: a holder at the grip (rotated), the picture inside it as before
    const bowR = bow ? h("div", { class: "ww-bowr" }, bow) : null;
    const flip = h("div", { class: "ww-flip", "data-face": "r" }, ...he.els, bowR);
    const box = h("div", { class: "ww-hero", "data-lane": String(i), "data-art": he.art ? "1" : "0", "data-bow": bow ? "1" : "0" }, flip, h("div", { class: "ww-stars" }, "💫"));
    if (art.outline) box.style.setProperty("--ol", art.outline);
    if (art.shadow) box.style.setProperty("--sh", art.shadow);
    heroLayer.append(box);
    return { box, flip, bow, bowR, grips: he.grips, poses: he.poses, shown: "relaxed", face: "r", bowAt: "" };
  });
  if (ctx.stage && ctx.stage.end) ctx.stage.end();

  const simNow = () => ctx.clock.serverNow() - s.start_ms;
  const st = () => s.state || { round: 0, round_starts: [0], dead: {}, passed: [], shots: [], lives: s.players.map(() => cfg.lives), out: s.players.map(() => null),
    stun: s.players.map(() => -1), hits: {}, stones: [], status: "running" };
  /** Who is out at T (the server's out, only from its time on). */
  const outAt = (S, T) => (S.out || []).map((o) => (o && o[0] <= T ? o : null));
  const sx = (x) => M.ox + x * M.kx;
  const sy = (y) => M.gy - y * M.ky;
  function measure() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    if (!W || !H) return;
    canvas.width = fgCanvas.width = Math.round(W * dpr); canvas.height = fgCanvas.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    fg.setTransform(dpr, 0, 0, dpr, 0, 0);
    // addendum 8: while the picture loads, its known size (art.front.size) maps the scene already
    const fr = M.bg ? wallFrame(art, M.bg.naturalWidth, M.bg.naturalHeight) : null;     // #361 addendum 3: an old-width picture = the core
    const size = fr ? fr.size : bgState === "loading" ? (art.front && art.front.size) || [1536, 1024] : null;
    if (size && art.ground) {
      // the picture covers the width as long as the tower hero and the meadow stay visible (wallFit)
      const { left, top, dw, dh } = (M.draw = wallFit(W, H, size[0], size[1], art));
      M.pic = wallPic(art, M.draw, fr && fr.core);
      M.kx = ((art.tower - art.gate) * dw) / (cfg.tower_x - cfg.gate_x);
      M.ox = left + art.gate * dw - cfg.gate_x * M.kx;
      M.gy = top + art.ground * dh;
      M.ky = ((art.ground - art.wall) * dh) / cfg.wall_h;
    } else {
      M.draw = M.pic = null;
      const k = Math.min(W / 2700, (H * 0.62) / (cfg.wall_h + 260));      // the whole width and the wall with the tower in the height
      M.kx = M.ky = k;
      M.ox = W / 2;
      M.gy = H - Math.max(18, H * 0.1);
    }
    const hs = (art.hero || 150) * M.ky;
    heroLayer.style.setProperty("--hs", `${hs.toFixed(1)}px`);
  }
  const ro = new ResizeObserver(measure);
  ro.observe(canvas);

  const single = singleSwap(cfg);
  const gateOf = (round, out) => gateLane(n, round, out, single);
  /** Where the heroes' feet are now: during the swap they slide along the wall with small hops (no walk cycle). [x, y] (addendum 4: the
   * feet; the bow is bowAt of it) */
  function heroPos(lane, T) {
    const w = heroWay(lane, T);
    return [w.x, w.y];
  }
  /** Addendum 6: where a hero is and how he is drawn: {x, y, hide, clipL, clipR, clipB, face} (see swapPath). */
  function heroWay(lane, T) {
    const S = st(), r = S.round, out = outAt(S, T);
    const startR = S.round_starts[r] ?? 0;
    if (r > 0 && T < startR && (n > 1 || single) && cfg.swap) {     // the guard swap via the towers
      const [x0] = standAt(cfg, n, r - 1, lane, out), [x1] = standAt(cfg, n, r, lane, out);
      if (x0 !== x1) return swapPath(cfg, x0 === cfg.gate_x, swapTotal(cfg, n) - (startR - T));
    }
    const [x, y] = heroPosOld(lane, T, S, r, out, startR);
    return { x, y, hide: false, face: null };
  }
  function heroPosOld(lane, T, S, r, out, startR) {
    const [x1, y1] = standAt(cfg, n, r, lane, out);
    const slide = (x0, y0, f) => [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f + Math.abs(Math.sin(f * Math.PI * 6)) * 18];
    if (r > 0 && T < startR && (n > 1 || single)) {
      const [x0, y0] = standAt(cfg, n, r - 1, lane, out);             // #362: from the tower top to the gate top and back (add. 4: one too)
      return slide(x0, y0, Math.max(0, Math.min(1, 1 - (startR - T) / swapTotal(cfg, n))));
    }
    for (const o of out) {                                            // addendum 1: the other hero went out: to the gate
      if (o && T - o[0] < cfg.swap_ms) {
        const [x0, y0] = standAt(cfg, n, r, lane, outAt(S, o[0] - 1));
        if (x0 !== x1 || y0 !== y1) return slide(x0, y0, (T - o[0]) / cfg.swap_ms);
      }
    }
    return [x1, y1];
  }

  const sfx = (name) => { try { if (ctx.sound) ctx.sound.play(name); } catch (e) { /* no sound */ } };

  /* Addendum 5 (owner 2026-12-19, real iPhone): my own arrows fly from the release on this phone. The server's shot reaches the phone
   * only grace_ms + up to one tick + the network later (~0.35-0.45 s), which was nearly the whole flight: only its end flashed. A local
   * arrow is replaced by the server's when it arrives (same lane and aim, its step), keeping the local start, so nothing jumps. */
  const mine = [];
  const STEP = cfg.step_ms || 50;
  /* Addendum 12 (owner 2026-12-20, two real phones): the other player's arrow mostly did not show. Its shot reaches this phone only
   * grace_ms + up to a tick (100 ms) + the network after the shot's time, and was drawn from that time: a hit on a near goblin
   * (land - shot ~0.3-0.6 s) was over before it arrived, a miss showed only its end. Now an arrow that is not mine flies its whole
   * flight from when this phone first sees it (remoteShots), kept here until it has landed even when the server's list (the last 12 shots)
   * drops it; a shot first seen more than LATE ms after its time (an old one at a rejoin) is not replayed. Hits and lives stay the
   * server's (the goblin falls at its land as before). */
  const remoteShots = new Map();
  const LATE = 1500;
  /** The arrows to draw at T: {t0 (draw start), dur (ms of the flight drawn), lane, ax, ay, hit (goblin id or ""), land (ms, 0 = a
   * miss), sT (the server's shot time)}. */
  function shotsNow(S, T) {
    const srv = S.shots || [], res = [], claimed = new Set();
    const AMS = cfg.arrow_ms || 320;
    const miss = (ax, ay) => arrowLand(cfg, cfg.arrow_len || 1800, [ax, ay]) || AMS;      // #436 B7: a miss by its way on the screen
    for (let i = mine.length - 1; i >= 0; i--) if (T - mine[i].t > 3 * AMS + 3000) mine.splice(i, 1);
    for (const l of mine) {
      // addendum 9: the server records a shot at its step (t - t % step_ms, so up to a step EARLIER than the release); add. 5 looked
      // only later and mostly drew the server's arrow a second time just ahead of mine
      const x = srv.find((y, j) => !claimed.has(j) && y[1] === l.lane && y[2] === l.ax && y[3] === l.ay && y[0] === l.t - (l.t % STEP));
      if (x) claimed.add(srv.indexOf(x));
      const hit = x ? x[4] : "", land = x ? x[5] : 0;
      res.push({ t0: l.t, dur: hit && land ? Math.max(1, land - l.t) : miss(l.ax, l.ay), lane: l.lane, ax: l.ax, ay: l.ay, hit, land, sT: x ? x[0] : l.t });
    }
    srv.forEach((x, j) => {
      if (claimed.has(j)) return;
      const key = x.slice(0, 4).join(",");
      if (!remoteShots.has(key) && T - x[0] <= LATE) {
        const hit = x[4], land = x[5];
        remoteShots.set(key, { t0: Math.max(x[0], T), dur: hit && land ? Math.max(1, land - x[0]) : miss(x[2], x[3]), lane: x[1], ax: x[2], ay: x[3], hit, land, sT: x[0] });
      }
    });
    for (const [key, a] of remoteShots) {
      if (T > a.t0 + a.dur + 3000) remoteShots.delete(key);
      else res.push(a);
    }
    return res;
  }

  function shoot(aim) {
    const t = Math.round(simNow());
    if (t < 0 || myLane < 0) return;
    const S = st(), last = mine.length ? mine[mine.length - 1].t : -1e9;
    // the same refusals as the server's (the swap, cooldown, stone, out), so a local arrow is one the server will count
    const swapping = t < (S.round_starts[S.round] ?? 0);
    if (!swapping && t - last >= (cfg.shoot_cd_ms || 0) && t >= ((S.stun || [])[myLane] ?? -1) && !outAt(S, t)[myLane]) mine.push({ t, lane: myLane, ax: aim[0], ay: aim[1] });
    stats.taps.push({ t, action: "shoot" });
    sfx("tick");
    const sent = performance.now();
    ctx.call("game_event", { session_id: s.id, pid: ctx.mypid, t, action: "shoot", aim }).then((res) => stats.acks.push({ t, ...res, ms: performance.now() - sent }),
      (e) => stats.acks.push({ t, ok: false, reason: e.code || String(e) }));
  }
  function doSwing(ev) {
    if (ev) ev.preventDefault();
    const t = Math.round(simNow());
    if (t < 0) return;
    stats.taps.push({ t, action: "swing" });
    const sent = performance.now();
    ctx.call("game_event", { session_id: s.id, pid: ctx.mypid, t, action: "swing" }).then((res) => stats.acks.push({ t, ...res, ms: performance.now() - sent }),
      (e) => stats.acks.push({ t, ok: false, reason: e.code || String(e) }));
    root.dataset.swingAt = String(t);
    const me = heroes[myLane];
    if (me) { me.box.classList.remove("lunge"); void me.box.offsetWidth; me.box.classList.add("lunge"); }
  }
  if (swing) swing.addEventListener("pointerdown", doSwing);
  canvas.addEventListener("pointerdown", (ev) => {
    if (myLane < 0) return;
    ev.preventDefault();
    canvas.setPointerCapture(ev.pointerId);
    drag = { x0: ev.offsetX, y0: ev.offsetY, x: ev.offsetX, y: ev.offsetY };
  });
  canvas.addEventListener("pointermove", (ev) => { if (drag) { drag.x = ev.offsetX; drag.y = ev.offsetY; } });
  const release = (ev) => {
    if (!drag) return;
    const dx = drag.x0 - drag.x, dy = drag.y0 - drag.y;               // the arrow flies away from the pull (as in Lov)
    drag = null;
    if (ev.type === "pointercancel" || Math.hypot(dx, dy) < MIN_PULL) return;
    shoot([Math.round(dx / M.kx), Math.round(-dy / M.ky)]);            // scene units, y up
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);

  function drawShapes() {
    const sky = g.createLinearGradient(0, 0, 0, M.gy);
    sky.addColorStop(0, "#7fb4ea"); sky.addColorStop(1, "#cfe7f5");
    g.fillStyle = sky; g.fillRect(0, 0, W, M.gy);
    g.fillStyle = ctxWeather(ctx).snow ? "#eef3f7" : "#86a45f"; g.fillRect(0, M.gy, W, H - M.gy);   // dry ground (no moat)
    const xg = sx(cfg.gate_x), xt = sx(cfg.tower_x), wt = sy(cfg.wall_h), k = M.ky * 2.2;
    const wl = Math.min(xg, xt), wr = Math.max(xg, xt);
    g.fillStyle = "#a39a8c"; g.fillRect(wl, wt, wr - wl, M.gy - wt);          // the low wall
    g.fillStyle = "#8d8476";
    for (let x = wl; x < wr - 6; x += 22) g.fillRect(x, wt - 9, 12, 9);        // battlements
    const tt = sy(standY(cfg, false) === cfg.wall_h ? cfg.wall_h + 260 : standY(cfg, false));   // the tall round tower (right)
    g.fillStyle = "#958b7c";
    g.fillRect(xt - 60 * k, tt, 120 * k, M.gy - tt);
    g.beginPath(); g.ellipse(xt, tt, 60 * k, 22 * k, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#7d7365";                                                   // the low gate tower above the gate (left)
    const gw = 150 * k, gt = sy(standY(cfg, true));                           // flat top: the gate player stands on it
    g.fillRect(xg - gw / 2, gt, gw, M.gy - gt);
    for (let x = xg - gw / 2; x < xg + gw / 2 - 6; x += 18) g.fillRect(x, gt - 10, 10, 10);
    g.fillStyle = "#5a3b1e"; g.fillRect(xg - gw * 0.28, M.gy - 70 * k, gw * 0.56, 70 * k);   // the iron-bound gate
    g.strokeStyle = "#2b2b2b"; g.lineWidth = 2;
    for (let i = 1; i < 4; i++) { const y = M.gy - (70 * k * i) / 4; g.beginPath(); g.moveTo(xg - gw * 0.28, y); g.lineTo(xg + gw * 0.28, y); g.stroke(); }
  }

  /** Addendum 8: the picture fades in shortly when it came during the game (0..1). */
  const bgAlpha = () => (M.bgAt ? Math.min(1, (performance.now() - M.bgAt) / BG_FADE_MS) : 1);
  function drawScene() {
    if (M.bg && M.draw) {
      g.fillStyle = BG_SKY; g.fillRect(0, 0, W, H);
      g.save(); g.globalAlpha = bgAlpha();
      g.drawImage(M.bg, M.pic.left, M.pic.top, M.pic.dw, M.pic.dh);
      drawEdges();
      g.restore();
    } else if (bgState === "loading") {                                         // addendum 8: a calm sky, no PoC shapes
      g.fillStyle = BG_SKY; g.fillRect(0, 0, W, H);
    } else drawShapes();
  }

  /** #362: a stage wider than the picture: each side shows the picture's own edge strip mirrored (at most art.edge_l / edge_r of it,
   * stretched when the side is wider), so the wall and the meadow go on. #361 addendum 3: only where the stage is wider than the whole
   * picture (each side on its own). */
  function drawEdges() {
    const D = M.pic, im = M.bg;
    const iw = im.naturalWidth, ih = im.naturalHeight, sc = D.dw / iw;
    for (const right of [false, true]) {
      const bw = right ? W - (D.left + D.dw) : D.left;
      if (!(bw > 0.5)) continue;
      const sw = Math.max(1, Math.min(((right ? art.edge_r : art.edge_l) ?? 0.06) * iw, bw / sc));
      g.save();
      g.translate(right ? D.left + D.dw : D.left, 0);
      g.scale(-1, 1);
      if (right) g.drawImage(im, iw - sw, 0, sw, ih, -bw, D.top, bw, D.dh);
      else g.drawImage(im, 0, 0, sw, ih, 0, D.top, bw, D.dh);
      g.restore();
    }
  }

  /* #436 B5: the doors under the stamps. Each stamp shakes them (the doors' part of the picture drawn again, offset), the damage so far is
   * drawn on them (cracks, holes: doorDamage), the third breaks them: from BROKEN_SHOW_MS the overlay of the broken gate when it is loaded. */
  function doorBox() {
    if (M.bg && M.draw) return doorRect(art, M.draw);
    // the shapes (no picture): the iron-bound gate of drawShapes
    const xg = sx(cfg.gate_x), k = M.ky * 2.2, gw = 150 * k;
    return { x: xg - gw * 0.28, y: M.gy - 70 * k, w: gw * 0.56, h: 70 * k, arch: 0 };
  }
  function doorPath(c, R) {
    c.beginPath();
    if (R.arch > 0) {
      c.moveTo(R.x, R.y + R.h); c.lineTo(R.x, R.y + R.arch);
      c.quadraticCurveTo(R.x + R.w / 2, R.y - R.arch, R.x + R.w, R.y + R.arch);
      c.lineTo(R.x + R.w, R.y + R.h); c.closePath();
    } else c.rect(R.x, R.y, R.w, R.h);
  }
  function stampsAt(S, T) { return (S.stamps || []).filter((x) => x[0] <= T); }
  function drawDoors(T, S) {
    const R = doorBox(), done = stampsAt(S, T);
    root.dataset.damage = String(done.length);
    if (!R || !done.length) return;
    const last = done[done.length - 1][0], hp = (cfg.stamp && cfg.stamp.hp) || 3;
    const broken = S.broken != null && T >= S.broken;
    if (broken && T - S.broken >= BROKEN_SHOW_MS && brokenPic() && M.draw) {
      g.drawImage(brokenPic(), M.draw.left, M.draw.top, M.draw.dw, M.draw.dh);
      root.dataset.broken = "overlay";
      return;
    }
    if (broken) root.dataset.broken = "dust";
    const dt = T - last;
    if (dt < SHAKE_MS && M.bg && M.pic) {                                    // the doors shake: their part of the picture again, offset
      const a = Math.sin((dt / SHAKE_MS) * Math.PI * 7) * (1 - dt / SHAKE_MS) * Math.max(2, R.w * 0.02);
      const kx = M.bg.naturalWidth / M.pic.dw, ky = M.bg.naturalHeight / M.pic.dh;
      g.save(); doorPath(g, R); g.clip();
      g.drawImage(M.bg, (R.x - M.pic.left) * kx, (R.y - R.arch - M.pic.top) * ky, R.w * kx, (R.h + R.arch) * ky, R.x + a, R.y - R.arch + Math.abs(a) * 0.3, R.w, R.h + R.arch);
      g.restore();
    }
    const dmg = doorDamage(Math.min(done.length, hp - 1));
    const P = ([fx, fy]) => [R.x + fx * R.w, R.y + fy * R.h];
    g.save(); doorPath(g, R); g.clip();
    for (const hole of dmg.holes) {                                         // splinters missing: the dark inside with a light broken edge
      g.beginPath(); hole.forEach((q, i) => { const [x, y] = P(q); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath();
      g.fillStyle = "#1c0f06"; g.fill(); g.strokeStyle = "#e9c48a"; g.lineWidth = Math.max(1.5, R.w * 0.012); g.stroke();
    }
    g.strokeStyle = "#24130799"; g.lineWidth = Math.max(1.5, R.w * 0.014); g.lineCap = "round"; g.lineJoin = "round";
    for (const c of dmg.cracks) { g.beginPath(); c.forEach((q, i) => { const [x, y] = P(q); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); }
    g.restore();
  }
  /** #436 B5: dust and splinters of each stamp (fixed per stamp, no state), the big cloud of the third (over the doors until the result
   * when there is no overlay of the broken gate). */
  function drawDust(T, S) {
    const R = doorBox();
    if (!R) return;
    for (const [t0] of stampsAt(S, T)) {
      const dt = T - t0, big = S.broken != null && t0 === S.broken;
      const life = big ? (brokenPic() ? BROKEN_SHOW_MS + 700 : 1e9) : DUST_MS;
      if (dt < 0 || dt > life) continue;
      const cx = R.x + R.w / 2, cy = R.y + R.h * 0.35, u = R.w;
      const n = big ? 16 : 7;
      for (let i = 0; i < n; i++) {                                         // soft puffs, growing and fading
        const a = (i * 2.399) % (Math.PI * 2), sp = 0.25 + ((i * 37) % 10) / 20;
        const f = Math.min(1, dt / (big ? 900 : DUST_MS));
        const r = u * (big ? 0.28 + 0.22 * f : 0.12 + 0.16 * f) * (0.7 + ((i * 13) % 7) / 14);
        const x = cx + Math.cos(a) * u * sp * f * (big ? 0.6 : 0.9), y = cy + Math.sin(a) * u * sp * f * 0.35 + (big ? R.h * 0.25 * ((i % 3) - 0.5) : -u * 0.1 * f);
        const al = big ? (brokenPic() ? Math.max(0, Math.min(0.85, (life - dt) / 700)) : 0.85) * Math.min(1, dt / 150) : 0.55 * (1 - f);
        const gr = fg.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, `rgba(214,190,150,${al})`); gr.addColorStop(1, "rgba(214,190,150,0)");
        fg.fillStyle = gr; fg.fillRect(x - r, y - r, r * 2, r * 2);
      }
      if (dt < 700) {                                                        // wooden splinters flying out with gravity
        const f = dt / 1000;
        fg.fillStyle = "#9a6433";
        for (let i = 0; i < (big ? 14 : 8); i++) {
          const a = -Math.PI * (0.1 + (0.8 * i) / (big ? 13 : 7)), v = u * (1.1 + (i % 3) * 0.35);
          const x = cx + Math.cos(a) * v * f, y = cy + Math.sin(a) * v * f + 0.5 * u * 6 * f * f;
          fg.save(); fg.translate(x, y); fg.rotate(i + dt / 90); fg.fillRect(-u * 0.035, -u * 0.008, u * 0.07, u * 0.016); fg.restore();
        }
      }
    }
  }

  function drawLadder(lx, top) {
    if (pics.ladder && imgs.ladder && imgs.ladder.complete && imgs.ladder.naturalWidth) {
      const lh = (art.ladder || 250) * M.ky, im = imgs.ladder;
      const lw = (lh * im.naturalWidth) / im.naturalHeight;
      const shown = Math.min(1, top / cfg.wall_h);
      g.save();
      g.beginPath(); g.rect(lx - lw, sy(top) - 6, lw * 2, M.gy - sy(top) + 6); g.clip();     // grows from the ground while it is put up
      g.drawImage(im, lx - lw / 2, M.gy - lh * Math.max(shown, 0.15), lw, lh);
      g.restore();
      return;
    }
    g.strokeStyle = "#7a5230"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(lx - 8, M.gy); g.lineTo(lx - 8, sy(top)); g.moveTo(lx + 8, M.gy); g.lineTo(lx + 8, sy(top)); g.stroke();
    for (let yy = 20; yy < top; yy += 40) { g.beginPath(); g.moveTo(lx - 8, sy(yy)); g.lineTo(lx + 8, sy(yy)); g.stroke(); }
  }

  /** A sprite with a colour laid over its own pixels (the big goblin darker, its flash white), made once per picture and colour. */
  function tinted(key, im, color, a) {
    const k = `${key}|${color}|${a}`;
    let c = tintCache.get(k);
    if (!c) {
      c = document.createElement("canvas");
      c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext("2d");
      x.drawImage(im, 0, 0);
      x.globalCompositeOperation = "source-atop";
      x.globalAlpha = a; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
      tintCache.set(k, c);
    }
    return c;
  }

  /** o: {kind, alpha, rot, flash, held (a big one standing still after a hit: it staggers)} */
  function drawGoblin(x, y, ph, t, face, o = {}) {
    const kind = o.kind || "basic", big = kind === "big";
    const key = goblinPose(pics, ph, t, kind, (art.carry_legs && art.carry_legs.step_ms) || 260);
    let im = key && imgs[key];
    const scale = big ? cfg.big.size_pm / 1000 : 1;
    g.save(); g.globalAlpha = o.alpha ?? 1; g.translate(sx(x) + (o.held ? Math.sin(t / 45) * 4 : 0), sy(y)); g.rotate(o.rot || 0);
    if (im && im.complete && im.naturalWidth) {
      const size = (art.goblin || 160) * M.ky * scale;
      if (face < 0) g.scale(-1, 1);                                            // the sprites are drawn facing right
      if (o.flash) im = tinted(key, im, "#ffffff", 0.75);
      else if (big) im = tinted(key, im, "#000000", (cfg.big.tint_pm || 0) / 1000);
      if (o.held) g.rotate(Math.sin(t / 70) * 0.12);
      g.drawImage(im, -size / 2, -size * GOB_FOOT, size, size);
      if (ph === "windup") {                                                   // the stone in the raised hand (climb_2: at 0.70 / 0.31 of the sprite)
        const r = cfg.goblin_h * M.ky * 0.16, k = Math.min(1, (o.windupF ?? 1) * 1.5);
        g.fillStyle = "#8b8b8b"; g.strokeStyle = "#2b2b2b"; g.lineWidth = 2;
        g.beginPath(); g.arc(size * 0.2, -size * (0.63 + 0.05 * Math.sin(t / 60)), r * (0.6 + 0.4 * k), 0, Math.PI * 2); g.fill(); g.stroke();
      }
    } else {
      const gh = goblinH(cfg, { kind }) * M.ky, gw = gh * 0.6;
      g.fillStyle = o.flash ? "#ffffff" : big ? "#2f5a1a" : "#4f8a2e"; g.fillRect(-gw / 2, -gh, gw, gh);
      g.fillStyle = "#fff"; g.fillRect(-gw * 0.3, -gh * 0.8, gw * 0.2, gw * 0.2); g.fillRect(gw * 0.1, -gh * 0.8, gw * 0.2, gw * 0.2);
      if (ph === "windup") { g.fillStyle = "#8b8b8b"; g.beginPath(); g.arc(0, -gh * 1.15, gh * 0.16, 0, Math.PI * 2); g.fill(); }
    }
    g.restore();
  }

  function placeHeroes(T, S) {
    const hs = (art.hero || 150) * M.ky;
    M.walk = false;
    for (let lane = 0; lane < n; lane++) {
      const he = heroes[lane];
      const way = heroWay(lane, T), hx = way.x, feet = way.y;
      if (way.face) M.walk = true;                                            // addendum 6: someone runs on the wall walk
      const bx = sx(hx) - hs / 2, by = sy(feet) - hs * FOOT;
      he.box.style.transform = `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px)`;
      // addendum 6: inside a tower he is gone; at a tower's edge or its parapet he is cut off (as if behind the stone)
      he.box.style.visibility = way.hide ? "hidden" : "";
      // the visible part in box px (the box is hs x hs; the bow may stick out of it: -hs .. 2hs where nothing cuts)
      const L = way.clipL != null ? sx(way.clipL) - bx : -hs, R = way.clipR != null ? sx(way.clipR) - bx : 2 * hs;
      const B = way.clipB != null ? sy(way.clipB) - by : 2 * hs;
      const c = (v) => `${v.toFixed(1)}px`;
      const clip = way.clipL != null || way.clipR != null || way.clipB != null ? `polygon(${c(L)} ${c(-hs)}, ${c(R)} ${c(-hs)}, ${c(R)} ${c(B)}, ${c(L)} ${c(B)})` : "";
      if (he.clip !== clip) { he.clip = clip; he.box.style.clipPath = clip; }
      he.box.dataset.way = way.hide ? "inside" : way.jump ? "jump" : way.face ? "run" : way.clipB != null ? "stairs" : "stand";   // add. 9: jump
      // face the goblins: the gate player (left) looks right, the tower player (right) looks left; while running, the way he runs
      const face = way.face || (hx < 0 ? "r" : "l");
      if (he.face !== face) { he.face = face; he.flip.dataset.face = face; }
      const last = shotsNow(S, T).filter((x) => x.lane === lane).reduce((a, x) => (!a || x.t0 > a.t0 ? x : a), null);
      const pulling = lane === myLane && drag && Math.hypot(drag.x0 - drag.x, drag.y0 - drag.y) >= MIN_PULL;
      const drawn = pulling || (last && T - last.t0 >= 0 && T - last.t0 < DRAWN_MS);
      // addendum 10: the pose of Lov for the aim (while pulling: the pull; just after a shot: its aim), the bow turned to its angle
      const aim = pulling ? dragAim() : last ? [last.ax, last.ay] : null;
      const bp = drawn && cfg.bow_poses && aim ? bowPose(cfg, aim[0], aim[1]) : null;
      const want = !drawn || !he.poses.drawn ? "relaxed" : bp && bp.pose !== "aim0" && he.poses[bp.pose] ? bp.pose : "drawn";
      if (he.shown !== want) {
        he.poses[he.shown].classList.remove("on");
        he.poses[want].classList.add("on");
        he.shown = want;
      }
      he.box.dataset.pose = want;
      he.box.dataset.bowAngle = bp ? bp.angle.toFixed(1) : "0";
      placeBow(he, hs, bp && want !== "relaxed" ? bp.angle : 0);
      const out = outAt(S, T);
      he.box.dataset.gate = String(lane === gateOf(S.round, out));
      he.box.classList.toggle("out", !!out[lane]);                             // addendum 1: his game ended: off the wall
      he.box.classList.toggle("stun", T < ((S.stun || [])[lane] ?? -1));        // a stone: he wobbles, no shot, no Švih
      he.box.classList.toggle("hurt", T - hurtAt[lane] < HURT_MS);             // addendum 11: a goblin got him: he blinks and staggers
    }
  }

  /** The Lov bow on the fist of the shown pose (in the hero box, so it turns with the hero). Addendum 10: turned to `angle` (deg on the
   * screen, up positive) round the fist: the holder sits on the grip and turns, the picture lies in it as before. */
  function placeBow(he, hs, angle = 0) {
    const grip = he.bow && (he.grips[he.shown] || he.grips.relaxed);
    if (!grip) return;
    const key = `${he.shown}:${hs.toFixed(1)}:${angle.toFixed(1)}`;
    if (he.bowAt === key) return;
    he.bowAt = key;
    const f = hs / 1024, gx = grip[0] * f, gy = grip[1] * f;
    const P = bowArtPlace(art.bow, { x: gx, y: gy }, (art.bow.len || 0.42) * hs);
    Object.assign(he.bowR.style, { left: `${gx.toFixed(1)}px`, top: `${gy.toFixed(1)}px`, transform: angle ? `rotate(${(-angle).toFixed(1)}deg)` : "none" });
    Object.assign(he.bow.style, { display: "block", left: `${(P.x - gx).toFixed(1)}px`, top: `${(P.y - gy).toFixed(1)}px`, width: `${P.w.toFixed(1)}px`, height: `${P.h.toFixed(1)}px`,
      transform: P.mirror ? "scaleX(-1)" : "none" });
  }
  /** The current pull as an aim (scene units, y up), as shoot() sends it. */
  function dragAim() { return [Math.round((drag.x0 - drag.x) / M.kx), Math.round(-(drag.y0 - drag.y) / M.ky)]; }

  /** Addendum 1, over the heroes: the merlons in front of them (cut from the picture), the arrows (bigger, a light outline, a fading
   * trail), the stones of the throwers and the aim. */
  const arrowTips = [];                                                      // addendum 3: the heads drawn last frame (css px, for the e2e crops)
  const aimFrom = [];                                                        // addendum 4: where the aim line started last frame (css px)
  function drawFront(T, S) {
    fg.clearRect(0, 0, W, H);
    arrowTips.length = 0;
    aimFrom.length = 0;
    if (M.bg && M.draw && art.front) {                                         // the picture once, clipped to the merlons and the bands
      const D = M.draw;
      fg.save();
      fg.beginPath();
      // addendum 6: the wall walk's merlons only while a hero runs on it (the goblins climbing in front of the wall stay whole)
      const rects = frontRects(art.front, D, M.snow).concat(M.walk && art.front.walk ? frontRects({ ...art.front, rects: art.front.walk }, D, M.snow) : []);
      for (const R of rects) {
        if (R.r > 0 && fg.roundRect) fg.roundRect(R.x, R.y, R.w, R.h, [R.r, R.r, 0, 0]);
        else fg.rect(R.x, R.y, R.w, R.h);
      }
      fg.clip();
      fg.globalAlpha = bgAlpha();
      fg.drawImage(M.bg, M.pic.left, M.pic.top, M.pic.dw, M.pic.dh);
      fg.restore();
    }
    // addendum 9: a plain wooden arrow (brown shaft, small metal head, small fletching, a thin dark edge; no glow, a short faint trail)
    const AL = art.arrow || 60, TR = art.trail || 0, dark = art.arrow_edge || "#1d140a";
    const shaft = art.arrow_shaft || "#8a5a2b", metal = art.arrow_head || "#d8dde2", halo = art.arrow_halo || 0;
    const AMS = cfg.arrow_ms || 320, ALEN = cfg.arrow_len || 1800;
    for (const { t0, dur, lane, ax, ay, hit, land, sT } of shotsNow(S, T)) {   // the arrows (mine from the release, the others' from when seen)
      // addendum 4: from the bow; a hit stops at its goblin when the arrow gets there (the server's land), a miss flies arrow_len;
      // addendum 12: the others' arrows their whole flight (dur) from when this phone saw them
      const end = dur;
      if (T < t0 || T > t0 + end) continue;
      const [hx, hy] = bowAt(cfg, ...heroPos(lane, t0), ax, ay);           // addendum 10: from the bow of the pose for this aim
      // a hit: the way to the goblin as the server measured it (from its shot time), flown from the local start until land
      // the way to the goblin as the server measured it along the aim (its land is by the way on the screen, #436 B7): found back here
      const Lend = hit && land ? hitWay(cfg, ax, ay, land - sT, ALEN, AMS) : ALEN;
      // addendum 5: the hit goblin walks on until the arrow gets to it, so the arrow's end bends gently to where it is then (homing)
      let off = [0, 0];
      const sp = hit && land ? specs.find((x) => x.id === hit) : null;
      if (sp && Lend > 0) {
        const [, gx, gy] = pos(cfg, sp, S.round_starts[sp.round] ?? 0, speedPm(cfg, s.players, sp), land, (S.hits || {})[sp.id] || []);
        const E = arrowAt(cfg, hx, hy, ax, ay, Lend), G = [gx, gy + goblinH(cfg, sp) / 2];
        if (Math.hypot(G[0] - E[0], G[1] - E[1]) < 600) off = [G[0] - E[0], G[1] - E[1]];
      }
      const A = arrowPath(cfg, hx, hy, ax, ay, Lend);
      const P = (d) => { const [x, y] = A.at(d), k = Lend > 0 ? Math.min(1, d / Lend) ** 2 : 0; return [sx(x + off[0] * k), sy(y + off[1] * k)]; };
      // #436 B7: one speed on the screen along the way as it is drawn (the bend included): the drawn length grows evenly with the time
      const L = evenAlong(P, Lend, Math.max(0, Math.min(1, (T - t0) / end)));
      const [hx2, hy2] = P(L);
      // addendum 9: the arrow's length on the screen is art.arrow at the hero's scale (M.ky; across the scene units are narrower, M.kx),
      // so it is about 0.57 of the hero whichever way it flies: px per unit along the arc here -> how far back its tail is
      const [qx, qy] = P(Math.max(0, L - 10)), ppu = Math.max(1e-3, Math.hypot(hx2 - qx, hy2 - qy) / Math.min(10, Math.max(1e-3, L)));
      const tail = Math.max(0, L - (AL * M.ky) / ppu), trail = Math.max(0, tail - (TR * M.ky) / ppu);
      const [tx, ty] = P(tail);
      arrowTips.push([hx2, hy2, tx, ty]);
      const len = Math.hypot(hx2 - tx, hy2 - ty);                              // the arrow on the screen (css px)
      if (len < 1) continue;
      const ux = (hx2 - tx) / len, uy = (hy2 - ty) / len, nx = -uy, ny = ux;
      const w = Math.max(2, (art.arrow_w || 6) * M.ky);
      if (TR && tail > trail) {                                               // a short faint trail along the arc
        const [rx, ry] = P(trail);
        const gr = fg.createLinearGradient(rx, ry, tx, ty);
        gr.addColorStop(0, "rgba(255,248,225,0)"); gr.addColorStop(1, `rgba(255,248,225,${art.trail_alpha ?? 0.35})`);
        fg.strokeStyle = gr; fg.lineWidth = Math.max(1.5, w * 0.8); fg.lineCap = "round";
        fg.beginPath(); fg.moveTo(rx, ry); for (let i = 1; i <= 6; i++) { const [px, py] = P(trail + ((tail - trail) * i) / 6); fg.lineTo(px, py); } fg.stroke();
      }
      const hl = len * (art.head_len ?? 0.16), hw = Math.max(w * 0.9, len * (art.head_w ?? 0.06));
      const fl = len * (art.fletch_len ?? 0.2), fw = Math.max(w * 0.8, len * (art.fletch_w ?? 0.06));
      const bx = hx2 - ux * hl, by = hy2 - uy * hl;                            // where the head sits on the shaft
      const headPath = () => { fg.beginPath(); fg.moveTo(hx2, hy2); fg.lineTo(bx + nx * hw, by + ny * hw); fg.lineTo(bx + ux * hl * 0.18, by + uy * hl * 0.18); fg.lineTo(bx - nx * hw, by - ny * hw); fg.closePath(); };
      const fletch = (sgn) => { fg.beginPath(); fg.moveTo(tx + ux * fl, ty + uy * fl); fg.lineTo(tx + ux * fl * 0.25 + nx * fw * sgn, ty + uy * fl * 0.25 + ny * fw * sgn);
        fg.lineTo(tx - ux * fl * 0.05 + nx * fw * sgn, ty - uy * fl * 0.05 + ny * fw * sgn); fg.lineTo(tx, ty); fg.closePath(); };
      fg.lineCap = "round"; fg.lineJoin = "round";
      if (halo) {                                                             // only if needed: a very soft light edge under it all
        fg.strokeStyle = `rgba(255,250,235,${halo})`; fg.lineWidth = w + 5;
        fg.beginPath(); fg.moveTo(tx, ty); fg.lineTo(hx2, hy2); fg.stroke();
      }
      fg.strokeStyle = dark; fg.lineWidth = w + 2;                            // the thin dark edge (1 px each side) ...
      fg.beginPath(); fg.moveTo(tx, ty); fg.lineTo(bx, by); fg.stroke();
      fg.lineWidth = 2; headPath(); fg.stroke(); for (const sgn of [1, -1]) { fletch(sgn); fg.stroke(); }
      fg.strokeStyle = shaft; fg.lineWidth = w;                               // ... the wooden shaft ...
      fg.beginPath(); fg.moveTo(tx, ty); fg.lineTo(bx, by); fg.stroke();
      fg.fillStyle = LANE_COLORS[lane % 2]; for (const sgn of [1, -1]) { fletch(sgn); fg.fill(); }   // ... the fletching in the hero's colour
      fg.fillStyle = metal; headPath(); fg.fill();                            // ... and the small metal head
    }
    if (cfg.thrower) {                                                        // the stones: from the thrower's hand to its hero in an arc
      for (const [t0, id, lane] of S.stones || []) {
        const f = (T - t0) / cfg.thrower.flight_ms;
        if (f < 0 || f > 1) continue;
        const sp = specs.find((x) => x.id === id);
        if (!sp) continue;
        const [, gx] = pos(cfg, sp, S.round_starts[sp.round] ?? 0, speedPm(cfg, s.players, sp), t0);
        const [hx, feet] = heroPos(lane, t0 + cfg.thrower.flight_ms);    // addendum 4: the hero where he stands (the tower too)
        const y0 = cfg.goblin_h * 1.1, hy = feet + 50, x = gx + (hx - gx) * f, y = y0 + (hy - y0) * f + 4 * f * (1 - f) * 160;
        const r = Math.max(4, cfg.goblin_h * M.ky * 0.15);
        fg.fillStyle = "#8b8b8b"; fg.strokeStyle = "#2b2b2b"; fg.lineWidth = 2;
        fg.beginPath(); fg.arc(sx(x), sy(y), r, 0, Math.PI * 2); fg.fill(); fg.stroke();
      }
    }
    if (drag && myLane >= 0) {                                                // the aim while pulling: from the own bow, away from the pull
      const dx = drag.x0 - drag.x, dy = drag.y0 - drag.y, len = Math.hypot(dx, dy);
      const [hx, hy] = bowAt(cfg, ...heroPos(myLane, T), ...dragAim());      // addendum 4: the bow hand; addendum 10: of the pose drawn
      if (len >= MIN_PULL) {                                                  // addendum 2: softer, along the arc the arrow will fly
        const am = art.aim || {}, ax = dx / M.kx, ay = -dy / M.ky;
        const pts = aimLine(cfg, { sx, sy }, hx, hy, ax, ay, (W * (am.len ?? 0.36)) / M.kx, 16);
        aimFrom.push(...pts[0]);
        fg.save();
        fg.globalAlpha = am.alpha ?? 0.5; fg.setLineDash(am.dash || [3, 7]); fg.strokeStyle = "#ffffff"; fg.lineWidth = am.width ?? 1.5; fg.lineCap = "round";
        fg.beginPath(); fg.moveTo(pts[0][0], pts[0][1]); for (const [x, y] of pts.slice(1)) fg.lineTo(x, y); fg.stroke();
        fg.restore();
      }
    }
  }

  /* Addendum 11 (owner 2026-12-20: a goblin at the hero just stood and vanished): the server's `passed` starts the end of a goblin that
   * got to the gate hero - the hero is hurt (blinks, staggers; the life goes from the bar) and the goblin falls off the wall; nobody on the
   * gate (the tower round of one player, no life) it runs off past the gate tower. */
  const passedAt = new Map();                                                 // goblin id -> {T, guarded}
  const hurtAt = s.players.map(() => -Infinity);
  let prevLives = null, tracked = false;
  function trackPassed(S, T) {
    const out = outAt(S, T);
    for (const id of S.passed || []) {
      if (passedAt.has(id)) continue;
      const sp = specs.find((x) => x.id === id);
      passedAt.set(id, { T: tracked ? T : -Infinity, guarded: !!sp && gateOf(sp.round, out) >= 0 });   // already past on the first state: gone
    }
    tracked = true;
    const L = Array.isArray(S.lives) ? S.lives : null;
    if (L && prevLives) L.forEach((v, i) => { if (v < prevLives[i]) hurtAt[i] = T; });
    if (L) prevLives = L.slice();
  }
  function drawPassed(sp, pa, T, out) {
    const spm = speedPm(cfg, s.players, sp), rs = (st().round_starts[sp.round] ?? 0);
    const [, x, y] = pos(cfg, sp, rs, spm, T, (st().hits || {})[sp.id] || []);
    const P = passedPose(cfg, pa.guarded, T - pa.T, x);
    if (!P) return null;
    const toGate = Math.sign(cfg.gate_x - x) || -1;                            // the gate side (the hero) of the goblin
    const kind = kindOf(sp);
    if (P.ph === "fall") drawGoblin(x - toGate * P.dx, y - (y + 40) * P.dy, "fall", T, toGate, { kind, alpha: P.alpha, rot: P.rot * toGate });
    else if (P.ph === "run_off") drawGoblin(x + toGate * P.dx, y, "top", T, toGate, { kind, alpha: P.alpha });
    else drawGoblin(x + toGate * 18, y, "strike", T, toGate, { kind });
    return `${kind}:past_${P.ph}`;                                            // for the e2e (data-kinds): past_strike / past_fall / past_run_off
  }
  /** Addendum 11: the lives of my hero in the bar (hearts), the lost one pops. */
  let livesShown = "";
  function drawLives(S, T) {
    const max = cfg.lives || 0, l = myLane >= 0 && Array.isArray(S.lives) ? S.lives[myLane] : null;
    livesTxt.hidden = true;                                                  // #436 A3: no hearts (as Obrana brány); the tests read data-lives
    livesTxt.dataset.lives = String(l ?? "");
    if (l == null) return;
    const txt = "❤".repeat(Math.max(0, l)) + "♡".repeat(Math.max(0, max - l));
    if (txt !== livesShown) { livesShown = txt; livesTxt.textContent = txt; }
    livesTxt.classList.toggle("lost", T - hurtAt[myLane] < HURT_MS);
  }

  let seen = { dead: 0, passed: 0, status: "running" };
  function sounds(S, T) {
    const d = Object.values(S.dead || {}).filter((x) => (x[3] ?? x[0]) <= T).length, p = (S.passed || []).length;   // add. 4: when it falls
    if (d > seen.dead) sfx("task_done");
    if (p > seen.passed) sfx("cant_do");
    if (S.status !== seen.status && S.status === "won") sfx("all_done");
    if (S.status !== seen.status && S.status === "lost") sfx("task_rejected");
    seen = { dead: d, passed: p, status: S.status };
  }

  function frame() {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    if (!W) { measure(); if (!W) return; }
    const T = simNow(), S = st();
    trackPassed(S, T);
    g.clearRect(0, 0, W, H);
    drawScene();
    drawDoors(T, S);
    const start = S.round_starts[S.round] ?? 0;
    const out = outAt(S, T);
    const seenKinds = new Set();
    const fallAt = (d) => d[3] ?? d[0];                                       // addendum 4: an arrow's goblin falls when the arrow gets to it
    for (const sp of specs) {
      const pa = passedAt.get(sp.id);                                         // addendum 11: let past - its blow / fall / run off
      if (sp.round !== S.round && !(S.dead[sp.id] && T - fallAt(S.dead[sp.id]) < FALL_MS) && !(pa && T - pa.T < 4000)) continue;
      if (pa) { const k = drawPassed(sp, pa, T, out); if (k) seenKinds.add(k); continue; }
      if ((S.passed || []).includes(sp.id)) continue;
      const kind = kindOf(sp);
      const spm = speedPm(cfg, s.players, sp);
      const rs = S.round_starts[sp.round] ?? start;
      const d = S.dead[sp.id];
      const at = d ? Math.min(T, fallAt(d)) : T;                              // addendum 5: a hit one walks on until the arrow gets there
      const hits = (S.hits || {})[sp.id] || [];
      let [ph, x, y] = pos(cfg, sp, rs, spm, at, hits);
      const doorT = (S.door || {})[sp.id];
      if (ph === "gate" && doorT != null && cfg.stamp) [ph, x, y] = doorPos(cfg, doorT, doorJumps(cfg, doorT, S.stamps, S.stamp_next), at);   // #436 B4
      if (ph === "wait") continue;
      seenKinds.add(`${kind}:${ph}`);
      if (kind === "basic" && ["build", "climb", "top", "scale", "ledge", "gate", "door", "stamp"].includes(ph)) {    // the ladder (grows while it is put up)
        const tm = times(cfg, sp, rs, spm);
        const top = ph === "build" ? cfg.wall_h * Math.max(0.15, (at - tm.ladder) / Math.max(1, tm.up - tm.ladder)) : cfg.wall_h;
        drawLadder(sx(sp.ladder), top);
      }
      // facing: on the ground towards its ladder, on the wall towards the gate, a thrower towards its hero
      let face = ph === "run" ? -sp.side : ["top", "scale", "ledge", "gate", "door", "stamp"].includes(ph) ? Math.sign(cfg.gate_x - x) || -1 : -sp.side;
      if (ph === "stand" || ph === "windup") face = Math.sign(heroPos(n < 2 || !out[sp.lane] ? Math.min(sp.lane, n - 1) : 1 - sp.lane, T)[0] - x) || 1;
      if (d && T >= fallAt(d)) {
        const f = Math.min(1, (T - fallAt(d)) / FALL_MS);
        if (f < 1) drawGoblin(x + (d[2] === "sword" ? -Math.sign(cfg.gate_x) * 120 * f : 0), y - (y + 40) * f * f, "fall", T, face, { kind, alpha: 1 - f * 0.6, rot: f * 1.6 * face });
        continue;
      }
      const last = hits.length ? hits[hits.length - 1] : null;
      const isHeld = kind === "big" && last !== null && T - last < cfg.big.pause_ms;
      let windupF = 1;
      if (ph === "windup") { const th = throwTimes(cfg, sp, rs, spm); windupF = ((at - th.first) % th.interval) / th.windup; }
      let gph = ph, gx = x;
      const gl = gateOf(sp.round, out);
      if (ph === "gate" && !isHeld && gl >= 0 && !out[gl]) {                     // addendum 11: the club up, then the blow at the gate hero
        const A = gateAttack(cfg, times(cfg, sp, rs, spm).gate, at, (S.at_gate || {})[sp.id]);   // #436 B2: again every strike_ms
        if (A.pose) { gph = A.pose; seenKinds.add(`${kind}:${gph}`); if (A.pose === "strike") gx = x + face * 18; }
      }
      if (ph === "door") face = Math.sign(cfg.gate_x - x) || (cfg.gate_x < 0 ? 1 : -1);   // above the doors: it looks at the tower side
      if (ph === "stamp") gph = "jump";
      drawGoblin(gx, y, gph, at, face, { kind, held: isHeld, flash: isHeld && Math.floor((T - last) / 110) % 2 === 0, windupF });   // a hit one stands still
    }
    root.dataset.kinds = [...seenKinds].sort().join(" ");
    placeHeroes(T, S);
    drawFront(T, S);
    drawDust(T, S);
    sounds(S, T);
    roundTxt.textContent = `Kolo ${Math.min(S.round + 1, cfg.rounds.length)}/${cfg.rounds.length}`;
    drawLives(S, T);
    if (rtt) rtt.textContent = `${ctx.clock.stats.rtt_med.toFixed(0)} ms`;
    const stunned = myLane >= 0 && T < ((S.stun || [])[myLane] ?? -1);
    if (swing) swing.disabled = myLane !== gateOf(S.round, out) || stunned || !!out[myLane];
    root.dataset.gate = String(gateOf(S.round, out));
    root.dataset.round = String(S.round);
    root.dataset.stun = String(stunned);
    ann.textContent = T < 0 ? `${Math.ceil(-T / 1000)}` : S.round > 0 && T < start ? "Výměna stráží!" : mismatch ? "Jiná osa než server!" : "";
    // #436 B3: my hero is out while the game runs: the game stays, with a short line (he comes back at the guard swap)
    const mineOut = myLane >= 0 && !!out[myLane] && s.phase !== "finished" && S.status === "running";
    rest.hidden = !mineOut;
    root.dataset.rest = String(mineOut);
    // the result when the game finished; #436 B5: a broken gate first shows its dust and the broken doors (BROKEN_RESULT_MS)
    const wait = S.broken != null && T < S.broken + BROKEN_RESULT_MS;
    const key = s.phase === "finished" && !wait ? `${S.status}${S.broken != null ? ":broken" : ""}` : "";
    if (key !== lastOver) {
      lastOver = key;
      over.classList.toggle("on", !!key);
      // #436 A2: a result view may hold null items (left out), never printed as text
      const nodes = key ? (ctx.resultView ? ctx.resultView(ctx, s, stats, { broken: S.broken != null }) : resultNodes(ctx, s, stats)) : [];
      over.replaceChildren(...nodes.filter((x) => x != null && x !== false));
    }
  }
  raf = requestAnimationFrame(frame);
  measure();

  return {
    specs, mismatch, map: M, heroes, pics, arrowTips, aimFrom, mine, remoteShots,
    onState() {},
    bgNow: () => bgState,                                     // addendum 8: loading | ok | failed (a method: the run object is spread)
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); clearTimeout(bgTimer); bgEntry.subs.delete(onBg); },
  };
}

function med(a) { if (!a.length) return null; const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; }

function resultNodes(ctx, s, stats) {
  const st = s.state;
  // running = my hero ran out of lives while the other one plays on (addendum 1)
  const title = st.status === "won" ? "Hradba ubráněna!" : st.broken != null ? "Skřeti vylomili bránu!" : st.status === "lost" || st.status === "running" ? "Skřeti přelezli hradbu" : "Hra přerušena";
  const per = s.players.map((p, i) => `${p.name}: ${st.kills ? st.kills[i] : 0}`);
  const ok = stats.acks.filter((a) => a.ok);
  return [h("div", { class: "res-t", "data-id": "result", "data-status": st.status }, title),
    h("div", {}, `Sestřelení skřeti — ${per.join(" · ")}`),
    h("div", { "data-id": "measure" }, `Měření: odezva ${ctx.clock.stats.rtt_med.toFixed(0)} ms, potvrzení akce za ${med(ok.map((a) => a.ms)) == null ? "?" : med(ok.map((a) => a.ms)).toFixed(0)} ms (medián z ${ok.length}), odmítnuto ${stats.acks.length - ok.length} z ${stats.acks.length}`),
    h("button", { class: "btn", "data-act": "back", onclick: () => { ctx.dismissed = s.id; ctx.render(); } }, "Zpět")];
}
