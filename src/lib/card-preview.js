import { textKey, titleSimilarity } from "./schema.js?v=22";

import { language as interfaceLanguage, t } from "./i18n.js?v=1";

const seriesTerms = { it: "serie televisiva", en: "TV series", fr: "série télévisée", de: "Fernsehserie", es: "serie de televisión", pt: "série de televisão" };
const filmTerms = { it: "Film", en: "Film", fr: "film", de: "Film", es: "película", pt: "filme" };

export function previewLanguages(kind, selected = interfaceLanguage) {
  return [...new Set(kind === "film" ? ["en", selected] : [selected, "en"])];
}

const trusted = url => /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(url);
const baseTitle = title => title.replace(/\s+\([^()]*\)$/, "");

function scorePage(page, title, kind, hints) {
  const name = baseTitle(page.title);
  const key = textKey(title);
  const candidate = textKey(name);
  const info = (page.title.slice(name.length) + " " + (page.description || "")).toLowerCase();
  if (/disambig|soundtrack|colonna sonora|video game|videogioco|novel|romanzo|album|actor|actress|attore|attrice/.test(info)
      || /^(list of |lista di |episodi di )/i.test(name)) return -1;
  const film = /\bfilms?\b|película|filme\b|spielfilm/.test(info);
  const series = /serie televisiva|serie tv|tv series|television series|série télévisée|fernsehserie|serie de televisión|série de televisão/.test(info);
  if (kind === "film" && series || kind === "series" && film && !series) return -1;
  const relevant = kind === "film" ? film : kind === "series" && series;
  const initials = name.toLowerCase().replace(/^the /, "").match(/\b[a-z0-9]/g)?.join("") || "";
  const rank = page.index || 1;
  let score = 0;
  if (candidate === key) score = 100;
  else if (key.length >= 3 && initials.startsWith(key)) score = 82;
  else if (key.length >= 4 && candidate.includes(key)) score = 68;
  else if (key.length >= 4 && key.length <= 160 && titleSimilarity(name, title) >= .76) score = 72;
  else if (relevant && rank <= 3) score = 32;
  else return -1;
  if (hints.year && info.includes(String(hints.year))) score += 45;
  if (textKey(hints.director) && textKey(info).includes(textKey(hints.director))) score += 40;
  if (/film series|serie di film/.test(info)) score -= 15;
  return score + (relevant ? 12 : 0) - 3 * rank;
}

export async function searchPreviews(title, category, signal, hints = {}, all = false) {
  const kind = textKey(category) === "film" ? "film" :
    ["serietv", "serietelevisiva", "tvseries"].includes(textKey(category)) ? "series" : "other";
  if (kind === "series") title = baseTitle(title);
  if (!textKey(title)) return [];
  const languages = previewLanguages(kind);
  const results = [];
  const queries = languages.map(language => ({ language, query: title }));
  // Both spellings refer to real films. Keep both in the selection.
  if (kind === "film" && textKey(title) === "maninblack") queries.splice(1, 0, { language: "en", query: "Men in Black" });
  for (const search of queries) {
    const { language, query } = search;
    if (signal?.aborted) break;
    const qualifier = kind === "series" ? seriesTerms[language] : kind === "film" ? filmTerms[language] : category;
    const params = new URLSearchParams({
      action: "query", generator: "search", gsrsearch: query + " " + qualifier,
      gsrlimit: "10", prop: "pageimages|langlinks|description", lllang: "en", piprop: "thumbnail", pilicense: "any",
      pithumbsize: "500", format: "json", formatversion: "2", origin: "*"
    });
    let pages;
    try {
      const response = await fetch("https://" + language + ".wikipedia.org/w/api.php?" + params, {
        signal, credentials: "omit", referrerPolicy: "no-referrer"
      });
      if (!response.ok) continue;
      pages = (await response.json()).query?.pages ?? [];
    } catch { continue; }
    for (const page of pages) {
      const score = scorePage(page, query, kind, hints);
      if (score < 0) continue;
      if (kind === "series" && language !== "en" && textKey(baseTitle(page.title)) === textKey(query)
          && page.langlinks?.[0]?.title) queries[1].query = baseTitle(page.langlinks[0].title);
      const url = page.thumbnail?.source;
      if (!trusted(url) || results.some(r => r.url.split("?")[0] === url.split("?")[0])) continue;
      results.push({ url, title: page.title, language, score });
    }
    if (!all && results.some(r => r.score >= 97) && !hints.year && !hints.director) break;
  }
  return results.sort((a, b) => b.score - a.score);
}

export async function findPreview(title, category, signal, skipUrl) {
  return (await searchPreviews(title, category, signal, {}, Boolean(skipUrl))).find(r => r.url !== skipUrl);
}

function preferenceKey(title, category, hints) {
  return "remandio-poster:" + JSON.stringify([textKey(category), textKey(title), String(hints.year || ""), textKey(hints.director)]);
}

function preference(key) {
  try {
    const choice = JSON.parse(localStorage.getItem(key));
    if (trusted(choice?.url)) return choice;
  } catch { /* Private browsing can block storage. */ }
}

async function loadPreview(title, category, signal, hints, selected) {
  const id = preferenceKey(title, category, hints);
  const preferred = selected === undefined ? preference(id) : selected;
  const cache = await globalThis.caches?.open("remandio-previews-v1").catch(() => null);
  const key = new URL("./preview", location.href);
  key.search = new URLSearchParams({ id, choice: preferred?.url || "auto-" + interfaceLanguage });
  const cached = await cache?.match(key).catch(() => null);
  if (cached && (!navigator.onLine || Date.now() - Number(cached.headers.get("saved")) < 7 * 86400000)) {
    return { ...JSON.parse(decodeURIComponent(cached.headers.get("preview"))), blob: await cached.blob() };
  }
  if (!navigator.onLine || signal.aborted) return;
  const candidates = preferred ? [preferred] : await searchPreviews(title, category, signal, hints);
  for (const result of candidates.slice(0, 4)) {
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
  if (!selected && !signal.aborted && candidates.length) {
    const more = await searchPreviews(title, category, signal, hints, true);
    for (const option of more.filter(r => !candidates.some(c => c.url === r.url)).slice(0, 3)) {
      const fallback = await loadPreview(title, category, signal, hints, option);
      if (fallback) return fallback;
    }
  }
}

function zoom(result) {
  const dialog = document.createElement("dialog");
  dialog.className = "modal-dialog preview-dialog";
  dialog.setAttribute("aria-label", result.title);
  const close = document.createElement("button");
  close.className = "ghost-button compact";
  close.textContent = t("Chiudi");
  const caption = document.createElement("small");
  caption.textContent = result.title + " · Wikipedia " + result.language.toUpperCase();
  const enlarged = new Image();
  enlarged.alt = result.title;
  enlarged.src = URL.createObjectURL(result.blob);
  dialog.append(enlarged, caption, close);
  dialog.onclick = () => dialog.close();
  dialog.onclose = () => {
    URL.revokeObjectURL(enlarged.src);
    dialog.remove();
  };
  document.body.append(dialog);
  dialog.showModal();
}

async function choosePoster(title, category, hints, current, show) {
  const dialog = document.createElement("dialog");
  dialog.className = "modal-dialog poster-picker";
  dialog.setAttribute("aria-label", t("Scegli locandina"));
  dialog.innerHTML = `
    <header><h2>${t("Scegli locandina")}</h2><button class="ghost-button compact">${t("Chiudi")}</button></header>
    <div role="status">${t("Cerco altre immagini…")}</div>
    <div class="poster-options"></div>
    <button class="ghost-button compact" data-auto>${t("Usa selezione automatica")}</button>`;
  const grid = dialog.querySelector(".poster-options");
  const status = dialog.querySelector('[role="status"]');
  const controller = new AbortController();
  const id = preferenceKey(title, category, hints);
  dialog.querySelector("header button").onclick = () => dialog.close();
  dialog.onclose = () => { controller.abort(); dialog.remove(); };
  document.body.append(dialog);
  dialog.showModal();

  async function select(option) {
    grid.inert = true;
    dialog.querySelector("[data-auto]").disabled = true;
    status.textContent = t("Caricamento…");
    try {
      const result = await loadPreview(title, category, controller.signal, hints, option);
      if (!dialog.open) return;
      if (!result) throw new Error();
      await show(result);
      if (option) localStorage.setItem(id, JSON.stringify(option));
      else localStorage.removeItem(id);
      dialog.close();
    } catch {
      status.textContent = t("Impossibile salvare la scelta. Riprova.");
      grid.inert = false;
      dialog.querySelector("[data-auto]").disabled = false;
    }
  }

  const auto = dialog.querySelector("[data-auto]");
  auto.hidden = !preference(id);
  auto.onclick = () => select(null);
  const options = await searchPreviews(title, category, controller.signal, hints, true);
  if (!dialog.open) return;
  status.textContent = t("Nessun’altra immagine disponibile.");
  for (const option of options) {
    const button = document.createElement("button");
    button.setAttribute("aria-pressed", String(current.url === option.url));
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.referrerPolicy = "no-referrer";
    image.alt = "";
    image.onload = () => {
      if (option.url !== current.url && !grid.inert) status.textContent = t("La scelta rimane su questo dispositivo.");
    };
    image.onerror = () => button.remove();
    image.src = option.url;
    button.append(image, option.title + " · " + option.language.toUpperCase());
    button.onclick = () => select(option);
    grid.append(button);
  }
}

function bindPosterActions(button, enlarge, choose) {
  let timer;
  let held = false;
  function cancel() { clearTimeout(timer); }
  button.onpointerdown = event => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.stopPropagation();
    held = false;
    const { clientX, clientY } = event;
    button.onpointermove = move => {
      if (Math.hypot(move.clientX - clientX, move.clientY - clientY) > 10) cancel();
    };
    timer = setTimeout(() => { held = true; choose(); }, 550);
  };
  button.onpointerup = button.onpointerleave = button.onpointercancel = cancel;
  button.oncontextmenu = event => {
    event.preventDefault();
    cancel();
    if (!held) choose();
    held = true;
  };
  button.onclick = event => {
    if (!held || event.detail === 0) enlarge();
    held = false;
  };
  button.onkeydown = event => {
    if (event.key === "F10" && event.shiftKey) {
      event.preventDefault();
      choose();
    }
  };
}

export function attachPreview(details, title, category, hints = {}) {
  let request;
  let current;
  const info = details.querySelector(".card-info");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "card-preview";
  button.title = t("Ingrandisci · Tieni premuto per cambiare locandina");
  button.setAttribute("aria-label", button.title);
  async function show(result, signal) {
    const image = new Image();
    image.alt = result.title;
    image.draggable = false;
    image.src = URL.createObjectURL(result.blob);
    try { await image.decode(); } finally { URL.revokeObjectURL(image.src); }
    if (signal?.aborted || !details.isConnected) return;
    current = result;
    button.replaceChildren(image);
    if (!button.isConnected) {
      info.prepend(button);
      requestAnimationFrame(() => requestAnimationFrame(() => info.classList.add("has-preview")));
    }
  }
  bindPosterActions(button, () => zoom(current), () => choosePoster(title, category, hints, current, show));
  return open => {
    request?.abort();
    if (!open || current) return;
    request = new AbortController();
    const { signal } = request;
    loadPreview(title, category, signal, hints)
      .then(result => result && show(result, signal))
      .catch(() => { /* Keep the card usable offline. */ });
  };
}
