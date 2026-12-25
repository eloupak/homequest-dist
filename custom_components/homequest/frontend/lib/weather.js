/* #344: the fortress follows the weather. The server decides (store.weather_now, weather.py): view.weather = {snow, effect, source};
 * here only the pictures to try (the snowy one of each stage first) and the light animated layer. Pure parts tested in node. */

const EFFECTS = ["snow", "rain", "fog"];
/** ?weather=snowy | rainy | fog | clear (TEST / e2e): what the panel shows, whatever the server says. */
const DEBUG = { snowy: { snow: true, effect: "snow" }, rainy: { snow: false, effect: "rain" }, fog: { snow: false, effect: "fog" }, clear: { snow: false, effect: null } };

/** The weather to show: the debug query, else the server's answer, else none. */
export function weatherOf(view, search = typeof location !== "undefined" ? location.search : "") {
  let q = null;
  try { q = new URLSearchParams(search || "").get("weather"); } catch (e) { q = null; }
  if (q && DEBUG[q]) return { ...DEBUG[q], source: "debug" };
  const w = view && view.weather;
  if (!w) return { snow: false, effect: null, source: "off" };
  return { snow: !!w.snow, effect: EFFECTS.includes(w.effect) ? w.effect : null, source: w.source || "real" };
}

/** The weather of a panel's ctx (the main panel has ctx.view; the games get ctx.weather). */
export const ctxWeather = (ctx) => (ctx && ctx.weather) || weatherOf(ctx && ctx.view);

/** Stage picture ids to try: with snow each stage's snowy picture before its normal one (fortress_2_snow, fortress_2, fortress_1_snow, ...). */
export function snowChain(chain, snow) {
  if (!snow) return chain.slice();
  return chain.flatMap((id) => (/_snow$/.test(id) ? [id] : [`${id}_snow`, id]));
}

/** #436 A1: the clouds of mist (strips across the whole width, each with its soft cloud, drifting sideways at its own height and speed). */
export const FOG_CLOUDS = 10;

/** The animated layer over a fortress picture (none = null). Never catches touches; still under prefers-reduced-motion (CSS).
 * #436 A1 (owner 2026-12-22): fog = a few soft clouds drifting sideways with clear gaps (no veil over the whole picture); cls "wx-game" =
 * fainter and mostly high up (the games: goblins, heroes and arrows stay easy to see). */
export function weatherLayer(h, w, cls = "") {
  if (!w || !w.effect) return null;
  const el = h("div", { class: `wx wx-${w.effect} ${cls}`.trim(), "data-weather": w.effect, "aria-hidden": "true" });
  if (w.effect === "fog") for (let i = 1; i <= FOG_CLOUDS; i++) el.append(h("i", { class: `wx-c wx-c${i}` }));
  else el.append(h("i", { class: "wx-a" }), h("i", { class: "wx-b" }));
  return el;
}

/** CSS of the layer (both the main panel and the games include it). The flakes / drops are two tiled gradient layers moved by transform
 *  (one composited animation each, no JS loop): cheap on the iPhone X. Paused when the page is hidden (.wx-paused, visibilitychange). */
export const WEATHER_CSS = `
.wx { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: 2; }
.wx i { position: absolute; left: 0; right: 0; top: calc(-1 * var(--wx-d)); height: calc(100% + var(--wx-d)); will-change: transform;
  animation: wx-fall var(--wx-t) linear infinite; }   /* moved by exactly one tile (--wx-d): the loop has no jump */
.wx-snow .wx-a { background-image: radial-gradient(circle, #fff 0 1.6px, transparent 2.4px), radial-gradient(circle, #ffffffd0 0 1.1px, transparent 1.8px);
  background-size: 90px 90px, 60px 60px; background-position: 0 0, 30px 40px; --wx-d: 180px; --wx-t: 5s; }
.wx-snow .wx-b { background-image: radial-gradient(circle, #ffffffe0 0 2.4px, transparent 3.2px); background-size: 140px 140px; background-position: 60px 20px;
  --wx-d: 140px; --wx-t: 2.8s; opacity: .9; }
.wx-rain .wx-a { background-image: linear-gradient(170deg, transparent 0 46%, #d8e6f5a0 47% 49%, transparent 50%); background-size: 40px 70px; --wx-d: 140px; --wx-t: .38s; }
.wx-rain .wx-b { background-image: linear-gradient(170deg, transparent 0 46%, #e6eef8c0 47% 49%, transparent 50%); background-size: 63px 110px; background-position: 20px 30px;
  --wx-d: 110px; --wx-t: .26s; }
.wx-rain { background: #2a3a5022; }
/* #436 A1: fog = soft clouds of mist. Each strip is as wide as the picture and holds one cloud (three overlapping soft ellipses, no blur
   filter); it moves by transform from fully off the left edge to fully off the right one, so the loop has no visible jump. The picture keeps
   its colours between them.
   #476 (2026-12-25): 10 clouds, twice as wide (48-68 % of the picture), ~1.8x as high. 5 height lanes of 2 clouds: the two of a lane
   share the speed and are half a loop (one picture width) apart, so each lane always shows about one cloud and the clouds never pile up
   into a veil (worst moment over an hour on a mid-grey picture ~34 % clear, the story art 55-80 %). Games: the lanes high, opacity x .45. */
.wx-fog { background: none; }
.wx-fog .wx-c { position: absolute; left: 0; width: 100%; top: var(--y); height: var(--h); opacity: var(--o); will-change: transform;
  background-image: radial-gradient(closest-side, rgba(238, 241, 245, .95), rgba(238, 241, 245, .6) 55%, rgba(238, 241, 245, 0)),
    radial-gradient(closest-side, rgba(242, 245, 248, .9), rgba(242, 245, 248, .5) 55%, rgba(242, 245, 248, 0)),
    radial-gradient(closest-side, rgba(232, 236, 241, .85), rgba(232, 236, 241, .45) 55%, rgba(232, 236, 241, 0));
  background-repeat: no-repeat; background-size: var(--w) 100%, calc(var(--w) * .7) 75%, calc(var(--w) * .6) 65%;
  background-position: var(--x) 50%, calc(var(--x) + var(--w) * .45) 30%, calc(var(--x) - var(--w) * .25) 70%;
  animation: wx-drift var(--t) linear infinite; animation-delay: var(--dl); transform: translate3d(-100%, 0, 0); }
.wx-c1 { --y: -4%; --h: 36%; --w: 68%; --x: 40%; --o: .75; --t: 70s; --dl: -12s; }
.wx-c2 { --y: 16%; --h: 32%; --w: 52%; --x: 55%; --o: .6; --t: 95s; --dl: -60s; }
.wx-c3 { --y: 34%; --h: 36%; --w: 60%; --x: 35%; --o: .55; --t: 82s; --dl: -30s; }
.wx-c4 { --y: 52%; --h: 31%; --w: 48%; --x: 60%; --o: .5; --t: 110s; --dl: -85s; }
.wx-c5 { --y: 66%; --h: 32%; --w: 56%; --x: 45%; --o: .55; --t: 64s; --dl: -45s; }
.wx-c6 { --y: -4%; --h: 36%; --w: 56%; --x: 55%; --o: .62; --t: 70s; --dl: -47s; }
.wx-c7 { --y: 16%; --h: 32%; --w: 60%; --x: 40%; --o: .55; --t: 95s; --dl: -12.5s; }
.wx-c8 { --y: 34%; --h: 36%; --w: 48%; --x: 60%; --o: .5; --t: 82s; --dl: -71s; }
.wx-c9 { --y: 52%; --h: 31%; --w: 60%; --x: 50%; --o: .5; --t: 110s; --dl: -30s; }
.wx-c10 { --y: 66%; --h: 32%; --w: 52%; --x: 35%; --o: .5; --t: 64s; --dl: -13s; }
.wx-fog.wx-game .wx-c { opacity: calc(var(--o) * .45); }
.wx-fog.wx-game :is(.wx-c1, .wx-c6) { --y: -8%; } .wx-fog.wx-game :is(.wx-c2, .wx-c7) { --y: 4%; } .wx-fog.wx-game :is(.wx-c3, .wx-c8) { --y: 14%; }
.wx-fog.wx-game :is(.wx-c4, .wx-c9) { --y: 26%; --o: .4; } .wx-fog.wx-game :is(.wx-c5, .wx-c10) { --y: 38%; --o: .3; }
.wx-paused i, .wx-fog.wx-paused .wx-c { animation-play-state: paused; }   /* #476: the fog rule sets its own animation, so it needs the stronger selector */
@keyframes wx-fall { from { transform: translate3d(0, 0, 0); } to { transform: translate3d(0, var(--wx-d), 0); } }
@keyframes wx-drift { from { transform: translate3d(-100%, 0, 0); } to { transform: translate3d(100%, 0, 0); } }
@media (prefers-reduced-motion: reduce) { .wx i, .wx-fog .wx-c { animation: none; } .wx-fog .wx-c { transform: none; } }
`;

let watching = false;
/** Pause every layer of a shadow root while the page is hidden (once per page; the roots register themselves). */
const roots = new Set();
export function pauseWhenHidden(root) {
  if (!root || typeof document === "undefined") return;
  roots.add(root);
  if (watching) return;
  watching = true;
  document.addEventListener("visibilitychange", () => {
    for (const r of roots) for (const el of r.querySelectorAll(".wx")) el.classList.toggle("wx-paused", document.hidden);
  });
}
