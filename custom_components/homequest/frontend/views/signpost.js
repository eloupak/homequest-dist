/* #153: the Quest tab = a wooden signpost on a meadow, one arrow-shaped sign per place (lib/games_list.js), alternately to the right and to
 * the left, each tilted a little (fixed in the data, around its nail on the post). The text is not part of the art: the code writes it over
 * an empty sign in a "burnt into wood" font (MedievalSharp, fonts/). The meadow, the post and the signs are the art of brief-030
 * (frontend/img/quest_*.webp, styles.js .signpost*).
 * Addendum 1 (2026-11-29): a place not discovered yet is covered in mud (.mud: CSS placeholder until the art) and has no text at all; a tap
 * shows a short note (ctx.ui.signNote, closed by a tap anywhere). A clean sign not playable yet shows its note too. When a place opens, the
 * next time this child opens the tab it rains for RAIN_MS: the mud of that sign runs down and uncovers the text; then the server keeps it
 * (story_seen what=sign, kid.seen.signs: once per child and place, also on another phone). The rain blocks nothing.
 * Decided 2026-11-29: also a child at a later stage (no migration): one sign per opening of the tab, in the order of GAMES (the first opening
 * the gate, the next the hunt...); a sign still waiting for its rain stays in the mud (the mud note, nothing given away). ctx.ui.rained = this
 * opening had its rain (reset by homequest-app.js when leaving the tab).
 * Addendum 2 (2026-11-29): the cover is one stroke of whitewash (.lime), not mud; each sign its own stroke, fixed by its position in GAMES
 * (data-stroke = pos % STROKES, the 6th place starts again); the rain washes the lime off (light runs). art of brief-033 (frontend/img/quest_lime_1..5)
 * (brief-033). The data key stays `mud` (= covered). */

import { h } from "../lib/dom.js";
import { QUEST_TEXTS } from "../lib/cs.js";
import { availableGames, signsToWash } from "../lib/games_list.js";
import { ctxWeather } from "../lib/weather.js";
import { knownChain, resolveChain } from "../lib/bgload.js";

export const RAIN_MS = 3600;
export const STROKES = 5;
const lime = (g, extra = "", style) => h("span", { class: `lime${extra}`, "data-stroke": String((g.pos || 0) % STROKES), "aria-hidden": "true", style });
const DROPS = 46;

/** The rain now: {ids, t0} in ctx.ui (survives a re-render; the animations continue from the time already gone), one sign per opening. */
function rainNow(ctx, signs) {
  const ui = ctx.ui || {};
  ui.washed = ui.washed || [];
  if (ui.rain && Date.now() - ui.rain.t0 < RAIN_MS + 400) return ui.rain;
  if (ui.rained) return null;
  const ids = signsToWash(ctx, signs, ui.washed).slice(0, 1);
  if (!ids.length) return null;
  ui.rained = true;
  const rain = ui.rain = { ids, t0: Date.now() };
  setTimeout(() => {
    for (const id of ids) {
      if (!ui.washed.includes(id)) ui.washed.push(id);
      if (ctx.act) ctx.act("story_seen", { what: "sign", game: id }, { quiet: true });
    }
    if (ui.rain === rain) ui.rain = null;
    if (ctx.rerender) ctx.rerender();
  }, RAIN_MS);
  return rain;
}

/** The drops: fixed positions and delays from the index (the same picture after a re-render), negative delay = the time already gone. */
function drops(elapsed) {
  const out = [];
  for (let i = 0; i < DROPS; i++) {
    const x = (i * 37) % 100, delay = ((i * 113) % 900) - elapsed, dur = 520 + ((i * 71) % 300);
    out.push(h("i", { style: `left:${x}%;animation-delay:${delay}ms;animation-duration:${dur}ms` }));
  }
  return out;
}

/** #401 addendum 1: the layers of the Quest tab that have a snowy twin (frontend/img/<layer>_snow.webp, art by the artist). With snow (the rule of
 *  #344, ctxWeather) each layer switches to its twin only once the twin has loaded (lib/bgload.js): a twin not taken / missing keeps the summer
 *  layer, no flash of an empty post or board. The texts and the lime covers stay as they are. */
export const SNOW_LAYERS = ["quest_meadow", "quest_post_cap", "quest_post_shaft", "quest_post_base", "quest_sign"];
const snowUrl = (layer) => new URL(`../img/${layer}_snow.webp`, import.meta.url).href;

/** Preload the snowy twins (the panel calls it when the view arrives, so the tab switches at once). */
export function preloadSignpost(ctx) {
  if (ctxWeather(ctx).snow) for (const l of SNOW_LAYERS) resolveChain([snowUrl(l)]);
}

/** The layers to show snowy now (only twins known to load); not known yet = summer now, a re-render once they are. */
export function snowLayers(ctx) {
  if (!ctxWeather(ctx).snow) return [];
  const open = SNOW_LAYERS.filter((l) => knownChain([snowUrl(l)]) === undefined);
  if (open.length && ctx.rerender) Promise.all(open.map((l) => resolveChain([snowUrl(l)]))).then((r) => { if (r.some(Boolean)) ctx.rerender(); });
  return SNOW_LAYERS.filter((l) => knownChain([snowUrl(l)]));
}

export function renderSignpost(ctx, texts = QUEST_TEXTS) {
  const all = availableGames(ctx, undefined, texts);
  const rain = rainNow(ctx, all);
  const waiting = signsToWash(ctx, all, (ctx.ui && ctx.ui.washed) || []).filter((id) => !(rain && rain.ids.includes(id)));
  const games = all.map((g) => (waiting.includes(g.id) ? { key: g.key, pos: g.pos, tilt: g.tilt, mud: true, note: texts.mud_note } : g));
  const elapsed = rain ? Date.now() - rain.t0 : 0;
  const note = ctx.ui && ctx.ui.signNote ? games.find((g) => g.note && g.key === ctx.ui.signNote) : null;
  const showNote = (key) => { ctx.ui.signNote = key; ctx.rerender(); };
  const signs = games.map((g, i) => {
    const side = i % 2 === 0 ? "right" : "left";
    const style = `--tilt:${side === "left" ? -g.tilt : g.tilt}deg`;
    const nail = h("span", { class: "nail", "aria-hidden": "true" });
    if (g.mud) {
      return h("button", { class: `sign ${side} covered`, "data-act": "sign-mud", "data-slot": String(i), "data-side": side, "data-mud": "1", style,
        "aria-label": g.note, onclick: () => showNote(g.key) }, nail, lime(g));
    }
    const washing = rain && rain.ids.includes(g.id);
    const kids = [nail, h("span", { class: "sign-text" }, g.text)];
    if (washing) kids.push(lime(g, " washing", `animation-delay:${600 - elapsed}ms`));
    const cls = `sign ${side}${g.run ? "" : " waiting"}${washing ? " washing" : ""}`;
    if (!g.run) {
      return h("button", { class: cls, "data-act": "sign-note", "data-game": g.id, "data-side": side, "data-slot": String(i), style,
        "aria-label": `${g.text}: ${g.note}`, onclick: () => showNote(g.key) }, ...kids);
    }
    return h("button", { class: cls, "data-act": g.act, "data-game": g.id, "data-side": side, "data-slot": String(i), style, onclick: () => g.run(ctx) }, ...kids);
  });
  const close = () => { ctx.ui.signNote = null; ctx.rerender(); };
  const snow = snowLayers(ctx);
  return h("div", { class: ["signpost-screen", ...snow.map((l) => `snow-${l}`)].join(" "), "data-id": "signpost", "data-snow": snow.join(" ") || null },
    h("div", { class: "meadow", "aria-label": texts.signpost_label },
      rain ? h("div", { class: "rain", "data-id": "rain", "aria-hidden": "true", style: `animation-delay:${-elapsed}ms` }, ...drops(elapsed)) : null,
      h("div", { class: "signpost", style: `--signs:${Math.max(signs.length, 1)}` }, h("div", { class: "post", "aria-hidden": "true" }), ...signs)),
    games.length ? null : h("p", { class: "card signpost-empty", "data-id": "signpost-empty" }, texts.signpost_empty),
    note ? h("div", { class: "sign-note-veil", "data-id": "sign-note", "data-game": note.id || "", role: "dialog", "aria-live": "polite", onclick: close },
      h("p", { class: "sign-note" }, note.note)) : null);
}
