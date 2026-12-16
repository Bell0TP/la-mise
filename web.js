import { alphabet, categories, difficulties, difficultyFor, images, normalize, esc, recipeLink, readJson, mergeRecipes, recipeLetter, byName, ingredientKey, pantryMatches } from "./datos.js?v=cocina";
import { scaleAmount } from "./raciones.js";

const main = document.querySelector("main");
const index = { query: "", category: "", daily: false, maxTime: 0, difficulty: "", tested: false, letter: "", page: 1 };
const pantry = { items: [], basics: true, exact: false, page: 1 };
const saved = { page: 1, type: "favoritas" };
const pageSize = 24;
const timeLimits = [20, 30, 45, 60];
const storageKey = "la-mise.cocina.v1";
let recipes = [];
let previousSection = "#indice";
let notebook = readNotebook() || { favorites: [], cooked: [], shopping: [] };
let unsavedNotebook = false;

function readNotebook() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    if (stored && Array.isArray(stored.favorites) && Array.isArray(stored.cooked) && Array.isArray(stored.shopping)) return stored;
  } catch { /* The browser may block storage. */ }
  return null;
}

function updateNotebook(change) {
  if (!unsavedNotebook) notebook = readNotebook() || notebook;
  change(notebook);
  try {
    localStorage.setItem(storageKey, JSON.stringify(notebook));
    unsavedNotebook = false;
    return true;
  } catch {
    unsavedNotebook = true;
    return false;
  }
}

function reportStatus(element, message, persisted) {
  element.textContent = message + (persisted ? "" : " El navegador no pudo guardarlo al cerrar la página.");
}

function addToShopping(names) {
  let added = 0;
  const persisted = updateNotebook(state => {
    const keys = new Set(state.shopping.map(item => ingredientKey(item.name)));
    for (const name of names) {
      const key = ingredientKey(name);
      if (keys.has(key)) continue;
      state.shopping.push({ name, checked: false });
      keys.add(key);
      added++;
    }
  });
  return { added, persisted };
}

function indexLink({ category = "", daily = false, query = "", maxTime = 0, difficulty = "", tested = false } = {}) {
  const filters = new URLSearchParams();
  if (daily) filters.set("diario", "1");
  if (query.trim()) filters.set("q", query.trim());
  if (maxTime) filters.set("min", maxTime);
  if (difficulty) filters.set("dificultad", difficulty);
  if (tested) filters.set("probadas", "1");
  return "#indice" + (category ? "/" + encodeURIComponent(category) : "") + (filters.size ? "?" + filters : "");
}

const dailyPicks = ["espaguetis", "macarrones", "tortilla", "lentejas"];

function dailyLinks() {
  return dailyPicks.map(query => `<a href="${indexLink({ daily: true, query }).replaceAll("&", "&amp;")}">${query[0].toUpperCase() + query.slice(1)}</a>`).join("");
}

function row(recipe, extra = "") {
  return `<a class="row" href="${recipeLink(recipe.id)}">
    <span><span class="row-title">${esc(recipe.title)}</span><span class="subline">${esc(recipe.category)} · ${recipe.minutes} min · ${difficultyFor(recipe)}${recipe.daily ? " · De diario" : ""}${recipe.tested ? " · Probada en cocina" : ""}${extra}</span></span>
    <span aria-hidden="true">↗</span></a>`;
}

function home() {
  const featured = images.map(image => recipes.find(recipe => recipe.image === image)).filter(Boolean);
  return `<section class="hero" aria-labelledby="portada-titulo">
    <img class="hero-picture" src="./assets/portada.webp" width="1500" height="1000" alt="" fetchpriority="high">
    <div class="wrap"><div class="hero-card">
      <div class="menu-mark" aria-hidden="true"><span>M</span></div>
      <h1 id="portada-titulo">Alta cocina<br><i>en casa.</i></h1>
      <p>${recipes.length.toLocaleString("es-ES")} recetas con cantidades, técnica y emplatado.</p>
      <div class="hero-actions"><a class="btn btn-dark" href="#indice">Explorar el recetario <span aria-hidden="true">↗</span></a><a href="#despensa">Abrir mi despensa</a></div>
    </div></div>
  </section>
  <section class="wrap block daily-block" aria-labelledby="cocina-diaria">
    <div class="section-title"><h2 id="cocina-diaria">Cocina de diario</h2><a href="${indexLink({ daily: true })}">Ver recetas de diario ↗</a></div>
    <div class="daily-links">${dailyLinks()}</div>
  </section>
  <section class="wrap block" aria-labelledby="capitulos">
    <div class="section-title"><h2 id="capitulos">Índice de cocina</h2><a href="#indice">Ver índice completo ↗</a></div>
    <div class="chapters">${categories.map(category => {
      const count = recipes.filter(recipe => recipe.category === category).length;
      return `<a class="chapter" href="#indice/${encodeURIComponent(category)}"><b>${esc(category)}</b><span>${count} <span aria-hidden="true">↗</span></span></a>`;
    }).join("")}</div>
  </section>
  ${featured.length ? `<section class="selection block" aria-labelledby="seleccion"><div class="wrap">
    <div class="section-title"><h2 id="seleccion">Selección de la casa</h2></div>
    <div class="featured">${featured.map(recipe => `<a href="${recipeLink(recipe.id)}">
      <img src="./assets/${recipe.image}.webp" width="490" height="740" alt="" loading="lazy">
      <h3>${esc(recipe.title)}</h3><p>${esc(recipe.category)} · ${recipe.minutes} min</p></a>`).join("")}</div>
  </div></section>` : ""}
  <section class="wrap block" aria-labelledby="chefs">
    <div class="section-title"><h2 id="chefs">Recetas de grandes chefs</h2><a href="https://guide.michelin.com/es/es/articulos/dining-in">Ver en la Guía Michelin ↗</a></div>
    <ul class="result-list">
      <li><a class="row" href="https://guide.michelin.com/es/es/articulo/dining-in/receta-de-martin-bersategui-merluza-con-kokotxas"><span><span class="row-title">Merluza con kokotxas</span><span class="subline">Martín Berasategui</span></span><span aria-hidden="true">↗</span></a></li>
      <li><a class="row" href="https://guide.michelin.com/es/es/articulo/dining-in/recetas-estrellas-michelin-gastronomia-asturiana-casa-marcial"><span><span class="row-title">Dos recetas de Casa Marcial</span><span class="subline">Familia Manzano</span></span><span aria-hidden="true">↗</span></a></li>
      <li><a class="row" href="https://guide.michelin.com/es/es/articulo/dining-in/receta-de-estrella-michelin-royal-de-gallo-del-penedes"><span><span class="row-title">Royal de gallo del Penedés</span><span class="subline">Andrés Torres · Casa Nova</span></span><span aria-hidden="true">↗</span></a></li>
      <li><a class="row" href="https://guide.michelin.com/es/es/articulo/dining-in/receta-postre-estrella-michelin-con-aceite-miel"><span><span class="row-title">Postre de aceite y miel</span><span class="subline">Sara Ferreres · Taller Arzuaga</span></span><span aria-hidden="true">↗</span></a></li>
    </ul>
  </section>`;
}

function detail(recipe) {
  const backLabel = previousSection === "#despensa" ? "Volver a mi despensa" :
    previousSection.startsWith("#guardadas") ? "Volver a mis recetas" : "Volver al índice";
  return `<article class="wrap page">
    <a class="detail-back" href="${esc(previousSection)}">← ${backLabel}</a>
    <div class="recipe-top"><div>
      <p class="recipe-meta">${esc(recipe.category)} · ${recipe.minutes} min · ${difficultyFor(recipe)}${recipe.daily ? " · De diario" : ""}${recipe.tested ? " · Probada en cocina" : ""}</p>
      <h1>${esc(recipe.title)}</h1>
      <p class="page-intro">${esc(recipe.description)}</p>
      <div class="recipe-actions">
        <button id="favorita" type="button" class="btn btn-line" aria-pressed="${notebook.favorites.includes(recipe.id)}"><span class="toggle-mark" aria-hidden="true">✓</span>Favorita</button>
        <button id="cocinada" type="button" class="btn btn-line" aria-pressed="${notebook.cooked.includes(recipe.id)}"><span class="toggle-mark" aria-hidden="true">✓</span>Ya la cociné</button>
        <button id="print" type="button" class="btn btn-line">Imprimir receta</button>
      </div>
      <p id="aviso-receta" class="note feedback" role="status"></p>
    </div>${images.includes(recipe.image) ? `<img src="./assets/${recipe.image}.webp" width="490" height="740" alt="Emplatado ilustrativo de ${esc(recipe.title)}">` : ""}</div>
    <div class="recipe-body">
      <section class="ingredients"><h2>Ingredientes</h2>
        <div class="serving-control">
          <label for="raciones">Raciones</label>
          <button type="button" id="menos-raciones" class="btn btn-line" aria-label="Quitar una ración">−</button>
          <input id="raciones" type="number" inputmode="numeric" min="1" max="1000" step="1" value="${recipe.servings}">
          <button type="button" id="mas-raciones" class="btn btn-line" aria-label="Añadir una ración">+</button>
        </div>
        <p id="raciones-impresas">${recipe.servings} ${recipe.servings === 1 ? "ración" : "raciones"}</p>
        <p id="ajuste-nota" class="adjustment-note" hidden>Los ingredientes se ajustan a las raciones elegidas. Las cantidades escritas en los pasos corresponden a la receta base. Ajusta la sal al gusto y, si necesitas una fracción de huevo, bátelo y mide esa parte.</p>
        <ul>${recipe.ingredients.map(({name, amount}) =>
        `<li><label><input type="checkbox"><span><strong data-amount>${esc(amount)}</strong> · ${esc(name)}</span></label></li>`).join("")}</ul>
      </section>
      <section><h2>Elaboración</h2><ol class="steps">${recipe.steps.map(step => `<li>${esc(step)}</li>`).join("")}</ol>
      ${recipe.plating ? `<div class="recipe-finish"><h3>Emplatado</h3><p>${esc(recipe.plating)}</p></div>` : ""}
      <p class="note"><a href="./temperaturas.html">Tabla de temperaturas de cocción</a></p></section>
    </div>
  </article>`;
}

function bindDetail(recipe) {
  const servings = document.querySelector("#raciones");
  const minus = document.querySelector("#menos-raciones");
  const plus = document.querySelector("#mas-raciones");
  const amounts = document.querySelectorAll("[data-amount]");
  const adjustment = document.querySelector("#ajuste-nota");
  const printed = document.querySelector("#raciones-impresas");
  const status = document.querySelector("#aviso-receta");
  let portionCount = recipe.servings;

  function applyServings(value) {
    portionCount = value;
    minus.disabled = value === Number(servings.min);
    plus.disabled = value === Number(servings.max);
    recipe.ingredients.forEach(({ amount }, i) => { amounts[i].textContent = scaleAmount(amount, recipe.servings, value); });
    printed.textContent = value + (value === 1 ? " ración" : " raciones");
    adjustment.hidden = value === recipe.servings;
  }
  function changeServings(offset) {
    servings.value = portionCount + offset;
    applyServings(servings.valueAsNumber);
  }
  servings.oninput = () => { if (servings.validity.valid && servings.value) applyServings(servings.valueAsNumber); };
  servings.onblur = () => { servings.value = portionCount; };
  minus.onclick = () => changeServings(-1);
  plus.onclick = () => changeServings(1);
  applyServings(portionCount);

  const toggles = [
    ["#favorita", "favorites", "Guardada en favoritas.", "Quitada de favoritas."],
    ["#cocinada", "cooked", "Marcada como cocinada.", "Quitada de cocinadas."],
  ];
  for (const [selector, key, added, removed] of toggles) {
    const button = document.querySelector(selector);
    button.onclick = () => {
      let active;
      const persisted = updateNotebook(state => {
        active = !state[key].includes(recipe.id);
        state[key] = active ? [...state[key], recipe.id] : state[key].filter(id => id !== recipe.id);
      });
      button.setAttribute("aria-pressed", active);
      reportStatus(status, active ? added : removed, persisted);
    };
  }
  document.querySelector("#print").onclick = () => window.print();
}

function pager(container, state, total, render) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) { container.innerHTML = ""; return; }
  container.innerHTML = `<button class="btn btn-line" data-offset="-1" ${state.page === 1 ? "disabled" : ""}>← Anterior</button>
    <span>${state.page} de ${pages}</span>
    <button class="btn btn-line" data-offset="1" ${state.page === pages ? "disabled" : ""}>Siguiente →</button>`;
  container.onclick = event => {
    const button = event.target.closest("button[data-offset]");
    if (!button) return;
    state.page += Number(button.dataset.offset);
    render();
    const results = document.querySelector("#resultados");
    results.focus({ preventScroll: true });
    results.scrollIntoView({ block: "start" });
  };
}

function renderIndex() {
  main.innerHTML = `<section class="wrap page">
    <h1>Índice de recetas</h1><p class="page-intro">Explora por categoría y por orden alfabético.</p>
    <div class="fields recipe-filters">
      <label>Buscar por nombre<input id="buscar" type="search" placeholder="Ej. macarrones o romesco" value="${esc(index.query)}"></label>
      <label>Categoría<select id="categoria"><option value="">Todas las categorías</option>${categories.map(category =>
        `<option value="${esc(category)}" ${category === index.category ? "selected" : ""}>${esc(category)}</option>`).join("")}</select></label>
      <label>Tiempo máximo<select id="tiempo"><option value="0">Cualquier duración</option>${timeLimits.map(minutes =>
        `<option value="${minutes}" ${minutes === index.maxTime ? "selected" : ""}>${minutes} minutos</option>`).join("")}</select></label>
      <label>Dificultad<select id="dificultad"><option value="">Cualquier dificultad</option>${difficulties.map(level =>
        `<option ${level === index.difficulty ? "selected" : ""}>${level}</option>`).join("")}</select></label>
    </div>
    <div class="index-options">
      <label><input id="diario" type="checkbox" ${index.daily ? "checked" : ""}> Solo recetas de diario</label>
      <label><input id="probadas" type="checkbox" ${index.tested ? "checked" : ""}> Solo probadas en cocina</label>
      <div class="daily-links" aria-label="Búsquedas frecuentes">${dailyLinks()}</div>
    </div>
    <div id="letras" class="letters filters" aria-label="Filtrar por letra"></div>
    <p id="recuento" class="result-count" role="status"></p><div id="resultados" tabindex="-1"></div><div id="paginas" class="pager"></div>
  </section>`;
  const letters = document.querySelector("#letras");
  function results() {
    const query = normalize(index.query);
    const filtered = recipes.filter(recipe => (!index.category || recipe.category === index.category)
      && (!index.daily || recipe.daily) && (!index.tested || recipe.tested)
      && (!index.maxTime || recipe.minutes <= index.maxTime)
      && (!index.difficulty || difficultyFor(recipe) === index.difficulty)
      && normalize(recipe.title).includes(query));
    const present = new Set(filtered.map(recipe => recipeLetter(recipe.title)));
    const focusLetter = letters.contains(document.activeElement) ? document.activeElement.dataset.letter : undefined;
    letters.innerHTML = ["", ...alphabet].map(letter => `<button type="button" data-letter="${letter}" aria-pressed="${letter === index.letter}" ${letter && !present.has(letter) && letter !== index.letter ? "disabled" : ""}>${letter || "Todas"}</button>`).join("");
    if (focusLetter !== undefined) [...letters.children].find(button => button.dataset.letter === focusLetter)?.focus();
    const groups = categories.filter(category => !index.category || category === index.category).map(category =>
      [category, filtered.filter(recipe => recipe.category === category && (!index.letter || recipeLetter(recipe.title) === index.letter))]);
    const total = groups.reduce((sum, [, group]) => sum + group.length, 0);
    index.page = Math.min(index.page, Math.ceil(total / pageSize) || 1);
    let consumed = 0;
    const start = (index.page - 1) * pageSize;
    const end = start + pageSize;
    const markup = groups.map(([category, group]) => {
      const subset = group.slice(Math.max(start - consumed, 0), Math.max(end - consumed, 0));
      consumed += group.length;
      return subset.length ? `<section class="group"><h2>${esc(category)}</h2><ul class="result-list">${subset.map(recipe => `<li>${row(recipe)}</li>`).join("")}</ul></section>` : "";
    }).join("");
    document.querySelector("#recuento").textContent = total === 1 ? "1 receta" : `${total.toLocaleString("es-ES")} recetas`;
    document.querySelector("#resultados").innerHTML = total ? markup : "<p>No hay recetas con estos filtros.</p>";
    pager(document.querySelector("#paginas"), index, total, results);
  }
  function applyFilters(filters) {
    Object.assign(index, filters, { letter: "", page: 1 });
    previousSection = indexLink(index);
    history.replaceState(null, "", previousSection);
    results();
  }
  document.querySelector("#buscar").oninput = event => applyFilters({ query: event.target.value });
  document.querySelector("#categoria").onchange = event => applyFilters({ category: event.target.value });
  document.querySelector("#tiempo").onchange = event => applyFilters({ maxTime: Number(event.target.value) });
  document.querySelector("#dificultad").onchange = event => applyFilters({ difficulty: event.target.value });
  document.querySelector("#diario").onchange = event => applyFilters({ daily: event.target.checked });
  document.querySelector("#probadas").onchange = event => applyFilters({ tested: event.target.checked });
  letters.onclick = event => {
    const button = event.target.closest("button");
    if (button) { Object.assign(index, { letter: button.dataset.letter, page: 1 }); results(); }
  };
  results();
}

function renderPantry() {
  const names = [...new Set(recipes.flatMap(recipe => recipe.ingredients.map(item => item.name)))].sort(byName);
  main.innerHTML = `<section class="wrap page">
    <h1>Mi despensa</h1><p class="page-intro">Añade lo que tienes. Verás qué puedes cocinar y qué te falta. <a href="#compra">Ver lista de la compra ↗</a></p>
    <form class="fields pantry" id="despensa-form">
      <label>Ingredientes<input id="ingrediente" list="sugerencias" autocomplete="off" placeholder="Ej. tomate, ajo y limón" required></label>
      <datalist id="sugerencias">${names.map(name => `<option value="${esc(name)}"></option>`).join("")}</datalist>
      <button class="btn" type="submit">Añadir ingredientes</button>
    </form>
    <div class="pills" id="ingredientes-elegidos" aria-label="Ingredientes añadidos"></div>
    <div class="pantry-options">
      <label><input type="checkbox" id="basicos" ${pantry.basics ? "checked" : ""}> Tengo agua, sal y aceite de oliva</label>
      <label><input type="checkbox" id="exactas" ${pantry.exact ? "checked" : ""}> Solo recetas completas</label>
    </div>
    <p class="result-count" id="recuento" role="status"></p><p id="aviso-despensa" class="note feedback" role="status"></p>
    <div id="resultados" tabindex="-1"></div><div id="paginas" class="pager"></div>
  </section>`;
  const input = document.querySelector("#ingrediente");
  const chips = document.querySelector("#ingredientes-elegidos");
  const found = document.querySelector("#resultados");
  const notice = document.querySelector("#aviso-despensa");
  function results() {
    chips.innerHTML = pantry.items.map((item, index) => `<button data-index="${index}" aria-label="Quitar ${esc(item)}">${esc(item)} <span aria-hidden="true">×</span></button>`).join("");
    const matches = pantryMatches(recipes, pantry.items, pantry.basics, pantry.exact);
    const complete = matches.filter(match => !match.missing.length).length;
    document.querySelector("#recuento").textContent = pantry.items.length ?
      `${matches.length.toLocaleString("es-ES")} coincidencias · ${complete} con todo lo necesario` : "Añade un ingrediente para ver ideas.";
    const visible = matches.slice((pantry.page - 1) * pageSize, pantry.page * pageSize);
    found.innerHTML = visible.length ?
      `<ul class="result-list">${visible.map(({recipe, missing}, i) => `<li class="pantry-result">
        ${row(recipe, missing.length ? " · Falta: " + esc(missing.join(", ")) : " · Tienes todos los ingredientes")}
        ${missing.length ? `<button class="btn btn-line" type="button" data-buy="${i}" aria-label="Añadir faltantes de ${esc(recipe.title)} a la compra">Añadir faltantes</button>` : ""}
      </li>`).join("")}</ul>` :
      pantry.items.length ? "<p>No hay coincidencias con estos filtros. Añade otro ingrediente o desmarca «Solo recetas completas».</p>" : "";
    found.onclick = event => {
      const button = event.target.closest("button[data-buy]");
      if (!button) return;
      const { added, persisted } = addToShopping(visible[Number(button.dataset.buy)].missing);
      reportStatus(notice, added === 0 ? "Los ingredientes ya estaban en tu lista." :
        added === 1 ? "Añadido 1 ingrediente a la compra." : `Añadidos ${added} ingredientes a la compra.`, persisted);
      const link = document.createElement("a");
      link.href = "#compra";
      link.textContent = " Ver lista";
      notice.append(link);
      button.textContent = "En la lista ✓";
    };
    pager(document.querySelector("#paginas"), pantry, matches.length, results);
  }
  document.querySelector("#despensa-form").onsubmit = event => {
    event.preventDefault();
    const value = input.value.trim();
    const canonical = names.find(name => ingredientKey(name) === ingredientKey(value));
    const additions = canonical ? [canonical] : value.split(/[,;\n]+|\s+y\s+/i);
    for (const raw of additions) {
      const item = raw.trim();
      if (item && !pantry.items.some(existing => ingredientKey(existing) === ingredientKey(item))) pantry.items.push(item);
    }
    input.value = "";
    pantry.page = 1;
    results();
    input.focus();
  };
  chips.onclick = event => {
    const button = event.target.closest("button");
    if (!button) return;
    pantry.items.splice(Number(button.dataset.index), 1);
    pantry.page = 1;
    results();
    input.focus();
  };
  document.querySelector("#basicos").onchange = event => { Object.assign(pantry, { basics: event.target.checked, page: 1 }); results(); };
  document.querySelector("#exactas").onchange = event => { Object.assign(pantry, { exact: event.target.checked, page: 1 }); results(); };
  results();
}

function renderSaved(type) {
  if (saved.type !== type) Object.assign(saved, { type, page: 1 });
  const cooked = type === "cocinadas";
  main.innerHTML = `<section class="wrap page">
    <h1>Mis recetas</h1>
    <nav class="daily-links saved-tabs" aria-label="Mis recetas">
      <a href="#guardadas" ${cooked ? "" : 'aria-current="page"'}>Favoritas</a>
      <a href="#guardadas/cocinadas" ${cooked ? 'aria-current="page"' : ""}>Cocinadas</a>
    </nav>
    <div id="resultados" tabindex="-1"></div><div id="paginas" class="pager"></div>
  </section>`;
  const ids = new Set(notebook[cooked ? "cooked" : "favorites"]);
  const list = recipes.filter(recipe => ids.has(recipe.id));
  saved.page = Math.min(saved.page, Math.ceil(list.length / pageSize) || 1);
  function results() {
    const start = (saved.page - 1) * pageSize;
    document.querySelector("#resultados").innerHTML = list.length ?
      `<ul class="result-list">${list.slice(start, start + pageSize).map(recipe => `<li>${row(recipe)}</li>`).join("")}</ul>` :
      `<p>${cooked ? "Abre una ficha y pulsa «Ya la cociné» para encontrarla aquí." : "Pulsa «Favorita» en una ficha para guardarla aquí."}</p>
       <p class="note"><a href="#indice">Explorar el índice ↗</a></p>`;
    pager(document.querySelector("#paginas"), saved, list.length, results);
  }
  results();
}

function renderShopping() {
  main.innerHTML = `<section class="wrap page">
    <h1>Lista de la compra</h1>
    <p class="page-intro">Añade ingredientes aquí o pasa los que te faltan desde <a href="#despensa">Mi despensa</a>.</p>
    <form class="fields pantry" id="compra-form">
      <label>Ingrediente<input id="compra-ingrediente" type="text" maxlength="160" placeholder="Ej. macarrones" required></label>
      <button class="btn" type="submit">Añadir a la compra</button>
    </form>
    <p class="note" id="compra-total"></p><p class="note feedback" id="compra-aviso" role="status"></p>
    <ul class="result-list shopping-list" id="compra-lista" aria-label="Ingredientes de la compra"></ul>
    <button class="btn btn-line" id="borrar-comprados" type="button" hidden>Quitar comprados</button>
  </section>`;
  const input = document.querySelector("#compra-ingrediente");
  const list = document.querySelector("#compra-lista");
  const notice = document.querySelector("#compra-aviso");
  const clear = document.querySelector("#borrar-comprados");
  const total = document.querySelector("#compra-total");

  function updateCount() {
    const remaining = notebook.shopping.filter(item => !item.checked).length;
    total.textContent = notebook.shopping.length ?
      `${remaining} de ${notebook.shopping.length} por comprar` : "Tu lista está vacía.";
    clear.hidden = remaining === notebook.shopping.length;
  }
  function results() {
    list.innerHTML = notebook.shopping.map(({ name, checked }) => {
      const key = esc(ingredientKey(name));
      return `<li class="row"><label><input type="checkbox" data-item="${key}" ${checked ? "checked" : ""}><span>${esc(name)}</span></label>
        <button class="btn btn-line" type="button" data-remove="${key}" aria-label="Quitar ${esc(name)} de la lista">Quitar</button></li>`;
    }).join("");
    updateCount();
  }
  document.querySelector("#compra-form").onsubmit = event => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) return;
    const { added, persisted } = addToShopping([name]);
    input.value = "";
    reportStatus(notice, added ? "Ingrediente añadido." : "Ese ingrediente ya estaba en tu lista.", persisted);
    results();
    input.focus();
  };
  list.onchange = event => {
    const checkbox = event.target.closest("input[data-item]");
    if (!checkbox) return;
    const persisted = updateNotebook(state => {
      const item = state.shopping.find(item => ingredientKey(item.name) === checkbox.dataset.item);
      if (item) item.checked = checkbox.checked;
    });
    updateCount();
    reportStatus(notice, checkbox.checked ? "Marcado como comprado." : "Marcado como pendiente.", persisted);
  };
  list.onclick = event => {
    const button = event.target.closest("button[data-remove]");
    if (!button) return;
    const position = [...list.children].indexOf(button.closest("li"));
    const persisted = updateNotebook(state => {
      state.shopping = state.shopping.filter(item => ingredientKey(item.name) !== button.dataset.remove);
    });
    results();
    const next = list.children[Math.min(position, list.children.length - 1)];
    (next?.querySelector("button") || input).focus();
    reportStatus(notice, "Ingrediente quitado.", persisted);
  };
  clear.onclick = () => {
    const persisted = updateNotebook(state => { state.shopping = state.shopping.filter(item => !item.checked); });
    results();
    input.focus();
    reportStatus(notice, "Ingredientes comprados quitados.", persisted);
  };
  results();
}

function route() {
  if (!unsavedNotebook) notebook = readNotebook() || notebook;
  const [path, search = ""] = location.hash.slice(1).split("?", 2);
  const [section, raw = ""] = path.split("/");
  let parameter = "";
  try { parameter = decodeURIComponent(raw); } catch { /* Treat malformed links as missing recipes. */ }
  for (const link of document.querySelectorAll("[data-nav]")) {
    if (link.dataset.nav === section) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.title = "La Mise · Recetario de alta cocina";
  if (section === "indice") {
    const filters = new URLSearchParams(search);
    const category = categories.includes(parameter) ? parameter : "";
    const daily = filters.get("diario") === "1";
    const query = filters.get("q") || "";
    const maxTime = timeLimits.includes(Number(filters.get("min"))) ? Number(filters.get("min")) : 0;
    const difficulty = difficulties.includes(filters.get("dificultad")) ? filters.get("dificultad") : "";
    const tested = filters.get("probadas") === "1";
    const selection = { category, daily, query, maxTime, difficulty, tested };
    if (Object.entries(selection).some(([field, value]) => index[field] !== value)) {
      Object.assign(index, selection, { letter: "", page: 1 });
    }
    previousSection = indexLink(index);
    renderIndex();
  } else if (section === "despensa") {
    previousSection = "#despensa";
    renderPantry();
  } else if (section === "guardadas") {
    const cooked = parameter === "cocinadas";
    previousSection = cooked ? "#guardadas/cocinadas" : "#guardadas";
    renderSaved(cooked ? "cocinadas" : "favoritas");
  } else if (section === "compra") {
    renderShopping();
  } else if (section === "receta") {
    const recipe = recipes.find(item => item.id === parameter);
    main.innerHTML = recipe ? detail(recipe) : '<div class="wrap page"><h1>Receta no disponible</h1><a href="#indice">← Ir al índice</a></div>';
    if (recipe) {
      document.title = recipe.title + " · La Mise";
      bindDetail(recipe);
    }
  } else if (section !== "contenido") {
    main.innerHTML = home();
  }
  if (section !== "contenido") window.scrollTo(0, 0);
}

try {
  const [base, changes] = await Promise.all([readJson("./recetas.json"), readJson("./cambios.json")]);
  recipes = mergeRecipes(base, changes).filter(recipe => !recipe.hidden);
  route();
  addEventListener("hashchange", () => { route(); main.focus({ preventScroll: true }); });
} catch {
  main.innerHTML = '<div class="wrap status"><p>El recetario no se ha podido cargar.</p><button id="reintentar" class="btn">Reintentar</button></div>';
  document.querySelector("#reintentar").onclick = () => location.reload();
}

