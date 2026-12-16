import {
  createCategory,
  createDuplicateCategory,
  createField,
  createItem,
  makeUniqueId,
  normalizeCategoryKind,
  normalizeField,
  normalizeVault,
  safeTag,
  serializeValue,
  textKey,
  titleSimilarity,
  validateItem
} from "./schema.js?v=22";
import { exportVault, loadVault, saveVault } from "./storage.js?v=22";

const CATEGORY_NAME_MAX_LENGTH = 32;

export async function createCatalog(storage = { loadVault, saveVault, exportVault }) {
  let vault = await storage.loadVault();
  const subscribers = new Set();

  async function persist(nextVault = vault) {
    vault = await storage.saveVault(nextVault);
    subscribers.forEach((subscriber) => subscriber(getSnapshot()));
    return getSnapshot();
  }

  function getSnapshot() {
    return structuredClone(vault);
  }

  function getActiveCategory() {
    return structuredClone(vault.categories.find((category) => category.id === vault.preferences.activeCategoryId) ?? vault.categories[0]);
  }

  const api = {
    getSnapshot,
    getActiveCategory,
    subscribe(callback) {
      subscribers.add(callback);
      return () => subscribers.delete(callback);
    },
    async setTheme(theme) {
      return persist({
        ...vault,
        preferences: { ...vault.preferences, theme }
      });
    },
    async setView(activeView) {
      return persist({
        ...vault,
        preferences: { ...vault.preferences, activeView }
      });
    },
    async setActiveCategory(categoryId) {
      if (!vault.categories.some((category) => category.id === categoryId)) {
        throw new Error("Categoria non trovata.");
      }

      return persist({
        ...vault,
        preferences: { ...vault.preferences, activeCategoryId: categoryId }
      });
    },
    async setCategorySort(categoryId, sortMode) {
      if (!vault.categories.some((category) => category.id === categoryId)) {
        throw new Error("Categoria non trovata.");
      }

      return persist({
        ...vault,
        preferences: {
          ...vault.preferences,
          categorySorts: {
            ...(vault.preferences.categorySorts ?? {}),
            [categoryId]: normalizeSortMode(sortMode)
          }
        }
      });
    },
    async addCategory(categoryDraft) {
      const name = normalizeCategoryName(typeof categoryDraft === "string" ? categoryDraft : categoryDraft?.name);
      if (vault.categories.some((category) => textKey(category.name) === textKey(name))) {
        throw new Error("Categoria gia presente.");
      }

      const category = createCategory({
        name,
        tag: typeof categoryDraft === "string" ? name : categoryDraft?.tag,
        kind: typeof categoryDraft === "string" ? "custom" : normalizeEditableCategoryKind(categoryDraft?.kind)
      });
      if (typeof categoryDraft !== "string" && Array.isArray(categoryDraft?.fields) && categoryDraft.fields.length) {
        category.fields = categoryDraft.fields.map(normalizeField);
      }
      return persist({
        ...vault,
        preferences: { ...vault.preferences, activeCategoryId: category.id },
        categories: [...vault.categories, category]
      });
    },
    async updateCategory(categoryId, categoryDraft) {
      const target = vault.categories.find((category) => category.id === categoryId);
      if (!target) {
        throw new Error("Categoria non trovata.");
      }

      const name = normalizeCategoryName(categoryDraft.name);

      if (vault.categories.some((category) => category.id !== categoryId && textKey(category.name) === textKey(name))) {
        throw new Error("Categoria gia presente.");
      }

      const kind = target.kind === "review" ? "review" : normalizeEditableCategoryKind(categoryDraft.kind);

      return persist({
        ...vault,
        categories: vault.categories.map((category) => {
          if (category.id !== categoryId) return category;
          return { ...category, name, tag: safeTag(categoryDraft.tag || name), kind };
        })
      });
    },
    async addField(categoryId, fieldDraft) {
      const target = vault.categories.find((category) => category.id === categoryId);
      if (!target) {
        throw new Error("Categoria non trovata.");
      }

      const field = createField(fieldDraft);
      if (target.fields.some((candidate) => textKey(candidate.label) === textKey(field.label))) {
        throw new Error("Campo gia presente in questa categoria.");
      }

      const usedFieldIds = new Set(target.fields.map((candidate) => candidate.id));
      const uniqueField = {
        ...field,
        id: makeUniqueId(field.id, usedFieldIds),
        custom: true
      };

      return persist({
        ...vault,
        categories: vault.categories.map((category) => {
          if (category.id !== categoryId) return category;
          return { ...category, fields: [...category.fields, uniqueField] };
        })
      });
    },
    async updateField(categoryId, fieldId, fieldDraft) {
      const target = vault.categories.find((category) => category.id === categoryId);
      if (!target) {
        throw new Error("Categoria non trovata.");
      }

      const existing = target.fields.find((field) => field.id === fieldId);
      if (!existing) {
        throw new Error("Campo non trovato.");
      }

      const label = String(fieldDraft.label || "").trim();
      if (!label) {
        throw new Error("Il nome del campo e obbligatorio.");
      }

      if (target.fields.some((field) => field.id !== fieldId && textKey(field.label) === textKey(label))) {
        throw new Error("Campo gia presente in questa categoria.");
      }

      const updated = { ...existing, label };
      let nextItems = vault.items;

      if (existing.type === "rating") {
        const min = finiteNumber(fieldDraft.min, existing.min ?? 0);
        const max = finiteNumber(fieldDraft.max, existing.max ?? 10);
        const step = finiteNumber(fieldDraft.step, existing.step ?? 0.5);
        if (max <= min) {
          throw new Error("Il valore massimo deve essere maggiore del minimo.");
        }
        if (step <= 0) {
          throw new Error("Lo step deve essere maggiore di zero.");
        }

        updated.min = min;
        updated.max = max;
        updated.step = step;
        nextItems = rescaleRatingValues(vault.items, categoryId, existing, updated);
      }

      return persist({
        ...vault,
        categories: vault.categories.map((category) => {
          if (category.id !== categoryId) return category;
          return {
            ...category,
            fields: category.fields.map((field) => (field.id === fieldId ? updated : field))
          };
        }),
        items: nextItems
      });
    },
    async moveField(categoryId, fieldId, targetIndex) {
      const target = vault.categories.find((category) => category.id === categoryId);
      if (!target) {
        throw new Error("Categoria non trovata.");
      }

      const fromIndex = target.fields.findIndex((field) => field.id === fieldId);
      const toIndex = Math.max(0, Math.min(Number(targetIndex), target.fields.length - 1));
      if (fromIndex === -1 || fromIndex === toIndex) return getSnapshot();

      const fields = [...target.fields];
      const [field] = fields.splice(fromIndex, 1);
      fields.splice(toIndex, 0, field);

      return persist({
        ...vault,
        categories: vault.categories.map((category) => {
          if (category.id !== categoryId) return category;
          return { ...category, fields };
        })
      });
    },
    async removeField(categoryId, fieldId) {
      const target = vault.categories.find((category) => category.id === categoryId);
      if (!target) {
        throw new Error("Categoria non trovata.");
      }
      const field = target.fields.find((candidate) => candidate.id === fieldId);
      if (!field) {
        throw new Error("Campo non trovato.");
      }
      return persist({
        ...vault,
        categories: vault.categories.map((category) => {
          if (category.id !== categoryId) return category;
          return { ...category, fields: category.fields.filter((field) => field.id !== fieldId) };
        }),
        items: vault.items.map((item) => {
          if (item.categoryId !== categoryId) return item;
          const values = { ...item.values };
          delete values[fieldId];
          return { ...item, values, updatedAt: new Date().toISOString() };
        })
      });
    },
    async deleteCategory(categoryId) {
      const target = vault.categories.find((category) => category.id === categoryId);
      if (!target) {
        throw new Error("Categoria non trovata.");
      }
      if (vault.categories.length <= 1) {
        throw new Error("Deve esistere almeno una categoria.");
      }

      const categories = vault.categories.filter((category) => category.id !== categoryId);
      const activeCategoryId = vault.preferences.activeCategoryId === categoryId
        ? categories[0].id
        : vault.preferences.activeCategoryId;

      return persist({
        ...vault,
        preferences: { ...vault.preferences, activeCategoryId },
        categories,
        items: vault.items.filter((item) => item.categoryId !== categoryId)
      });
    },
    async addSharedCard([name, title, , rows], status) {
      if (!["planned", "done", "shared"].includes(status)) throw new Error("Scegli lo stato.");
      const categories = structuredClone(vault.categories);
      const byName = value => categories.find(c => textKey(c.name) === textKey(value));
      const target = byName(name);
      const duplicate = target && vault.items.some(item =>
        item.categoryId === target.id && titleSimilarity(item.title, title) >= 0.98);
      const reason = !target ? "missing" : duplicate ? "duplicate" : "saved";
      const inInbox = status === "shared" || !target || duplicate;
      let category = inInbox ? byName("Condivisi") : target;
      if (!category) {
        category = createCategory({ name: "Condivisi" });
        categories.push(category);
      }
      const values = {};
      for (const [label, raw] of rows) {
        let field = category.fields.find(f => textKey(f.label) === textKey(label) && !Object.hasOwn(values, f.id));
        if (!field || serializeValue(field, raw) === "") {
          field = createField({ label, type: raw.includes("\n") || raw.length > 120 ? "textarea" : "text" });
          category.fields.push(field);
        }
        values[field.id] = serializeValue(field, raw);
      }
      // The sender's rating must not override the recipient's choice.
      const item = createItem(category.id, { title, status: status === "shared" ? "planned" : status, values });
      if (inInbox) item.sharedFrom = { category: name, reason };
      validateItem(item);
      const preferences = { ...vault.preferences, activeView: "category", activeCategoryId: category.id };
      await persist({ ...vault, preferences, categories, items: [item, ...vault.items] });
      return item.id;
    },
    async upsertItem(categoryId, formValues, existingId = null) {
      const category = vault.categories.find((candidate) => candidate.id === categoryId);
      if (!category) throw new Error("Categoria non trovata.");
      const previous = vault.items.find((candidate) => candidate.id === existingId);
      const rated = category.fields.some((field) => field.type === "rating"
        && formValues.values?.[field.id] !== "" && formValues.values?.[field.id] != null
        && Number.isFinite(Number(formValues.values[field.id]))
        && formValues.values[field.id] !== previous?.values[field.id]);
      if (rated) formValues = { ...formValues, status: "done" };
      const item = existingId
        ? updateItem(vault.items.find((candidate) => candidate.id === existingId), categoryId, formValues)
        : createItem(categoryId, formValues);

      validateItem(item);

      return persist({
        ...vault,
        items: existingId
          ? vault.items.map((candidate) => (candidate.id === existingId ? item : candidate))
          : [item, ...vault.items]
      });
    },
    async deleteItem(itemId) {
      return persist({
        ...vault,
        items: vault.items.filter((item) => item.id !== itemId)
      });
    },
    async setItemDone(itemId, done) {
      if (!vault.items.some((item) => item.id === itemId)) {
        throw new Error("Elemento non trovato.");
      }

      return persist({
        ...vault,
        items: vault.items.map((item) => {
          if (item.id !== itemId) return item;
          return {
            ...item,
            status: done ? "done" : "planned",
            updatedAt: new Date().toISOString()
          };
        })
      });
    },
    async replaceVault(nextVault) {
      return persist(normalizeVault(nextVault));
    },
    async exportJson() {
      return storage.exportVault(vault);
    },
    async importJson(jsonText) {
      const parsed = JSON.parse(jsonText);
      const incoming = normalizeVault(parsed);
      const result = mergeVaults(vault, incoming, parsed.preferences ?? {});
      vault = await storage.saveVault(result.vault);
      subscribers.forEach((subscriber) => subscriber(getSnapshot()));
      return { vault: getSnapshot(), report: result.report };
    },
    async importMovieList({ categoryId = null, entries = [] }) {
      const result = importMovieEntries(vault, categoryId, entries);
      vault = await storage.saveVault(result.vault);
      subscribers.forEach((subscriber) => subscriber(getSnapshot()));
      return { vault: getSnapshot(), report: result.report };
    }
  };

  // Build each mutation from the latest committed snapshot, including imports.
  let pending = Promise.resolve();
  const immediate = new Set(["getSnapshot", "getActiveCategory", "subscribe"]);
  return Object.fromEntries(Object.entries(api).map(([name, method]) => [name,
    immediate.has(name) ? method : (...args) => {
      const result = pending.then(() => method(...args));
      pending = result.catch(() => {});
      return result;
    }
  ]));
}

function updateItem(existing, categoryId, formValues) {
  if (!existing) {
    throw new Error("Elemento non trovato.");
  }

  return {
    ...existing,
    sharedFrom: existing.categoryId === categoryId ? existing.sharedFrom : undefined,
    categoryId,
    title: String(formValues.title || "").trim(),
    status: formValues.status || "planned",
    updatedAt: new Date().toISOString(),
    values: { ...formValues.values }
  };
}

function mergeVaults(currentVault, incomingVault, importedPreferences) {
  const current = normalizeVault(currentVault);
  const incoming = normalizeVault(incomingVault);
  const now = new Date().toISOString();
  const usedCategoryIds = new Set(current.categories.map((category) => category.id));
  const categories = structuredClone(current.categories);
  const items = structuredClone(current.items);
  const categoryMap = new Map();
  const fieldMaps = new Map();
  const report = {
    categoriesMerged: 0,
    categoriesAdded: 0,
    itemsAdded: 0,
    duplicatesFlagged: 0
  };

  for (const incomingCategory of incoming.categories) {
    const existing = categories.find((category) => textKey(category.name) === textKey(incomingCategory.name));
    if (existing) {
      categoryMap.set(incomingCategory.id, existing.id);
      fieldMaps.set(incomingCategory.id, mergeFields(existing, incomingCategory, items));
      Object.assign(existing, {
        name: incomingCategory.name,
        tag: incomingCategory.tag,
        kind: incomingCategory.kind,
        color: incomingCategory.color
      });
      report.categoriesMerged += 1;
      continue;
    }

    const nextCategory = {
      ...incomingCategory,
      id: makeUniqueId(incomingCategory.id || incomingCategory.name, usedCategoryIds)
    };
    categoryMap.set(incomingCategory.id, nextCategory.id);
    fieldMaps.set(incomingCategory.id, new Map(nextCategory.fields.map((field) => [field.id, field.id])));
    categories.push(nextCategory);
    report.categoriesAdded += 1;
  }

  let duplicateCategory = categories.find((category) => category.id === "duplicates-review");

  for (const incomingItem of incoming.items) {
    const categoryId = categoryMap.get(incomingItem.categoryId);
    if (!categoryId) continue;

    const category = categories.find((candidate) => candidate.id === categoryId);
    const fieldMap = fieldMaps.get(incomingItem.categoryId);
    const values = Object.fromEntries(Object.entries(incomingItem.values).map(([id, value]) => [fieldMap.get(id) ?? id, value]));
    const duplicate = items
      .filter((item) => item.categoryId === categoryId)
      .map((item) => ({ item, score: titleSimilarity(item.title, incomingItem.title) }))
      .sort((a, b) => b.score - a.score)[0];

    if (duplicate?.score >= 0.98) {
      if (!duplicateCategory) {
        duplicateCategory = createDuplicateCategory();
        categories.push(duplicateCategory);
      }

      items.unshift({
        id: crypto.randomUUID(),
        categoryId: duplicateCategory.id,
        title: incomingItem.title,
        status: "planned",
        createdAt: incomingItem.createdAt,
        updatedAt: incomingItem.updatedAt,
        values: {
          originalCategory: category?.name || categoryId,
          matchedTitle: duplicate.item.title,
          matchScore: Math.round(duplicate.score * 100),
          sourceValues: JSON.stringify(incomingItem.values, null, 2),
          notes: "Import bloccato in revisione: titolo molto simile a una card esistente."
        }
      });
      report.duplicatesFlagged += 1;
      continue;
    }

    items.unshift({
      ...incomingItem,
      values,
      id: crypto.randomUUID(),
      categoryId
    });
    report.itemsAdded += 1;
  }

  return {
    report,
    vault: {
      ...current,
      updatedAt: now,
      preferences: {
        ...current.preferences,
        ...importedPreferences,
        activeCategoryId: categoryMap.get(importedPreferences.activeCategoryId) ?? current.preferences.activeCategoryId,
        activeView: importedPreferences.activeView === undefined
          ? current.preferences.activeView
          : importedPreferences.activeView === "category" ? "category" : "library",
        categorySorts: {
          ...current.preferences.categorySorts,
          ...Object.fromEntries(Object.entries(incoming.preferences.categorySorts)
            .filter(([id]) => categoryMap.has(id))
            .map(([id, mode]) => [categoryMap.get(id), normalizeSortMode(mode)]))
        }
      },
      categories,
      items
    }
  };
}

function mergeFields(targetCategory, sourceCategory, items) {
  const usedFieldIds = new Set(targetCategory.fields.map((field) => field.id));
  const fieldMap = new Map();
  for (const field of sourceCategory.fields) {
    const existing = targetCategory.fields.find((candidate) => textKey(candidate.label) === textKey(field.label));
    if (existing) {
      fieldMap.set(field.id, existing.id);
      if (existing.type === field.type) {
        const updated = { ...field, id: existing.id };
        if (field.type === "rating" && (existing.min !== field.min || existing.max !== field.max)) {
          const rescaled = rescaleRatingValues(items, targetCategory.id, existing, { ...updated, step: 0 });
          rescaled.forEach((item, index) => { items[index] = item; });
        }
        Object.assign(existing, updated);
      } else {
        // Different types with the same label need separate fields to retain both values.
        const added = { ...field, id: makeUniqueId(field.id, usedFieldIds), label: `${field.label} (import)` };
        targetCategory.fields.push(added);
        fieldMap.set(field.id, added.id);
      }
      continue;
    }
    const added = {
      ...field,
      id: makeUniqueId(field.id || field.label, usedFieldIds)
    };
    targetCategory.fields.push(added);
    fieldMap.set(field.id, added.id);
  }
  return fieldMap;
}

export function normalizeSortMode(sortMode) {
  const allowed = new Set([
    "updated-desc",
    "updated-asc",
    "created-desc",
    "created-asc",
    "title-asc",
    "title-desc",
    "status-planned-first",
    "status-done-first",
    "rating-desc",
    "rating-asc"
  ]);
  return allowed.has(sortMode) ? sortMode : "updated-desc";
}

function normalizeEditableCategoryKind(kind) {
  const normalized = normalizeCategoryKind(kind);
  return textKey(normalized) === "review" ? "custom" : normalized;
}

function normalizeCategoryName(value) {
  const name = String(value || "").trim();
  if (!name) {
    throw new Error("Il nome della categoria e obbligatorio.");
  }
  if (name.length > CATEGORY_NAME_MAX_LENGTH) {
    throw new Error(`Il nome della categoria deve avere al massimo ${CATEGORY_NAME_MAX_LENGTH} caratteri.`);
  }
  return name;
}

function importMovieEntries(currentVault, categoryId, entries) {
  const movieEntries = normalizeMovieEntries(entries);
  const current = normalizeVault(currentVault);
  const now = new Date().toISOString();
  const usedCategoryIds = new Set(current.categories.map((category) => category.id));
  const categories = structuredClone(current.categories);
  const items = structuredClone(current.items);
  const report = {
    categoryCreated: false,
    categoryId: categoryId || null,
    categoryName: "",
    itemsAdded: 0,
    duplicatesFlagged: 0
  };

  let targetCategory = categoryId ? categories.find((category) => category.id === categoryId) : null;

  if (!targetCategory) {
    targetCategory = createTemporaryMovieCategory(categories, usedCategoryIds);
    categories.push(targetCategory);
    report.categoryCreated = true;
  }

  const ratingField = ensureMovieRatingField(targetCategory);
  report.categoryId = targetCategory.id;
  report.categoryName = targetCategory.name;

  let duplicateCategory = categories.find((category) => category.id === "duplicates-review");

  for (const entry of movieEntries) {
    const duplicate = items
      .filter((item) => item.categoryId === targetCategory.id)
      .map((item) => ({ item, score: titleSimilarity(item.title, entry.title) }))
      .sort((a, b) => b.score - a.score)[0];

    if (duplicate?.score >= 0.98) {
      if (!duplicateCategory) {
        duplicateCategory = createDuplicateCategory();
        categories.push(duplicateCategory);
      }

      items.unshift({
        id: crypto.randomUUID(),
        categoryId: duplicateCategory.id,
        title: entry.title,
        status: "planned",
        createdAt: now,
        updatedAt: now,
        values: {
          originalCategory: targetCategory.name,
          matchedTitle: duplicate.item.title,
          matchScore: Math.round(duplicate.score * 100),
          sourceValues: JSON.stringify(importedMovieSourceValues(ratingField, entry), null, 2),
          notes: "Import bloccato in revisione: titolo molto simile a una card esistente."
        }
      });
      report.duplicatesFlagged += 1;
      continue;
    }

    items.unshift({
      id: crypto.randomUUID(),
      categoryId: targetCategory.id,
      title: entry.title,
      status: "done",
      createdAt: now,
      updatedAt: now,
      values: valuesForImportedMovie(targetCategory, ratingField, entry.rating)
    });
    report.itemsAdded += 1;
  }

  return {
    report,
    vault: {
      ...current,
      updatedAt: now,
      preferences: {
        ...current.preferences,
        activeCategoryId: targetCategory.id,
        activeView: "category"
      },
      categories,
      items
    }
  };
}

function normalizeMovieEntries(entries) {
  if (!Array.isArray(entries)) {
    throw new Error("La lista film non e valida.");
  }

  const normalized = entries.map((entry, index) => {
    const title = String(entry?.title || "").trim();
    const hasRating = entry?.rating !== null && entry?.rating !== undefined && entry?.rating !== "";
    const rating = hasRating ? Number(entry.rating) : null;
    if (!title) {
      throw new Error(`Titolo mancante alla riga ${index + 1}.`);
    }
    if (rating !== null && (!Number.isFinite(rating) || rating < 0 || rating > 10)) {
      throw new Error(`Voto non valido alla riga ${index + 1}.`);
    }
    return { title, rating };
  });

  if (!normalized.length) {
    throw new Error("Nessun film valido da importare.");
  }

  return normalized;
}

function createTemporaryMovieCategory(existingCategories, usedCategoryIds) {
  const stamp = new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  }).format(new Date());
  const baseName = `Import film temporaneo ${stamp}`;
  let name = baseName;
  let index = 2;
  while (existingCategories.some((category) => textKey(category.name) === textKey(name))) {
    name = `${baseName} ${index}`;
    index += 1;
  }

  const category = createCategory({
    name,
    tag: "tmp"
  });
  return {
    ...category,
    id: makeUniqueId(category.id, usedCategoryIds),
    kind: "media"
  };
}

function ensureMovieRatingField(category) {
  const existing = category.fields.find((field) => field.type === "rating");
  if (existing) return existing;

  const usedFieldIds = new Set(category.fields.map((field) => field.id));
  const hasValutazione = category.fields.some((field) => textKey(field.label) === textKey("Valutazione"));
  const field = {
    id: makeUniqueId("rating", usedFieldIds),
    label: hasValutazione ? "Voto import" : "Valutazione",
    type: "rating",
    min: 0,
    max: 10,
    step: 0.1,
    custom: true
  };
  category.fields = [...category.fields, field];
  return field;
}

function valuesForImportedMovie(category, ratingField, rating) {
  const values = {};
  for (const field of category.fields) {
    values[field.id] = field.type === "tags" ? [] : "";
  }
  if (rating !== null && rating !== undefined) {
    values[ratingField.id] = rating;
  }
  return values;
}

function importedMovieSourceValues(ratingField, entry) {
  if (entry.rating === null || entry.rating === undefined) {
    return {};
  }
  return { [ratingField.id]: entry.rating };
}

function finiteNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function rescaleRatingValues(items, categoryId, oldField, newField) {
  const oldMin = finiteNumber(oldField.min, 0);
  const oldMax = finiteNumber(oldField.max, 10);
  const newMin = finiteNumber(newField.min, 0);
  const newMax = finiteNumber(newField.max, 10);
  const oldRange = oldMax - oldMin;
  const newRange = newMax - newMin;
  const step = finiteNumber(newField.step, 0);
  const now = new Date().toISOString();

  return items.map((item) => {
    if (item.categoryId !== categoryId || item.values[oldField.id] === "" || item.values[oldField.id] === undefined) {
      return item;
    }

    const value = Number(item.values[oldField.id]);
    if (!Number.isFinite(value)) return item;

    const ratio = oldRange > 0 ? (value - oldMin) / oldRange : 0;
    const nextValue = snapToStep(newMin + Math.max(0, Math.min(1, ratio)) * newRange, newMin, newMax, step);
    return {
      ...item,
      updatedAt: now,
      values: {
        ...item.values,
        [oldField.id]: nextValue
      }
    };
  });
}

function snapToStep(value, min, max, step) {
  const clamped = Math.max(min, Math.min(max, value));
  if (!step || step <= 0) return Number(clamped.toFixed(4));
  const snapped = min + Math.round((clamped - min) / step) * step;
  return Number(Math.max(min, Math.min(max, snapped)).toFixed(4));
}
