const maxBytes = 128 * 1024;

export async function packCard(card) {
  const data = new Blob([JSON.stringify(card)]);
  if (data.size > maxBytes) throw new RangeError();
  const stream = data.stream().pipeThrough(new CompressionStream("deflate"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function withPoster(payload, choice) {
  if (!payload || !choice) return payload;
  if (choice.hidden) return payload + ".0";
  return payload + "." + choice.index.toString(36) + choice.locale;
}

export async function unpackCard(payload) {
  const marker = payload.indexOf(".");
  let poster;
  if (marker !== -1) {
    const suffix = payload.slice(marker + 1);
    payload = payload.slice(0, marker);
    if (suffix === "0") poster = { hidden: true };
    else {
      const match = /^([1-9a-k])(it|en|fr|de|es|pt)$/.exec(suffix);
      if (!match) throw new Error("Locandina non valida");
      poster = { index: parseInt(match[1], 36), locale: match[2] };
    }
  }
  if (payload.length > 180000 || !/^[\w-]+$/.test(payload)) throw new Error("Link non valido");
  const binary = atob(payload.replaceAll("-", "+").replaceAll("_", "/"));
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
  const parts = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new RangeError();
    }
    parts.push(value);
  }
  const card = JSON.parse(await new Blob(parts).text());
  if (!Array.isArray(card) || card.length !== 4 || typeof card[0] !== "string" ||
      typeof card[1] !== "string" || !["planned", "in-progress", "done"].includes(card[2]) ||
      !Array.isArray(card[3]) || !card[3].every(pair => Array.isArray(pair) &&
        pair.length === 2 && pair.every(v => typeof v === "string"))) throw new Error("Scheda non valida");
  if (poster) card.push(poster);
  return card;
}
