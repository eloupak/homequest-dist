/* Czech UI texts. */

export const SLOT_NAMES = {
  outfit: "Výbava",
  hair: "Účes",
  ears: "Uši",
  head: "Hlava",
  torso: "Tělo",
  legs: "Nohy",
  feet: "Boty",
  hands: "Ruce",
  back: "Záda",
  neck: "Krk",
  belt: "Opasek",
  weapon: "Zbraň",
  offhand: "Do druhé ruky",
  hair_dye: "Obarvení vlasů",
};

export const SLOT_ICONS = {
  outfit: "mdi:tshirt-crew",
  hair: "mdi:face-woman-shimmer",
  ears: "mdi:ear-hearing",
  head: "mdi:hat-fedora",
  torso: "mdi:tshirt-crew",
  legs: "mdi:human-male",
  feet: "mdi:shoe-formal",
  hands: "mdi:hand-back-right",
  back: "mdi:bag-personal",
  neck: "mdi:necklace",
  belt: "mdi:ribbon",
  weapon: "mdi:sword",
  offhand: "mdi:shield",
  hair_dye: "mdi:palette",
};

/** Shop sections (whole-outfit sets): outfits by style, then weapons, offhand items, accessories. */
export const OUTFIT_STYLE_NAMES = { cloth: "Plátěné oblečení", light: "Lehká zbroj", heavy: "Těžká zbroj", robe: "Róba", hunter: "Lovecká výstroj" };
export const SHOP_SECTIONS = [
  { id: "outfit", name: "Výbava", slots: ["outfit"] },
  { id: "weapon", name: "Zbraně", slots: ["weapon"] },
  { id: "offhand", name: "Do druhé ruky", slots: ["offhand"] },
  { id: "hair", name: "Účesy", slots: ["hair"] },
  { id: "dye", name: "Obarvit vlasy", slots: ["hair_dye"] },
  { id: "extra", name: "Doplňky", slots: ["head", "neck", "back", "belt", "hands"] },
];

export const RARITY = {
  common: "Obyčejná",
  rare: "Vzácná",
  epic: "Epická",
  legendary: "Legendární",
};

export const BODY_NAMES = { male: "Chlapec", female: "Dívka" };

const ERRORS = {
  insufficient_coins: "Nemáš dost zlaťáků.",
  already_owned: "Tohle už máš.",
  class_restricted: "Tohle je pro jinou třídu hrdiny.",
  body_restricted: "Tenhle účes je pro někoho jiného.",
  invalid_state: "To teď nejde.",
  forbidden: "Tohle smí jen rodič.",
  not_found: "Tohle jsem nenašel.",
  invalid_params: "Něco je špatně vyplněné.",
};

export function errText(err) {
  if (!err) return "Něco se nepovedlo.";
  return ERRORS[err.code] || err.message || "Něco se nepovedlo.";
}

/** Czech plural of "úkol": 1 úkol, 2-4 úkoly, 0 and 5+ úkolů. */
export function tasksWord(n) {
  const a = Math.abs(n);
  if (a === 1) return "úkol";
  if (a >= 2 && a <= 4) return "úkoly";
  return "úkolů";
}

/** Czech plural of "zlaťák": 1 zlaťák, 2-4 zlaťáky, 0 and 5+ zlaťáků. */
export function coinsWord(n) {
  const a = Math.abs(n);
  if (a === 1) return "zlaťák";
  if (a >= 2 && a <= 4) return "zlaťáky";
  return "zlaťáků";
}

export function when(ts) {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  const p = (x) => String(x).padStart(2, "0");
  return `${d.getDate()}. ${d.getMonth() + 1}. ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** The Defender's amulet by the colour of its stone (#118). */
export const AMULET_NAMES = { blue: "Amulet obránce (modrý)", red: "Amulet obránce (červený)", green: "Amulet obránce (zelený)", purple: "Amulet obránce (fialový)" };
export const COLOR_NAMES = { blue: "Modrý", red: "Červený", green: "Zelený", purple: "Fialový" };

export function historyText(e, cat) {
  const task = cat.tasks.find((t) => t.id === e.task) || (e.name ? { name: e.name } : null);   // a one-off task is not in the catalog: the history keeps its name
  const item = cat.items.find((i) => i.id === e.item);
  const sign = e.coins > 0 ? `+${e.coins}` : `${e.coins}`;
  switch (e.type) {
    case "approved": return `${e.auto ? "Splněno" : "Schváleno"}: ${task ? task.name : e.task} (${sign})`;
    case "approval_setting": return e.value ? "Schvalování úkolů zapnuto" : "Schvalování úkolů vypnuto";
    case "rejected": return `Zamítnuto: ${task ? task.name : e.task}`;
    case "expired": return `Nesplněno včas: ${task ? task.name : e.task}`;
    case "bought": return `Koupeno: ${item ? item.name : e.item} (${sign})${e.refunded ? " · Vráceno" : ""}`;
    case "refunded": return `Vráceno: ${item ? item.name : e.item} (${sign})`;
    case "adjusted": return `Úprava zlaťáků${e.note ? ": " + e.note : ""} (${sign})`;
    case "gift": return e.item ? `${e.note || "Dar"}: ${AMULET_NAMES[e.color] || "amulet"}` : `${e.note || "Dar"} (${sign})`;
    case "onboarded": return "Hrdina vytvořen";
    case "hero_reset": return "Hrdina smazán";
    case "migrated": return `Úprava dat${e.note ? ": " + e.note : ""}`;
    default: return e.type;
  }
}

/** #153: texts of the Quest tab (the signpost) and of the Kronika tab; one place, ready for the translations of #161. */
export const QUEST_TEXTS = {
  tab_quest: "Quest",
  tab_chronicle: "Kronika",
  sign_gate: "K bráně",
  sign_hunt: "Na lov",
  signpost_empty: "Cesty se otevřou, až tvrz poroste.",
  signpost_label: "Rozcestník",
  mud_note: "Tuhle cestu ještě neznáme.",                                                         // #153 add. 1: a tap on a sign covered in mud
  mud_left: ({ left }) => `Ještě ${left} ${tasksWord(left)}.`,                                     // ... when the place opens with the fortress (N from the data)
  locked_gate_wait: "K bráně vyrazíš, až kastelán zatroubí na poplach.",                           // the gate is clean (100), the battle not open yet
  locked_hunt: "Lovec {lovec} čeká, až budeš mít luk. Koupíš ho v obchodě.",                       // {lovec} = the story variable (view.hunt.hunter)
  sign_walls: "Na hradby",                                                                          // #350: the watch on the walls (stage 4)
  chronicle_title: "Kronika",
  chronicle_level: (n) => `Tvrz · úroveň ${n}`,
  chronicle_empty: "Zatím tu nic není.",
  play: "Přehrát",
  replay_close: "Ukončit",
  stage_default: (n) => `Přestavba tvrze ${n}`,
  intro_default: "Začátek příběhu",
};

/** #273: texts of the hunt (Lov) menu and result; one place, ready for the translations of #161. */
export const HUNT_TEXTS = {
  hidden: "Zvěř se tu schovala. Zkus to zatím na jiném lovišti.",                                  // round 2/3 before a round on every other ground
  no_ham: "dnes už bez šunky",                                                                    // the ground has all its rounds today
  ticks: (n, max) => `Šunky dnes ${n}/${max}`,
  res_no_ham: "Tohle kolo bylo bez šunky (dnes už třikrát). Celkem ",
  help: "Vypočítej, kde je zvíře, jak daleko máš střílet a odkud fouká vítr. Když to zvládneš, zastihneš kořist nekrytou. Natáhni luk, počkej, zamiř a vystřel, než uteče! Lovit můžeš kolikrát chceš. Z každého loviště dostaneš šunku až třikrát za den, ale mezitím musíš navštívit ostatní loviště.",
};

/** #344: Rodič -> Nastavení -> Počasí ve hře (the fortress follows the weather outside). */
export const WEATHER_TEXTS = {
  title: "Počasí ve hře",
  intro: "Tvrz se mění podle počasí venku: v mrazu nebo když sněží je zasněžená, padá sníh nebo déšť, v mlze je šedivo.",
  enabled: "Počasí ve hře",
  entity: "Odkud brát počasí",
  auto: "Automaticky",
  none: "Home Assistant nemá žádnou entitu počasí, hra je bez počasí.",
  now: "Teď ve hře",
  reading: (state, temp) => `Venku: ${WEATHER_STATES[state] || state}${temp != null ? `, ${temp} °C` : ""}`,
  test: "Vyzkoušet",
  test_hint: "Na hodinu ukáže vybrané počasí všem dětem, pak se samo vrátí ke skutečnému.",
  test_until: (hhmm) => `Zkušební počasí do ${hhmm}`,
  saved: "Uloženo.",
  ground: "Sníh kolem tvrze",
  ground_hint: "Zasněženo nebo Bez sněhu platí, dokud to nezměníš. Mění jen obrázek tvrze, padající sníh a déšť dál podle počasí.",
};
/** Addendum 1 (#344): the persistent snowy picture, independent of the weather outside. */
export const WEATHER_GROUNDS = { auto: "Automaticky", snow: "Zasněženo", none: "Bez sněhu" };
export const WEATHER_KINDS = { real: "Skutečné", clear: "Jasno", snowy: "Sněží", rainy: "Prší", fog: "Mlha" };
export const WEATHER_NOW = { snow: "padá sníh", rain: "prší", fog: "mlha" };
export const WEATHER_STATES = {
  "clear-night": "jasná noc", cloudy: "zataženo", exceptional: "výjimečné počasí", fog: "mlha", hail: "kroupy", lightning: "bouřka",
  "lightning-rainy": "bouřka s deštěm", partlycloudy: "polojasno", pouring: "liják", rainy: "déšť", snowy: "sněžení", "snowy-rainy": "déšť se sněhem",
  sunny: "slunečno", windy: "větrno", "windy-variant": "větrno a oblačno", unavailable: "nedostupné", unknown: "neznámé",
};
