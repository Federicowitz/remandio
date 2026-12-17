import { initializeLanguage, language, t } from "./lib/i18n.js?v=6";
import { attachPreview, recentRequests } from "./lib/card-preview.js?v=10";
import { createCatalog, normalizeSortMode } from "./lib/catalog.js?v=30";
import { averageRating, createCategory, createField, displayValue, makeUniqueId, serializeValue, textKey } from "./lib/schema.js?v=23";
import { parseMovieListText } from "./lib/import-text.js?v=1";
import { packCard, unpackCard, withPoster } from "./lib/card-link.js?v=2";

const refs = {
  sideLinks: [...document.querySelectorAll(".side-link[data-view]")],
  categoryNav: document.querySelector("#categoryNav"),
  categoryForm: document.querySelector("#categoryForm"),
  quickAddCategory: document.querySelector("#quickAddCategory"),
  menuToggle: document.querySelector("#menuToggle"),
  menuScrim: document.querySelector("#menuScrim"),
  settingsToggle: document.querySelector("#settingsToggle"),
  settingsPanel: document.querySelector("#settingsPanel"),
  settingsClose: document.querySelector("#settingsClose"),
  themeToggle: document.querySelector("#themeToggle"),
  exportButton: document.querySelector("#exportButton"),
  importFile: document.querySelector("#importFile"),
  movieListImportButton: document.querySelector("#movieListImportButton"),
  movieListImportDialog: document.querySelector("#movieListImportDialog"),
  movieListImportForm: document.querySelector("#movieListImportForm"),
  movieListImportClose: document.querySelector("#movieListImportClose"),
  movieListImportCancel: document.querySelector("#movieListImportCancel"),
  movieListCategory: document.querySelector("#movieListCategory"),
  movieListText: document.querySelector("#movieListText"),
  movieListPreview: document.querySelector("#movieListPreview"),
  searchInput: document.querySelector("#searchInput"),
  newItemButton: document.querySelector("#newItemButton"),
  newCategoryItemButton: document.querySelector("#newCategoryItemButton"),
  editCategoryButton: document.querySelector("#editCategoryButton"),
  backToLibraryButton: document.querySelector("#backToLibraryButton"),
  libraryView: document.querySelector("#libraryView"),
  categoryView: document.querySelector("#categoryView"),
  editorView: document.querySelector("#editorView"),
  libraryGrid: document.querySelector("#libraryGrid"),
  activeCategoryKind: document.querySelector("#activeCategoryKind"),
  activeCategoryTitle: document.querySelector("#activeCategoryTitle"),
  duplicateNotice: document.querySelector("#duplicateNotice"),
  itemSortToolbar: document.querySelector("#itemSortToolbar"),
  itemForm: document.querySelector("#itemForm"),
  itemList: document.querySelector("#itemList"),
  itemsSummary: document.querySelector("#itemsSummary"),
  entryTitle: document.querySelector("#entryTitle"),
  entryPanel: document.querySelector("#entryPanel"),
  itemHeaderSubmitButton: document.querySelector("#itemHeaderSubmitButton"),
  schemaPanel: document.querySelector("#schemaPanel"),
  categoryNameForm: document.querySelector("#categoryNameForm"),
  deleteCategoryButton: document.querySelector("#deleteCategoryButton"),
  editCategoryName: document.querySelector("#editCategoryName"),
  editCategoryTag: document.querySelector("#editCategoryTag"),
  editCategoryKind: document.querySelector("#editCategoryKind"),
  categoryKind: document.querySelector("#categoryKind"),
  categoryKindPickers: [...document.querySelectorAll("[data-kind-picker]")],
  schemaFields: document.querySelector("#schemaFields"),
  fieldDetail: document.querySelector("#fieldDetail"),
  fieldForm: document.querySelector("#fieldForm")
};

const state = {
  catalog: null,
  vault: null,
  editingId: null,
  formCategoryId: null,
  editorMode: "item",
  schemaCanCreateCategory: false,
  draftCategory: null,
  editingFieldId: null,
  draggingFieldId: null,
  suppressFieldClick: false,
  pendingScrollItemId: null,
  itemDraft: null,
  itemDraftValues: {}
};

let titleCollator;
const exampleNote = "Una card di esempio. Modifica o elimina liberamente.";
function updateLocale() {
  titleCollator = new Intl.Collator(language, { sensitivity: "base", numeric: true });
}

function categoryLabel(name) {
  return ["Film", "Serie TV", "Condivisi", "Duplicati da rivedere"].includes(name) ? t(name) : name;
}

function fieldLabel(field) {
  const defaults = ["Valutazione", "Regia", "Anno", "Visto il", "Tag", "Note", "Stagioni viste",
    "Piattaforma", "Categoria originale", "Possibile duplicato", "Somiglianza", "Valori importati"];
  return !field.custom && defaults.includes(field.label) ? t(field.label) : field.label;
}

function groupLabel(kind) {
  return ["custom", "media"].includes(kind) ? t(kind) : kind;
}

boot();

async function boot() {
  mountSettingsPanelOverlay();
  mountMovieListImportDialog();
  await initializeLanguage(() => {
    updateLocale();
    render();
  });
  updateLocale();
  state.catalog = await createCatalog();
  state.vault = state.catalog.getSnapshot();
  state.catalog.subscribe((vault) => {
    state.vault = vault;
    render();
  });

  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);
  wireEvents();
  const updateCount = () => {
    if (!refs.settingsPanel.hidden) document.querySelector("#wikiCount").textContent = t("Wikipedia · {0} richieste negli ultimi 60 s", recentRequests());
  };
  refs.settingsToggle.addEventListener("click", updateCount);
  setInterval(updateCount, 1000);
  exposeAgentApi();
  registerServiceWorker();
  render();
  window.addEventListener("hashchange", readSharedCard);
  readSharedCard();
}

function mountSettingsPanelOverlay() {
  if (refs.settingsPanel.parentElement === document.body) return;
  document.body.append(refs.settingsPanel);
}

function mountMovieListImportDialog() {
  if (!refs.movieListImportDialog) {
    const dialog = document.createElement("dialog");
    dialog.id = "movieListImportDialog";
    dialog.className = "modal-dialog";
    dialog.setAttribute("aria-labelledby", "movieListImportTitle");
    dialog.innerHTML = movieListImportDialogMarkup();
    document.body.append(dialog);
  }

  refs.movieListImportDialog = document.querySelector("#movieListImportDialog");
  refs.movieListImportForm = document.querySelector("#movieListImportForm");
  refs.movieListImportClose = document.querySelector("#movieListImportClose");
  refs.movieListImportCancel = document.querySelector("#movieListImportCancel");
  refs.movieListCategory = document.querySelector("#movieListCategory");
  refs.movieListText = document.querySelector("#movieListText");
  refs.movieListPreview = document.querySelector("#movieListPreview");
}

function movieListImportDialogMarkup() {
  return `
    <form id="movieListImportForm" class="stacked-form movie-import-form" method="dialog">
      <div class="panel-heading">
        <div>
          <p class="eyebrow">Import elementi</p>
          <h2 id="movieListImportTitle">Importa da lista testuale</h2>
        </div>
        <button type="button" id="movieListImportClose" class="icon-button quiet" aria-label="Chiudi">x</button>
      </div>
      <label>
        Lista di destinazione
        <select id="movieListCategory" name="categoryId"></select>
      </label>
      <label>
        Testo da importare
        <textarea
          id="movieListText"
          name="movieListText"
          rows="10"
          placeholder="Ocean's 11 5.6&#10;Her&#10;Qualcuno volo sul nido del cuculo 8.7"
          required
        ></textarea>
      </label>
      <p id="movieListPreview" class="import-preview" aria-live="polite"></p>
      <div class="form-actions">
        <button type="button" id="movieListImportCancel" class="ghost-button full">${t("Annulla")}</button>
        <button type="submit" class="primary-button full">Importa</button>
      </div>
    </form>
  `;
}

function wireEvents() {
  for (const link of refs.sideLinks) {
    link.addEventListener("click", () => {
      closeMobileMenu();
      setView(link.dataset.view);
    });
  }

  refs.menuToggle.addEventListener("click", () => {
    setMobileMenuOpen(!document.body.classList.contains("menu-open"));
  });
  refs.menuScrim.addEventListener("click", closeMobileMenu);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeCategoryKindMenus();
      closeSettingsPanel();
      closeMobileMenu();
    }
  });
  document.querySelector(".sidebar").addEventListener("click", (event) => {
    if (event.target.closest("#menuToggle")) return;
    if (event.target.closest("#settingsToggle, #settingsPanel")) return;
    if (event.target.closest("button, .file-trigger")) closeMobileMenu();
  });
  document.addEventListener("pointerdown", (event) => {
    if (!event.target.closest("[data-kind-picker]")) closeCategoryKindMenus();
    if (refs.settingsPanel.hidden) return;
    if (event.target.closest("#settingsToggle, #settingsPanel")) return;
    closeSettingsPanel();
  });
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-kind-trigger]");
    if (trigger) {
      toggleCategoryKindMenu(trigger.closest("[data-kind-picker]"));
      return;
    }

    const option = event.target.closest("[data-kind-option]");
    if (option) {
      setCategoryKindValue(option.closest("[data-kind-picker]"), option.dataset.kind);
    }
  });
  document.addEventListener("input", (event) => {
    if (!event.target.matches("[data-kind-new]")) return;
    const value = event.target.value.trim();
    if (value) setCategoryKindValue(event.target.closest("[data-kind-picker]"), value, { keepNewInput: true });
  });
  refs.settingsToggle.addEventListener("click", () => {
    toggleSettingsPanel(refs.settingsPanel.hidden);
  });
  refs.settingsClose.addEventListener("click", closeSettingsPanel);
  refs.backToLibraryButton.addEventListener("click", closeEditor);
  refs.editCategoryButton.addEventListener("click", () => openSchemaEditor({ canCreateCategory: false }));
  refs.searchInput.addEventListener("input", renderCurrentView);
  refs.itemSortToolbar.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-sort-group]");
    if (!button) return;
    await state.catalog.setCategorySort(activeCategory().id, nextSortMode(activeCategorySort(activeCategory().id), button.dataset.sortGroup));
  });

  refs.newItemButton.addEventListener("click", () => openNewItem());
  refs.newCategoryItemButton.addEventListener("click", () => openNewItem());

  refs.quickAddCategory.addEventListener("click", async () => {
    await openSchemaEditor({ canCreateCategory: true });
    document.querySelector("#categoryName")?.focus();
  });

  refs.categoryForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (!String(data.name).trim()) return;
    try {
      await state.catalog.addCategory({
        ...data,
        fields: state.draftCategory?.fields
      });
      state.editingId = null;
      state.formCategoryId = activeCategory().id;
      state.editorMode = "schema";
      state.schemaCanCreateCategory = false;
      state.draftCategory = null;
      state.editingFieldId = null;
      form.reset();
      render();
    } catch (error) {
      alert(t(error.message));
    }
  });

  refs.categoryNameForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      if (data.name === categoryLabel(activeCategory().name)) data.name = activeCategory().name;
      await state.catalog.updateCategory(activeCategory().id, data);
    } catch (error) {
      alert(t(error.message));
    }
  });

  refs.deleteCategoryButton.addEventListener("click", async () => {
    const category = activeCategory();
    const confirmed = confirmIrreversibleDelete(t('Eliminare la categoria "{0}" e tutte le sue card?', categoryLabel(category.name)));
    if (!confirmed) return;
    try {
      state.editingId = null;
      state.formCategoryId = null;
      state.editingFieldId = null;
      await state.catalog.deleteCategory(category.id);
      await setView("library");
    } catch (error) {
      alert(t(error.message));
    }
  });

  refs.themeToggle.addEventListener("click", async () => {
    const order = ["system", "light", "dark"];
    const current = state.vault.preferences.theme;
    await state.catalog.setTheme(order[(order.indexOf(current) + 1) % order.length]);
  });

  refs.exportButton.addEventListener("click", async () => {
    const json = await state.catalog.exportJson();
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `remandio-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  });

  refs.importFile.addEventListener("change", async (event) => {
    const input = event.currentTarget;
    const [file] = input.files;
    if (!file) return;
    try {
      const { report } = await state.catalog.importJson(await file.text());
      state.editingId = null;
      state.formCategoryId = activeCategory().id;
      await setView(report.duplicatesFlagged ? "category" : "library");
      alert(importReportText(report));
    } catch (error) {
      alert(t(error.message));
    } finally {
      input.value = "";
    }
  });

  refs.movieListImportButton.addEventListener("click", openMovieListImportDialog);
  refs.movieListImportClose.addEventListener("click", () => refs.movieListImportDialog.close());
  refs.movieListImportCancel.addEventListener("click", () => refs.movieListImportDialog.close());
  refs.movieListText.addEventListener("input", renderMovieListImportPreview);
  refs.movieListImportForm.addEventListener("submit", submitMovieListImport);

  refs.fieldForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    try {
      if (state.schemaCanCreateCategory) {
        addDraftField(data);
        form.reset();
        form.elements.min.value = 0;
        form.elements.max.value = 10;
        form.elements.step.value = 0.5;
        renderSchema();
        return;
      }
      await state.catalog.addField(activeCategory().id, data);
      form.reset();
      form.elements.min.value = 0;
      form.elements.max.value = 10;
      form.elements.step.value = 0.5;
    } catch (error) {
      alert(t(error.message));
    }
  });

  refs.itemForm.addEventListener("input", captureItemDraft);
  refs.itemForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const categoryId = refs.itemForm.elements.categoryId.value;
    const category = state.vault.categories.find((candidate) => candidate.id === categoryId);
    const formValues = readItemForm(category);
    const editedItemId = state.editingId;

    try {
      await state.catalog.upsertItem(category.id, formValues, state.editingId);
      resetItemDraft();
      state.editingId = null;
      state.formCategoryId = category.id;
      state.pendingScrollItemId = editedItemId;
      await state.catalog.setActiveCategory(category.id);
      await setView("category");
    } catch (error) {
      alert(t(error.message));
    }
  });
}

function render() {
  applyTheme();
  renderShell();
  renderCurrentView();
  renderEditorMode();
  if (activeView() === "editor") {
    if (state.editorMode === "item") renderForm();
    else renderSchema();
  }
}

function renderShell() {
  const view = activeView();
  refs.libraryView.hidden = view !== "library";
  refs.categoryView.hidden = view !== "category";
  refs.editorView.hidden = view !== "editor";

  for (const link of refs.sideLinks) {
    link.classList.toggle("active", link.dataset.view === view);
  }

  refs.themeToggle.textContent = `${t("Tema")}: ${t(themeLabel(state.vault.preferences.theme))}`;
  renderCategories();
}

function renderEditorMode() {
  const editingItem = state.vault.items.find((item) => item.id === state.editingId);
  const itemMode = state.editorMode === "item";
  refs.entryPanel.hidden = !itemMode;
  refs.schemaPanel.hidden = itemMode;
  refs.backToLibraryButton.textContent = t("Chiudi");
}

function renderCurrentView() {
  const view = activeView();
  if (view === "library") {
    renderLibrary();
    return;
  }
  if (view === "category") {
    renderCategoryHeader();
    renderItems();
  }
}

function renderCategories() {
  refs.categoryNav.replaceChildren();
  const activeId = activeCategory().id;

  for (const category of state.vault.categories) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = category.id === activeId ? "category-pill active" : "category-pill";
    button.style.setProperty("--category-color", category.color);
    button.innerHTML = `
      <span class="category-icon">${categoryIcon(category)}</span>
      <span>${escapeHtml(categoryLabel(category.name))}</span>
      <strong>${countItems(category.id)}</strong>
    `;
    button.addEventListener("click", async () => {
      state.editingId = null;
      state.formCategoryId = category.id;
      state.editingFieldId = null;
      await state.catalog.setActiveCategory(category.id);
      await setView("category");
    });
    refs.categoryNav.append(button);
  }
}

function renderLibrary() {
  const query = searchQuery();
  const categories = state.vault.categories.filter((category) => !query || categoryMatchesQuery(category, query));
  refs.libraryGrid.replaceChildren();

  for (const category of categories) {
    refs.libraryGrid.append(categoryTile(category));
  }
}

function renderCategoryHeader() {
  const category = activeCategory();
  refs.activeCategoryTitle.textContent = categoryLabel(category.name);
  refs.activeCategoryKind.textContent = categoryKindLabel(category.kind);
  refs.itemsSummary.textContent = `${countItems(category.id)} ${countItems(category.id) === 1 ? t("elemento") : t("elementi")}`;
  renderSortToolbar(activeCategorySort(category.id));

  const duplicates = category.id === "duplicates-review" ? countItems(category.id) : 0;
  const inbox = state.vault.items.filter(item => item.categoryId === category.id && item.sharedFrom);
  if (inbox.length) {
    const count = reason => inbox.filter(item => item.sharedFrom.reason === reason).length;
    refs.duplicateNotice.hidden = false;
    refs.duplicateNotice.textContent = [
      count("duplicate") && `${t("Possibili duplicati")}: ${count("duplicate")}`,
      count("missing") && `${t("Categoria inesistente")}: ${count("missing")}`,
      count("saved") && `${t("Lasciati in Condivisi")}: ${count("saved")}`
    ].filter(Boolean).join(" · ");
    return;
  }
  refs.duplicateNotice.hidden = duplicates === 0;
  refs.duplicateNotice.textContent = duplicates
    ? `${t("Possibili duplicati")}: ${duplicates}`
    : "";
}

function renderItems() {
  const category = activeCategory();
  const query = searchQuery();
  const items = state.vault.items
    .filter((item) => item.categoryId === category.id)
    .filter((item) => !query || itemMatchesQuery(item, query))
    .sort((a, b) => compareItems(a, b, category, activeCategorySort(category.id)));

  refs.itemList.replaceChildren();
  if (!items.length) {
    refs.itemList.append(document.querySelector("#emptyStateTemplate").content.cloneNode(true));
    return;
  }

  for (const item of items) {
    refs.itemList.append(itemCard(item, category));
  }
  scrollPendingItemIntoView();
}

function renderForm() {
  const editingItem = state.vault.items.find((item) => item.id === state.editingId);
  const category = state.vault.categories.find((candidate) => candidate.id === (state.formCategoryId || editingItem?.categoryId)) ?? activeCategory();
  const formItem = state.itemDraft ? {
    ...state.itemDraft,
    ...(state.itemDraftValues[category.id] ? { categoryId: category.id, values: state.itemDraftValues[category.id] } : {})
  } : editingItem;
  state.formCategoryId = category.id;
  refs.entryTitle.textContent = editingItem ? t("Modifica elemento") : t("Aggiungi elemento");
  refs.itemHeaderSubmitButton.textContent = editingItem ? t("Salva") : t("Aggiungi");
  refs.itemForm.style.removeProperty("padding-bottom");
  refs.itemForm.replaceChildren();

  refs.itemForm.append(
    fieldShell(t("Titolo"), inputElement("text", "title", formItem?.title ?? "", { placeholder: t("Titolo"), required: true })),
    fieldShell(t("Categoria"), categorySelect(category.id)),
    fieldShell(t("Completato"), doneCheckbox(formItem?.status === "done"))
  );

  for (const field of category.fields) {
    const value = fieldValueForForm(field, category, formItem);
    refs.itemForm.append(fieldShell(fieldLabel(field), controlForField(field, value)));
  }

  const actions = document.createElement("div");
  actions.className = "form-actions";

  const clear = document.createElement("button");
  clear.type = "button";
  clear.className = "ghost-button full";
  clear.textContent = t("Pulisci");
  clear.addEventListener("click", () => {
    resetItemDraft();
    state.editingId = null;
    state.formCategoryId = activeCategory().id;
    renderForm();
  });

  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "primary-button full";
  submit.textContent = editingItem ? t("Salva modifiche") : t("Aggiungi alla lista");
  if (editingItem) {
    actions.classList.add("item-edit-actions");
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "trash-button";
    remove.title = t("Elimina elemento");
    remove.setAttribute("aria-label", remove.title);
    remove.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 11v6M14 11v6"/></svg>';
    remove.addEventListener("click", async () => {
      if (!confirm(t("Eliminare “{0}” dall’archivio?", editingItem.title))) return;
      await state.catalog.deleteItem(editingItem.id);
      resetItemDraft();
      state.formCategoryId = editingItem.categoryId;
      await closeEditor();
    });
    clear.className = "ghost-button";
    clear.title = t("Pulisci");
    clear.setAttribute("aria-label", clear.title);
    clear.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 21h13M8 21l-5-5a2 2 0 0 1 0-3L13 3a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3L11 21M7 9l8 8"/></svg>';
    actions.append(remove);
  }
  actions.append(clear, submit);
  refs.itemForm.append(actions);
}

function renderSchema() {
  const previewMode = state.schemaCanCreateCategory;
  const category = previewMode ? draftCategory() : activeCategory();
  const editingField = category.fields.find((field) => field.id === state.editingFieldId);
  const detailMode = Boolean(editingField);
  refs.editCategoryName.value = categoryLabel(category.name);
  refs.editCategoryTag.value = categoryIcon(category);
  refs.editCategoryKind.value = editableCategoryKind(category.kind);
  renderCategoryKindPickers();
  setCategoryKindPickerDisabled(refs.editCategoryKind.closest("[data-kind-picker]"), category.kind === "review");
  refs.categoryNameForm.hidden = detailMode || state.schemaCanCreateCategory;
  refs.categoryForm.hidden = detailMode || !state.schemaCanCreateCategory;
  refs.schemaFields.hidden = detailMode;
  refs.fieldForm.hidden = detailMode;
  refs.fieldDetail.hidden = !detailMode;
  refs.schemaFields.replaceChildren();
  refs.fieldDetail.replaceChildren();

  if (detailMode) {
    renderFieldDetail(category, editingField);
    return;
  }

  category.fields.forEach((field, index) => {
    const row = document.createElement("div");
    row.className = "schema-row";
    row.dataset.fieldId = field.id;
    row.dataset.index = String(index);
    row.innerHTML = `
      <div>
        <strong>${escapeHtml(fieldLabel(field))}</strong>
        <span>${fieldTypeLabel(field)}${field.type === "rating" ? ` ${formatScore(field.min)}-${formatScore(field.max)}` : ""}</span>
      </div>
      <span class="drag-handle" aria-hidden="true">=</span>
    `;
    row.setAttribute("role", "button");
    row.tabIndex = 0;
    row.addEventListener("click", () => {
      if (state.suppressFieldClick) return;
      state.editingFieldId = field.id;
      renderSchema();
    });
    row.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      state.editingFieldId = field.id;
      renderSchema();
    });
    attachFieldDrag(row, category, field);
    refs.schemaFields.append(row);
  });
}

function renderFieldDetail(category, field) {
  const previewMode = state.schemaCanCreateCategory;
  const form = document.createElement("form");
  form.className = "stacked-form small-form";
  form.innerHTML = `
    <div class="panel-heading field-detail-heading">
      <div>
        <p class="eyebrow">${fieldTypeLabel(field)}</p>
        <h3>${escapeHtml(fieldLabel(field))}</h3>
      </div>
      <button type="button" class="ghost-button compact" data-action="back">${t("Campi")}</button>
    </div>
    <label>
      ${t("Nome campo")}
      <input name="label" type="text" value="${escapeHtml(fieldLabel(field))}" required />
    </label>
    <label>
      ${t("Tipo")}
      <input type="text" value="${fieldTypeLabel(field)}" disabled />
    </label>
    ${field.type === "rating" ? ratingSettingsMarkup(field) : ""}
    <div class="danger-save-row">
      <button type="button" class="trash-button" data-action="delete" aria-label="${t("Elimina campo")}">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 6h18" />
          <path d="M8 6V4h8v2" />
          <path d="M6 6l1 15h10l1-15" />
          <path d="M10 11v6" />
          <path d="M14 11v6" />
        </svg>
      </button>
      <button type="submit" class="primary-button full">${t("Salva campo")}</button>
    </div>
  `;

  form.querySelector('[data-action="back"]').addEventListener("click", () => {
    state.editingFieldId = null;
    renderSchema();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    try {
      if (data.label === fieldLabel(field)) data.label = field.label;
      if (previewMode) {
        updateDraftField(field.id, data);
        state.editingFieldId = field.id;
        renderSchema();
        return;
      }
      await state.catalog.updateField(category.id, field.id, data);
      state.editingFieldId = field.id;
    } catch (error) {
      alert(t(error.message));
    }
  });

  const deleteButton = form.querySelector('[data-action="delete"]');
  deleteButton?.addEventListener("click", async () => {
    const confirmed = confirmIrreversibleDelete(t('Eliminare il campo "{0}"?', fieldLabel(field)));
    if (!confirmed) return;
    try {
      if (previewMode) {
        removeDraftField(field.id);
        state.editingFieldId = null;
        renderSchema();
        return;
      }
      await state.catalog.removeField(category.id, field.id);
      state.editingFieldId = null;
      return;
    } catch (error) {
      alert(t(error.message));
    }
  });

  refs.fieldDetail.append(form);
}

function ratingSettingsMarkup(field) {
  return `
    <div class="range-row">
      <label>
        Min
        <input name="min" type="number" value="${escapeHtml(field.min ?? 0)}" step="0.1" />
      </label>
      <label>
        Max
        <input name="max" type="number" value="${escapeHtml(field.max ?? 10)}" step="0.1" />
      </label>
      <label>
        ${t("Step")}
        <input name="step" type="number" value="${escapeHtml(field.step ?? 0.5)}" step="0.1" />
      </label>
    </div>
  `;
}

function draftCategory() {
  state.draftCategory ??= createCategory({ name: "Nuova categoria", tag: "new" });
  return state.draftCategory;
}

function addDraftField(fieldDraft) {
  const category = draftCategory();
  const field = createField(fieldDraft);
  if (category.fields.some((candidate) => textKey(candidate.label) === textKey(field.label))) {
    throw new Error("Campo gia presente in questa categoria.");
  }

  const usedFieldIds = new Set(category.fields.map((candidate) => candidate.id));
  category.fields = [
    ...category.fields,
    {
      ...field,
      id: makeUniqueId(field.id, usedFieldIds),
      custom: true
    }
  ];
}

function updateDraftField(fieldId, fieldDraft) {
  const category = draftCategory();
  const existing = category.fields.find((field) => field.id === fieldId);
  if (!existing) throw new Error("Campo non trovato.");

  const updated = {
    ...existing,
    label: String(fieldDraft.label || "").trim()
  };
  if (!updated.label) throw new Error("Il nome del campo e obbligatorio.");

  if (existing.type === "rating" || existing.type === "number") {
    updated.min = Number(fieldDraft.min ?? existing.min ?? 0);
    updated.max = Number(fieldDraft.max ?? existing.max ?? 10);
    updated.step = Number(fieldDraft.step ?? existing.step ?? 1);
  }

  if (category.fields.some((field) => field.id !== fieldId && textKey(field.label) === textKey(updated.label))) {
    throw new Error("Campo gia presente in questa categoria.");
  }

  category.fields = category.fields.map((field) => (field.id === fieldId ? updated : field));
}

function removeDraftField(fieldId) {
  const category = draftCategory();
  category.fields = category.fields.filter((candidate) => candidate.id !== fieldId);
}

function moveDraftField(fieldId, targetIndex) {
  const category = draftCategory();
  const fromIndex = category.fields.findIndex((field) => field.id === fieldId);
  if (fromIndex < 0) return;
  const fields = [...category.fields];
  const [field] = fields.splice(fromIndex, 1);
  fields.splice(Math.max(0, Math.min(targetIndex, fields.length)), 0, field);
  category.fields = fields;
  renderSchema();
}

function attachFieldDrag(row, category, field) {
  let holdTimer = null;
  row.draggable = false;

  row.addEventListener("pointerdown", () => {
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      row.draggable = true;
      row.classList.add("ready-to-drag");
    }, 220);
  });

  for (const eventName of ["pointerup", "pointercancel", "pointerleave"]) {
    row.addEventListener(eventName, () => {
      clearTimeout(holdTimer);
      if (!state.draggingFieldId) {
        row.draggable = false;
        row.classList.remove("ready-to-drag");
      }
    });
  }

  row.addEventListener("dragstart", (event) => {
    if (!row.draggable) {
      event.preventDefault();
      return;
    }
    state.draggingFieldId = field.id;
    state.suppressFieldClick = true;
    row.classList.add("dragging");
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", field.id);
  });

  row.addEventListener("dragover", (event) => {
    if (!state.draggingFieldId || state.draggingFieldId === field.id) return;
    event.preventDefault();
    row.classList.add("drop-target");
  });

  row.addEventListener("dragleave", () => row.classList.remove("drop-target"));

  row.addEventListener("drop", async (event) => {
    event.preventDefault();
    row.classList.remove("drop-target");
    const draggedId = event.dataTransfer.getData("text/plain") || state.draggingFieldId;
    if (!draggedId || draggedId === field.id) return;
    try {
      if (state.schemaCanCreateCategory) {
        moveDraftField(draggedId, Number(row.dataset.index));
        return;
      }
      await state.catalog.moveField(category.id, draggedId, Number(row.dataset.index));
    } catch (error) {
      alert(t(error.message));
    }
  });

  row.addEventListener("dragend", () => {
    row.draggable = false;
    row.classList.remove("ready-to-drag", "dragging");
    state.draggingFieldId = null;
    setTimeout(() => {
      state.suppressFieldClick = false;
    }, 0);
  });
}

function categoryTile(category) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "library-tile";
  button.style.setProperty("--category-color", category.color);
  button.innerHTML = `
    <span class="tile-icon">${categoryIcon(category)}</span>
    <strong>${escapeHtml(categoryLabel(category.name))}</strong>
    <span>${countItems(category.id)} ${countItems(category.id) === 1 ? t("elemento") : t("elementi")}</span>
  `;
  button.addEventListener("click", async () => {
    state.editingFieldId = null;
    await state.catalog.setActiveCategory(category.id);
    await setView("category");
  });
  return button;
}

function cardSearchButton(title, categoryName) {
  const search = document.createElement("button");
  search.type = "button";
  search.className = "ghost-button compact card-search-button";
  search.setAttribute("aria-label", `${t("Cerca")} ${title} ${categoryLabel(categoryName)}`);
  search.title = t("Cerca sul web");
  search.innerHTML = `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="6"></circle>
      <path d="m16 16 4 4"></path>
    </svg>
  `;
  search.addEventListener("click", () => {
    const params = new URLSearchParams({ q: `${title} ${categoryName}` });
    window.open(`https://www.google.com/search?${params.toString()}`, "_blank", "noopener,noreferrer");
  });

  return search;
}

function itemCard(item, category) {
  const source = item.sharedFrom?.category || category.name;
  const reasons = { duplicate: "Possibile duplicato", missing: "Categoria inesistente", saved: "Lasciato in Condivisi" };
  const article = document.createElement("article");
  const score = averageRating(category, item);
  const scoreLabel = score === null ? "-" : formatScore(score);
  article.className = "memory-card";
  article.dataset.itemId = item.id;
  article.classList.toggle("is-done", item.status === "done");
  article.style.setProperty("--category-color", category.color);

  const detailsId = `details-${item.id}`;
  const metaFields = category.fields.filter((field) => item.values[field.id] !== "" && item.values[field.id] !== undefined);

  article.innerHTML = `
    <button type="button" class="card-summary" aria-expanded="false" aria-controls="${detailsId}">
      <span>
        <span class="status-badge" aria-label="${item.status === "done" ? t("Completato") : t("Da completare")}">${item.status === "done" ? "✓" : ""}</span>
        <strong>${escapeHtml(item.title)}</strong>

      </span>
      <span class="score-pill" style="${scoreBadgeStyle(score)}" aria-label="${score === null ? t("Nessun voto") : t("Voto {0} su 10", scoreLabel)}">${scoreLabel}</span>
    </button>
    ${item.sharedFrom ? `<small class="shared-reason">${t(reasons[item.sharedFrom.reason])} · ${escapeHtml(categoryLabel(source))}</small>` : ""}
    <div id="${detailsId}" class="card-details" hidden>
      <div class="card-info">
        <dl class="meta-list">
          ${metaFields.map((field) => detailRow(field, item.values[field.id])).join("")}
        </dl>
      </div>
      <div class="card-actions"></div>
    </div>
  `;

  const summary = article.querySelector(".card-summary");
  const details = article.querySelector(".card-details");
  const preview = attachPreview(details, item.title, source, { year: item.values.year, director: item.values.director });
  summary.addEventListener("click", () => {
    if (Number(article.dataset.swipedUntil || 0) > Date.now()) return;
    const open = details.hidden;
    details.hidden = !open;
    preview(open);
    summary.setAttribute("aria-expanded", String(open));
  });
  attachSwipeStatus(article, item);

  const actions = article.querySelector(".card-actions");
  const search = cardSearchButton(item.title, source);
  const edit = document.createElement("button");
  edit.type = "button";
  edit.className = "ghost-button compact";
  edit.textContent = t("Modifica");
  edit.addEventListener("click", () => {
    state.editingId = item.id;
    state.formCategoryId = item.categoryId;
    openItemEditor();
    refs.entryPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  const share = document.createElement("button");
  share.type = "button";
  share.className = "ghost-button compact";
  share.textContent = t("Condividi");
  share.title = t("Condividi tutti i dettagli, incluse le note");
  let prepared;
  summary.addEventListener("click", () => {
    if (details.hidden || prepared) return;
    const fields = metaFields.map(field => [field.label, String(displayValue(field, item.values[field.id]))])
      .filter(([, value]) => value !== "");
    // Prepare on expansion so the share tap retains native user activation.
    prepared = packCard([source, item.title, item.status, fields]).catch(() => null);
  });
  share.onclick = async () => shareLink(share, item.title, withPoster(await prepared, await preview.choice()));
  actions.append(edit, share, search);
  return article;
}

function scoreBadgeStyle(score) {
  if (score === null) {
    return "--score-border: rgba(255, 255, 255, 0.15); --score-text: rgba(255, 255, 255, 0.68);";
  }

  const normalized = Math.max(0, Math.min(10, Number(score)));
  const progress = Math.max(0, (normalized - 6) / 4);
  const color =
    normalized <= 6
      ? "rgba(255, 255, 255, 0.18)"
      : `color-mix(in srgb, rgba(255, 255, 255, 0.24), hsl(270 84% 68%) ${Math.round(progress * 100)}%)`;

  return `--score-border: ${color}; --score-text: rgba(255, 255, 255, ${normalized > 6 ? "0.90" : "0.68"});`;
}

function attachSwipeStatus(article, item) {
  const summary = article.querySelector(".card-summary");
  const indicator = document.createElement("span");
  indicator.className = "swipe-indicator";
  indicator.setAttribute("aria-hidden", "true");
  summary.append(indicator);
  let gesture;
  let confirming = false;

  function reset() {
    gesture = null;
    article.classList.remove("lifted", "dragging-card", "ready", "leftward");
    article.style.removeProperty("--drag");
    article.style.removeProperty("--progress");
  }

  summary.addEventListener("pointerdown", event => {
    if (confirming || !event.isPrimary || event.button !== 0) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, direction: 0 };
    article.classList.add("lifted");
    summary.setPointerCapture(event.pointerId);
  });

  summary.addEventListener("pointermove", event => {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.direction) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.3) return reset();
      gesture.direction = Math.sign(dx);
      const right = gesture.direction > 0;
      const available = right ? window.innerWidth - gesture.x : gesture.x;
      const width = summary.clientWidth;
      gesture.threshold = Math.min(280, width * .63, Math.max(width * .48, available - 24));
      indicator.textContent = right ? t("Visto") + " →" : "← " + t("Non visto");
      article.classList.toggle("leftward", !right);
      article.classList.add("dragging-card");
    }
    const distance = Math.max(0, dx * gesture.direction);
    const fraction = Math.min(1, distance / gesture.threshold);
    const progress = Math.log1p(3 * fraction) / Math.log(4);
    article.style.setProperty("--progress", progress);
    article.style.setProperty("--drag", gesture.direction * progress * 16 + "px");
    article.classList.toggle("ready", fraction === 1);
  });

  summary.addEventListener("pointerup", async event => {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const done = gesture.direction > 0;
    const commit = gesture.direction && dx * gesture.direction >= gesture.threshold;
    const dragged = Boolean(gesture.direction);
    const offset = article.style.getPropertyValue("--drag");
    if (dragged) article.dataset.swipedUntil = String(Date.now() + 350);
    reset();
    if (!dragged) return;
    const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!commit) {
      if (motion) article.animate([
        { translate: offset + " -4px" },
        { translate: (done ? "-3px" : "3px") + " 0px", offset: .65 },
        { translate: "0px 0px" }
      ], { duration: 280, easing: "ease-out" });
      return;
    }

    confirming = true;
    article.dataset.swipedUntil = String(Date.now() + 900);
    article.classList.add("swipe-confirmed");
    article.classList.toggle("marked-done", done);
    indicator.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="20"/>
      <path pathLength="1" d="${done ? "M13 24l8 8 15-17" : "M15 24h18"}"/>
    </svg>`;
    indicator.append(t(done ? "Visto" : "Non visto"));
    try {
      // Play before saving, since sorting can move the card after a status change.
      if (motion) {
        article.animate([
          { scale: "1.012" },
          { scale: "1.038", offset: .32 },
          { scale: ".987", offset: .72 },
          { scale: "1" }
        ], { duration: 390, easing: "ease-in-out" });
      }
      await new Promise(resolve => setTimeout(resolve, 850));
      if (done !== (item.status === "done")) await state.catalog.setItemDone(item.id, done);
    } finally {
      article.classList.remove("swipe-confirmed", "marked-done");
      confirming = false;
    }
  });
  for (const type of ["pointercancel", "lostpointercapture"]) {
    summary.addEventListener(type, event => {
      if (gesture?.id === event.pointerId) reset();
    });
  }
}

function detailRow(field, value) {
  const shown = displayValue(field, value);
  if (shown === "" || shown === undefined) return "";
  return `<div class="${isWideField(field) ? "meta-wide" : ""}"><dt>${escapeHtml(fieldLabel(field))}</dt><dd>${escapeHtml(shown === exampleNote ? t(shown) : shown)}</dd></div>`;
}

function isWideField(field) {
  return field.type === "textarea" || textKey(field.id).includes("notes") || textKey(field.label).includes("note");
}

function fieldShell(label, control) {
  if (control.classList.contains("rating-control")) {
    const wrapper = document.createElement("div");
    wrapper.className = "form-field";
    const caption = document.createElement("label");
    const range = control.querySelector("input");
    range.id = `item-rating-${range.name}`;
    caption.htmlFor = range.id;
    caption.textContent = label;
    wrapper.append(caption, control);
    return wrapper;
  }
  const wrapper = document.createElement("label");
  wrapper.append(label, control);
  return wrapper;
}

function inputElement(type, name, value, attrs = {}) {
  const input = document.createElement("input");
  input.type = type;
  input.name = name;
  Object.entries(attrs).forEach(([key, attrValue]) => input.setAttribute(key, attrValue));
  input.value = value ?? "";
  return input;
}

function categorySelect(selectedId) {
  const select = document.createElement("select");
  select.name = "categoryId";
  for (const category of state.vault.categories) {
    const option = document.createElement("option");
    option.value = category.id;
    option.textContent = categoryLabel(category.name);
    option.selected = category.id === selectedId;
    select.append(option);
  }
  select.addEventListener("change", () => {
    captureItemDraft();
    state.formCategoryId = select.value;
    renderForm();
  });
  return select;
}

function fieldValueForForm(field, targetCategory, editingItem) {
  if (!editingItem) return "";
  if (editingItem.categoryId === targetCategory.id) {
    return editingItem.values[field.id] ?? "";
  }

  if (field.id in editingItem.values) {
    return editingItem.values[field.id];
  }

  const sourceCategory = state.vault.categories.find((category) => category.id === editingItem.categoryId);
  const sourceField = sourceCategory?.fields.find((candidate) => textKey(candidate.label) === textKey(field.label));
  return sourceField ? editingItem.values[sourceField.id] ?? "" : "";
}

function doneCheckbox(checked) {
  const input = document.createElement("input");
  input.type = "checkbox";
  input.name = "isDone";
  input.checked = checked;
  return input;
}

function controlForField(field, value) {
  if (field.type === "textarea") {
    const textarea = document.createElement("textarea");
    textarea.name = field.id;
    textarea.rows = 4;
    textarea.value = displayValue(field, value);
    if (value === exampleNote) {
      textarea.value = t(exampleNote);
      textarea.dataset.example = "true";
    }
    return textarea;
  }

  if (field.type === "rating") {
    const group = document.createElement("div");
    group.className = "rating-control";
    const range = inputElement("range", field.id, value === "" || value === undefined ? field.min : value, {
      min: field.min,
      max: field.max,
      step: field.step
    });
    const output = document.createElement("output");
    range.dataset.empty = String(value === "" || value == null);
    range.setAttribute("inputmode", "none");
    output.textContent = range.dataset.empty === "true" ? "-" : range.value;
    range.addEventListener("pointerdown", (event) => {
      if (event.pointerType !== "touch") return;
      const focused = document.activeElement;
      if (!refs.itemForm.contains(focused) || !focused.matches("input[type=text], input[type=number], textarea")) return;
      keepRatingInPlace(range);
      focused.blur();
    });
    const assignRating = () => {
      range.dataset.empty = "false";
      output.textContent = range.value;
      refs.itemForm.elements.isDone.checked = true;
    };
    range.addEventListener("input", assignRating);
    range.addEventListener("pointerup", () => {
      assignRating();
      captureItemDraft();
    });
    group.append(range, output);
    return group;
  }

  if (field.type === "number") {
    return inputElement("number", field.id, displayValue(field, value), {
      min: field.min,
      max: field.max,
      step: field.step
    });
  }

  if (field.type === "date") return inputElement("date", field.id, displayValue(field, value));

  return inputElement("text", field.id, displayValue(field, value), {
    placeholder: field.type === "tags" ? "thriller, noir, 2026" : fieldLabel(field)
  });
}

function keepRatingInPlace(range) {
  const viewport = window.visualViewport;
  const page = document.scrollingElement;
  if (!viewport || viewport.scale !== 1 || page.clientHeight - viewport.height < 80) return;

  const top = range.getBoundingClientRect().top - viewport.offsetTop;
  let frame;
  const restorePosition = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (!range.isConnected || !range.getClientRects().length) return;
      const targetScroll = window.scrollY + range.getBoundingClientRect().top - viewport.offsetTop - top;
      const missingSpace = Math.ceil(targetScroll - (page.scrollHeight - page.clientHeight));
      if (missingSpace > 0) {
        const currentPadding = parseFloat(getComputedStyle(refs.itemForm).paddingBottom);
        refs.itemForm.style.paddingBottom = `${currentPadding + missingSpace}px`;
      }
      window.scrollTo({ top: targetScroll, behavior: "instant" });
    });
  };
  viewport.addEventListener("resize", restorePosition);
  viewport.addEventListener("scroll", restorePosition);
  setTimeout(() => {
    viewport.removeEventListener("resize", restorePosition);
    viewport.removeEventListener("scroll", restorePosition);
  }, 650);
}

function readItemForm(category) {
  const data = new FormData(refs.itemForm);
  const values = {};
  for (const field of category.fields) {
    const control = refs.itemForm.elements.namedItem(field.id);
    if (control?.dataset.example && control.value === t(exampleNote)) {
      values[field.id] = exampleNote;
      continue;
    }
    values[field.id] = field.type === "rating" && control?.dataset.empty === "true" ? "" : serializeValue(field, data.get(field.id));
  }

  return {
    title: data.get("title"),
    status: data.get("isDone") === "on" ? "done" : "planned",
    values
  };
}

function captureItemDraft() {
  const category = state.vault.categories.find((candidate) => candidate.id === state.formCategoryId);
  if (!category || !refs.itemForm.elements.title) return;
  state.itemDraft = { ...readItemForm(category), categoryId: category.id };
  state.itemDraftValues[category.id] = state.itemDraft.values;
}

function resetItemDraft() {
  state.itemDraft = null;
  state.itemDraftValues = {};
}

async function setView(view) {
  closeMobileMenu();
  await state.catalog.setView(view);
}

async function closeEditor() {
  if (state.editorMode === "schema" && state.schemaCanCreateCategory) {
    state.editingId = null;
    state.formCategoryId = null;
    state.draftCategory = null;
    state.editingFieldId = null;
    await setView("library");
    return;
  }

  const editingItem = state.vault.items.find((item) => item.id === state.editingId);
  const targetCategoryId = editingItem?.categoryId || state.formCategoryId || activeCategory().id;
  if (editingItem) state.pendingScrollItemId = editingItem.id;

  state.editingId = null;
  state.draftCategory = null;
  state.editingFieldId = null;
  state.formCategoryId = targetCategoryId;
  await state.catalog.setActiveCategory(targetCategoryId);
  await setView("category");
}

function scrollPendingItemIntoView() {
  if (!state.pendingScrollItemId) return;
  const selector = `.memory-card[data-item-id="${CSS.escape(state.pendingScrollItemId)}"]`;
  const target = refs.itemList.querySelector(selector);
  if (!target) {
    state.pendingScrollItemId = null;
    return;
  }

  state.pendingScrollItemId = null;
  requestAnimationFrame(() => {
    target.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

async function openItemEditor() {
  resetItemDraft();
  state.editorMode = "item";
  state.schemaCanCreateCategory = false;
  state.draftCategory = null;
  state.editingFieldId = null;
  state.formCategoryId = activeCategory().id;
  await setView("editor");
}

async function openSchemaEditor({ canCreateCategory = false } = {}) {
  state.editingId = null;
  state.formCategoryId = activeCategory().id;
  state.editorMode = "schema";
  state.schemaCanCreateCategory = canCreateCategory;
  state.draftCategory = canCreateCategory ? createCategory({ name: "Nuova categoria", tag: "new" }) : null;
  state.editingFieldId = null;
  await setView("editor");
}

async function openNewItem() {
  state.editingId = null;
  state.formCategoryId = activeCategory().id;
  await openItemEditor();
}

function closeMobileMenu() {
  setMobileMenuOpen(false);
}

function setMobileMenuOpen(isOpen) {
  document.body.classList.toggle("menu-open", isOpen);
  refs.menuToggle.setAttribute("aria-expanded", String(isOpen));
  refs.menuScrim.hidden = !isOpen;
  if (!isOpen) closeSettingsPanel();
}

function toggleSettingsPanel(isOpen) {
  refs.settingsPanel.hidden = !isOpen;
  refs.settingsToggle.setAttribute("aria-expanded", String(isOpen));
  document.body.classList.toggle("settings-open", isOpen);
}

function closeSettingsPanel() {
  toggleSettingsPanel(false);
}

function activeView() {
  return state.vault.preferences.activeView || "library";
}

function activeCategory() {
  return state.catalog.getActiveCategory();
}

function countItems(categoryId) {
  return state.vault.items.filter((item) => item.categoryId === categoryId).length;
}

function activeCategorySort(categoryId) {
  return normalizeSortMode(state.vault.preferences.categorySorts?.[categoryId]);
}

function nextSortMode(currentMode, group) {
  const cycle = {
    title: ["title-asc", "title-desc"],
    status: ["status-planned-first", "status-done-first"],
    rating: ["rating-desc", "rating-asc"],
    latest: ["updated-desc", "updated-asc"],
    created: ["created-desc", "created-asc"]
  }[group];
  if (!cycle) return currentMode;
  return currentMode === cycle[0] ? cycle[1] : cycle[0];
}

function renderSortToolbar(sortMode) {
  for (const button of refs.itemSortToolbar.querySelectorAll("[data-sort-group]")) {
    const group = button.dataset.sortGroup;
    const active = sortGroup(sortMode) === group;
    button.classList.toggle("active", active);
    button.querySelector(".sort-arrow").textContent = active ? sortArrow(sortMode) : "-";
    button.setAttribute("aria-pressed", String(active));
    button.title = t(sortTitle(group, active ? sortMode : null));
    button.setAttribute("aria-label", button.title);
  }
}

function sortGroup(sortMode) {
  if (sortMode.startsWith("title-")) return "title";
  if (sortMode.startsWith("status-")) return "status";
  if (sortMode.startsWith("rating-")) return "rating";
  if (sortMode.startsWith("created-")) return "created";
  return "latest";
}

function sortArrow(sortMode) {
  if (sortMode.endsWith("-asc") || sortMode === "status-planned-first") return "^";
  return "v";
}

function sortTitle(group, sortMode) {
  if (sortMode === "title-desc") return "Alfabetico: Z-A";
  if (sortMode === "status-done-first") return "Completati prima";
  if (sortMode === "rating-asc") return "Voto basso prima";
  if (sortMode === "updated-asc") return "Ultima modifica, dalla meno recente";
  if (sortMode === "created-asc") return "Creazione, dalla meno recente";
  const labels = {
    title: "Alfabetico: A-Z",
    status: "Non completati prima",
    rating: "Voto alto prima",
    latest: "Ultima modifica, dalla più recente",
    created: "Creazione, dalla più recente"
  };
  return labels[group] || "Ordina";
}

function compareItems(left, right, category, sortMode) {
  const byTitle = () => titleCollator.compare(left.title, right.title);
  const byUpdatedDesc = () => compareDateDesc(left.updatedAt, right.updatedAt) || byTitle();

  if (sortMode === "title-asc") return byTitle() || byUpdatedDesc();
  if (sortMode === "title-desc") return -byTitle() || byUpdatedDesc();
  if (sortMode === "created-desc" || sortMode === "created-asc") {
    if (!left.createdAt || !right.createdAt) {
      return Number(Boolean(right.createdAt)) - Number(Boolean(left.createdAt)) || byTitle();
    }
    const direction = sortMode === "created-asc" ? -1 : 1;
    return direction * compareDateDesc(left.createdAt, right.createdAt) || byTitle();
  }
  if (sortMode === "updated-asc") return -compareDateDesc(left.updatedAt, right.updatedAt) || byTitle();
  if (sortMode === "status-planned-first") return compareStatus(left, right, false) || byUpdatedDesc();
  if (sortMode === "status-done-first") return compareStatus(left, right, true) || byUpdatedDesc();
  if (sortMode === "rating-asc") return compareRating(left, right, category, true) || byTitle();
  if (sortMode === "rating-desc") return compareRating(left, right, category, false) || byTitle();
  return byUpdatedDesc();
}

function compareDateDesc(leftDate, rightDate) {
  const leftTime = leftDate ? Date.parse(leftDate) : -Infinity;
  const rightTime = rightDate ? Date.parse(rightDate) : -Infinity;
  return leftTime === rightTime ? 0 : rightTime - leftTime;
}

function compareStatus(left, right, doneFirst) {
  const rank = (item) => {
    if (item.status === "done") return doneFirst ? 0 : 1;
    return doneFirst ? 1 : 0;
  };
  return rank(left) - rank(right);
}

function compareRating(left, right, category, ascending) {
  const leftScore = averageRating(category, left);
  const rightScore = averageRating(category, right);
  const leftMissing = leftScore === null;
  const rightMissing = rightScore === null;
  if (leftMissing && rightMissing) return 0;
  if (leftMissing) return 1;
  if (rightMissing) return -1;
  return ascending ? leftScore - rightScore : rightScore - leftScore;
}

function editableCategoryKind(kind) {
  return kind === "review" ? "review" : String(kind || "custom");
}

function categoryKindLabel(kind) {
  if (kind === "review") return t("Revisione import");
  return groupLabel(kind || "custom");
}

function categoryKindChoices() {
  const kinds = new Set(["media", "custom"]);
  for (const category of state.vault.categories) {
    if (category.kind !== "review") kinds.add(category.kind || "custom");
  }
  return [...kinds].filter(Boolean).sort((a, b) => titleCollator.compare(a, b));
}

function renderCategoryKindPickers() {
  for (const picker of refs.categoryKindPickers) {
    const options = picker.querySelector("[data-kind-options]");
    const input = picker.querySelector('input[name="kind"]');
    const newInput = picker.querySelector("[data-kind-new]");
    options.replaceChildren();

    for (const kind of categoryKindChoices()) {
      const option = document.createElement("button");
      option.type = "button";
      option.className = "category-kind-option";
      option.dataset.kind = kind;
      option.dataset.kindOption = "";
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", String(input.value === kind));
      option.textContent = groupLabel(kind);
      options.append(option);
    }

    if (newInput) newInput.value = "";
    syncCategoryKindPicker(picker);
  }
}

function toggleCategoryKindMenu(picker) {
  if (!picker || picker.classList.contains("is-disabled")) return;
  const menu = picker.querySelector("[data-kind-menu]");
  const willOpen = menu.hidden;
  closeCategoryKindMenus(picker);
  menu.hidden = !willOpen;
  picker.querySelector("[data-kind-trigger]").setAttribute("aria-expanded", String(willOpen));
}

function closeCategoryKindMenus(except = null) {
  for (const picker of refs.categoryKindPickers) {
    if (picker === except) continue;
    picker.querySelector("[data-kind-menu]").hidden = true;
    picker.querySelector("[data-kind-trigger]").setAttribute("aria-expanded", "false");
  }
}

function setCategoryKindValue(picker, value, { keepNewInput = false } = {}) {
  if (!picker || !String(value || "").trim()) return;
  const input = picker.querySelector('input[name="kind"]');
  input.value = String(value).trim();
  if (input.id === "categoryKind" && state.schemaCanCreateCategory && state.draftCategory) {
    state.draftCategory.kind = input.value;
  }
  if (!keepNewInput) picker.querySelector("[data-kind-new]").value = "";
  syncCategoryKindPicker(picker);
  if (!keepNewInput) closeCategoryKindMenus();
}

function syncCategoryKindPicker(picker) {
  const input = picker.querySelector('input[name="kind"]');
  const trigger = picker.querySelector("[data-kind-trigger]");
  const value = input.value || "custom";
  trigger.textContent = groupLabel(value);
  for (const option of picker.querySelectorAll("[data-kind-option]")) {
    option.setAttribute("aria-selected", String(option.dataset.kind === value));
  }
}

function setCategoryKindPickerDisabled(picker, isDisabled) {
  picker.classList.toggle("is-disabled", isDisabled);
  picker.querySelector("[data-kind-trigger]").disabled = isDisabled;
  picker.querySelector("[data-kind-new]").disabled = isDisabled;
  if (isDisabled) closeCategoryKindMenus();
}

function itemMatchesQuery(item, query) {
  return [item.title, item.status, ...Object.values(item.values).flat()]
    .join(" ")
    .toLowerCase()
    .includes(query);
}

function categoryMatchesQuery(category, query) {
  if (categoryLabel(category.name).toLowerCase().includes(query)) return true;
  return state.vault.items.some((item) => item.categoryId === category.id && itemMatchesQuery(item, query));
}

function searchQuery() {
  return refs.searchInput.value.trim().toLowerCase();
}

function formatScore(score) {
  return new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(score);
}

function fieldTypeLabel(field) {
  const labels = {
    text: "Testo",
    textarea: "Note lunghe",
    number: "Numero",
    rating: "Voto",
    date: "Data",
    tags: "Tag"
  };
  return t(labels[field.type] || field.type);
}

function themeLabel(theme) {
  if (theme === "dark") return "Scuro";
  if (theme === "light") return "Chiaro";
  return "Auto";
}

function confirmIrreversibleDelete(message) {
  const answer = window.prompt(`${message}\n\n${t("Operazione irreversibile. Digita “{0}” per confermare.", t("elimina"))}`);
  return String(answer || "").trim().toLowerCase() === t("elimina");
}

function categoryIcon(category) {
  if (category?.tag) return category.tag;
  const name = category?.name?.toLowerCase() || "";
  if (name.includes("serie")) return "tv";
  if (name.includes("lib")) return "book";
  if (name.includes("album")) return "note";
  if (name.includes("live")) return "mic";
  if (name.includes("luog") || name.includes("posti")) return "pin";
  if (name.includes("duplic")) return "!";
  return "film";
}

function importReportText(report) {
  return [
    t("Import completato in merge."),
    `${report.categoriesMerged} ${t("categorie unite.")}`,
    `${report.categoriesAdded} ${t("categorie aggiunte.")}`,
    `${report.itemsAdded} ${t("card aggiunte.")}`,
    `${report.duplicatesFlagged} ${t("possibili duplicati spostati in revisione.")}`
  ].join("\n");
}

function openMovieListImportDialog() {
  refs.movieListImportForm.reset();
  renderMovieListCategoryOptions();
  renderMovieListImportPreview();
  closeSettingsPanel();
  refs.movieListImportDialog.showModal();
  refs.movieListText.focus();
}

function renderMovieListCategoryOptions() {
  refs.movieListCategory.replaceChildren();

  const temporaryOption = document.createElement("option");
  temporaryOption.value = "";
  temporaryOption.textContent = t("Crea lista temporanea");
  refs.movieListCategory.append(temporaryOption);

  for (const category of state.vault.categories) {
    if (category.kind === "review") continue;
    const option = document.createElement("option");
    option.value = category.id;
    option.textContent = categoryLabel(category.name);
    refs.movieListCategory.append(option);
  }
}

async function submitMovieListImport(event) {
  event.preventDefault();
  const parsed = parseMovieListText(refs.movieListText.value);

  if (parsed.errors.length || !parsed.entries.length) {
    renderMovieListImportPreview(parsed);
    return;
  }

  try {
    const { report } = await state.catalog.importMovieList({
      categoryId: refs.movieListCategory.value || null,
      entries: parsed.entries
    });
    state.editingId = null;
    state.formCategoryId = report.categoryId;
    await setView("category");
    refs.movieListImportDialog.close();
    alert(movieListImportReportText(report));
  } catch (error) {
    refs.movieListPreview.textContent = t(error.message);
  }
}

function renderMovieListImportPreview(parsed = parseMovieListText(refs.movieListText.value)) {
  if (!refs.movieListText.value.trim()) {
    refs.movieListPreview.textContent = t("Una riga per elemento. Per il voto usa Titolo; 8 oppure Titolo 8.5.");
    return;
  }

  const lines = [];
  if (parsed.entries.length) {
    lines.push(t("Pronti per l’import: {0}", parsed.entries.length));
  }
  if (parsed.skippedHeaders.length) {
    lines.push(t("Intestazione ignorata."));
  }
  if (parsed.errors.length) {
    lines.push(t("Correggi prima queste righe:"));
    lines.push(...parsed.errors.slice(0, 4).map(error => t("Riga {0}: il voto deve essere tra 0 e 10.", error.match(/\d+/)?.[0])));
    if (parsed.errors.length > 4) lines.push(t("Altri {0} errori non mostrati.", parsed.errors.length - 4));
  }

  refs.movieListPreview.textContent = lines.join("\n") || t("Nessun film valido trovato.");
}

function movieListImportReportText(report) {
  return [
    t("Import film completato."),
    `${categoryLabel(report.categoryName)} · ${report.itemsAdded} ${t("card aggiunte.")}`,
    report.categoryCreated ? t("E stata creata una lista temporanea.") : t("Import nella lista selezionata."),
    `${report.duplicatesFlagged} ${t("possibili duplicati spostati in revisione.")}`
  ].join("\n");
}

function applyTheme() {
  const theme = state.vault.preferences.theme;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.backgroundColor = "";
  document.documentElement.style.colorScheme = "";
  try { localStorage.setItem("remandio-theme", theme); } catch {}
  const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.content = dark ? "#141210" : "#f1e8d8";
  });
}

function exposeAgentApi() {
  window.RemandioAgent = {
    getVault: () => state.catalog.getSnapshot(),
    getActiveCategory: () => state.catalog.getActiveCategory(),
    setActiveCategory: (categoryId) => state.catalog.setActiveCategory(categoryId),
    setView: (view) => state.catalog.setView(view),
    addCategory: (name) => state.catalog.addCategory(name),
    updateCategory: (categoryId, categoryDraft) => state.catalog.updateCategory(categoryId, categoryDraft),
    deleteCategory: (categoryId) => state.catalog.deleteCategory(categoryId),
    setCategorySort: (categoryId, sortMode) => state.catalog.setCategorySort(categoryId, sortMode),
    addField: (categoryId, fieldDraft) => state.catalog.addField(categoryId, fieldDraft),
    updateField: (categoryId, fieldId, fieldDraft) => state.catalog.updateField(categoryId, fieldId, fieldDraft),
    moveField: (categoryId, fieldId, targetIndex) => state.catalog.moveField(categoryId, fieldId, targetIndex),
    removeField: (categoryId, fieldId) => state.catalog.removeField(categoryId, fieldId),
    upsertItem: (categoryId, formValues, existingId) => state.catalog.upsertItem(categoryId, formValues, existingId),
    setItemDone: (itemId, done) => state.catalog.setItemDone(itemId, done),
    deleteItem: (itemId) => state.catalog.deleteItem(itemId),
    exportJson: () => state.catalog.exportJson(),
    importJson: (jsonText) => state.catalog.importJson(jsonText),
    importMovieList: (payload) => state.catalog.importMovieList(payload)
  };
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // Service workers require http(s); the app still works as a static local file.
    });
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function readSharedCard() {
  const hash = location.hash;
  document.querySelector("#sharedCard")?.remove();
  const incoming = hash.startsWith("#r1=");
  if (!incoming && !hash.startsWith("#scheda/")) return;
  const payload = incoming ? hash.slice(4) : history.state?.remandioCard;
  try {
    if (!payload) throw new Error();
    const card = await unpackCard(payload);
    if (hash !== location.hash) return;
    if (incoming) {
      const slug = textKey(card[1]).replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-|-$/g, "");
      history.replaceState({ remandioCard: payload }, "", "#scheda/" + (slug || "condivisa"));
    }
    showSharedCard(card);
  } catch {
    if (hash !== location.hash) return;
    history.replaceState(null, "", location.pathname + location.search);
    alert(t("Scheda non disponibile. Chiedi il link completo creato con Condividi."));
  }
}

function showSharedCard(card) {
  const [category, title, status, fields] = card;
  const dialog = document.createElement("dialog");
  dialog.id = "sharedCard";
  dialog.className = "modal-dialog";
  dialog.setAttribute("aria-labelledby", "sharedTitle");
  dialog.innerHTML = `
    <div class="share-content" tabindex="0">
      <small></small>
      <h2 id="sharedTitle"></h2>
      <div class="card-info"><dl class="meta-list"></dl></div>
    </div>
    <footer>
      <div role="status"></div>
      <div class="card-actions share-actions">
        <button class="ghost-button compact">${t("Chiudi")}</button>
        <button class="primary-button compact">${t("Aggiungi")}</button>
      </div>
      <div class="card-actions share-choice" hidden>
        <button class="ghost-button compact">${t("Annulla")}</button>
        <button class="primary-button compact" data-status="planned">${t("Non visto")}</button>
        <button class="primary-button compact" data-status="done">${t("Visto")}</button>
        <button class="ghost-button compact" data-status="shared">${t("Lascia in Condivisi")}</button>
      </div>
    </footer>`;
  const labels = { done: "Completato", planned: "Da completare", "in-progress": "In corso" };
  dialog.querySelector("small").textContent = [t("Scheda condivisa"), categoryLabel(category), t(labels[status])].join(" · ");
  dialog.querySelector("h2").textContent = title;
  dialog.querySelector("dl").innerHTML = fields.map(([label, value]) =>
    detailRow({ label, type: "textarea" }, value)).join("");
  const actions = dialog.querySelector(".share-actions");
  const choice = dialog.querySelector(".share-choice");
  const message = dialog.querySelector('[role="status"]');
  const [close, add] = actions.querySelectorAll("button");
  actions.append(cardSearchButton(title, category));
  close.onclick = () => dialog.close();
  function chooseStatus(open) {
    actions.hidden = open;
    choice.hidden = !open;
    message.textContent = open ? t("L’hai già visto?") : "";
    (open ? choice.querySelector("[data-status]") : add).focus();
  }
  add.onclick = () => chooseStatus(true);
  choice.querySelector("button").onclick = () => chooseStatus(false);
  choice.querySelectorAll("[data-status]").forEach(button => {
    button.onclick = async () => {
      const buttons = choice.querySelectorAll("button");
      buttons.forEach(control => control.disabled = true);
      try {
        const id = await state.catalog.addSharedCard(card, button.dataset.status);
        preview.saveShared();
        dialog.close();
        closeMobileMenu();
        refs.searchInput.value = "";
        state.pendingScrollItemId = id;
        renderCurrentView();
      } catch {
        buttons.forEach(control => control.disabled = false);
        message.textContent = t("Salvataggio non riuscito. Riprova.");
      }
    };
  });
  const payload = history.state?.remandioCard;
  const preview = attachPreview(dialog, title, category, {
    year: fields.find(([label]) => textKey(label) === "anno")?.[1],
    director: fields.find(([label]) => textKey(label) === "regia")?.[1]
  }, card[4]);
  dialog.onclose = () => {
    preview(false);
    if (payload && history.state?.remandioCard === payload) {
      history.replaceState(null, "", location.pathname + location.search);
    }
    dialog.remove();
  };
  document.body.append(dialog);
  dialog.showModal();
  preview(true);
}

async function shareLink(button, title, payload) {
  if (!payload) {
    alert(t("Impossibile comprimere la scheda. Verifica che il browser sia aggiornato e che i dati non superino 128 KiB."));
    return;
  }
  const url = location.origin + location.pathname + "#r1=" + payload;
  if (navigator.share) {
    try {
      await navigator.share({ title, url });
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    button.textContent = t("Link copiato");
    setTimeout(() => { button.textContent = t("Condividi"); }, 2200);
  } catch {
    prompt(t("Copia il link completo"), url);
  }
}
