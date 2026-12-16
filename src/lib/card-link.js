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

export async function unpackCard(payload) {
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
  return card;
}
