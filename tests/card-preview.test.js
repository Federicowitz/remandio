import test from "node:test";
import assert from "node:assert/strict";
import { findPreview } from "../src/lib/card-preview.js";

test("film preview skips unrelated results and falls back to Italian", async t => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push(new URL(url));
    assert.equal(options.credentials, "omit");
    const title = calls.length === 1 ? "Arrival (soundtrack)" : "Arrival (film)";
    return Response.json({ query: { pages: [{ title, thumbnail: { source: "https://upload.wikimedia.org/poster.jpg" } }] } });
  });
  const result = await findPreview("Arrival", "Film");
  assert.equal(result.language, "it");
  assert.equal(calls[0].searchParams.get("gsrsearch"), "Arrival Film");
});

test("no preview for unrelated titles or untrusted image hosts", async t => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ query: { pages: [
    { title: "Other", thumbnail: { source: "https://thumb.wikimedia.org/photo.jpg" } },
    { title: "Arrival", thumbnail: { source: "https://example.org/photo.jpg" } }
  ] } }));
  assert.equal(await findPreview("Arrival", "Film"), undefined);
});

test("Italian TV search follows the English title when the Italian image fails", async t => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async url => {
    calls.push(new URL(url));
    const italian = calls.length === 1;
    return Response.json({ query: { pages: [{
      title: italian ? "Il Trono di Spade (serie televisiva)" : "Game of Thrones",
      langlinks: [{ title: "Game of Thrones" }],
      thumbnail: { source: "https://thumb.wikimedia.org/" + (italian ? "it" : "en") }
    }] } });
  });
  const result = await findPreview("il trono di spade", "Serie TV", undefined, "https://thumb.wikimedia.org/it");
  assert.equal(result.language, "en");
  assert.equal(calls[1].searchParams.get("gsrsearch"), "Game of Thrones TV series");
});
