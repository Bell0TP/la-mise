import { alphabet, categories, difficulties, difficultyFor, images, esc, recipeLink, recipeSearch, similarRecipes, readJson, mergeRecipes, recipeLetter, byName, ingredientKey, shoppingKey, pantryMatches } from "./datos.js?v=10";
import { classicIds, classicInfo } from "./clasicos.js";
import { renderWeek } from "./semana.js?v=10";
import { bindTimerBanner, renderCooking, servingsFrom } from "./modo-cocina.js?v=10";
import { bindDetail, detail, recipePhoto } from "./ficha.js";
import { notebook, refreshNotebook, updateNotebook, reportStatus, backupText, readBackup, restoreBackup } from "./cocina-local.js";
import { publicRecipePath } from "./publicar-recetas.js";

const main = document.querySelector("main");
const index = { query: "", category: "", daily: false, maxTime: 0, difficulty: "", tested: false, letter: "", page: 1 };
const pantry = { ...notebook.pantry, page: 1 };
const saved = { page: 1, type: "favoritas" };
const pageSize = 24;
const timeLimits = [20, 30, 45, 60];
let recipes = [];
let previousSection = "#indice";
let cleanupView = null;
function addToShopping(names) {
  let added = 0;
  const persisted = updateNotebook(state => {
    const stored = new Map(state.shopping.map(item => [shoppingKey(item.name), item]));
    for (const name of names) {
      const key = shoppingKey(name);
      const existing = stored.get(key);
      if (existing) { existing.planOnly = false; continue; }
      const item = { name, checked: false };
      state.shopping.push(item);
      stored.set(key, item);
      added++;
    }
  });
  return { added, persisted };
}

function addWeekToShopping(items, week, label) {
  const pending = new Map(items.map(item => [shoppingKey(item.name), item]));
  return updateNotebook(state => {
    const sameWeek = state.shoppingWeek?.id === week;
    state.shopping = state.shopping.flatMap(item => {
      const key = shoppingKey(item.name);
      const planned = pending.get(key);
      if (planned) {
        pending.delete(key);
        const sameAmounts = sameWeek && JSON.stringify(item.amounts) === JSON.stringify(planned.amounts);
        return [{ ...item, amounts: planned.amounts, checked: Boolean(item.checked && sameAmounts) }];
      }
      if (item.planOnly) return [];
      const { amounts, ...manual } = item;
      return [manual];
    });
    for (const item of pending.values()) state.shopping.push({ ...item, checked: false, planOnly: true });
    state.shoppingWeek = items.length ? { id: week, label } : null;
  });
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
    <div class="section-title"><h2 id="cocina-diaria">Cocina de diario</h2><a href="#clasicos">Ver los clásicos ↗</a></div>
    <div class="daily-links">${dailyLinks()}</div>
    <p class="note"><a href="${indexLink({ daily: true })}">Ver todas las recetas de diario</a> · <a href="#menu">Preparar el menú semanal</a></p>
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

function renderClassics() {
  const byId = new Map(recipes.map(recipe => [recipe.id, recipe]));
  const classics = classicIds.map(id => byId.get(id)).filter(Boolean);
  main.innerHTML = `<section class="wrap page">
    <h1>Clásicos de diario</h1>
    <p class="page-intro">${classics.length} recetas con trucos y alternativas económicas. Solo las fichas confirmadas desde el panel llevan la marca «Probada en cocina».</p>
    <div class="classics-grid">${classics.map((recipe, i) => {
      const photo = recipePhoto(recipe);
      const tip = recipe.tip || classicInfo.get(recipe.id).tip;
      return `<article class="classic-card"><a href="${recipeLink(recipe.id)}">
        <img src="${esc(photo.url)}" alt="" width="580" height="580" ${i >= 3 ? 'loading="lazy"' : ""} referrerpolicy="no-referrer">
        <h2>${esc(recipe.title)}</h2>
      </a><p class="subline">${recipe.minutes} min · ${difficultyFor(recipe)}${recipe.tested ? " · Probada en cocina" : ""}</p>
      <p>${esc(tip)}</p>
      <p class="note">${photo.caption}</p></article>`;
    }).join("")}</div>
  </section>`;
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
    <h1>Índice de recetas</h1>
    <label class="search-first">Buscar por nombre<input id="buscar" type="search" placeholder="Ej. macarrones atún" value="${esc(index.query)}"></label>
    <div class="index-options"><div class="daily-links" aria-label="Búsquedas frecuentes">${dailyLinks()}</div></div>
    <details class="filter-disclosure" id="filtros-recetas" ${matchMedia("(min-width: 760px)").matches ? "open" : ""}>
    <summary>Filtros <span class="subline" id="filtros-activos"></span></summary>
    <div class="fields recipe-filters">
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
    </div>
    <details class="letter-disclosure" ${index.letter ? "open" : ""}><summary>Filtrar por letra</summary>
      <div id="letras" class="letters filters" aria-label="Filtrar por letra"></div>
    </details>
    </details>
    <p id="recuento" class="result-count" role="status"></p><div id="resultados" tabindex="-1"></div><div id="paginas" class="pager"></div>
  </section>`;
  const letters = document.querySelector("#letras");
  function results() {
    const eligible = recipes.filter(recipe => (!index.category || recipe.category === index.category)
      && (!index.daily || recipe.daily) && (!index.tested || recipe.tested)
      && (!index.maxTime || recipe.minutes <= index.maxTime)
      && (!index.difficulty || difficultyFor(recipe) === index.difficulty));
    const filtered = recipeSearch(eligible, index.query);
    const active = [index.category, index.maxTime && index.maxTime + " min", index.difficulty, index.daily && "De diario", index.tested && "Probadas", index.letter].filter(Boolean);
    document.querySelector("#filtros-activos").textContent = active.join(" · ");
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
    const suggestions = total ? [] : similarRecipes(eligible, index.query);
    const empty = index.tested && !recipes.some(recipe => recipe.tested)
      ? 'Aún no hay fichas con la marca «Probada en cocina». Puedes <a href="#clasicos">explorar los clásicos de diario</a>.'
      : 'No hay recetas con estos filtros. Prueba otro término o <a href="#indice">quita los filtros</a>.';
    document.querySelector("#resultados").innerHTML = total ? markup :
      (suggestions.length ? `<p>¿Buscabas alguna de estas recetas?</p><ul class="result-list">${suggestions.map(recipe => `<li>${row(recipe)}</li>`).join("")}</ul>` :
        `<p>${empty}</p>`);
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
      <label>Ingredientes<input id="ingrediente" list="sugerencias" autocomplete="off" maxlength="1600" placeholder="Ej. tomate, ajo y limón" required></label>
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
  function savePantry() {
    const { items, basics, exact } = pantry;
    const persisted = updateNotebook(state => { state.pantry = { items: [...items], basics, exact }; });
    if (!persisted) reportStatus(notice, "Tus ingredientes están disponibles en esta página.", false);
  }
  function results() {
    chips.innerHTML = pantry.items.map((item, index) => `<button data-index="${index}" aria-label="Quitar ${esc(item)}">${esc(item)} <span aria-hidden="true">×</span></button>`).join("");
    const matches = pantryMatches(recipes, pantry.items, pantry.basics, pantry.exact);
    const complete = matches.filter(match => !match.missing.length).length;
    document.querySelector("#recuento").textContent = pantry.items.length ?
      `${matches.length.toLocaleString("es-ES")} coincidencias · ${complete} con todo lo necesario` : "Añade un ingrediente para ver ideas.";
    const visible = matches.slice((pantry.page - 1) * pageSize, pantry.page * pageSize);
    found.innerHTML = visible.length ?
      `<ul class="result-list">${visible.map(({recipe, missing, related}, i) => `<li class="pantry-result">
        ${row(recipe, (missing.length ? " · Falta: " + esc(missing.join(", ")) : " · Tienes todos los ingredientes") +
          (related.length ? " · Comprueba el tipo: " + esc(related.map(({have, needed}) => have + " / pide " + needed).join("; ")) : ""))}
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
      if (item && item.length <= 160 && !pantry.items.some(existing => ingredientKey(existing) === ingredientKey(item))) pantry.items.push(item);
    }
    input.value = "";
    pantry.page = 1;
    savePantry();
    results();
    input.focus();
  };
  chips.onclick = event => {
    const button = event.target.closest("button");
    if (!button) return;
    pantry.items.splice(Number(button.dataset.index), 1);
    pantry.page = 1;
    savePantry();
    results();
    input.focus();
  };
  document.querySelector("#basicos").onchange = event => { Object.assign(pantry, { basics: event.target.checked, page: 1 }); savePantry(); results(); };
  document.querySelector("#exactas").onchange = event => { Object.assign(pantry, { exact: event.target.checked, page: 1 }); savePantry(); results(); };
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
    <p class="note"><a href="#copia">Copiar mis datos a otro dispositivo ↗</a></p>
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
    <p class="note" id="compra-semana" ${notebook.shoppingWeek ? "" : "hidden"}>Menú de la semana: ${esc(notebook.shoppingWeek?.label)}</p>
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
    list.innerHTML = notebook.shopping.map(({ name, checked, amounts }) => {
      const key = esc(shoppingKey(name));
      return `<li class="row"><label><input type="checkbox" data-item="${key}" ${checked ? "checked" : ""}><span>${esc(name)}${amounts?.length ?
        `<span class="subline">${esc(amounts.join(" + "))}</span>` : ""}</span></label>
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
      const item = state.shopping.find(item => shoppingKey(item.name) === checkbox.dataset.item);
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
      state.shopping = state.shopping.filter(item => shoppingKey(item.name) !== button.dataset.remove);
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

function renderBackup() {
  main.innerHTML = `<section class="wrap page">
    <h1>Mis datos</h1>
    <p class="page-intro">Descarga una copia de tus favoritas, recetas cocinadas, despensa, menú y compra. Puedes abrirla en La Mise desde otro dispositivo.</p>
    <div class="backup-box">
      <button class="btn" id="descargar-copia" type="button">Descargar copia</button>
      <form class="fields" id="importar-copia">
        <label>Copia de La Mise<input id="archivo-copia" type="file" accept=".json,application/json" required></label>
        <button class="btn btn-line" type="submit">Restaurar copia</button>
      </form>
      <p class="note">Restaurar una copia sustituye los datos de este navegador.</p>
      <p class="feedback" id="aviso-copia" role="status"></p>
    </div>
  </section>`;
  const notice = document.querySelector("#aviso-copia");
  document.querySelector("#descargar-copia").onclick = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([backupText()], { type: "application/json" }));
    link.download = "la-mise-copia.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    notice.textContent = "Copia lista para descargar.";
  };
  document.querySelector("#importar-copia").onsubmit = async event => {
    event.preventDefault();
    const input = document.querySelector("#archivo-copia");
    const file = input.files[0];
    if (!file) return;
    try {
      if (file.size > 2000000) throw new Error("El archivo es demasiado grande.");
      const restored = readBackup(await file.text());
      if (!confirm("¿Sustituir tus datos de este navegador por los de la copia?")) return;
      const persisted = restoreBackup(restored);
      Object.assign(pantry, notebook.pantry, { page: 1 });
      input.value = "";
      reportStatus(notice, "Copia restaurada.", persisted);
    } catch (error) {
      notice.textContent = error.message;
    }
  };
}

function route() {
  refreshNotebook();
  Object.assign(pantry, notebook.pantry);
  const [path, search = ""] = location.hash.slice(1).split("?", 2);
  const [section, raw = ""] = path.split("/");
  if (section === "contenido") return;
  cleanupView?.();
  cleanupView = null;
  const filters = new URLSearchParams(search);
  let parameter = "";
  try { parameter = decodeURIComponent(raw); } catch { /* Treat malformed links as missing recipes. */ }
  for (const link of document.querySelectorAll("[data-nav]")) {
    if (link.dataset.nav === section) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.title = "La Mise · Recetario de alta cocina";
  const titles = { indice: "Índice de recetas", despensa: "Mi despensa", menu: "Menú semanal", compra: "Lista de la compra", guardadas: "Mis recetas", copia: "Mis datos", clasicos: "Clásicos de diario" };
  if (Object.hasOwn(titles, section)) document.title = titles[section] + " · La Mise";
  if (section === "indice") {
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
  } else if (section === "copia") {
    renderBackup();
  } else if (section === "menu") {
    previousSection = parameter ? "#menu/" + encodeURIComponent(parameter) : "#menu";
    renderWeek(main, parameter, filters, {
      recipes, getMeals: () => notebook.meals, getFavorites: () => notebook.favorites,
      updateMeals: change => updateNotebook(state => change(state.meals)),
      sendShopping: addWeekToShopping,
      available: () => [...pantry.items, ...(pantry.basics ? ["agua", "sal", "aceite de oliva"] : [])],
    });
  } else if (section === "clasicos") {
    previousSection = "#clasicos";
    renderClassics();
  } else if (section === "receta" || section === "cocinar") {
    const recipe = recipes.find(item => item.id === parameter);
    if (!recipe) {
      main.innerHTML = '<div class="wrap page"><h1>Receta no disponible</h1><a href="#indice">← Ir al índice</a></div>';
    } else {
      document.title = recipe.title + " · La Mise";
      const servings = servingsFrom(filters.get("raciones"), recipe.servings);
      if (section === "cocinar") {
        cleanupView = renderCooking(main, recipe, servings);
      } else {
        main.innerHTML = detail(recipe, previousSection, notebook, Boolean(document.documentElement.dataset.static));
        bindDetail(recipe, servings, publicRecipePath(recipe.id));
      }
    }
  } else {
    main.innerHTML = home();
  }
  window.scrollTo(0, 0);
}

try {
  const [base, changes] = await Promise.all([readJson("./recetas.json"), readJson("./cambios.json")]);
  recipes = mergeRecipes(base, changes).filter(recipe => !recipe.hidden);
  if (location.hash === "#contenido") main.innerHTML = home();
  else route();
  bindTimerBanner();
  addEventListener("hashchange", () => { route(); main.focus({ preventScroll: true }); });
} catch {
  main.innerHTML = '<div class="wrap status"><p>El recetario no se ha podido cargar.</p><button id="reintentar" class="btn">Reintentar</button></div>';
  document.querySelector("#reintentar").onclick = () => location.reload();
}

