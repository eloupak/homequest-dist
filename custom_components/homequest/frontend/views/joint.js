/* Joint actions (#240): a game the children play together that a parent starts when every child is at its own phone (server: joint.py,
 * view.joint). The child sees "we are waiting" with who of the others is at the phone; the parent a card in Rodič → Přehled with a short
 * checklist, the children's state and the start button. The siege is the first action; a next cooperative minigame adds its texts to
 * JOINT_TEXTS (by `kind`) and its start command on the server, the cards stay the same. */

import { h, icon } from "../lib/dom.js";

export const JOINT_TEXTS = {
  siege: {
    kid_title: "Skřeti se blíží!",
    kid_text: "Počkejte na parťáka a na rodiče. Až zatroubí na poplach, jdeme bránit tvrz. Zatím se můžete vyzbrojit.",
    kid_here: (name) => `${name} je u telefonu ✓`,
    kid_missing: (name) => `${name} ještě není u telefonu.`,
    parent_title: "Obrana tvrze čeká",
    parent_text: "Skřeti se blíží k tvrzi. Děti spolu brání bránu, každé na svém telefonu.",
    checklist: ["Každé dítě má svůj telefon", "Zapnutý zvuk", "Aspoň 5 minut času"],
    start: "Zatroubit na poplach",
    start_icon: "mdi:bullhorn",
    present: "u telefonu",
    absent: "není u telefonu",
    confirm_title: "Spustit jen pro část dětí?",
    confirm_text: (names, missing) => `Spustit jen pro ${names}? ${missing} se přidá později cedulí „K bráně“ v Questu.`,
    confirm_yes: "Spustit",
    started: "Poplach! Děti jdou bránit tvrz.",
    running: { lobby: "Děti se chystají v přípravě na obranu.", running: "Bitva běží.", none: "Útok běží. Děti jdou do přípravy na obranu." },
    away: "přidá se cedulí v Questu",
  },
  rebuild: {                                         // #350: the rebuilding of stage 4 waits for the parent (addendum 2: no presence on the parent's card)
    kid_title: "Tvrz je připravená na přestavbu!",
    kid_text: "Počkej na parťáka a na rodiče. Zatím můžeš plnit úkoly a nakupovat.",
    kid_here: (name) => `${name} je u telefonu ✓`,
    kid_missing: (name) => `${name} ještě není u telefonu.`,
    kid_icon: "mdi:hammer-wrench",
    parent_title: "Přestavba tvrze čeká",
    parent_text: "Spusťte, až budou děti u telefonu.",
    checklist: [],
    start: "Spustit přestavbu",
    start_icon: "mdi:hammer-wrench",
    started: "Přestavba začíná!",
    no_presence: true,
    running: { none: "" },
  },
};

const T = (a) => JOINT_TEXTS[a.kind] || JOINT_TEXTS.siege;
const names = (list) => list.map((k) => k.name).join(" a ");

/** The child's card on top of its tabs while the action waits for the parent: the text and who of the other children is at the phone. */
export function kidWaitingCard(action, kidId) {
  const t = T(action);
  const others = action.kids.filter((k) => k.id !== kidId);
  return h("div", { class: "card joint-wait", "data-id": "joint-wait", "data-action": action.id },
    h("h2", {}, icon(t.kid_icon || "mdi:bullhorn", 26), " ", t.kid_title),
    h("p", {}, t.kid_text),
    ...others.map((k) => h("p", { class: `joint-mate${k.present ? " here" : ""}`, "data-kid": k.id, "data-present": String(k.present) }, k.present ? t.kid_here(k.name) : t.kid_missing(k.name))));
}

/** The parent's card in Rodič → Přehled (pConfirm: the Rodič sheet). Waiting: checklist, the children and the button; running: the state. */
export function parentJointCard(ctx, action, pConfirm) {
  const t = T(action);
  const kids = action.kids.map((k) => h("div", { class: "p-row joint-kid", "data-kid": k.id, "data-present": String(k.present) },
    icon(k.present ? "mdi:cellphone-check" : "mdi:cellphone-off", 22),
    h("div", { class: "grow" }, h("div", { class: "p-title" }, k.name)),
    h("div", { class: `p-muted${k.present ? " joint-on" : ""}` }, action.state === "running" && k.away ? t.away : k.present ? t.present : t.absent)));
  if (t.no_presence) {                               // #350 add. 2: the parent has the children by him; one button, always on, for everybody
    const go = async () => { if (await ctx.act("joint_start", { action: action.id })) ctx.toast(t.started); };
    return h("div", { class: "p-section joint-card", "data-id": "joint", "data-action": action.id, "data-state": action.state },
      h("h3", {}, t.parent_title), h("div", { class: "p-card" }, h("p", {}, t.parent_text),
        h("button", { class: "p-btn primary block", "data-act": "joint-start", "data-action": action.id, onclick: go }, icon(t.start_icon, 22), t.start)));
  }
  const start = async () => {
    const here = action.kids.filter((k) => k.present);
    const missing = action.kids.filter((k) => !k.present);
    let only = null;
    if (missing.length && here.length) {
      if (!(await pConfirm(ctx, { title: t.confirm_title, text: t.confirm_text(names(here), names(missing)), yes: t.confirm_yes, no: "Zpět" }))) return;
      only = here.map((k) => k.id);
    } else if (!here.length) {
      if (!(await pConfirm(ctx, { title: t.confirm_title, text: t.confirm_text(names(action.kids), "Kdo zrovna nemá telefon"), yes: t.confirm_yes, no: "Zpět" }))) return;
    }
    if (await ctx.act("joint_start", only ? { action: action.id, kids: only } : { action: action.id })) ctx.toast(t.started);
  };
  const body = action.state === "waiting"
    ? [h("p", {}, t.parent_text),
       h("ul", { class: "joint-check" }, ...t.checklist.map((c) => h("li", {}, c))),
       ...kids,
       h("button", { class: "p-btn primary block", "data-act": "joint-start", "data-action": action.id, onclick: start }, icon(t.start_icon, 22), t.start)]
    : [h("p", { "data-id": "joint-state", "data-game": action.game || "none" }, t.running[action.game || "none"]), ...kids];
  return h("div", { class: "p-section joint-card", "data-id": "joint", "data-action": action.id, "data-state": action.state },
    h("h3", {}, t.parent_title), h("div", { class: "p-card" }, ...body));
}
