/* Hlídka na hradbách for the children (#362) over the child's panel: the phone turns sideways, the lobby ("Na hradby": who is here, the
 * Start; #362 add. 13: no "Lehčí skřeti" any more, everybody plays `normal`), the game (views/wall_watch.js with the synced clock), the result ("Znovu na hradby" / "Zpět"). Landscape only,
 * the same model as the siege (siege_game.js): the turning phone first, a phone held upright later shows "Otoč telefon na šířku" over the game.
 * Nobody is waited for: one child alone starts alone (on the gate), a second child may join the lobby; the game starts when everybody in
 * the lobby pressed Start. The cross (top right): "Opravdu odejít z hlídky?" -> out (in a running game the hero stays, the other one plays on).
 * The layer has its own shadow root with the game styles; the HA sidebar is hidden while it is shown sideways (as in the games panel).
 * #362 addendum 2 (owner 2026-12-18): leaving (Zpět after the result, Zpět in the lobby, the cross) on a phone still held sideways does not
 * jump back to the signpost: "Otoč telefon na výšku" (the mirror of the turning phone) first, the panel only once the phone is upright
 * ("Pokračovat" after a moment for a screen that cannot turn).
 * #436 A4 (owner 2026-12-22, iPhone: stuck after turning): the orientation from several signals, re-checked every 400 ms while a turning
 * screen is shown (lib/orient.js), the layer pinned to the visible viewport, "Pokračovat" after a moment in BOTH orientations near the top. */

import { WEATHER_CSS, pauseWhenHidden, weatherOf } from "../lib/weather.js";
import { h, icon } from "../lib/dom.js";
import { ART_CSS } from "../lib/layers.js";
import { ClockSync } from "./lib/clocksync.js";
import { CSS } from "./styles.js";
import { mountWallWatch, preloadWall } from "./views/wall_watch.js";
import { PHONE_LANDSCAPE } from "../lib/upright.js";
import { TURN_SKIP_CSS, watchOrientation } from "./lib/orient.js";

const LANDSCAPE = window.matchMedia("(orientation: landscape)");
const ROTATE_MS = 1600;

const WATCH_CSS = `
:host { position: fixed; inset: 0; z-index: 90; height: auto; }
.body { position: absolute; inset: 0; }
.sg-screen { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; padding: calc(16px + env(safe-area-inset-top, 0px)) 20px calc(16px + env(safe-area-inset-bottom, 0px)); text-align: center; background: #1c1a2e; color: #fff; }
.sg-screen h2 { margin: 0; font-size: 24px; }
.sg-screen p { margin: 0; font-size: 18px; max-width: 560px; }
.sg-phone { width: 70px; height: 120px; border: 6px solid #f3ecd8; border-radius: 14px; position: relative; animation: sg-turn ${ROTATE_MS}ms ease-in-out infinite; }
.sg-phone::after { content: ""; position: absolute; left: 50%; bottom: 6px; width: 14px; height: 4px; margin-left: -7px; border-radius: 2px; background: #f3ecd8; }
@keyframes sg-turn { 0%, 20% { transform: rotate(0); } 60%, 100% { transform: rotate(90deg); } }
.sg-phone.back { animation-name: sg-turn-back; }
@keyframes sg-turn-back { 0%, 20% { transform: rotate(90deg); } 60%, 100% { transform: rotate(0); } }
@media (prefers-reduced-motion: reduce) { .sg-phone { animation: none; } }
.sg-kids { display: flex; gap: 14px; flex-wrap: wrap; justify-content: center; }
.sg-kid { min-width: 130px; padding: 10px 14px; border-radius: 12px; background: #2a2742; font-weight: 700; }
.sg-kid .st { display: block; font-size: 13px; font-weight: 600; opacity: .8; margin-top: 4px; }
.sg-kid.in { outline: 2px solid #6fc06a; }
.sg-kid.ready { background: #2f4a2f; }
.sg-row { display: flex; gap: 12px; align-items: center; justify-content: center; flex-wrap: wrap; }
.sg-start { font-size: 26px; min-width: 200px; min-height: 64px; }
.sg-err { color: #ff9a8a; font-size: 14px; }
.sg-x { position: absolute; z-index: 20; top: calc(40px + env(safe-area-inset-top)); right: max(8px, env(safe-area-inset-right)); width: 48px; height: 48px; border: 0; border-radius: 50%;
  display: flex; align-items: center; justify-content: center; background: rgba(28, 26, 46, .7); color: #fff; box-shadow: 0 2px 6px rgba(0,0,0,.4); touch-action: manipulation; }
.sg-x[hidden] { display: none; }
.sg-ask { position: absolute; inset: 0; z-index: 30; display: flex; align-items: center; justify-content: center; background: rgba(20, 18, 40, .55); }
.sg-ask .box { background: #2a2742; color: #fff; border-radius: 16px; padding: 18px 20px; min-width: 260px; max-width: 90%; text-align: center; box-shadow: 0 6px 18px rgba(0,0,0,.5); }
.sg-ask h3 { margin: 0 0 14px; font-size: 20px; }
.sg-ask .row { display: flex; gap: 12px; justify-content: center; }
.sg-ask .btn { min-width: 110px; min-height: 48px; font-size: 18px; }
/* landscape only (#348 addendum 2): a phone held upright during the game gets the turning phone over it (the game goes on underneath) */
.sg-upright { position: absolute; inset: 0; z-index: 25; display: none; }
@media (orientation: portrait) and (max-width: 600px) { :host([playing]) .sg-upright { display: flex; } }
`;

/** opts: {hass, api, stage, view, kidId, sound, onClose(), onLeft()}. Returns {close(), ctx}. */
export function openWatchGame(root, opts) {
  const { api, view, kidId } = opts;
  const host = h("div", { class: "watch-game", "data-watch": "" });
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = ART_CSS + CSS + WATCH_CSS + WEATHER_CSS + TURN_SKIP_CSS;
  pauseWhenHidden(shadow);
  const body = h("div", { class: "body" });
  const exitBtn = h("button", { class: "sg-x", "data-act": "watch-exit", "aria-label": "Odejít z hlídky", onclick: () => askLeave() }, icon("mdi:close", 28));
  const upright = h("div", { class: "sg-screen sg-upright", "data-id": "watch-upright" }, h("div", { class: "sg-phone" }), h("h2", {}, "Otoč telefon na šířku"));
  shadow.append(style, body, upright, exitBtn);
  root.append(host);

  const kidsOf = Object.fromEntries(view.catalog.kids.map((k) => [k.id, { ...((view.kids || {})[k.id] || {}), id: k.id, name: k.name }]));
  const level = "normal";                   // #362 add. 13: everybody plays normal; a remembered "easy" in the browser is ignored
  const ctx = {
    assets: "/homequest_assets", session: null, me: null, mypid: null, kids: kidsOf, hctx: { cat: view.catalog, items: Object.fromEntries(view.catalog.items.map((i) => [i.id, i])) },
    stage: opts.stage, showRtt: view.env === "test", debug: false, error: "", sound: opts.sound || null,
    weather: weatherOf(view),                 // #344: the snowy wall and falling snow / rain over the game
  };
  ctx.call = (type, data = {}) => {
    if (type === "game_event") return api.call("watch_event", { t: data.t, action: data.action, ...(data.aim ? { aim: data.aim } : {}) });
    return api.call(type, data);
  };
  ctx.clock = new ClockSync(async () => (await api.call("watch_ping")).t);
  if (view.env === "test") ctx.winTest = () => api.call("watch_win").catch((e) => { ctx.error = e.message || String(e); render(); });   // "Vyhrát", TEST only
  ctx.resultView = (_c, s, _stats, o) => resultView(s, o || {});
  window.__hqWatch = ctx;                // the tests

  let mode = "rotate";                   // rotate -> lobby -> game -> (again -> lobby) | back (addendum 2) -> out
  let run = null, unsub = null, closed = false, kioskWas = null, rotateTimer = 0, rotateReady = false, backTo = null;
  // #436 A4: landscape from several signals, re-checked while a turning screen is shown; the layer follows the visible viewport
  const orient = watchOrientation(host, () => onOrient(), () => mode === "rotate" || mode === "back");
  const landscape = () => orient.landscape();
  const phoneSide = () => PHONE_LANDSCAPE.matches && landscape();

  const kiosk = () => {
    const want = !closed && landscape() && mode !== "back";
    if (want === (kioskWas !== null)) return;
    if (want) kioskWas = !!(opts.hass && opts.hass.kioskMode);
    window.dispatchEvent(new CustomEvent("hass-kiosk-mode", { detail: { enable: want ? true : kioskWas } }));
    if (!want) kioskWas = null;
  };
  const onOrient = () => {
    kiosk();
    if (mode === "rotate" && landscape()) advance();               // #436 A4: as soon as it is sideways (no wait for the drawing)
    else if (mode === "back" && !phoneSide()) out();
    else render();
  };
  LANDSCAPE.addEventListener("change", onOrient);
  PHONE_LANDSCAPE.addEventListener("change", onOrient);

  /** Addendum 2: away from the game to the panel; on a phone held sideways only after "Otoč telefon na výšku" (then = what the panel does). */
  function back(then) {
    if (closed) return;
    if (!PHONE_LANDSCAPE.matches) { close(); then && then(); return; }
    stopRun();
    backTo = then;
    mode = "back";
    rotateReady = false;
    clearTimeout(rotateTimer);
    rotateTimer = setTimeout(() => { rotateReady = true; if (!phoneSide()) out(); else render(); }, ROTATE_MS);
    render();
  }
  function out() {
    const then = backTo;
    backTo = null;
    close();
    then && then();
  }

  function startRotate() {
    mode = "rotate";
    rotateReady = false;
    clearTimeout(rotateTimer);
    rotateTimer = setTimeout(() => { rotateReady = true; if (landscape()) advance(); else render(); }, ROTATE_MS);
    render();
  }

  async function advance() {
    clearTimeout(rotateTimer);
    if (mode !== "rotate") return;
    mode = "lobby";
    render();
    await join();
  }

  let joining = false, autoJoined = "";
  async function join() {
    if (joining) return;
    joining = true;
    ctx.error = "";
    try {
      const r = await api.call("watch_join", { level });
      ctx.mypid = r.pid;
      autoJoined = "";
      for (const [id, look] of Object.entries(r.looks || {})) if (kidsOf[id] && id !== kidId) Object.assign(kidsOf[id], look);   // the other child's hero
      ctx.clock.sync(9, 40).then(() => render());
    } catch (e) {
      ctx.error = e.code === "busy" ? "Na hradbách se právě hraje jiná hra. Zkus to za chvíli." : (e.message || String(e));
    }
    joining = false;
    render();
  }

  async function ready() {
    ctx.error = "";
    try {
      await ctx.clock.sync(9, 40);
      await api.call("watch_ready");
    } catch (e) {
      ctx.error = e.message || String(e);
    }
    render();
  }

  function onEvent(ev) {
    ctx.me = ev.me;
    if (ev.kind === "session") {
      if (ctx.session && ev.session && ctx.session.id === ev.session.id) Object.assign(ctx.session, ev.session);
      else ctx.session = ev.session;
      render();
    } else if (ev.kind === "state" && ctx.session && ctx.session.id === ev.id) {
      ctx.session.state = ev.state;
      ctx.session.phase = ev.phase;
      if (run && run.onState) run.onState();
      if (ev.phase === "finished") render();
    }
  }

  function resultView(s, o = {}) {
    const st = s.state || {};
    if (o.out) {
      // addendum 1 (as Obrana brány): my hero ran out of lives - my game ended, the other child plays on; the same texts as a lost game,
      // "Znovu na hradby" only when the watch is over (the result then follows by itself)
      const other = s.players.filter((p) => p.pid !== ctx.mypid).map((p) => p.name).join(" a ");
      return [h("div", { class: "res-t", "data-id": "result", "data-status": "out" }, "Skřeti přelezli hradbu"),
        h("div", {}, "Nevadí, nic jste neztratili. Zkuste to znovu!"),
        other ? h("div", { "data-id": "watch-other" }, `${other} hlídá dál.`) : null,
        h("div", { class: "sg-row" },
          h("button", { class: "btn ghost", "data-act": "watch-done", onclick: () => back(opts.onClose) }, "Zpět"))];
    }
    const won = st.status === "won";
    // #436 B5: the gate broken by the goblins' stamps has its own title (lost because every hero is out: as before)
    const title = won ? "Hradba ubráněna!" : st.broken != null ? "Skřeti vylomili bránu!" : "Skřeti přelezli hradbu";
    return [h("div", { class: "res-t", "data-id": "result", "data-status": st.status || "", "data-broken": String(st.broken != null) }, title),
      won ? null : h("div", {}, "Nevadí, nic jste neztratili. Zkuste to znovu!"),
      h("div", { class: "sg-row" },
        h("button", { class: "btn", "data-act": "watch-again", onclick: () => { stopRun(); mode = "lobby"; ctx.session = null; render(); join(); } }, "Znovu na hradby"),
        h("button", { class: "btn ghost", "data-act": "watch-done", onclick: () => back(opts.onClose) }, "Zpět"))];
  }

  function stopRun() {
    if (run) run.destroy();
    run = null;
    host.removeAttribute("playing");
  }

  function render() {
    if (closed) return;
    kiosk();
    exitBtn.hidden = mode === "back";
    if (mode === "back") {
      body.replaceChildren(h("div", { class: "sg-screen", "data-id": "rotate-back" },
        h("div", { class: "sg-phone back" }), h("h2", {}, "Otoč telefon na výšku"),
        rotateReady ? h("button", { class: "btn ghost sg-skip", "data-act": "rotate-skip", onclick: () => out() }, "Pokračovat") : null));
      return;
    }
    const s = ctx.session;
    // addendum 8: the wall picture and the sprites start loading as soon as the config is known (the turning phone, the lobby), so the
    // game opens on the real picture (a cache shared with the game; once per page)
    if (s && s.config && s.game === "wall_watch") preloadWall(ctx, s.config);
    if ((mode === "lobby" || mode === "game") && s && (s.phase === "running" || s.phase === "finished") && s.players.some((p) => p.pid === ctx.mypid)) {
      mode = "game";
      if (!run || run.sid !== s.id) {
        stopRun();
        host.setAttribute("playing", "");
        run = { sid: s.id, ...mountWallWatch(ctx, body) };
        ctx.run = run;
      }
      return;
    }
    if (mode === "game") mode = "lobby";
    stopRun();
    const key = s ? `${s.id}.${s.phase}` : "none";
    if (mode === "lobby" && ctx.mypid && !joining && autoJoined !== key && !(s && s.phase === "lobby" && s.players.some((p) => p.pid === ctx.mypid))) {
      autoJoined = key;                       // the connection came back (the server drops a lost connection from the lobby): in again, once
      join();
    }
    if (mode === "rotate") {
      body.replaceChildren(h("div", { class: "sg-screen", "data-id": "rotate" },
        h("div", { class: "sg-phone" }), h("h2", {}, "Otoč telefon na šířku"),
        rotateReady ? h("button", { class: "btn ghost sg-skip", "data-act": "rotate-skip", onclick: () => advance() }, "Pokračovat") : null));
      return;
    }
    body.replaceChildren(lobbyView(s));
  }

  function lobbyView(s) {
    const players = s && s.phase === "lobby" ? s.players : [];
    const readyIds = new Set(s ? s.ready || [] : []);
    const name = (id) => (kidsOf[id] && kidsOf[id].name) || id;
    const mine = players.find((p) => p.pid === ctx.mypid);
    const iReady = readyIds.has(ctx.mypid);
    const others = players.filter((p) => p.pid !== ctx.mypid && !readyIds.has(p.pid)).map((p) => p.pid);
    const waitFor = view.catalog.kids.map((k) => k.id).filter((id) => id !== ctx.mypid && !players.some((p) => p.pid === id));
    let text;
    if (!ctx.mypid || !mine) text = ctx.error ? "" : "Připojuji…";
    else if (iReady) text = others.length ? `Start zmáčknutý. Čekáme, až ${others.map(name).join(" a ")} zmáčkne Start…` : "Začínáme!";
    else if (players.length > 1) text = "Hlídka je na hradbách. Zmáčkni Start, až budeš chtít začít.";
    else text = `Můžeš hlídat sám, nebo počkej, až se přidá ${waitFor.map(name).join(" nebo ") || "někdo další"}.`;
    return h("div", { class: "sg-screen", "data-id": "watch-lobby" },
      h("h2", {}, "Hlídka na hradbách"),
      text ? h("p", { "data-id": "watch-wait" }, text) : null,
      players.length ? h("div", { class: "sg-kids" }, players.map((p) => h("div", { class: `sg-kid in${readyIds.has(p.pid) ? " ready" : ""}`, "data-kid": p.pid },
        name(p.pid), h("span", { class: "st" }, readyIds.has(p.pid) ? "připraven" : "připojen")))) : null,
      mine && !iReady ? h("div", { class: "sg-row" },
        h("button", { class: "btn sg-start", "data-act": "watch-start", onclick: () => ready() }, "Start")) : null,
      ctx.error ? h("div", { class: "sg-err", "data-id": "error" }, ctx.error) : null,
      h("button", { class: "btn ghost", "data-act": "watch-leave", onclick: () => leave() }, icon("mdi:arrow-left", 20), "Zpět"));
  }

  function askLeave() {
    if (closed || shadow.querySelector(".sg-ask")) return;
    const s = ctx.session;
    if (mode !== "game" || !s || s.phase !== "running") return leave();          // nothing runs: out without a question
    const ask = h("div", { class: "sg-ask", "data-id": "watch-exit-ask" },
      h("div", { class: "box" }, h("h3", {}, "Opravdu odejít z hlídky?"),
        h("div", { class: "row" },
          h("button", { class: "btn ghost", "data-act": "watch-exit-no", onclick: () => ask.remove() }, "Zpět"),
          h("button", { class: "btn", "data-act": "watch-exit-yes", onclick: () => { ask.remove(); leave(); } }, "Ano"))));
    shadow.append(ask);
  }

  async function leave() {
    const s = ctx.session;
    try { if (ctx.mypid && s && (s.phase === "lobby" || s.phase === "running")) await api.call("watch_leave"); } catch (e) { /* nothing to leave */ }
    back(opts.onLeft || opts.onClose);
  }

  function close() {
    if (closed) return;
    stopRun();
    closed = true;
    kiosk();
    clearTimeout(rotateTimer);
    LANDSCAPE.removeEventListener("change", onOrient);
    PHONE_LANDSCAPE.removeEventListener("change", onOrient);
    orient.stop();
    document.removeEventListener("visibilitychange", onVisible);
    if (unsub) Promise.resolve(unsub).then((u) => u && u());
    host.remove();
    if (window.__hqWatch === ctx) window.__hqWatch = null;
  }

  const onVisible = () => {
    if (document.visibilityState !== "visible" || closed) return;
    api.call("watch_state").then((r) => { if (r && r.session !== undefined) onEvent({ kind: "session", me: r.me, session: r.session }); }).catch(() => {});
  };
  document.addEventListener("visibilitychange", onVisible);
  unsub = api.subscribeTo("watch_subscribe", onEvent).catch((e) => { ctx.error = e.message || String(e); render(); });
  startRotate();
  return { close, ctx };
}
