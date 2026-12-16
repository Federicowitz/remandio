import { textKey } from "./schema.js?v=20";

export async function findPreview(title, category, signal) {
  const film = textKey(category) === "film";
  const key = textKey(title);
  if (!key) return;
  for (const language of film ? ["en", "it"] : ["it", "en"]) {
    const params = new URLSearchParams({
      action: "query", generator: "search", gsrsearch: title + " " + category,
      gsrlimit: "5", prop: "pageimages", piprop: "thumbnail", pilicense: "any",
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
      const name = suffix ? page.title.slice(0, suffix.index) : page.title;
      return textKey(name) === key && /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(page.thumbnail?.source);
    });
    if (match) return { url: match.thumbnail.source, title: match.title, language };
  }
}

export function attachPreview(details, title, category) {
  let request;
  let loaded = false;
  return open => {
    request?.abort();
    if (!open || loaded || !navigator.onLine) return;
    request = new AbortController();
    const { signal } = request;
    findPreview(title, category, signal).then(result => {
      if (!result || signal.aborted || !details.isConnected) return;
      const image = new Image();
      image.referrerPolicy = "no-referrer";
      image.alt = result.title;
      image.onload = () => {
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
          dialog.append(image.cloneNode(), caption, close);
          dialog.onclick = () => dialog.close();
          dialog.onclose = () => dialog.remove();
          document.body.append(dialog);
          dialog.showModal();
        };
        details.querySelector(".card-info").prepend(link);
      };
      image.src = result.url;
    }).catch(() => {
      // The card remains usable offline or when the search is cancelled.
    });
  };
}
