import { alphabet, categories, images, normalize, esc, recipeLink, readJson, mergeRecipes, recipeLetter, byName, ingredientKey, pantryMatches } from "./datos.js";

const main = document.querySelector("main");
const index = { query: "", category: "", daily: false, letter: "", page: 1 };
const pantry = { items: [], basics: true, exact: false, page: 1 };
const pageSize = 24;
let recipes = [];
let previousSection = "#indice";

function indexLink({ category = "", daily = false, query = "" } = {}) {
  const filters = new URLSearchParams();
  if (daily) filters.set("diario", "1");
  if (query.trim()) filters.set("q", query.trim());
  return "#indice" + (category ? "/" + encodeURIComponent(category) : "") + (filters.size ? "?" + filters : "");
}

const dailyPicks = ["espaguetis", "macarrones", "tortilla", "lentejas"];

function dailyLinks() {
  return dailyPicks.map(query => `<a href="${indexLink({ daily: true, query }).replaceAll("&", "&amp;")}">${query[0].toUpperCase() + query.slice(1)}</a>`).join("");
}

function row(recipe, extra = "") {
  return `<a class="row" href="${recipeLink(recipe.id)}">
    <span><span class="row-title">${esc(recipe.title)}</span><span class="subline">${esc(recipe.category)} · ${recipe.minutes} min${recipe.daily ? " · De diario" : ""}${extra}</span></span>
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
  return `<article class="wrap page">
    <a class="detail-back" href="${esc(previousSection)}">← ${previousSection === "#despensa" ? "Volver a mi despensa" : "Volver al índice"}</a>
    <div class="recipe-top"><div>
      <p class="recipe-meta">${esc(recipe.category)} · ${recipe.minutes} min · ${recipe.servings} raciones${recipe.daily ? " · De diario" : ""}</p>
      <h1>${esc(recipe.title)}</h1>
      <p class="page-intro">${esc(recipe.description)}</p><button id="print" class="btn btn-line">Imprimir receta</button>
    </div>${images.includes(recipe.image) ? `<img src="./assets/${recipe.image}.webp" width="490" height="740" alt="Emplatado ilustrativo de ${esc(recipe.title)}">` : ""}</div>
    <div class="recipe-body">
      <section class="ingredients"><h2>Ingredientes</h2><ul>${recipe.ingredients.map(({name, amount}) =>
        `<li><label><input type="checkbox"><span><strong>${esc(amount)}</strong> · ${esc(name)}</span></label></li>`).join("")}</ul></section>
      <section><h2>Elaboración</h2><ol class="steps">${recipe.steps.map(step => `<li>${esc(step)}</li>`).join("")}</ol>
      ${recipe.plating ? `<div class="recipe-finish"><h3>Emplatado</h3><p>${esc(recipe.plating)}</p></div>` : ""}
      <p class="note"><a href="./temperaturas.html">Tabla de temperaturas de cocción</a></p></section>
    </div>
  </article>`;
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
    <div class="fields">
      <label>Buscar por nombre<input id="buscar" type="search" placeholder="Ej. macarrones o romesco" value="${esc(index.query)}"></label>
      <label>Categoría<select id="categoria"><option value="">Todas las categorías</option>${categories.map(category =>
        `<option value="${esc(category)}" ${category === index.category ? "selected" : ""}>${esc(category)}</option>`).join("")}</select></label>
    </div>
    <div class="index-options">
      <label><input id="diario" type="checkbox" ${index.daily ? "checked" : ""}> Solo recetas de diario</label>
      <div class="daily-links" aria-label="Búsquedas frecuentes">${dailyLinks()}</div>
    </div>
    <div id="letras" class="letters filters" aria-label="Filtrar por letra"></div>
    <p id="recuento" class="result-count" role="status"></p><div id="resultados" tabindex="-1"></div><div id="paginas" class="pager"></div>
  </section>`;
  const letters = document.querySelector("#letras");
  function results() {
    const query = normalize(index.query);
    const filtered = recipes.filter(recipe => (!index.category || recipe.category === index.category)
      && (!index.daily || recipe.daily) && normalize(recipe.title).includes(query));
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
    document.querySelector("#resultados").innerHTML = total ? markup : "<p>Prueba con otro nombre, letra o categoría.</p>";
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
  document.querySelector("#diario").onchange = event => applyFilters({ daily: event.target.checked });
  letters.onclick = event => {
    const button = event.target.closest("button");
    if (button) { Object.assign(index, { letter: button.dataset.letter, page: 1 }); results(); }
  };
  results();
}

function renderPantry() {
  const names = [...new Set(recipes.flatMap(recipe => recipe.ingredients.map(item => item.name)))].sort(byName);
  main.innerHTML = `<section class="wrap page">
    <h1>Mi despensa</h1><p class="page-intro">Añade lo que tienes. Verás qué puedes cocinar y qué te falta.</p>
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
    <p class="result-count" id="recuento" role="status"></p><div id="resultados" tabindex="-1"></div><div id="paginas" class="pager"></div>
  </section>`;
  const input = document.querySelector("#ingrediente");
  const chips = document.querySelector("#ingredientes-elegidos");
  function results() {
    chips.innerHTML = pantry.items.map((item, index) => `<button data-index="${index}" aria-label="Quitar ${esc(item)}">${esc(item)} <span aria-hidden="true">×</span></button>`).join("");
    const matches = pantryMatches(recipes, pantry.items, pantry.basics, pantry.exact);
    const complete = matches.filter(match => !match.missing.length).length;
    document.querySelector("#recuento").textContent = pantry.items.length ?
      `${matches.length.toLocaleString("es-ES")} coincidencias · ${complete} con todo lo necesario` : "Añade un ingrediente para ver ideas.";
    const visible = matches.slice((pantry.page - 1) * pageSize, pantry.page * pageSize);
    document.querySelector("#resultados").innerHTML = visible.length ?
      `<ul class="result-list">${visible.map(({recipe, missing}) => `<li>${row(recipe, missing.length ? " · Falta: " + esc(missing.join(", ")) : " · Tienes todos los ingredientes")}</li>`).join("")}</ul>` :
      pantry.items.length ? "<p>No hay coincidencias con estos filtros. Añade otro ingrediente o desmarca «Solo recetas completas».</p>" : "";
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

function route() {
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
    if (index.category !== category || index.daily !== daily || index.query !== query) {
      Object.assign(index, { category, daily, query, letter: "", page: 1 });
    }
    previousSection = indexLink(index);
    renderIndex();
  } else if (section === "despensa") {
    previousSection = "#despensa";
    renderPantry();
  } else if (section === "receta") {
    const recipe = recipes.find(item => item.id === parameter);
    main.innerHTML = recipe ? detail(recipe) : '<div class="wrap page"><h1>Receta no disponible</h1><a href="#indice">← Ir al índice</a></div>';
    if (recipe) {
      document.title = recipe.title + " · La Mise";
      document.querySelector("#print").onclick = () => window.print();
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

