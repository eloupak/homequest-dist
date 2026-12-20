/* #153: the minigames of the Quest tab as data. One entry = one sign on the signpost (later maybe one place on a map of the fortress's
 * surroundings): a text (QUEST_TEXTS key), when the child can play it now (available) and what a tap does (run). A new minigame = a new
 * entry here, no new art. The conditions are the same as the old buttons of the Quest tab had (the hunt from hunt.yaml entry.min_stage with
 * the bow, the gate = back into the siege). Addendum 1 (2026-11-29): a place the child has not discovered yet is a sign covered in
 * mud with no text under it (nothing given away), also three future places; when a place opens, the rain washes the mud off once per child
 * (kid.seen.signs, views/signpost.js). */

import { QUEST_TEXTS } from "./cs.js";
import { fillText } from "./story.js";

/** The siege this child can go back into (#118): the attack it left with the cross, or after the win a replay only as a game. */
export function gateOpen(view, kid, kidId, isAdmin) {
  const sg = view && view.siege;
  if (!sg || isAdmin || !kid || !view.story) return false;
  const stage = ((view.story.fortress && view.story.fortress.stages) || []).find((s) => s.id === sg.stage);
  if (!stage || !stage.siege || !stage.siege.battle_label) return false;
  if (!(sg.active || sg.won_at)) return false;
  if (sg.active && (sg.away || []).includes(kidId)) return true;      // #240: started without this child (not at its phone) or it left: back in
  return (kid.scenes || []).includes(sg.stage);
}

/** #189: the hunt from its stage of the fortress, with the bow (hunt view: kids.<id>.open). */
export function huntOpen(view, kid, kidId) {
  const hv = view && view.hunt, stage = (view && view.fortress && view.fortress.stage) || 0;
  if (!hv || !kid || stage < hv.min_stage) return false;
  return !!((hv.kids || {})[kidId] || {}).open;
}

/** The stage of the fortress with the siege (story.yaml `siege`), or null. */
function siegeStage(story) {
  return ((story && story.fortress && story.fortress.stages) || []).find((s) => s.siege && s.siege.battle_label) || null;
}

/** #153 addendum 1: the gate's sign. Below the stage with the siege: mud {mud: true, left: tasks to go}; from that stage until the child can
 *  go back into the battle: clean, a tap shows a note (the parent sounds the alarm). #272: the parent looking at a child sees the same sign
 *  as the child (it used to be missing); the parent still never goes into the battle (GAMES: the gate's run does nothing for the parent). */
export function gateState(view, kid, kidId, isAdmin) {
  if (!kid || !view || !view.story) return null;
  if (gateOpen(view, kid, kidId, false)) return { open: true };
  const st = siegeStage(view.story), done = (view.fortress && view.fortress.done) || 0;
  if (!st) return null;
  if (done < st.tasks) return { mud: true, left: st.tasks - done };
  return { note: "locked_gate_wait", vars: {} };
}

/** #153 addendum 1: the hunt's sign. Below its stage (hunt.yaml entry.min_stage): mud {left: tasks to that stage}; from it without the item
 *  it needs (the bow): clean, a tap shows the note about the bow {lovec}; with the bow: open. */
export function huntState(view, kid, kidId) {
  const hv = view && view.hunt;
  if (!hv || !kid) return null;
  const stage = (view.fortress && view.fortress.stage) || 0, done = (view.fortress && view.fortress.done) || 0;
  if (stage < hv.min_stage) {
    const st = ((view.story && view.story.fortress && view.story.fortress.stages) || [])[hv.min_stage];
    return { mud: true, left: st && st.tasks > done ? st.tasks - done : 0 };
  }
  if (huntOpen(view, kid, kidId)) return { open: true };
  return { note: "locked_hunt", vars: { lovec: hv.hunter || "" } };
}

/** #362: the stage that opens Hlídka na hradbách: the one with then_game: wall_watch, else stage 4 (as logic.walls_stage on the server). */
export function wallsStage(story) {
  const stages = (story && story.fortress && story.fortress.stages) || [];
  return stages.find((s) => s.then_game === "wall_watch") || stages[4] || null;
}

/** #350 / #362: the sign "Na hradby" (Hlídka na hradbách, stage 4 of the fortress). Below that stage, and while its rebuilding waits for the
 *  parent (view.rebuild.waiting): lime {mud, left}; after it: open (a tap starts the game, the same rule as logic.walls_open). The parent
 *  looking at a child sees the same sign; the parent never plays (GAMES: the run does nothing for the parent). */
export function wallsState(view, kid) {
  const st = wallsStage(view && view.story);
  if (!kid || !st) return { mud: true };                 // no stage 4 in this story: the sign stays a future place under the lime
  const done = (view.fortress && view.fortress.done) || 0;
  if (done < st.tasks) return { mud: true, left: st.tasks - done };
  if (view.rebuild && view.rebuild.waiting === st.id) return { mud: true };
  return { open: true };
}

/** The text of a note: a function of the variables or a story text with {name} placeholders; a missing name drops out. */
function noteText(text, vars) {
  if (typeof text === "function") return text(vars);
  return fillText(String(text || ""), vars).replace(/\{[a-z_]+\}/g, "").replace(/\s{2,}/g, " ").trim();
}

/* One entry = one sign. `tilt`: the fixed tilt of the sign in degrees (about ±8, never random). `state(ctx)`: {open} the child can play it,
 * {mud, left?} not discovered yet (the text is not drawn at all), {note, vars} clean but not playable yet (a tap shows the note), null = no
 * sign. A future place has no id, no text and no game: always mud (adding a game = one of them gets its id, text and state). */
export const GAMES = [
  { id: "gate", text: "sign_gate", act: "siege-battle", tilt: -5, state: (ctx) => gateState(ctx.view, ctx.kid, ctx.kidId, ctx.isAdmin), run: (ctx) => (ctx.isAdmin ? null : ctx.siegeBack()) },
  { id: "hunt", text: "sign_hunt", act: "hunt", tilt: 6, state: (ctx) => huntState(ctx.view, ctx.kid, ctx.kidId), run: (ctx) => ctx.openHunt() },
  { id: "walls", text: "sign_walls", act: "walls", tilt: -3, state: (ctx) => wallsState(ctx.view, ctx.kid), run: (ctx) => (ctx.isAdmin || !ctx.openWatch ? null : ctx.openWatch()) },   // #362
  { tilt: 8, state: () => ({ mud: true }) },
  { tilt: -7, state: () => ({ mud: true }) },
];

/** The signs to show now, in the order of GAMES: [{key, id, text, act, tilt, run}] for a game the child can play, {..., note} without run for
 *  a clean sign not playable yet, {key, tilt, mud: true, note} (no id, no text) for a covered one (`mud` = covered; addendum 2: the cover is
 *  whitewash, not mud). key = id or "place<N>" (the note of the tapped sign); pos = the index in GAMES (the brush stroke of the sign).
 *  texts: the dictionary (QUEST_TEXTS, a translation later). The older entries {available, locked, note} still work (tests add such). */
export function availableGames(ctx, games = GAMES, texts = QUEST_TEXTS) {
  const out = [];
  games.forEach((g, i) => {
    try {
      const st = g.state ? g.state(ctx) : (g.available(ctx) ? { open: true } : null);
      if (!st) return;
      const key = g.id || `place${i}`, tilt = g.tilt || 0;
      if (st.mud) {
        const note = [texts.mud_note, st.left ? noteText(texts.mud_left, { left: st.left }) : ""].filter(Boolean).join(" ");
        out.push({ key, pos: i, tilt, mud: true, note });
        return;
      }
      const sign = { key, pos: i, id: g.id, text: texts[g.text] || g.text, act: g.act, tilt };
      if (st.open) sign.run = g.run;
      else sign.note = noteText(texts[st.note], st.vars || {});
      out.push(sign);
    } catch (e) { /* a broken entry has no sign */ }
  });
  return out;
}

/** #153 addendum 1: the clean signs of this child the rain has not washed yet, in the order of GAMES (kid.seen.signs on the server, `washed`
 *  = already in this browser while the server's answer is on its way). Only a child's own panel; a future place never. No migration (decided
 *  2026-11-29): a child at a later stage has them all unwashed; the rain washes one per opening of the tab (views/signpost.js), the rest wait
 *  in the mud. */
export function signsToWash(ctx, signs, washed = []) {
  if (!ctx || ctx.isAdmin || !ctx.kid) return [];
  const seen = (ctx.kid.seen && ctx.kid.seen.signs) || [];
  return signs.filter((s) => !s.mud && s.id && !seen.includes(s.id) && !washed.includes(s.id)).map((s) => s.id);
}
