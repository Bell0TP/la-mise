const storageKey = "la-mise.cocina.v1";
const defaults = () => ({
  favorites: [], cooked: [], shopping: [], meals: [], shoppingWeek: null,
  pantry: { items: [], basics: true, exact: false },
});
const text = (value, limit) => typeof value === "string" && value.trim().length > 0 && value.length <= limit;
const date = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
const distinct = values => [...new Set(values)];

function fromStorage(value) {
  if (!value || !Array.isArray(value.favorites) || !Array.isArray(value.cooked) || !Array.isArray(value.shopping)) {
    throw new Error("La copia no tiene el formato de La Mise.");
  }
  const meals = Array.isArray(value.meals) ? value.meals : [];
  const pantry = value.pantry || {};
  const week = value.shoppingWeek;
  return {
    favorites: distinct(value.favorites.filter(item => text(item, 180))),
    cooked: distinct(value.cooked.filter(item => text(item, 180))),
    shopping: value.shopping.filter(item => item && text(item.name, 160)).map(item => ({
      name: item.name, checked: Boolean(item.checked), planOnly: Boolean(item.planOnly),
      ...(Array.isArray(item.amounts) ? { amounts: item.amounts.filter(amount => text(amount, 180)) } : {}),
    })),
    meals: meals.filter(meal => meal && text(meal.id, 180) && text(meal.recipe, 180) && date(meal.date)
      && ["comida", "cena"].includes(meal.type) && Number.isInteger(meal.servings) && meal.servings >= 1 && meal.servings <= 1000)
      .map(({ id, recipe, date, type, servings }) => ({ id, recipe, date, type, servings })),
    shoppingWeek: week && date(week.id) && text(week.label, 100) ? { id: week.id, label: week.label } : null,
    pantry: {
      items: Array.isArray(pantry.items) ? distinct(pantry.items.filter(item => text(item, 160))) : [],
      basics: pantry.basics !== false,
      exact: Boolean(pantry.exact),
    },
  };
}

function read() {
  if (typeof window === "undefined") return null;
  try {
    return fromStorage(JSON.parse(localStorage.getItem(storageKey)));
  } catch { return null; }
}

export let notebook = read() || defaults();
let unsavedNotebook = false;

export function refreshNotebook() {
  if (!unsavedNotebook) notebook = read() || notebook;
}

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(notebook));
    unsavedNotebook = false;
    return true;
  } catch {
    unsavedNotebook = true;
    return false;
  }
}

export function updateNotebook(change) {
  refreshNotebook();
  change(notebook);
  return persist();
}

export function backupText() {
  refreshNotebook();
  return JSON.stringify({ app: "La Mise", version: 1, data: notebook }, null, 2);
}

export function readBackup(source) {
  if (source.length > 1500000) throw new Error("El archivo supera el tamaño de una copia de La Mise.");
  let backup;
  try { backup = JSON.parse(source); } catch { throw new Error("El archivo no contiene una copia JSON válida."); }
  if (backup?.app !== "La Mise" || backup.version !== 1) throw new Error("Selecciona una copia creada en La Mise.");
  return fromStorage(backup.data);
}

export function restoreBackup(data) {
  notebook = data;
  return persist();
}

export function reportStatus(element, message, persisted) {
  element.textContent = message + (persisted ? "" : " El navegador no pudo guardarlo al cerrar la página.");
}

