/* #436 A4 (owner 2026-12-22, iPhone): the turning screen before a landscape game sometimes did not go on after the phone was turned (the
 * screenshot: landscape, but the game layer still as wide as the portrait screen and taller than the visible area, "Pokračovat" below it).
 * The cause was not reproduced; a safeguard for every game that turns the phone (Hlídka, K bráně): the orientation from more than one
 * signal, re-checked repeatedly while a turning screen is shown (a missed `change` event of matchMedia does not matter), and the layer
 * pinned to the real visible viewport. Pure parts tested in node. */

/** Landscape now? Any of: the media query, the visible viewport wider than high, and on a phone (window.orientation exists: iOS, Android)
 * its own orientation (window.orientation +-90, screen.orientation.type). A desktop browser uses only the first two. */
export function landscapeNow(win = typeof window !== "undefined" ? window : null) {
  if (!win) return false;
  const sig = [];
  try { sig.push(!!win.matchMedia("(orientation: landscape)").matches); } catch (e) { /* no media queries */ }
  const vv = win.visualViewport, w = vv ? vv.width : win.innerWidth, h = vv ? vv.height : win.innerHeight;
  if (w > 0 && h > 0) sig.push(w > h);
  if (typeof win.orientation === "number") {                       // a phone: its own sensor, independent of the web view's size
    sig.push(Math.abs(win.orientation) === 90);
    const t = win.screen && win.screen.orientation && win.screen.orientation.type;
    if (typeof t === "string") sig.push(t.startsWith("landscape"));
  }
  return sig.some(Boolean);
}

/** The box of the visible viewport (css px): {left, top, width, height}. */
export function viewportBox(win = window) {
  const vv = win.visualViewport;
  if (vv && vv.width > 0 && vv.height > 0) return { left: vv.offsetLeft || 0, top: vv.offsetTop || 0, width: vv.width, height: vv.height };
  return { left: 0, top: 0, width: win.innerWidth, height: win.innerHeight };
}

/** Watches the orientation while `active()` is true: every change of any signal (events and a poll every pollMs) calls onChange(landscape);
 * the host is pinned to the visible viewport on every check. Returns {stop(), check()}. */
export function watchOrientation(host, onChange, active = () => true, pollMs = 400, win = window) {
  let last = landscapeNow(win), stopped = false;
  const pin = () => {
    if (!host) return;
    const b = viewportBox(win);
    Object.assign(host.style, { position: "fixed", left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px`, right: "auto", bottom: "auto" });
  };
  const check = () => {
    if (stopped) return;
    pin();
    const now = landscapeNow(win);
    if (now !== last) { last = now; onChange(now); }
  };
  const evs = [["resize", win], ["orientationchange", win]];
  if (win.visualViewport) evs.push(["resize", win.visualViewport], ["scroll", win.visualViewport]);
  for (const [e, t] of evs) t.addEventListener(e, check);
  const so = win.screen && win.screen.orientation;
  if (so && so.addEventListener) so.addEventListener("change", check);
  const id = setInterval(() => { if (active()) check(); else pin(); }, pollMs);
  pin();
  return {
    check,
    landscape: () => landscapeNow(win),
    stop() {
      stopped = true;
      clearInterval(id);
      for (const [e, t] of evs) t.removeEventListener(e, check);
      if (so && so.removeEventListener) so.removeEventListener("change", check);
    },
  };
}

/** CSS of the turning screens: "Pokračovat" near the top (always in view, also when the layer is taller than the screen) and a smaller
 * phone on a low screen. */
export const TURN_SKIP_CSS = `
.sg-screen[data-id="rotate"], .sg-screen[data-id="rotate-back"] { overflow: hidden; }
.sg-screen .sg-skip { position: absolute; left: 50%; top: calc(12px + env(safe-area-inset-top, 0px)); transform: translateX(-50%); z-index: 2; min-height: 48px; min-width: 150px; font-size: 18px; }
@media (max-height: 430px) { .sg-screen[data-id="rotate"] .sg-phone, .sg-screen[data-id="rotate-back"] .sg-phone { width: 46px; height: 80px; border-width: 4px; } }
`;
