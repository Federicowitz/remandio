import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { languages, translate } from "../src/lib/i18n.js";
import { previewLanguages } from "../src/lib/card-preview.js";
import { createEmptyVault, normalizeVault } from "../src/lib/schema.js";

test("each language has a complete translation for every interface string", async () => {
  const source = await readFile(new URL("../src/lib/i18n.js", import.meta.url), "utf8");
  const table = source.split("const rows = `")[1].split("`.trim()")[0];
  const keys = new Set();
  for (const line of table.trim().split(/\r?\n/)) {
    const row = line.split("|");
    assert.equal(row.length, Object.keys(languages).length, row[0]);
    assert.ok(!keys.has(row[0]), row[0]);
    keys.add(row[0]);
    for (const value of row) {
      assert.ok(value.trim());
      assert.deepEqual(value.match(/\{\d+\}/g), row[0].match(/\{\d+\}/g), row[0]);
    }
  }
  assert.equal(translate("de", "Voto {0} su 10", 8), "Bewertung 8 von 10");
  assert.equal(translate("fr", "Continua"), "Continuer");
});

test("poster searches prioritize English and the interface language, using only those editions", () => {
  for (const code of Object.keys(languages)) {
    for (const kind of ["film", "series", "other"]) {
      const actual = previewLanguages(kind, code);
      assert.equal(actual[0], kind === "film" ? "en" : code);
      if (code !== "en") assert.equal(actual[1], kind === "film" ? code : "en");
      assert.deepEqual(actual.sort(), [...new Set(["en", code])].sort());
    }
  }
});

test("only new libraries receive the six editable examples", () => {
  const vault = createEmptyVault();
  assert.deepEqual(vault.items.map(item => item.title), ["Her", "Titanic", "Jurassic Park", "Forrest Gump", "Toy Story", "Inception"]);
  assert.equal(new Set(vault.items.map(item => item.id)).size, 6);
  assert.deepEqual(normalizeVault({ ...vault, items: [] }).items, []);
});
