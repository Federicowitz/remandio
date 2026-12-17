import test from "node:test";
import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { packCard, unpackCard, withPoster } from "../src/lib/card-link.js";

test("poster selection travels by position and search language only", async () => {
  const card = ["Film", "Her", "done", []];
  const payload = await packCard(card);
  assert.equal(withPoster(payload), payload);
  assert.equal(withPoster(payload, { hidden: true }), payload + ".0");
  assert.deepEqual(await unpackCard(payload + ".0"), [...card, { hidden: true }]);
  for (const locale of ["it", "en", "de", "fr", "es", "pt"]) {
    for (let index = 1; index <= 20; index++) {
      const link = withPoster(payload, { index, locale, url: "https://example.com/image.jpg" });
      assert.equal(link.length, payload.length + 4);
      assert.deepEqual(await unpackCard(link), [...card, { index, locale }]);
    }
  }
  for (const suffix of [".", ".0it", ".1xx", ".lit", ".1it.0"]) {
    await assert.rejects(unpackCard(payload + suffix));
  }
});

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
