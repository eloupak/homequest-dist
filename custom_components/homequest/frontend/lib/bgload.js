/* #401: the fortress pictures (Kronika, the story scenes, the rebuilding) appear at once, whole. Before, the <img> got the first id of its chain
 * (with snow the stage's `_snow` picture, often missing) as its src right away: the child saw the CSS placeholder of the scene (sky and meadow),
 * the broken-image icon of the 404 and only then, after the onerror fallback, the picture. Now every chain is resolved off-screen (new Image()
 * + decode(), in order, the first that loads wins), the <img> gets only that src and is hidden until it has loaded. Results are kept for the
 * page's life (the same chain twice = the answer at once, no second request); the app preloads the current stage when the view arrives. */

const pics = new Map();      // url -> Promise<boolean> (loaded and decoded)
const kept = new Map();      // url -> the Image (keeps the decoded picture alive in the browser)
const chains = new Map();    // urls joined -> Promise<url | null>
const known = new Map();     // urls joined -> url | null, once resolved

/** Load (and decode) one picture once; true = it can be shown. */
export function loadPic(url) {
  if (pics.has(url)) return pics.get(url);
  const p = new Promise((res) => {
    const im = new Image();
    im.decoding = "async";
    im.onload = () => {
      kept.set(url, im);
      const d = typeof im.decode === "function" ? im.decode().catch(() => {}) : Promise.resolve();
      d.then(() => res(true));
    };
    im.onerror = () => res(false);
    im.src = url;
  });
  pics.set(url, p);
  return p;
}

/** The first url of the chain that loads (null = none). Cached per chain. */
export function resolveChain(urls) {
  const key = urls.join("|");
  if (chains.has(key)) return chains.get(key);
  const p = (async () => {
    for (const u of urls) if (await loadPic(u)) { known.set(key, u); return u; }
    known.set(key, null);
    return null;
  })();
  chains.set(key, p);
  return p;
}

/** The answer if the chain is resolved already: the url, null (none loads) or undefined (not known yet). */
export function knownChain(urls) {
  const key = urls.join("|");
  return known.has(key) ? known.get(key) : undefined;
}

/** An <img> for a chain of {id, url}: shown at once when resolved before, else hidden (data-loading) until the right picture has loaded; it never
 *  gets a url that fails, so no broken-image icon. None loads = the <img> is removed and onNone() runs. data-bg = the id shown. */
export function bgPicture(h, items, cls, onNone) {
  const urls = items.map((x) => x.url);
  const img = h("img", { class: cls, alt: "", draggable: "false" });
  const show = (url) => {
    if (!url) {
      img.remove();
      if (onNone) onNone();
      return;
    }
    img.dataset.bg = items[urls.indexOf(url)].id;
    img.src = url;
    if (img.complete && img.naturalWidth) delete img.dataset.loading;
  };
  const k = knownChain(urls);
  if (k) {
    show(k);
    return img;
  }
  img.dataset.loading = "1";
  img.onload = () => { delete img.dataset.loading; };
  if (k === null) queueMicrotask(() => show(null));
  else resolveChain(urls).then(show);
  return img;
}

/** Tests: forget everything. */
export function _resetBgCache() {
  pics.clear();
  kept.clear();
  chains.clear();
  known.clear();
}
