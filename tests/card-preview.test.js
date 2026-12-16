import test from "node:test";
import assert from "node:assert/strict";
import { findPreview, searchPreviews } from "../src/lib/card-preview.js";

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

function mockPages(t, entries) {
  t.mock.method(globalThis, "fetch", async () => Response.json({ query: {
    pages: entries.map(([title, description], i) => ({
      title, description, index: i + 1,
      thumbnail: { source: "https://upload.wikimedia.org/" + i + ".jpg" }
    }))
  } }));
}

test("abbreviations and partial titles prefer matching films over related subjects", async t => {
  mockPages(t, [
    ["Peter Jackson", "New Zealand film director"],
    ["The Lord of the Rings: The Two Towers", "2002 film by Peter Jackson"],
    ["The Lord of the Rings: The Return of the King", "2003 film by Peter Jackson"]
  ]);
  assert.equal((await findPreview("lotr", "Film")).title, "The Lord of the Rings: The Two Towers");
  assert.equal((await findPreview("Lord of the Rings", "Film")).title, "The Lord of the Rings: The Two Towers");
});

test("year and director distinguish equally titled films without sending hints", async t => {
  mockPages(t, [["Dune (1984 film)", "Film by David Lynch"], ["Dune (2021 film)", "Film by Denis Villeneuve"]]);
  const results = await searchPreviews("Dune", "Film", undefined, { year: 2021, director: "Denis Villeneuve" });
  assert.equal(results[0].title, "Dune (2021 film)");
  assert.equal(results.length, 2);
  assert.ok(fetch.mock.calls.every(call => new URL(call.arguments[0]).searchParams.get("gsrsearch") === "Dune Film"));
});

test("minor spelling errors and top-ranked film fallback still return posters", async t => {
  mockPages(t, [["Arrival", "2016 film by Denis Villeneuve"], ["Arrivals", "Album"]]);
  assert.equal((await findPreview("Arrivall", "Film")).title, "Arrival");
  assert.equal((await findPreview("La llegada", "Film")).title, "Arrival");
});
