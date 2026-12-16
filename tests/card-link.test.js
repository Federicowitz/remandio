import test from "node:test";
import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { packCard, unpackCard } from "../src/lib/card-link.js";

test("link preserves Unicode, multiline notes and custom fields", async () => {
  const card = ["Film", "Città 🎬", "done", [["Note", "a\nb & #"], ["Musica", "0"]]];
  const payload = await packCard(card);
  assert.match(payload, /^[\w-]+$/);
  assert.deepEqual(await unpackCard(payload), card);
  await assert.rejects(unpackCard(payload.slice(0, -4)));
});

test("reject malformed and oversized cards before display", async () => {
  await assert.rejects(unpackCard(await packCard(["Film", "A", "done", [[{}, "X"]]])));
  const large = "a".repeat(131073);
  await assert.rejects(packCard(large), RangeError);
  await assert.rejects(unpackCard(deflateSync(large).toString("base64url")), RangeError);
});
