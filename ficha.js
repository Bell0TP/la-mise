import { difficultyFor, esc, images, ingredientSections, photoUrl } from "./datos.js?v=12";
import { measureForShopping, scaleAmount, scaleStep } from "./raciones.js?v=10";
import { classicInfo } from "./clasicos.js";
import { mealPlanLink } from "./semana.js?v=10";
import { cookingLink } from "./modo-cocina.js?v=12";
import { notebook, reportStatus, updateNotebook } from "./cocina-local.js";

export function recipePhoto(recipe) {
  const custom = photoUrl(recipe.photo);
  if (custom) return { url: custom, caption: "Foto añadida por el editor" };
  const classic = classicInfo.get(recipe.id);
  if (classic) return { url: classic.photo, caption: "Imagen ilustrativa" };
  return images.includes(recipe.image) ? { url: "./assets/" + recipe.image + ".webp", caption: "Imagen ilustrativa" } : null;
}

export function detail(recipe, previousSection = "#indice", stored = { favorites: [], cooked: [] }, indexed = false) {
  let backLabel = "Volver al índice";
  if (previousSection === "#despensa") backLabel = "Volver a mi despensa";
  if (previousSection.startsWith("#guardadas")) backLabel = "Volver a mis recetas";
  if (previousSection.startsWith("#menu")) backLabel = "Volver al menú semanal";
  if (previousSection === "#clasicos") backLabel = "Volver a los clásicos";
  const photo = recipePhoto(recipe);
  const annotations = classicInfo.get(recipe.id);
  const tip = recipe.tip || annotations?.tip;
  const swap = recipe.swap || annotations?.swap;
  return `<article class="wrap page">
    <a class="detail-back" href="${esc(previousSection)}">← ${backLabel}</a>
    <div class="recipe-top"><div>
      <p class="recipe-meta">${esc(recipe.category)} · ${recipe.minutes} min · ${difficultyFor(recipe)}${recipe.daily ? " · De diario" : ""}${recipe.tested ? " · Probada en cocina" : ""}</p>
      <h1>${esc(recipe.title)}</h1>
      <p class="page-intro">${esc(recipe.description)}</p>
      <div class="recipe-actions">
        <a id="modo-cocina" class="btn" href="${esc(cookingLink(recipe))}">Modo cocina</a>
        <a id="planificar" class="btn btn-line" data-week="${esc(previousSection.startsWith("#menu") ? previousSection : "#menu")}" href="${esc(mealPlanLink(recipe))}">Añadir al menú</a>
        <button id="favorita" type="button" class="btn btn-line requires-js" aria-pressed="${stored.favorites.includes(recipe.id)}"><span class="toggle-mark" aria-hidden="true">✓</span>Favorita</button>
        <button id="cocinada" type="button" class="btn btn-line requires-js" aria-pressed="${stored.cooked.includes(recipe.id)}"><span class="toggle-mark" aria-hidden="true">✓</span>Ya la cociné</button>
        ${indexed ? `<button id="compartir" type="button" class="btn btn-line requires-js">Copiar enlace</button>` : ""}
        <button id="print" type="button" class="btn btn-line requires-js">Imprimir receta</button>
      </div>
      <p id="aviso-receta" class="note feedback" role="status"></p>
    </div>${photo ? `<figure class="recipe-photo"><img src="${esc(photo.url)}" width="580" height="580" alt="Presentación de ${esc(recipe.title)}" referrerpolicy="no-referrer"><figcaption>${photo.caption}</figcaption></figure>` : ""}</div>
    <div class="recipe-body">
      <section class="ingredients"><h2>Ingredientes</h2>
        <div class="serving-control requires-js">
          <label for="raciones">Raciones</label>
          <button type="button" id="menos-raciones" class="btn btn-line" aria-label="Quitar una ración">−</button>
          <input id="raciones" type="number" inputmode="numeric" min="1" max="1000" step="1" value="${recipe.servings}">
          <button type="button" id="mas-raciones" class="btn btn-line" aria-label="Añadir una ración">+</button>
        </div>
        <p id="raciones-impresas">${recipe.servings} ${recipe.servings === 1 ? "ración" : "raciones"}</p>
        <p id="ajuste-nota" class="adjustment-note" hidden></p>
        ${ingredientSections(recipe.ingredients).map(({ name, items }) => `
          ${name ? `<h3 class="ingredient-heading">${esc(name)}</h3>` : ""}
          <ul>${items.map(({ name, amount }) =>
            `<li><label><input type="checkbox"><span><strong data-amount>${esc(amount)}</strong> · ${esc(name)}</span></label></li>`).join("")}</ul>`).join("")}
      </section>
      <section><h2>Elaboración</h2><ol class="steps">${recipe.steps.map(step => `<li>${esc(step)}</li>`).join("")}</ol>
      ${recipe.plating ? `<div class="recipe-finish"><h3>Emplatado</h3><p class="recipe-plating">${esc(recipe.plating)}</p></div>` : ""}
      ${tip || swap ? `<div class="recipe-finish tip-grid">
        ${tip ? `<div><h3>Truco</h3><p>${esc(tip)}</p></div>` : ""}
        ${swap ? `<div><h3>Sustitución económica</h3><p>${esc(swap)}</p></div>` : ""}
      </div>` : ""}
      ${recipe.tested && recipe.testedNote ? `<div class="recipe-finish"><h3>Notas de la prueba</h3><p>${esc(recipe.testedNote)}</p></div>` : ""}
      <p class="note"><a href="./temperaturas.html">Tabla de temperaturas de cocción</a></p></section>
    </div>
  </article>`;
}

function needsPartOfAnEgg({ name, amount }, baseline, servings) {
  if (!/^huevos?\b/i.test(name) || /\b(?:cocidos?|duros?|fritos?|escalfados?)\b/i.test(name)) return false;
  const measure = measureForShopping(amount, baseline, servings);
  return ["ud.", "unidad"].includes(measure.singular) &&
    (!Number.isInteger(measure.min) || !Number.isInteger(measure.max));
}

export function bindDetail(recipe, initialServings = recipe.servings, sharePath = "") {
  const servings = document.querySelector("#raciones");
  const minus = document.querySelector("#menos-raciones");
  const plus = document.querySelector("#mas-raciones");
  const amounts = document.querySelectorAll("[data-amount]");
  const steps = document.querySelectorAll(".steps li");
  const plating = document.querySelector(".recipe-plating");
  const adjustment = document.querySelector("#ajuste-nota");
  const printed = document.querySelector("#raciones-impresas");
  const status = document.querySelector("#aviso-receta");
  const planLink = document.querySelector("#planificar");
  let portionCount = initialServings;

  function applyServings(value) {
    portionCount = value;
    minus.disabled = value === Number(servings.min);
    plus.disabled = value === Number(servings.max);
    recipe.ingredients.forEach(({ amount }, i) => { amounts[i].textContent = scaleAmount(amount, recipe.servings, value); });
    recipe.steps.forEach((step, i) => { steps[i].textContent = scaleStep(step, recipe.servings, value); });
    if (plating) plating.textContent = scaleStep(recipe.plating, recipe.servings, value);
    printed.textContent = value + (value === 1 ? " ración" : " raciones");
    adjustment.hidden = value === recipe.servings;
    if (!adjustment.hidden) {
      const advice = ["Cantidades ajustadas. Usa los tiempos de la receta como orientación."];
      if (recipe.ingredients.some(({ name }) => /^(?:flor de )?sal\b/i.test(name))) advice.push("Ajusta la sal al gusto.");
      if (recipe.ingredients.some(ingredient => needsPartOfAnEgg(ingredient, recipe.servings, value))) {
        advice.push("Bate un huevo para poder medir la fracción indicada.");
      }
      adjustment.textContent = advice.join(" ");
    }
    document.querySelector("#modo-cocina").href = cookingLink(recipe, value);
    planLink.href = mealPlanLink(recipe, value, planLink.dataset.week);
  }
  function changeServings(offset) {
    servings.value = portionCount + offset;
    applyServings(servings.valueAsNumber);
  }
  servings.oninput = () => { if (servings.validity.valid && servings.value) applyServings(servings.valueAsNumber); };
  servings.onblur = () => { servings.value = portionCount; };
  minus.onclick = () => changeServings(-1);
  plus.onclick = () => changeServings(1);
  servings.value = portionCount;
  applyServings(portionCount);

  const toggles = [
    ["#favorita", "favorites", "Guardada en favoritas.", "Quitada de favoritas."],
    ["#cocinada", "cooked", "Marcada como cocinada.", "Quitada de cocinadas."],
  ];
  for (const [selector, key, added, removed] of toggles) {
    const button = document.querySelector(selector);
    button.setAttribute("aria-pressed", notebook[key].includes(recipe.id));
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
  const share = document.querySelector("#compartir");
  if (share && sharePath) share.onclick = async () => {
    const url = new URL(sharePath, document.baseURI);
    if (portionCount !== recipe.servings) url.searchParams.set("raciones", portionCount);
    try {
      await navigator.clipboard.writeText(url.href);
      status.textContent = "Enlace copiado.";
    } catch {
      const link = document.createElement("a");
      link.href = url.href;
      link.textContent = "Abrir enlace de la receta";
      status.replaceChildren(link);
    }
  };
  document.querySelector("#print").onclick = () => window.print();
}

