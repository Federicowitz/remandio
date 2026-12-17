export const languages = { it: "Italiano", en: "English", fr: "Français", de: "Deutsch", es: "Español", pt: "Português" };
const codes = Object.keys(languages);
const preference = "remandio-language";
export let language = "it";

// Italian source text, followed by English, French, German, Spanish and Portuguese.
const rows = `
Wikipedia · {0} richieste negli ultimi 60 s|Wikipedia · {0} requests in the last 60 s|Wikipédia · {0} requêtes en 60 s|Wikipedia · {0} Anfragen in 60 s|Wikipedia · {0} solicitudes en 60 s|Wikipédia · {0} consultas em 60 s
Caricamento…|Loading…|Chargement…|Wird geladen…|Cargando…|Carregando…
Scegli la lingua|Choose your language|Choisissez votre langue|Sprache wählen|Elige tu idioma|Escolha o idioma
Continua|Continue|Continuer|Weiter|Continuar|Continuar
Lingua|Language|Langue|Sprache|Idioma|Idioma
Navigazione|Navigation|Navigation|Navigation|Navegación|Navegação
Le tue categorie.|Your categories.|Vos catégories.|Deine Kategorien.|Tus categorías.|Suas categorias.
Apri menu|Open menu|Ouvrir le menu|Menü öffnen|Abrir menú|Abrir menu
Menu|Menu|Menu|Menü|Menú|Menu
Viste|Views|Vues|Ansichten|Vistas|Vistas
Libreria|Library|Bibliothèque|Bibliothek|Biblioteca|Biblioteca
Categoria|Category|Catégorie|Kategorie|Categoría|Categoria
Categorie|Categories|Catégories|Kategorien|Categorías|Categorias
Nuova categoria|New category|Nouvelle catégorie|Neue Kategorie|Nueva categoría|Nova categoria
Apri impostazioni|Open settings|Ouvrir les paramètres|Einstellungen öffnen|Abrir ajustes|Abrir configurações
Impostazioni|Settings|Paramètres|Einstellungen|Ajustes|Configurações
Preferenze e import|Preferences and import|Préférences et import|Einstellungen und Import|Preferencias e importación|Preferências e importação
Chiudi impostazioni|Close settings|Fermer les paramètres|Einstellungen schließen|Cerrar ajustes|Fechar configurações
Preferenze libreria|Library preferences|Préférences de la bibliothèque|Bibliothekseinstellungen|Preferencias de biblioteca|Preferências da biblioteca
Tema|Theme|Thème|Design|Tema|Tema
Chiaro|Light|Clair|Hell|Claro|Claro
Scuro|Dark|Sombre|Dunkel|Oscuro|Escuro
Auto|Auto|Auto|Automatisch|Automático|Automático
Esporta libreria|Export library|Exporter la bibliothèque|Bibliothek exportieren|Exportar biblioteca|Exportar biblioteca
Importa e unisci JSON|Import and merge JSON|Importer et fusionner un JSON|JSON importieren und zusammenführen|Importar y combinar JSON|Importar e mesclar JSON
Import da liste|List import|Import de listes|Listenimport|Importación de listas|Importação de listas
Nuova feature|New feature|Nouveauté|Neue Funktion|Novedad|Novidade
Importa elementi da liste|Import items from lists|Importer des listes|Einträge aus Listen importieren|Importar elementos de listas|Importar itens de listas
Cerca film, serie, libri, album, luoghi...|Search movies, shows, books, albums, places...|Rechercher des films, séries, livres, albums, lieux…|Filme, Serien, Bücher, Alben, Orte suchen…|Buscar películas, series, libros, álbumes, lugares…|Buscar filmes, séries, livros, álbuns, lugares…
Aggiungi|Add|Ajouter|Hinzufügen|Añadir|Adicionar
La tua libreria|Your library|Votre bibliothèque|Deine Bibliothek|Tu biblioteca|Sua biblioteca
Scegli una categoria dalla libreria.|Choose a category from your library.|Choisissez une catégorie de la bibliothèque.|Wähle eine Kategorie aus deiner Bibliothek.|Elige una categoría de la biblioteca.|Escolha uma categoria da biblioteca.
Ordina elementi|Sort items|Trier les éléments|Einträge sortieren|Ordenar elementos|Ordenar itens
Ordine alfabetico|Alphabetical order|Ordre alphabétique|Alphabetisch|Orden alfabético|Ordem alfabética
Completati|Completed|Terminés|Erledigt|Completados|Concluídos
Voto|Rating|Note|Bewertung|Puntuación|Nota
Data di modifica|Last modified|Date de modification|Änderungsdatum|Fecha de modificación|Data de alteração
Data di creazione|Date created|Date de création|Erstellungsdatum|Fecha de creación|Data de criação
Modifica campi|Edit fields|Modifier les champs|Felder bearbeiten|Editar campos|Editar campos
Nuova card|New card|Nouvelle fiche|Neue Karte|Nueva ficha|Novo cartão
Editor|Editor|Éditeur|Editor|Editor|Editor
Struttura e card|Structure and cards|Structure et fiches|Struktur und Karten|Estructura y fichas|Estrutura e cartões
Chiudi|Close|Fermer|Schließen|Cerrar|Fechar
Card|Card|Fiche|Karte|Ficha|Cartão
Aggiungi elemento|Add item|Ajouter un élément|Eintrag hinzufügen|Añadir elemento|Adicionar item
Campi categoria|Category fields|Champs de catégorie|Kategoriefelder|Campos de categoría|Campos da categoria
Nome categoria|Category name|Nom de la catégorie|Kategoriename|Nombre de categoría|Nome da categoria
Tag categoria|Category tag|Tag de catégorie|Kategorie-Tag|Etiqueta de categoría|Tag da categoria
Famiglia categoria|Category group|Groupe de catégories|Kategoriegruppe|Grupo de categorías|Grupo de categorias
Nuova famiglia|New group|Nouveau groupe|Neue Gruppe|Nuevo grupo|Novo grupo
Scrivi famiglia...|Enter group…|Saisir le groupe…|Gruppe eingeben…|Escribe el grupo…|Digite o grupo…
Elimina categoria|Delete category|Supprimer la catégorie|Kategorie löschen|Eliminar categoría|Excluir categoria
Salva categoria|Save category|Enregistrer la catégorie|Kategorie speichern|Guardar categoría|Salvar categoria
Nome campo|Field name|Nom du champ|Feldname|Nombre del campo|Nome do campo
Fotografia, colonna sonora...|Cinematography, soundtrack…|Photographie, bande originale…|Kamera, Filmmusik…|Fotografía, banda sonora…|Fotografia, trilha sonora…
Tipo|Type|Type|Typ|Tipo|Tipo
Testo|Text|Texte|Text|Texto|Texto
Note lunghe|Long notes|Notes longues|Lange Notizen|Notas largas|Notas longas
Numero|Number|Nombre|Zahl|Número|Número
Valutazione|Rating|Note|Bewertung|Puntuación|Avaliação
Data|Date|Date|Datum|Fecha|Data
Tag|Tags|Tags|Tags|Etiquetas|Tags
Step|Step|Pas|Schritt|Paso|Intervalo
Aggiungi campo|Add field|Ajouter un champ|Feld hinzufügen|Añadir campo|Adicionar campo
Nessun risultato|No results|Aucun résultat|Keine Ergebnisse|Sin resultados|Nenhum resultado
Non ci sono card qui.|No cards here.|Aucune fiche ici.|Keine Karten vorhanden.|Aquí no hay fichas.|Não há cartões aqui.
Aggiungi un elemento oppure importa un JSON Remandio.|Add an item or import a Remandio JSON file.|Ajoutez un élément ou importez un fichier JSON Remandio.|Füge einen Eintrag hinzu oder importiere eine Remandio-JSON-Datei.|Añade un elemento o importa un JSON de Remandio.|Adicione um item ou importe um JSON do Remandio.
Import elementi|Import items|Importer des éléments|Einträge importieren|Importar elementos|Importar itens
Importa da lista testuale|Import a text list|Importer une liste de texte|Textliste importieren|Importar lista de texto|Importar lista de texto
Lista di destinazione|Destination list|Liste de destination|Zielliste|Lista de destino|Lista de destino
Testo da importare|Text to import|Texte à importer|Zu importierender Text|Texto a importar|Texto para importar
Annulla|Cancel|Annuler|Abbrechen|Cancelar|Cancelar
Importa elementi|Import items|Importer les éléments|Einträge importieren|Importar elementos|Importar itens
Importa|Import|Importer|Importieren|Importar|Importar
Film|Movies|Films|Filme|Películas|Filmes
Serie TV|TV shows|Séries TV|Serien|Series de TV|Séries de TV
Condivisi|Shared|Partagés|Geteilt|Compartidos|Compartilhados
Duplicati da rivedere|Duplicates to review|Doublons à vérifier|Duplikate prüfen|Duplicados por revisar|Duplicatas a revisar
Regia|Director|Réalisation|Regie|Dirección|Direção
Anno|Year|Année|Jahr|Año|Ano
Note|Notes|Notes|Notizen|Notas|Notas
Visto il|Watched on|Vu le|Gesehen am|Fecha de visionado|Visto em
Stagioni viste|Seasons watched|Saisons vues|Gesehene Staffeln|Temporadas vistas|Temporadas vistas
Piattaforma|Platform|Plateforme|Plattform|Plataforma|Plataforma
Una card di esempio. Modifica o elimina liberamente.|Sample card. Feel free to edit or delete it.|Fiche exemple à modifier ou supprimer librement.|Beispielkarte zum Bearbeiten oder Löschen.|Ficha de ejemplo. Puedes editarla o eliminarla.|Cartão de exemplo. Edite ou exclua à vontade.
elemento|item|élément|Eintrag|elemento|item
elementi|items|éléments|Einträge|elementos|itens
Modifica|Edit|Modifier|Bearbeiten|Editar|Editar
Condividi|Share|Partager|Teilen|Compartir|Compartilhar
Cerca sul web|Search the web|Rechercher sur le Web|Im Web suchen|Buscar en Internet|Pesquisar na web
Cerca|Search|Rechercher|Suchen|Buscar|Pesquisar
Condividi tutti i dettagli, incluse le note|Share all details, including notes|Partager tous les détails, notes comprises|Alle Details einschließlich Notizen teilen|Compartir todo, incluidas las notas|Compartilhar tudo, inclusive as notas
Completato|Completed|Terminé|Erledigt|Completado|Concluído
Da completare|To do|À terminer|Offen|Pendiente|Pendente
In corso|In progress|En cours|In Arbeit|En curso|Em andamento
Nessun voto|No rating|Aucune note|Keine Bewertung|Sin puntuación|Sem nota
Modifica elemento|Edit item|Modifier l’élément|Eintrag bearbeiten|Editar elemento|Editar item
Salva|Save|Enregistrer|Speichern|Guardar|Salvar
Titolo|Title|Titre|Titel|Título|Título
Pulisci|Clear|Effacer|Leeren|Limpiar|Limpar
Salva modifiche|Save changes|Enregistrer|Speichern|Guardar cambios|Salvar alterações
Aggiungi alla lista|Add to list|Ajouter à la liste|Zur Liste hinzufügen|Añadir a lista|Adicionar à lista
Elimina elemento|Delete item|Supprimer l’élément|Eintrag löschen|Eliminar elemento|Excluir item
Campi|Fields|Champs|Felder|Campos|Campos
Elimina campo|Delete field|Supprimer le champ|Feld löschen|Eliminar campo|Excluir campo
Salva campo|Save field|Enregistrer le champ|Feld speichern|Guardar campo|Salvar campo
Crea lista temporanea|Create temporary list|Créer une liste temporaire|Temporäre Liste erstellen|Crear lista temporal|Criar lista temporária
Scheda condivisa|Shared card|Fiche partagée|Geteilte Karte|Ficha compartida|Cartão compartilhado
Non visto|Not seen|Pas vu|Ungesehen|No visto|Não visto
Visto|Watched|Vu|Gesehen|Visto|Visto
Lascia in Condivisi|Keep in Shared|Garder dans Partagés|In Geteilt lassen|Dejar en Compartidos|Manter em Compartilhados
L’hai già visto?|Have you seen it?|Déjà vu ?|Schon gesehen?|¿Ya la viste?|Já assistiu?
Salvataggio non riuscito. Riprova.|Could not save. Try again.|Échec de l’enregistrement. Réessayez.|Speichern fehlgeschlagen. Versuche es erneut.|No se pudo guardar. Inténtalo de nuevo.|Falha ao salvar. Tente de novo.
Link copiato|Link copied|Lien copié|Link kopiert|Enlace copiado|Link copiado
Copia il link completo|Copy the full link|Copier le lien complet|Vollständigen Link kopieren|Copiar enlace completo|Copiar link completo
Possibili duplicati|Possible duplicates|Doublons possibles|Mögliche Duplikate|Posibles duplicados|Possíveis duplicatas
Possibile duplicato|Possible duplicate|Doublon possible|Mögliches Duplikat|Posible duplicado|Possível duplicata
Categoria inesistente|Missing category|Catégorie introuvable|Kategorie fehlt|Categoría inexistente|Categoria inexistente
Lasciati in Condivisi|Kept in Shared|Gardés dans Partagés|In Geteilt belassen|En Compartidos|Em Compartilhados
Lasciato in Condivisi|Kept in Shared|Gardé dans Partagés|In Geteilt belassen|En Compartidos|Em Compartilhados
Cambia copertina|Change cover|Changer l’affiche|Poster ändern|Cambiar portada|Trocar capa
Nessuna immagine|No image|Aucune image|Kein Bild|Sin imagen|Sem imagem
Scegli locandina|Choose poster|Choisir l’affiche|Poster wählen|Elegir póster|Escolher pôster
Cerco altre immagini…|Finding more images…|Recherche d’images…|Bilder werden gesucht…|Buscando imágenes…|Buscando imagens…
Usa selezione automatica|Use automatic selection|Sélection automatique|Automatisch auswählen|Selección automática|Seleção automática
Impossibile salvare la scelta. Riprova.|Unable to save. Try again.|Enregistrement impossible. Réessayez.|Speichern fehlgeschlagen. Erneut versuchen.|No se pudo guardar. Inténtalo otra vez.|Não foi possível salvar. Tente novamente.
Nessun’altra immagine disponibile.|No other images available.|Aucune autre image disponible.|Keine weiteren Bilder verfügbar.|No hay más imágenes.|Nenhuma outra imagem disponível.
La scelta viene inclusa nel link di condivisione.|Your choice is included in the shared link.|Le lien partagé inclut votre choix.|Deine Auswahl ist im geteilten Link enthalten.|El enlace compartido incluye tu elección.|O link compartilhado inclui a sua escolha.
Ingrandisci · Tieni premuto per cambiare locandina|Enlarge · Hold to change poster|Agrandir · Appui long pour changer l’affiche|Vergrößern · Zum Ändern gedrückt halten|Ampliar · Mantén pulsado para cambiar el póster|Ampliar · Mantenha pressionado para trocar o pôster
Alfabetico: Z-A|Alphabetical Z–A|Ordre Z–A|Alphabetisch Z–A|Alfabético Z–A|Ordem Z–A
Alfabetico: A-Z|Alphabetical A–Z|Ordre A–Z|Alphabetisch A–Z|Alfabético A–Z|Ordem A–Z
Completati prima|Completed first|Terminés en premier|Erledigte zuerst|Completados primero|Concluídos primeiro
Non completati prima|Unfinished first|À terminer en premier|Offene zuerst|Pendientes primero|Pendentes primeiro
Voto basso prima|Lowest rating first|Note croissante|Niedrigste Bewertung zuerst|Menor puntuación primero|Menor nota primeiro
Voto alto prima|Highest rating first|Note décroissante|Höchste Bewertung zuerst|Mayor puntuación primero|Maior nota primeiro
Ultima modifica, dalla meno recente|Oldest edits first|Modifications les plus anciennes|Älteste Änderungen zuerst|Cambios más antiguos primero|Alterações mais antigas primeiro
Ultima modifica, dalla più recente|Newest edits first|Modifications les plus récentes|Neueste Änderungen zuerst|Cambios más recientes primero|Alterações mais recentes primeiro
Creazione, dalla meno recente|Oldest first|Création la plus ancienne|Älteste zuerst|Más antiguos primero|Mais antigos primeiro
Creazione, dalla più recente|Newest first|Création la plus récente|Neueste zuerst|Más recientes primero|Mais recentes primeiro
Revisione import|Review import|Vérifier l’import|Import prüfen|Revisar importación|Revisar importação
custom|custom|personnalisé|benutzerdefiniert|personalizado|personalizado
media|media|médias|Medien|medios|mídia
Eliminare “{0}” dall’archivio?|Delete “{0}” from the library?|Supprimer « {0} » de la bibliothèque ?|„{0}“ aus der Bibliothek löschen?|¿Eliminar «{0}» de la biblioteca?|Excluir “{0}” da biblioteca?
Eliminare la categoria "{0}" e tutte le sue card?|Delete category “{0}” and all its cards?|Supprimer la catégorie « {0} » et toutes ses fiches ?|Kategorie „{0}“ und alle Karten löschen?|¿Eliminar la categoría «{0}» y todas sus fichas?|Excluir a categoria “{0}” e todos os cartões?
Eliminare il campo "{0}"?|Delete field “{0}”?|Supprimer le champ « {0} » ?|Feld „{0}“ löschen?|¿Eliminar el campo «{0}»?|Excluir o campo “{0}”?
elimina|delete|supprimer|löschen|eliminar|excluir
Operazione irreversibile. Digita “{0}” per confermare.|This cannot be undone. Type “{0}” to confirm.|Action irréversible. Tapez « {0} » pour confirmer.|Nicht rückgängig zu machen. Zum Bestätigen „{0}“ eingeben.|Acción irreversible. Escribe «{0}» para confirmar.|Ação irreversível. Digite “{0}” para confirmar.
Una riga per elemento. Per il voto usa Titolo; 8 oppure Titolo 8.5.|One item per line. Use Title; 8 or Title 8.5 for ratings.|Une ligne par élément. Exemple avec note : Titre; 8 ou Titre 8,5.|Ein Eintrag pro Zeile. Mit Bewertung z. B. Titel; 8 oder Titel 8,5.|Una línea por elemento. Con nota usa Título; 8 o Título 8,5.|Um item por linha. Com nota use Título; 8 ou Título 8,5.
Pronti per l’import: {0}|Ready to import: {0}|À importer : {0}|Bereit zum Import: {0}|Listos para importar: {0}|Prontos para importar: {0}
Intestazione ignorata.|Header skipped.|En-tête ignoré.|Kopfzeile übersprungen.|Encabezado omitido.|Cabeçalho ignorado.
Correggi prima queste righe:|Correct these lines first:|Corrigez ces lignes :|Diese Zeilen zuerst korrigieren:|Corrige estas líneas:|Corrija estas linhas:
Riga {0}: il voto deve essere tra 0 e 10.|Line {0}: use a rating from 0 to 10.|Ligne {0} : note entre 0 et 10.|Zeile {0}: Bewertung zwischen 0 und 10.|Línea {0}: la nota debe estar entre 0 y 10.|Linha {0}: a nota deve estar entre 0 e 10.
Altri {0} errori non mostrati.|{0} more errors not shown.|{0} autres erreurs masquées.|{0} weitere Fehler ausgeblendet.|Otros {0} errores ocultos.|Mais {0} erros ocultos.
Nessun film valido trovato.|No valid movies found.|Aucun film valide.|Keine gültigen Filme gefunden.|No hay películas válidas.|Nenhum filme válido.
Import completato in merge.|Import and merge complete.|Import et fusion terminés.|Import und Zusammenführung abgeschlossen.|Importación y combinación completadas.|Importação e mesclagem concluídas.
categorie unite.|categories merged.|catégories fusionnées.|Kategorien zusammengeführt.|categorías combinadas.|categorias mescladas.
categorie aggiunte.|categories added.|catégories ajoutées.|Kategorien hinzugefügt.|categorías añadidas.|categorias adicionadas.
card aggiunte.|cards added.|fiches ajoutées.|Karten hinzugefügt.|fichas añadidas.|cartões adicionados.
possibili duplicati spostati in revisione.|possible duplicates moved for review.|doublons possibles à vérifier.|mögliche Duplikate zur Prüfung.|posibles duplicados por revisar.|possíveis duplicatas para revisar.
Import film completato.|Movie import complete.|Import des films terminé.|Filmimport abgeschlossen.|Importación de películas completada.|Importação de filmes concluída.
E stata creata una lista temporanea.|A temporary list was created.|Liste temporaire créée.|Temporäre Liste erstellt.|Lista temporal creada.|Lista temporária criada.
Import nella lista selezionata.|Imported into the selected list.|Import dans la liste sélectionnée.|In ausgewählte Liste importiert.|Importado en la lista seleccionada.|Importado na lista selecionada.
Scheda non disponibile. Chiedi il link completo creato con Condividi.|Card unavailable. Ask for the full link generated with Share.|Fiche indisponible. Demandez le lien complet créé via Partager.|Karte nicht verfügbar. Bitte um den vollständigen Link aus Teilen.|Ficha no disponible. Pide el enlace completo de Compartir.|Cartão indisponível. Peça o link completo de Compartilhar.
Impossibile comprimere la scheda. Verifica che il browser sia aggiornato e che i dati non superino 128 KiB.|Cannot compress the card. Update your browser and check the 128 KiB limit.|Compression impossible. Vérifiez le navigateur et la limite de 128 Kio.|Komprimierung fehlgeschlagen. Browser und Limit von 128 KiB prüfen.|No se pudo comprimir. Revisa el navegador y el límite de 128 KiB.|Falha na compactação. Verifique o navegador e o limite de 128 KiB.
Categoria non trovata.|Category not found.|Catégorie introuvable.|Kategorie nicht gefunden.|Categoría no encontrada.|Categoria não encontrada.
Categoria gia presente.|Category already exists.|Cette catégorie existe déjà.|Kategorie existiert bereits.|La categoría ya existe.|A categoria já existe.
Campo gia presente in questa categoria.|This field already exists in this category.|Ce champ existe déjà dans cette catégorie.|Das Feld existiert bereits in dieser Kategorie.|El campo ya existe en esta categoría.|O campo já existe nesta categoria.
Campo non trovato.|Field not found.|Champ introuvable.|Feld nicht gefunden.|Campo no encontrado.|Campo não encontrado.
Il nome del campo e obbligatorio.|Field name required.|Nom du champ obligatoire.|Feldname erforderlich.|Falta el nombre del campo.|Nome do campo obrigatório.
Il valore massimo deve essere maggiore del minimo.|Maximum must exceed minimum.|Le maximum doit dépasser le minimum.|Maximum muss größer als Minimum sein.|El máximo debe superar al mínimo.|O máximo deve superar o mínimo.
Lo step deve essere maggiore di zero.|Step must be positive.|Le pas doit être positif.|Schritt muss positiv sein.|El paso debe ser positivo.|O intervalo deve ser positivo.
Deve esistere almeno una categoria.|Keep at least one category.|Conservez au moins une catégorie.|Mindestens eine Kategorie ist erforderlich.|Conserva al menos una categoría.|Mantenha ao menos uma categoria.
Elemento non trovato.|Item not found.|Élément introuvable.|Eintrag nicht gefunden.|Elemento no encontrado.|Item não encontrado.
Il nome della categoria e obbligatorio.|Category name required.|Nom de catégorie obligatoire.|Kategoriename erforderlich.|Falta el nombre de la categoría.|Nome da categoria obrigatório.
Il file non e un vault Remandio valido.|Invalid Remandio archive.|Archive Remandio invalide.|Ungültiges Remandio-Archiv.|Archivo de Remandio no válido.|Arquivo Remandio inválido.
Il titolo e obbligatorio.|Title required.|Titre obligatoire.|Titel erforderlich.|Falta el título.|Título obrigatório.
Nessun film valido da importare.|No valid movies to import.|Aucun film valide à importer.|Keine gültigen Filme zum Importieren.|No hay películas válidas para importar.|Nenhum filme válido para importar.
Categoria originale|Original category|Catégorie d’origine|Ursprüngliche Kategorie|Categoría original|Categoria original
Somiglianza|Similarity|Similarité|Ähnlichkeit|Similitud|Semelhança
Valori importati|Imported values|Valeurs importées|Importierte Werte|Valores importados|Valores importados
Voto {0} su 10|Rating {0} out of 10|Note de {0} sur 10|Bewertung {0} von 10|Nota de {0} sobre 10|Nota {0} de 10
`.trim().split("\n").map(line => line.split("|"));
const dictionary = new Map(rows.map(row => [row[0], row]));

export function translate(code, key, ...args) {
  const value = dictionary.get(key)?.[codes.indexOf(code)] ?? key;
  return args.length ? value.replace(/\{(\d+)\}/g, (_, i) => args[i]) : value;
}

export function t(key, ...args) {
  return translate(language, key, ...args);
}

// Record only the initial shell, before any user content is rendered.
function bindShell(root) {
  const updates = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const source = node.data;
    const key = source.trim();
    if (dictionary.has(key)) updates.push(() => { node.data = source.replace(key, () => t(key)); });
  }
  for (const element of root.querySelectorAll("[aria-label], [placeholder]")) {
    for (const attr of ["aria-label", "placeholder"]) {
      const key = element.getAttribute(attr);
      if (dictionary.has(key)) updates.push(() => element.setAttribute(attr, t(key)));
    }
  }
  return () => updates.forEach(update => update());
}

export async function initializeLanguage(onChange) {
  const dialog = document.querySelector("#languageDialog");
  const select = document.querySelector("#languageSelect");
  const shell = bindShell(document.body);
  const empty = bindShell(document.querySelector("#emptyStateTemplate").content);
  const apply = code => {
    language = code;
    select.querySelector("strong").textContent = languages[code] + "  ›";
    document.documentElement.lang = code;
    shell();
    empty();
    try { localStorage.setItem(preference, code); } catch { /* Use this session only. */ }
  };
  let saved;
  try { saved = localStorage.getItem(preference); } catch { /* Ask on first use. */ }
  for (const [code, name] of Object.entries(languages)) {

    const label = document.createElement("label");
    label.lang = code;
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "language";
    radio.value = code;
    radio.checked = code === "it";
    radio.onchange = () => {
      dialog.lang = code;
      dialog.querySelector("h2").textContent = translate(code, "Scegli la lingua");
      dialog.querySelector("button").textContent = translate(code, "Continua");
    };
    label.append(radio, name);
    dialog.querySelector("#languageOptions").append(label);
  }
  if (!Object.hasOwn(languages, saved)) {
    dialog.oncancel = event => event.preventDefault();
    await new Promise(resolve => {
      dialog.onclose = resolve;
      dialog.showModal();
    });
    saved = dialog.querySelector(":checked").value;
  }
  apply(saved);
  select.onclick = () => {
    const active = dialog.querySelector('input[value="' + language + '"]');
    active.checked = true;
    active.onchange();
    dialog.returnValue = "";
    dialog.oncancel = null;
    dialog.onclose = () => {
      if (dialog.returnValue !== "apply") return;
      apply(dialog.querySelector(":checked").value);
      onChange();
    };
    dialog.showModal();
    active.focus();
  };
  document.querySelector("#app").hidden = false;
}
