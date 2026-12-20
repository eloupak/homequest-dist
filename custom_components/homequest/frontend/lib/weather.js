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

/** The animated layer over a fortress picture (none = null). Never catches touches; still under prefers-reduced-motion (CSS). */
export function weatherLayer(h, w, cls = "") {
  if (!w || !w.effect) return null;
  const el = h("div", { class: `wx wx-${w.effect} ${cls}`.trim(), "data-weather": w.effect, "aria-hidden": "true" });
  if (w.effect !== "fog") el.append(h("i", { class: "wx-a" }), h("i", { class: "wx-b" }));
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
.wx-fog { background: linear-gradient(#c9cfd6a0, #d9dde2c8 55%, #e4e7eaa8); animation: wx-fog 14s ease-in-out infinite alternate; }
.wx-paused i, .wx-paused.wx-fog { animation-play-state: paused; }
@keyframes wx-fall { from { transform: translate3d(0, 0, 0); } to { transform: translate3d(0, var(--wx-d), 0); } }
@keyframes wx-fog { from { opacity: .75; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .wx i, .wx-fog { animation: none; } }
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
