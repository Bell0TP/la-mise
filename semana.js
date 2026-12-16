import { esc, normalize, recipeLink, recipeSearch, shoppingKey, byName } from "./datos.js?v=10";
import { measureForShopping, formatShoppingMeasure } from "./raciones.js?v=10";

const mealTypes = [["comida", "Comida"], ["cena", "Cena"]];
const dayFormat = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric" });
const shortDate = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" });

function dateKey(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

function asDate(key) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return new Date();
  const date = new Date(key + "T12:00:00");
  return Number.isNaN(date.getTime()) || dateKey(date) !== key ? new Date() : date;
}

function moveDate(date, offset) {
  const moved = new Date(date);
  moved.setDate(moved.getDate() + offset);
  return moved;
}

export function weekStart(value = "") {
  const date = asDate(value);
  return moveDate(date, -((date.getDay() + 6) % 7));
}

function weekLabel(start, end) {
  if (start.getFullYear() !== end.getFullYear()) return shortDate.formatRange(start, end) +
    " (" + start.getFullYear() + "–" + end.getFullYear() + ")";
  return shortDate.formatRange(start, end) + " de " + end.getFullYear();
}

export function mealPlanLink(recipe, servings = recipe.servings, week = "#menu") {
  return week + "?receta=" + encodeURIComponent(recipe.id) + "&raciones=" + servings;
}

export function aggregateWeek(meals, recipesById) {
  const groups = new Map();
  for (const meal of meals) {
    const recipe = recipesById.get(meal.recipe);
    if (!recipe) continue;
    for (const ingredient of recipe.ingredients) {
      const key = shoppingKey(ingredient.name);
      if (!groups.has(key)) groups.set(key, { name: ingredient.name, measures: new Map(), notes: new Set() });
      const group = groups.get(key);
      const measured = measureForShopping(ingredient.amount, recipe.servings, meal.servings);
      if ("text" in measured) {
        group.notes.add(measured.text);
        continue;
      }
      const total = group.measures.get(measured.key);
      if (total) {
        total.min += measured.min;
        total.max += measured.max;
      } else {
        group.measures.set(measured.key, measured);
      }
    }
  }
  return [...groups.values()].map(({ name, measures, notes }) => ({
    name, amounts: [...Array.from(measures.values(), formatShoppingMeasure), ...notes].filter(Boolean),
  })).sort((a, b) => byName(a.name, b.name));
}

export function renderWeek(main, parameter, filters, context) {
  const { recipes, getMeals, getFavorites, updateMeals, sendShopping, available } = context;
  const byId = new Map(recipes.map(recipe => [recipe.id, recipe]));
  const first = weekStart(parameter);
  const days = Array.from({ length: 7 }, (_, i) => moveDate(first, i));
  const dayKeys = days.map(dateKey);
  const last = days.at(-1);
  const chosen = byId.get(filters.get("receta"));
  const label = weekLabel(first, last);
  const requestedServings = Number(filters.get("raciones"));
  const initialServings = Number.isInteger(requestedServings) && requestedServings >= 1 && requestedServings <= 1000 ?
    requestedServings : chosen?.servings || 2;
  const selectedDate = dayKeys.includes(dateKey(new Date())) ? dateKey(new Date()) : dayKeys[0];

  main.innerHTML = `<section class="wrap page">
    <h1>Menú semanal</h1>
    <div class="week-nav">
      <a class="btn btn-line" data-week href="#menu/${dateKey(moveDate(first, -7))}">← Semana anterior</a>
      <h2>${esc(label)}</h2>
      <a class="btn btn-line" data-week href="#menu/${dateKey(moveDate(first, 7))}">Siguiente semana →</a>
      <a data-week href="#menu/${dateKey(weekStart())}">Esta semana</a>
    </div>
    <form class="fields menu-form" id="menu-form">
      <label>Buscar receta<input id="menu-buscar" type="search" placeholder="Ej. macarrones" value="${esc(chosen?.title || "")}"></label>
      <label>Receta<select id="menu-receta" required></select></label>
      <label>Día<select id="menu-dia">${days.map((day, i) => `<option value="${dayKeys[i]}" ${dayKeys[i] === selectedDate ? "selected" : ""}>${esc(dayFormat.format(day))}</option>`).join("")}</select></label>
      <label>Turno<select id="menu-turno">${mealTypes.map(([key, title]) => `<option value="${key}">${title}</option>`).join("")}</select></label>
      <label>Raciones<input id="menu-raciones" type="number" min="1" max="1000" step="1" value="${initialServings}" required></label>
      <button class="btn" type="submit">Añadir al menú</button>
    </form>
    <p class="note feedback" id="menu-aviso" role="status"></p>
    <div class="week-grid" id="menu-dias"></div>
    <section class="week-shopping" aria-labelledby="menu-compra-titulo">
      <div class="section-title"><h2 id="menu-compra-titulo">Compra de la semana</h2><a href="#compra">Abrir lista de la compra ↗</a></div>
      <p class="page-intro">Las cantidades se suman por ingrediente y por unidad. Marca lo que ya tienes para excluirlo. Al pasar una semana a la compra, sustituyes el menú anterior de esa lista y conservas tus apuntes manuales.</p>
      <div class="recipe-actions">
        <button class="btn btn-line" type="button" id="cruzar-despensa">Usar mi despensa</button>
        <button class="btn" type="button" id="enviar-compra">Pasar a la compra</button>
      </div>
      <p class="note feedback" id="menu-compra-aviso" role="status"></p>
      <ul class="result-list week-ingredients" id="menu-ingredientes"></ul>
    </section>
  </section>`;

  const get = id => document.getElementById(id);
  const query = get("menu-buscar");
  const select = get("menu-receta");
  const portions = get("menu-raciones");
  const planner = get("menu-dias");
  const shoppingPreview = get("menu-ingredientes");
  const send = get("enviar-compra");
  const cross = get("cruzar-despensa");
  const excluded = new Set();
  let purchase = [];
  let activeWeek = [];

  function fillRecipes(selectedId = "") {
    const term = normalize(query.value);
    const favorites = getFavorites();
    const matches = term ? recipeSearch(recipes, term).slice(0, 25) :
      [...favorites.map(id => byId.get(id)).filter(Boolean), ...recipes.filter(recipe => recipe.daily && !favorites.includes(recipe.id)).slice(0, 25)].slice(0, 25);
    if (selectedId && !matches.some(recipe => recipe.id === selectedId)) matches.unshift(byId.get(selectedId));
    select.innerHTML = '<option value="">' + (matches.length ? "Selecciona una receta" : "No se encontró ninguna receta") + "</option>" +
      matches.map(recipe => `<option value="${esc(recipe.id)}">${esc(recipe.title)}</option>`).join("");
    if (selectedId) select.value = selectedId;
    else if (term && matches.length === 1) {
      select.value = matches[0].id;
      portions.value = matches[0].servings;
    }
  }

  function showPurchase() {
    shoppingPreview.innerHTML = purchase.length ? purchase.map(({ name, amounts }) => {
      const key = shoppingKey(name);
      return `<li class="row"><label><input type="checkbox" data-exclude="${esc(key)}" ${excluded.has(key) ? "checked" : ""}>
        <span><strong>${esc(name)}</strong><span class="subline">${esc(amounts.join(" + ") || "Al gusto")}</span></span></label></li>`;
    }).join("") : "<li>Añade una receta al menú para calcular los ingredientes de la semana.</li>";
    send.disabled = !purchase.length;
    cross.disabled = !purchase.length;
  }

  function renderMeals() {
    activeWeek = getMeals().filter(entry => dayKeys.includes(entry.date));
    planner.innerHTML = days.map((date, index) => {
      const day = dayKeys[index];
      const groups = mealTypes.map(([type, title]) => {
        const meals = activeWeek.filter(meal => meal.date === day && meal.type === type);
        return `<div class="meal-group"><h4>${title}</h4>${meals.length ? meals.map(meal => {
          const recipe = byId.get(meal.recipe);
          return `<div class="plan-entry">
            ${recipe ? `<a href="${recipeLink(recipe.id)}?raciones=${meal.servings}">${esc(recipe.title)}</a>` : "<p>Receta no disponible</p>"}
            <div class="plan-entry-actions">
              <label>Raciones<input type="number" min="1" max="1000" step="1" required value="${meal.servings}" data-servings="${esc(meal.id)}" ${recipe ? "" : "disabled"}></label>
              <button type="button" class="btn btn-line" data-remove-meal="${esc(meal.id)}" aria-label="Quitar ${esc(recipe?.title || "receta no disponible")} del menú">Quitar</button>
            </div>
          </div>`;
        }).join("") : '<span aria-label="Sin receta">—</span>'}</div>`;
      }).join("");
      return `<article class="plan-day"><h3>${esc(dayFormat.format(date))}</h3>${groups}</article>`;
    }).join("");
    purchase = aggregateWeek(activeWeek, byId);
    showPurchase();
  }

  function notice(element, message, persisted) {
    element.textContent = message + (persisted ? "" : " El navegador no pudo guardarlo al cerrar la página.");
  }

  fillRecipes(chosen?.id);
  renderMeals();
  for (const link of main.querySelectorAll("[data-week]")) {
    link.onclick = () => {
      const recipe = byId.get(select.value);
      if (recipe && portions.validity.valid) {
        link.href = mealPlanLink(recipe, portions.valueAsNumber, link.hash.split("?")[0]);
      }
    };
  }

  query.oninput = () => fillRecipes();
  select.onchange = () => {
    const recipe = byId.get(select.value);
    if (recipe) portions.value = recipe.servings;
  };
  get("menu-form").onsubmit = event => {
    event.preventDefault();
    const recipe = byId.get(select.value);
    if (!recipe) return;
    const date = get("menu-dia").value;
    const type = get("menu-turno").value;
    let updated = false;
    const persisted = updateMeals(meals => {
      const existing = meals.find(meal => meal.date === date && meal.type === type && meal.recipe === recipe.id);
      if (existing) {
        existing.servings = portions.valueAsNumber;
        updated = true;
      } else {
        meals.push({ id: crypto.randomUUID(), date, type, recipe: recipe.id, servings: portions.valueAsNumber });
      }
    });
    renderMeals();
    notice(get("menu-aviso"), updated ? "Raciones actualizadas en el menú." : "Receta añadida al menú.", persisted);
  };
  planner.onchange = event => {
    const field = event.target.closest("input[data-servings]");
    if (!field) return;
    const entry = activeWeek.find(meal => meal.id === field.dataset.servings);
    if (!entry || !field.validity.valid) {
      field.value = entry?.servings || 2;
      return;
    }
    const persisted = updateMeals(meals => {
      const meal = meals.find(meal => meal.id === entry.id);
      if (meal) meal.servings = field.valueAsNumber;
    });
    renderMeals();
    [...planner.querySelectorAll("input[data-servings]")].find(input => input.dataset.servings === entry.id)?.focus();
    notice(get("menu-aviso"), "Raciones actualizadas en el menú.", persisted);
  };
  planner.onclick = event => {
    const button = event.target.closest("button[data-remove-meal]");
    if (!button) return;
    const persisted = updateMeals(meals => {
      const index = meals.findIndex(meal => meal.id === button.dataset.removeMeal);
      if (index >= 0) meals.splice(index, 1);
    });
    renderMeals();
    query.focus();
    notice(get("menu-aviso"), "Receta quitada del menú.", persisted);
  };
  shoppingPreview.onchange = event => {
    const field = event.target.closest("input[data-exclude]");
    if (!field) return;
    if (field.checked) excluded.add(field.dataset.exclude);
    else excluded.delete(field.dataset.exclude);
  };
  cross.onclick = () => {
    const pantry = new Set(available().map(shoppingKey));
    for (const { name } of purchase) {
      const key = shoppingKey(name);
      if (pantry.has(key)) excluded.add(key);
    }
    showPurchase();
    get("menu-compra-aviso").textContent = "Marcados los ingredientes que coinciden con tu despensa.";
  };
  send.onclick = () => {
    const remaining = purchase.filter(item => !excluded.has(shoppingKey(item.name)));
    const persisted = sendShopping(remaining, dayKeys[0], label);
    const status = get("menu-compra-aviso");
    notice(status, remaining.length ? "Lista semanal actualizada con " + remaining.length + " ingredientes." :
      "No queda ningún ingrediente pendiente de esta semana.", persisted);
    const link = document.createElement("a");
    link.href = "#compra";
    link.textContent = " Ver lista";
    status.append(link);
  };
}

