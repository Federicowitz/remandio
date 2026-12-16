import { textKey } from "./schema.js?v=21";

export async function findPreview(title, category, signal, skipUrl) {
  const film = textKey(category) === "film";
  const series = ["serietv", "serietelevisiva", "tvseries"].includes(textKey(category));
  if (series) title = title.replace(/\s*\((serie televisiva|serie tv|tv series)\)$/i, "");
  let key = textKey(title);
  if (!key) return;
  for (const language of film ? ["en", "it"] : ["it", "en"]) {
    const qualifier = series ? (language === "it" ? "serie televisiva" : "TV series") : category;
    const params = new URLSearchParams({
      action: "query", generator: "search", gsrsearch: title + " " + qualifier,
      gsrlimit: "5", prop: "pageimages|langlinks", lllang: "en", piprop: "thumbnail", pilicense: "any",
      pithumbsize: "500", format: "json", formatversion: "2", origin: "*"
    });
    const response = await fetch("https://" + language + ".wikipedia.org/w/api.php?" + params, {
      signal, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store"
    });
    if (!response.ok) continue;
    const pages = (await response.json()).query?.pages ?? [];
    const match = pages.sort((a, b) => a.index - b.index).find(page => {
      const suffix = page.title.match(/\s+\(([^()]*)\)$/);
      if (suffix && film && !/\bfilm\b/i.test(suffix[1])) return false;
      if (suffix && series && !/serie televisiva|serie tv|tv series/i.test(suffix[1])) return false;
      const name = suffix ? page.title.slice(0, suffix.index) : page.title;
      return textKey(name) === key;
    });
    const url = match?.thumbnail?.source;
    if (url !== skipUrl && /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(url)) {
      return { url, title: match.title, language };
    }
    if (series && language === "it" && match?.langlinks?.[0]?.title) {
      title = match.langlinks[0].title.replace(/\s*\(.*\)$/, "");
      key = textKey(title);
    }
  }
}

// Keep thumbnails separate from both the app shell and the user's archive.
async function loadPreview(title, category, signal) {
  const cache = await globalThis.caches?.open("remandio-previews-v1").catch(() => null);
  const key = new URL("./preview", location.href);
  key.search = new URLSearchParams({ title: textKey(title), category: textKey(category) });
  const cached = await cache?.match(key).catch(() => null);
  if (cached && (!navigator.onLine || Date.now() - Number(cached.headers.get("saved")) < 7 * 86400000)) {
    return { ...JSON.parse(decodeURIComponent(cached.headers.get("preview"))), blob: await cached.blob() };
  }
  if (!navigator.onLine || signal.aborted) return;
  let previous;
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await findPreview(title, category, signal, previous);
    if (!result) return;
    previous = result.url;
    const response = await fetch(result.url, { credentials: "omit", referrerPolicy: "no-referrer", signal }).catch(() => null);
    if (signal.aborted) return;
    if (!response?.ok || !response.headers.get("content-type")?.startsWith("image/")) continue;
    const blob = await response.blob();
    if (cache && blob.size < 1024 * 1024) {
      const headers = { saved: String(Date.now()), preview: encodeURIComponent(JSON.stringify(result)) };
      cache.put(key, new Response(blob, { headers })).then(async () => {
        const keys = await cache.keys();
        for (const old of keys.slice(0, -60)) await cache.delete(old);
      }).catch(() => {});
    }
    return { ...result, blob };
  }
}

export function attachPreview(details, title, category) {
  let request;
  let loaded = false;
  return open => {
    request?.abort();
    if (!open || loaded) return;
    request = new AbortController();
    const { signal } = request;
    loadPreview(title, category, signal).then(result => {
      if (!result || signal.aborted || !details.isConnected) return;
      const image = new Image();
      image.referrerPolicy = "no-referrer";
      image.alt = result.title;
      const src = URL.createObjectURL(result.blob);
      image.onerror = () => URL.revokeObjectURL(src);
      image.onload = () => {
        URL.revokeObjectURL(src);
        if (signal.aborted || !details.isConnected) return;
        loaded = true;
        const link = document.createElement("a");
        link.href = result.url;
        link.className = "card-preview";
        link.title = "Ingrandisci · Wikipedia " + result.language.toUpperCase();
        link.append(image);
        link.onclick = event => {
          event.preventDefault();
          const dialog = document.createElement("dialog");
          dialog.className = "modal-dialog preview-dialog";
          dialog.setAttribute("aria-label", result.title);
          const close = document.createElement("button");
          close.className = "ghost-button compact";
          close.textContent = "Chiudi";
          const caption = document.createElement("small");
          caption.textContent = result.title + " · Wikipedia " + result.language.toUpperCase();
          const enlarged = new Image();
          enlarged.alt = image.alt;
          enlarged.src = URL.createObjectURL(result.blob);
          dialog.append(enlarged, caption, close);
          dialog.onclick = () => dialog.close();
          dialog.onclose = () => {
            URL.revokeObjectURL(enlarged.src);
            dialog.remove();
          };
          document.body.append(dialog);
          dialog.showModal();
        };
        const info = details.querySelector(".card-info");
        info.prepend(link);
        requestAnimationFrame(() => requestAnimationFrame(() => info.classList.add("has-preview")));
      };
      image.src = src;
    }).catch(() => {
      // The card remains usable offline or when the search is cancelled.
    });
  };
}
