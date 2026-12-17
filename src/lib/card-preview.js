import { textKey, titleSimilarity } from "./schema.js?v=23";

import { language as interfaceLanguage, t } from "./i18n.js?v=6";

const seriesTerms = { it: "serie televisiva", en: "TV series", fr: "série télévisée", de: "Fernsehserie", es: "serie de televisión", pt: "série de televisão" };
const filmTerms = { it: "Film", en: "Film", fr: "film", de: "Film", es: "película", pt: "filme" };

export function previewLanguages(kind, selected = interfaceLanguage) {
  const priority = kind === "film" ? ["en", selected] : [selected, "en"];
  return [...new Set(priority)];
}

const trusted = url => /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(url);
const baseTitle = title => title.replace(/\s+\([^()]*\)$/, "");
const noPoster = { hidden: true };

// Keep loose matches for the picker. Resolve the work before checking whether
// it has an image, so a missing thumbnail cannot promote another film.
function exactPages(pages, search, kind, hints) {
  const { query, translated, entity } = search;
  const key = textKey(query);
  const matches = pages.filter(page => {
    if (textKey(baseTitle(page.title)) !== key && textKey(page.title) !== key) return false;
    if (page.pageprops?.disambiguation !== undefined) return false;
    if (entity) return page.pageprops?.wikibase_item === entity;
    const info = (page.title.slice(baseTitle(page.title).length) + " " + (page.description || "")).toLowerCase();
    if (/disambig|film series|serie di film|franchise|soundtrack|colonna sonora|video game|videogioco|novel|romanzo/.test(info)) return false;
    if (kind === "film" && !/\bfilms?\b|película|filme\b|spielfilm/.test(info)) return false;
    if (kind === "series" && !/serie|série|series/.test(info) && !translated) return false;
    return true;
  });
  if (matches.length < 2) {
    const suffix = matches[0]?.title.match(/\((\d{4}) film\)$/);
    if (suffix && hints.year && Number(suffix[1]) !== Number(hints.year)) return [];
    return matches;
  }
  const identified = matches.filter(page => {
    const info = page.title + " " + (page.description || "");
    return (hints.year && info.includes(String(hints.year))) ||
      (textKey(hints.director) && textKey(info).includes(textKey(hints.director)));
  });
  return identified.length === 1 ? identified : null;
}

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

const searches = new Map();
const requests = [];
let pauseUntil = 0;

export function recentRequests() {
  while (requests.length && requests[0] <= Date.now() - 60000) requests.shift();
  return requests.length;
}

async function wikiSearch(url) {
  const cached = searches.get(url);
  if (cached && cached.until > Date.now()) return cached.promise;
  if (Date.now() < pauseUntil) return [];
  recentRequests();
  requests.push(Date.now());
  const promise = fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" })
    .then(async response => {
      if (response.status === 429) {
        const retry = response.headers.get("Retry-After");
        const until = Number(retry) > 0 ? Date.now() + Number(retry) * 1000 : Date.parse(retry);
        pauseUntil = until > Date.now() ? until : Date.now() + 60000;
      }
      if (!response.ok) throw new Error(String(response.status));
      const pages = (await response.json()).query?.pages ?? [];
      return pages.sort((a, b) => a.index - b.index);
    }).catch(() => {
      searches.delete(url);
      return [];
    });
  searches.set(url, { promise, until: Date.now() + 600000 });
  if (searches.size > 100) searches.delete(searches.keys().next().value);
  return promise;
}

async function* previewResults(title, category, signal, hints, all, selected = interfaceLanguage) {
  const kind = textKey(category) === "film" ? "film" :
    ["serietv", "serietelevisiva", "tvseries"].includes(textKey(category)) ? "series" : "other";
  if (kind === "series") title = title.replace(/\s*\((serie televisiva|serie tv|tv series)\)$/i, "");
  if (!textKey(title)) return [];
  const languages = previewLanguages(kind, selected);
  let index = 0;
  const seen = new Set();
  let entity;
  const queries = languages.map(language => ({ language, query: title }));
  for (const search of queries) {
    search.visited = true;
    search.entity = entity;
    const { language, query } = search;
    if (signal?.aborted) break;
    const qualifier = kind === "series" ? seriesTerms[language] : kind === "film" ? filmTerms[language] : category;
    const params = new URLSearchParams({
      action: "query", generator: "search", gsrsearch: query + " " + qualifier,
      gsrlimit: "10", prop: "pageimages|langlinks|description|pageprops", ppprop: "disambiguation|wikibase_item", lllang: language === "en" ? selected : "en", piprop: "thumbnail", pilicense: "any",
      pithumbsize: "500", format: "json", formatversion: "2", origin: "*"
    });
    const url = "https://" + language + ".wikipedia.org/w/api.php?" + params;
    const pages = await wikiSearch(url);
    if (signal?.aborted || Date.now() < pauseUntil) return;
    const exact = exactPages(pages, search, kind, hints);
    if (!all && !exact) return;
    const match = exact?.[0];
    if (match) {
      entity ??= match.pageprops?.wikibase_item;
      for (const link of match.langlinks ?? []) {
        const locale = link.lang ?? "en";
        if (!link.title || !languages.includes(locale)) continue;
        const translated = baseTitle(link.title);
        const next = queries.find(q => q.language === locale && !q.visited);
        if (next) {
          next.query = translated;
          next.translated = true;
        }
      }
    }
    for (const page of all ? pages : exact) {
      const score = scorePage(page, query, kind, hints);
      if (score < 0 && page !== match) continue;
      const url = page.thumbnail?.source;
      if (!trusted(url) || seen.has(url.split("?")[0])) continue;
      seen.add(url.split("?")[0]);
      yield { url, title: page.title, language, score, index: ++index, locale: selected };
    }
  }
}

export async function searchPreviews(title, category, signal, hints = {}, all = false) {
  const results = [];
  for await (const option of previewResults(title, category, signal, hints, all)) {
    results.push(option);
    if (!all) break;
  }
  return results.sort((a, b) => b.score - a.score);
}

export async function findPreview(title, category, signal, skipUrl) {
  for await (const option of previewResults(title, category, signal, {}, false)) {
    if (option.url !== skipUrl) return option;
  }
}

function preferenceKey(title, category, hints) {
  return "remandio-poster:" + JSON.stringify([textKey(category), textKey(title), String(hints.year || ""), textKey(hints.director)]);
}

function preference(key) {
  try {
    const choice = JSON.parse(localStorage.getItem(key));
    if (choice?.hidden === true) return noPoster;
    if (trusted(choice?.url)) return choice;
    if (choice?.index && Object.hasOwn(filmTerms, choice.locale)) {
      return { index: choice.index, locale: choice.locale };
    }
  } catch { /* Private browsing can block storage. */ }
}

async function loadPreview(title, category, signal, hints, selected) {
  const id = preferenceKey(title, category, hints);
  let preferred = selected === undefined ? preference(id) : selected;
  if (preferred?.hidden) return noPoster;
  if (preferred?.index && !preferred.url) {
    const position = preferred;
    preferred = undefined;
    for await (const option of previewResults(title, category, signal, hints, true, position.locale)) {
      if (option.index === position.index) {
        preferred = option;
        break;
      }
    }
    if (!preferred) return;
  }
  const cache = await globalThis.caches?.open("remandio-previews-v1").catch(() => null);
  const key = new URL("./preview", location.href);
  key.search = new URLSearchParams({ id, choice: preferred?.url || "exact-" + interfaceLanguage });
  const cached = await cache?.match(key).catch(() => null);
  if (cached && (!navigator.onLine || Date.now() - Number(cached.headers.get("saved")) < 7 * 86400000)) {
    return { ...JSON.parse(decodeURIComponent(cached.headers.get("preview"))), blob: await cached.blob() };
  }
  if (!navigator.onLine || signal.aborted) return;
  const candidates = preferred ? [preferred] : previewResults(title, category, signal, hints, false);
  for await (const result of candidates) {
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

function posterDialog(className) {
  const dialog = document.createElement("dialog");
  dialog.className = "modal-dialog " + className;
  dialog.oncontextmenu = event => event.preventDefault();
  dialog.ondragstart = event => event.preventDefault();
  return dialog;
}

function zoom(result, choose) {
  const dialog = posterDialog("preview-dialog");
  dialog.setAttribute("aria-label", result.title);
  const close = document.createElement("button");
  close.className = "ghost-button compact";
  close.textContent = t("Chiudi");
  const caption = document.createElement("small");
  caption.textContent = result.title + " · Wikipedia " + result.language.toUpperCase();
  const enlarged = new Image();
  enlarged.alt = result.title;
  enlarged.src = URL.createObjectURL(result.blob);
  const change = document.createElement("button");
  change.className = "primary-button compact";
  change.textContent = t("Cambia copertina");
  change.onclick = event => {
    event.stopPropagation();
    dialog.close();
    choose();
  };
  dialog.append(enlarged, caption, change, close);
  dialog.onclick = () => dialog.close();
  dialog.onclose = () => {
    URL.revokeObjectURL(enlarged.src);
    dialog.remove();
  };
  document.body.append(dialog);
  dialog.showModal();
}

async function choosePoster(title, category, hints, current, show) {
  const dialog = posterDialog("poster-picker");
  dialog.setAttribute("aria-label", t("Scegli locandina"));
  dialog.innerHTML = `
    <header><h2>${t("Scegli locandina")}</h2><button class="ghost-button compact">${t("Chiudi")}</button></header>
    <div class="poster-controls">
      <button class="ghost-button compact" data-none>${t("Nessuna immagine")}</button>
      <button class="ghost-button compact" data-auto>${t("Usa selezione automatica")}</button>
    </div>
    <div role="status">${t("Cerco altre immagini…")}</div>
    <div class="poster-options"></div>`;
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
    dialog.querySelector(".poster-controls").inert = true;
    status.textContent = t("Caricamento…");
    try {
      const result = await loadPreview(title, category, controller.signal, hints, option);
      if (!dialog.open) return;
      if (option && !result) throw new Error();
      await show(result);
      if (option) localStorage.setItem(id, JSON.stringify(option));
      else localStorage.removeItem(id);
      dialog.close();
    } catch {
      status.textContent = t("Impossibile salvare la scelta. Riprova.");
      grid.inert = false;
      dialog.querySelector(".poster-controls").inert = false;
    }
  }

  const auto = dialog.querySelector("[data-auto]");
  const none = dialog.querySelector("[data-none]");
  none.setAttribute("aria-pressed", String(Boolean(preference(id)?.hidden)));
  none.onclick = () => select(noPoster);
  auto.hidden = !preference(id);
  auto.onclick = () => select(null);
  for await (const option of previewResults(title, category, controller.signal, hints, true)) {
    if (!dialog.open) return;
    const button = document.createElement("button");
    button.setAttribute("aria-pressed", String(current?.url === option.url));
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.referrerPolicy = "no-referrer";
    image.alt = "";
    image.onload = () => {
      if (option.url !== current?.url && !grid.inert) status.textContent = t("La scelta viene inclusa nel link di condivisione.");
    };
    image.onerror = () => button.remove();
    image.src = option.url;
    button.append(image, option.title + " · " + option.language.toUpperCase());
    button.onclick = () => select(option);
    grid.append(button);
  }
  if (!grid.inert && !grid.querySelector('[aria-pressed="false"]')) status.textContent = t("Nessun’altra immagine disponibile.");
}

function bindPosterActions(button, enlarge, choose) {
  let timer;
  let held = false;
  let pressing = false;
  function cancel() { clearTimeout(timer); }
  button.onpointerdown = event => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.stopPropagation();
    held = false;
    pressing = true;
    const { clientX, clientY } = event;
    button.onpointermove = move => {
      if (Math.hypot(move.clientX - clientX, move.clientY - clientY) > 10) abandon();
    };
    timer = setTimeout(() => {
      held = true;
      button.classList.add("poster-held");
    }, 500);
  };
  function abandon() {
    cancel();
    pressing = false;
    button.classList.remove("poster-held");
  }
  button.onpointerleave = button.onpointercancel = abandon;
  button.onpointerup = () => {
    const open = pressing && held;
    abandon();
    if (open) choose();
  };
  button.oncontextmenu = event => {
    event.preventDefault();
    if (!pressing && !held) choose();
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

export function attachPreview(details, title, category, hints = {}, shared) {
  const id = preferenceKey(title, category, hints);
  let request;
  let current;
  let retryAfter = 0;
  const info = details.querySelector(".card-info");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "card-preview";
  async function show(result, signal) {
    let image;
    if (result?.blob) {
      image = new Image();
      image.alt = result.title;
      image.draggable = false;
      image.src = URL.createObjectURL(result.blob);
      try { await image.decode(); } finally { URL.revokeObjectURL(image.src); }
    }
    if (signal?.aborted || !details.isConnected) return;
    current = result;
    retryAfter = result || !navigator.onLine ? 0 : Date.now() + 60000;
    button.classList.toggle("is-empty", !image);
    button.title = image ? t("Ingrandisci · Tieni premuto per cambiare locandina") : t("Scegli locandina");
    button.setAttribute("aria-label", button.title);
    if (image) button.replaceChildren(image);
    else button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="3"/>
      <circle cx="9" cy="10" r="1.5"/>
      <path d="m4 18 5-4 3 2 4-5 5 5"/>
    </svg><span class="poster-add" aria-hidden="true">+</span>`;
    if (!button.isConnected) {
      info.prepend(button);
      requestAnimationFrame(() => requestAnimationFrame(() => info.classList.add("has-preview")));
    }
  }
  const choose = () => {
    request?.abort();
    choosePoster(title, category, hints, current, show);
  };
  bindPosterActions(button, () => current?.blob ? zoom(current, choose) : choose(), choose);
  const toggle = open => {
    request?.abort();
    if (!open || current || Date.now() < retryAfter) return;
    request = new AbortController();
    const { signal } = request;
    loadPreview(title, category, signal, hints, shared)
      .then(result => show(result, signal))
      .catch(() => show(undefined, signal));
  };
  toggle.choice = async () => {
    const saved = preference(id);
    if (!saved || saved.hidden || saved.index) return saved;
    // Choices saved before positions were recorded contain only the image URL.
    const locale = saved.language === "en" ? interfaceLanguage : saved.language;
    for await (const option of previewResults(title, category, undefined, hints, true, locale)) {
      if (option.url.split("?")[0] === saved.url.split("?")[0]) return option;
    }
  };
  toggle.saveShared = () => {
    if (!shared || preference(id)) return;
    try {
      const choice = current?.url ? { ...shared, url: current.url, title: current.title, language: current.language } : shared;
      localStorage.setItem(id, JSON.stringify(choice));
    } catch { /* The card can still be saved without a local poster preference. */ }
  };
  return toggle;
}
