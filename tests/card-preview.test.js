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
    { title: "Gravity", thumbnail: { source: "https://example.org/photo.jpg" } }
  ] } }));
  assert.equal(await findPreview("Gravity", "Film"), undefined);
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

test("abbreviations and partial titles are suggestions only", async t => {
  mockPages(t, [
    ["Peter Jackson", "New Zealand film director"],
    ["The Lord of the Rings: The Two Towers", "2002 film by Peter Jackson"],
    ["The Lord of the Rings: The Return of the King", "2003 film by Peter Jackson"]
  ]);
  for (const title of ["lotr", "Lord of the Rings"]) {
    assert.equal(await findPreview(title, "Film"), undefined);
    const options = await searchPreviews(title, "Film", undefined, {}, true);
    assert.equal(options[0].title, "The Lord of the Rings: The Two Towers");
  }
});

test("year and director distinguish equally titled films without sending hints", async t => {
  mockPages(t, [["Dune (1984 film)", "Film by David Lynch"], ["Dune (2021 film)", "Film by Denis Villeneuve"]]);
  const results = await searchPreviews("Dune", "Film", undefined, { year: 2021, director: "Denis Villeneuve" });
  assert.equal(results[0].title, "Dune (2021 film)");
  assert.equal(results.length, 1);
  assert.equal(await findPreview("Dune", "Film"), undefined);
  assert.equal((await searchPreviews("Dune", "Film", undefined, {}, true)).length, 2);
  assert.ok(fetch.mock.calls.every(call => !/2021|Villeneuve/.test(call.arguments[0])));
});

test("spelling suggestions and unrelated top-ranked films are never automatic", async t => {
  mockPages(t, [["Arrival", "2016 film by Denis Villeneuve"], ["Arrivals", "Album"]]);
  assert.equal(await findPreview("Arrivall", "Film"), undefined);
  assert.equal(await findPreview("La llegada", "Film"), undefined);
  assert.equal((await searchPreviews("Arrivall", "Film", undefined, {}, true))[0].title, "Arrival");
});

test("missing image follows the same work in the selected language", async t => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async url => {
    const lang = new URL(url).hostname.split(".")[0];
    calls.push(lang);
    const page = {
      title: lang === "it" ? "Il viaggio" : "Journey", description: "film",
      pageprops: { wikibase_item: "Q1" },
      langlinks: [{ lang: "it", title: "Il viaggio" }]
    };
    if (lang !== "en") page.thumbnail = { source: "https://upload.wikimedia.org/" + lang + ".jpg" };
    return Response.json({ query: { pages: [page, { title: "Journey 2", description: "film", index: 2,
      thumbnail: { source: "https://upload.wikimedia.org/sequel.jpg" } }] } });
  });
  assert.equal((await findPreview("Journey", "Film")).language, "it");
  assert.deepEqual(calls, ["en", "it"]);
});

test("punctuation is optional for Good Luck, Have Fun, Don't Die", async t => {
  mockPages(t, [["Good Luck, Have Fun, Don't Die", "2026 film by Gore Verbinski"]]);
  assert.equal((await findPreview("good luck have fun don't die", "Film")).language, "en");
});

test("no automatic image when only a related movie has a thumbnail in both editions", async t => {
  const calls = new Set();
  t.mock.method(globalThis, "fetch", async url => {
    calls.add(new URL(url).hostname);
    return Response.json({ query: { pages: [
      { title: "Voyage (film)", index: 1, pageprops: { wikibase_item: "Q1" } },
      { title: "Voyage 2", index: 2, description: "film", thumbnail: { source: "https://upload.wikimedia.org/sequel.jpg" } }
    ] } });
  });
  assert.equal(await findPreview("Voyage", "Film"), undefined);
  assert.equal(calls.size, 2);
  const suggestions = await searchPreviews("Voyage", "Film", undefined, {}, true);
  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].title, "Voyage 2");
});
