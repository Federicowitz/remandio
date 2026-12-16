import test from "node:test";
import assert from "node:assert/strict";
import { createCatalog } from "../src/lib/catalog.js";
import { averageRating, createEmptyVault, normalizeVault } from "../src/lib/schema.js";
import { exportVault } from "../src/lib/storage.js";
import { parseMovieListText } from "../src/lib/import-text.js";

async function fixture(initial = createEmptyVault()) {
  let stored = structuredClone(initial);
  let fail = false;
  const catalog = await createCatalog({
    loadVault: async () => normalizeVault(structuredClone(stored)),
    saveVault: async (vault) => {
      await new Promise((resolve) => setTimeout(resolve, 2));
      if (fail) { fail = false; throw new Error("Storage unavailable"); }
      stored = normalizeVault(structuredClone(vault));
      return structuredClone(stored);
    },
    exportVault
  });
  return { catalog, read: () => structuredClone(stored), failNext: () => { fail = true; } };
}

test("export and merge into a fresh archive restore rating settings and preferences", async () => {
  const source = await fixture();
  await source.catalog.updateField("films", "rating", { label: "Valutazione", min: 0, max: 10, step: 0.1 });
  await source.catalog.setTheme("dark");
  await source.catalog.setCategorySort("films", "rating-desc");
  await source.catalog.upsertItem("films", { title: "Decimals", values: { rating: 8.7 } });
  const exported = await source.catalog.exportJson();
  assert.equal(JSON.parse(exported).categories[0].fields[0].step, 0.1);
  const target = await fixture();
  await target.catalog.importJson(exported);
  const restored = target.catalog.getSnapshot();
  assert.equal(restored.categories[0].fields[0].step, 0.1);
  assert.equal(restored.items.find((item) => item.title === "Decimals").values.rating, 8.7);
  assert.equal(restored.preferences.theme, "dark");
  assert.equal(restored.preferences.categorySorts.films, "rating-desc");
  await target.catalog.upsertItem("films", { title: "New decimal", values: { rating: 7.3 } });
  assert.equal(target.read().items.find((item) => item.title === "New decimal").values.rating, 7.3);
});

test("old snapshots without preferences or rating bounds still import", async () => {
  const old = { format: "remandio.vault.snapshot", version: 1,
    categories: [{ id: "films", name: "Film", fields: [{ id: "rating", label: "Valutazione", type: "rating" }] }],
    items: [{ categoryId: "films", title: "Old film", values: { rating: "8,7" } }] };
  const { catalog } = await fixture();
  await catalog.setTheme("dark");
  await catalog.importJson(JSON.stringify(old));
  assert.equal(catalog.getSnapshot().categories[0].fields[0].step, 0.5);
  assert.equal(catalog.getSnapshot().items.find((item) => item.title === "Old film").values.rating, 8.7);
  assert.equal(catalog.getSnapshot().preferences.theme, "dark");
});

test("JSON round trip preserves chronology for cards and duplicates in review", async () => {
  const incoming = createEmptyVault();
  const createdAt = "2019-05-12T08:00:00.000Z";
  const updatedAt = "2020-07-01T15:00:00.000Z";
  incoming.items = [
    { categoryId: "films", title: "Dated card", createdAt, updatedAt },
    { categoryId: "films", title: "Legacy with update", updatedAt },
    { categoryId: "films", title: "Undated card" }
  ];
  const source = await fixture(incoming);
  await source.catalog.setCategorySort("films", "created-asc");

  const target = await fixture();
  const json = await source.catalog.exportJson();
  await target.catalog.importJson(json);
  await target.catalog.importJson(json);
  const restored = target.catalog.getSnapshot();
  const dated = restored.items.filter((item) => item.title === "Dated card");
  assert.deepEqual(dated.map((item) => item.categoryId).sort(), ["duplicates-review", "films"]);
  for (const item of dated) {
    assert.equal(item.createdAt, createdAt);
    assert.equal(item.updatedAt, updatedAt);
  }
  assert.equal(restored.preferences.categorySorts.films, "created-asc");
  assert.equal(restored.items.find((item) => item.title === "Legacy with update").createdAt, updatedAt);

  const undated = restored.items.find((item) => item.title === "Undated card" && item.categoryId === "films");
  await target.catalog.upsertItem("films", { title: undated.title, values: {} }, undated.id);
  assert.equal(JSON.parse(await target.catalog.exportJson()).items.find((item) => item.id === undated.id).createdAt, null);
});

test("concurrent JSON imports and edits retain all items", async () => {
  const { catalog } = await fixture();
  const incoming = createEmptyVault();
  incoming.items = [{ categoryId: "films", title: "From JSON", values: { rating: 7.2 } }];
  await Promise.all([
    catalog.importJson(JSON.stringify(incoming)),
    catalog.upsertItem("films", { title: "From editor", values: {} }),
    catalog.setCategorySort("films", "title-asc")
  ]);
  assert.ok(catalog.getSnapshot().items.some((item) => item.title === "From JSON"));
  assert.ok(catalog.getSnapshot().items.some((item) => item.title === "From editor"));
  assert.equal(catalog.getSnapshot().preferences.categorySorts.films, "title-asc");
});

test("failed replace leaves the previously committed vault intact", async () => {
  const { catalog, failNext } = await fixture();
  const original = catalog.getSnapshot();
  const replacement = createEmptyVault();
  replacement.items = [];
  failNext();
  await assert.rejects(catalog.replaceVault(replacement));
  assert.deepEqual(catalog.getSnapshot(), original);
});

test("merge maps same-label fields with different IDs and retains distinct colliding fields", async () => {
  const initial = createEmptyVault();
  initial.categories[0].fields.push({ id: "local-sound", label: "Colonna sonora", type: "text" });
  const incoming = createEmptyVault();
  incoming.categories[0].fields.push({ id: "source-sound", label: "Colonna sonora", type: "text" });
  incoming.categories[0].fields.push({ id: "notes", label: "Altre note", type: "textarea" });
  incoming.items = [{ categoryId: "films", title: "Imported", values: { "source-sound": "Hans Zimmer", notes: "Keep me" } }];
  const { catalog } = await fixture(initial);
  await catalog.importJson(JSON.stringify(incoming));
  const snapshot = catalog.getSnapshot();
  const values = snapshot.items.find((item) => item.title === "Imported").values;
  assert.equal(values["local-sound"], "Hans Zimmer");
  const notes = snapshot.categories[0].fields.find((field) => field.label === "Altre note");
  assert.notEqual(notes.id, "notes");
  assert.equal(values[notes.id], "Keep me");
});

test("concurrent mutations and export see every preceding committed update", async () => {
  const { catalog, read } = await fixture();
  const initialCount = read().items.length;
  const calls = Array.from({ length: 12 }, (_, i) => catalog.upsertItem("films", { title: `Film ${i}`, values: {} }));
  calls.push(catalog.setTheme("dark"));
  const exported = catalog.exportJson();
  await Promise.all(calls);
  assert.equal(JSON.parse(await exported).items.length, initialCount + 12);
  assert.equal(read().items.length, initialCount + 12);
  assert.equal(read().preferences.theme, "dark");
});

test("a failed mutation does not poison the queue or alter the snapshot", async () => {
  const { catalog, failNext } = await fixture();
  failNext();
  await assert.rejects(catalog.upsertItem("films", { title: "Not saved", values: {} }));
  await catalog.upsertItem("films", { title: "Saved", values: {} });
  assert.equal(catalog.getSnapshot().items.some((item) => item.title === "Not saved"), false);
  assert.equal(catalog.getSnapshot().items.some((item) => item.title === "Saved"), true);
});

test("assigning a rating, including zero, marks a card done; empty does not", async () => {
  const { catalog } = await fixture();
  await catalog.upsertItem("films", { title: "Rated zero", status: "planned", values: { rating: 0 } });
  await catalog.upsertItem("films", { title: "Unrated", status: "planned", values: { rating: "" } });
  let snapshot = catalog.getSnapshot();
  assert.equal(snapshot.items.find((item) => item.title === "Rated zero").status, "done");
  const unrated = snapshot.items.find((item) => item.title === "Unrated");
  assert.equal(unrated.status, "planned");
  await catalog.upsertItem("films", { title: unrated.title, status: "planned", values: { rating: 8.1 } }, unrated.id);
  snapshot = catalog.getSnapshot();
  assert.equal(snapshot.items.find((item) => item.id === unrated.id).status, "done");
  await catalog.setItemDone(unrated.id, false);
  assert.equal(catalog.getSnapshot().items.find((item) => item.id === unrated.id).status, "planned");
});

test("rating means ignore blanks and preserve real zeroes", () => {
  const category = { fields: [{ id: "a", type: "rating", min: 0, max: 10 }, { id: "b", type: "rating", min: 0, max: 10 }] };
  assert.equal(averageRating(category, { values: { a: 8, b: "" } }), 8);
  assert.equal(averageRating(category, { values: { a: "", b: null } }), null);
  assert.equal(averageRating(category, { values: { a: 0 } }), 0);
  assert.equal(averageRating({ fields: [{ id: "rating", type: "rating", min: -10, max: 0 }] }, { values: { rating: -5 } }), 5);
});

test("restoring a changed scale rescales existing cards without rounding their precision", async () => {
  const { catalog } = await fixture();
  const incoming = createEmptyVault();
  incoming.categories[0].fields[0].max = 5;
  incoming.categories[0].fields[0].step = 0.1;
  incoming.items = [];
  await catalog.importJson(JSON.stringify(incoming));
  const snapshot = catalog.getSnapshot();
  assert.equal(snapshot.items[0].values.rating, 4.5);
});

test("text import preserves numbered titles and supports explicit integers and legacy decimals", () => {
  const parsed = parseMovieListText("Toy Story 3\nIron Man 2\nOcean's 8\nHer; 9\nDune 8.7\nArrival | 8,5\nFilm\t0");
  assert.equal(parsed.errors.length, 0);
  assert.deepEqual(parsed.entries.slice(0, 3), [
    { title: "Toy Story 3", rating: null }, { title: "Iron Man 2", rating: null }, { title: "Ocean's 8", rating: null }
  ]);
  assert.deepEqual(parsed.entries.slice(3).map((entry) => entry.rating), [9, 8.7, 8.5, 0]);
  assert.equal(parseMovieListText("Film; 12").errors.length, 1);
});

test("shared cards match by category name and keep the chosen status even with a rating", async () => {
  const { catalog, read } = await fixture();
  const card = ["FILM", "Arrival", "done", [["Valutazione", "9"], ["Note", "abc"], ["Festival", "Venezia"]]];
  await catalog.addSharedCard(card, "planned");
  const { categories, items: [item] } = read();
  assert.equal(item.categoryId, "films");
  assert.equal(item.status, "planned");
  assert.equal(item.values.rating, 9);
  assert.equal(item.values.notes, "abc");
  const extra = categories.find(c => c.id === "films").fields.find(f => f.label === "Festival");
  assert.equal(item.values[extra.id], "Venezia");
});

test("shared cards create Condivisi only on successful save and reuse it", async () => {
  const { catalog, read, failNext } = await fixture();
  const card = ["Festival estivi", "A", "planned", [["Note", "test"]]];
  failNext();
  await assert.rejects(catalog.addSharedCard(card, "done"));
  assert.ok(!read().categories.some(c => c.name === "Condivisi"));
  await catalog.addSharedCard(card, "done");
  await catalog.addSharedCard(["Concerti live", "B", "done", []], "planned");
  const { categories, items } = read();
  const shared = categories.filter(c => c.name === "Condivisi");
  assert.equal(shared.length, 1);
  assert.deepEqual(items.filter(i => i.categoryId === shared[0].id).map(i => i.status), ["planned", "done"]);
});

test("shared duplicates go to Condivisi without changing the existing item", async () => {
  const { catalog, read } = await fixture();
  await catalog.upsertItem("films", { title: "Dune", status: "done", values: { notes: "Mia" } });
  const id = await catalog.addSharedCard(["Film", "DUNE", "done", [["Note", "Ricevuta"]]], "planned");
  const { preferences, categories, items } = read();
  const inbox = categories.find(c => c.name === "Condivisi");
  assert.equal(preferences.activeCategoryId, inbox.id);
  assert.equal(preferences.activeView, "category");
  const added = items.find(i => i.id === id);
  assert.equal(added.categoryId, inbox.id);
  assert.equal(added.status, "planned");
  assert.deepEqual(added.sharedFrom, { category: "Film", reason: "duplicate" });
  assert.equal(items.find(i => i.title === "Dune").values.notes, "Mia");
});

test("inbox tracks missing categories and explicit saves separately, then clears on move", async () => {
  const { catalog, read } = await fixture();
  await catalog.addSharedCard(["Opera", "A", "planned", []], "done");
  const id = await catalog.addSharedCard(["Film", "B", "done", []], "shared");
  const [saved, missing] = read().items;
  assert.equal(saved.categoryId, missing.categoryId);
  assert.equal(saved.sharedFrom.reason, "saved");
  assert.equal(saved.status, "planned");
  assert.equal(missing.sharedFrom.reason, "missing");
  assert.equal(missing.status, "done");
  await catalog.upsertItem("films", saved, id);
  assert.equal(read().items[0].sharedFrom, undefined);
  await catalog.addSharedCard(["Serie TV", "B", "planned", []], "done");
  assert.equal(read().preferences.activeCategoryId, "series");
});
