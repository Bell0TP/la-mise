export const repo = "Bell0TP/la-mise";
export const categories = ["Entrantes", "Sopas y cremas", "Verduras", "Arroces y pasta", "Pescados", "Mariscos", "Carnes", "Aves", "Salsas", "Postres"];
export const images = ["vieiras", "magret", "chocolate"];
export const alphabet = Array.from("ABCDEFGHIJKLMNÑOPQRSTUVWXYZ");
export const difficulties = ["Fácil", "Intermedia", "Avanzada"];
const collator = new Intl.Collator("es", { sensitivity: "base" });

export function normalize(text) {
  return String(text).toLowerCase().trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/\s+/g, " ");
}

export function esc(text) {
  return String(text ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

export function recipeLink(id) {
  return "#receta/" + encodeURIComponent(id);
}

export function photoUrl(input) {
  if (!input) return "";
  try {
    const url = new URL(input);
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch { /* Leave invalid photo addresses unset. */ }
  return "";
}

export const alphabetical = (a, b) => collator.compare(a.title, b.title);
export const byName = (a, b) => collator.compare(a, b);

export function difficultyFor(recipe) {
  if (difficulties.includes(recipe.difficulty)) return recipe.difficulty;
  const title = normalize(recipe.title);
  if (/croquetas|cremeux/.test(title)) return "Avanzada";
  if (/carbonara|magret|risotto|financier|brasead|panna cotta/.test(title)) return "Intermedia";
  if (recipe.daily || (recipe.minutes <= 35 && recipe.ingredients.length <= 9)) return "Fácil";
  return "Intermedia";
}

export async function readJson(path) {
  const response = await fetch(path, { cache: "no-cache" });
  if (!response.ok) throw new Error("No se pudo cargar " + path);
  return response.json();
}

export function mergeRecipes(base, changes) {
  const result = new Map(base.map(recipe => [recipe.id, recipe]));
  for (const [id, change] of Object.entries(changes)) {
    if (change.recipe) result.set(id, { ...change.recipe, id, hidden: Boolean(change.hidden) });
    else if (result.has(id)) result.set(id, { ...result.get(id), hidden: Boolean(change.hidden) });
    if (change.deleted) result.delete(id);
  }
  return [...result.values()].sort(alphabetical);
}

export function recipeLetter(title) {
  const letter = title.trim()[0]?.toLocaleUpperCase("es");
  return letter === "Ñ" ? letter : normalize(letter).toUpperCase();
}

const aliases = new Map(Object.entries({
  tomates: "tomate", patatas: "patata", papas: "patata", papa: "patata",
  nata: "nata liquida", "nata para montar": "nata liquida", "nata para cocinar": "nata liquida",
  "crema de leche": "nata liquida", huevos: "huevo", limones: "limon", limas: "lima",
  almendras: "almendra", frambuesas: "frambuesa", fresas: "fresa", zanahorias: "zanahoria",
  "aceite": "aceite de oliva", "aove": "aceite de oliva", "flor de sal": "sal",
  "tomates maduros": "tomate", "tomates cherry": "tomate cherry", "cebolla morada": "cebolla",
  naranjas: "naranja", chalotas: "chalota", langostinos: "langostino", vieiras: "vieira",
  gambas: "gamba", perejil: "perejil", pimientos: "pimiento", manzanas: "manzana",
  peras: "pera", cerezas: "cereza", guisantes: "guisante", champinones: "champinon",
  "bacalao fresco": "bacalao", "vino de jerez": "jerez seco", "azucar blanco": "azucar",
  "ralladura de limon": "limon", "ralladura de naranja": "naranja",
}));

export function ingredientKey(input) {
  const key = normalize(input);
  return aliases.get(key) || key;
}

const shoppingForms = new Set(["cebolla morada", "nata para montar", "nata para cocinar", "ralladura de limon", "ralladura de naranja", "flor de sal"]);

export function shoppingKey(input) {
  const name = normalize(input);
  return shoppingForms.has(name) ? name : ingredientKey(name);
}

export function pantryMatches(recipes, selected, basics, exact) {
  const pantry = new Set(selected.map(ingredientKey));
  const assumed = basics ? new Set(["agua", "sal", "aceite de oliva"]) : new Set();
  return recipes.flatMap(recipe => {
    const required = new Map(recipe.ingredients.map(({ name }) => [ingredientKey(name), name]));
    const hits = [...required.keys()].filter(key => pantry.has(key) || [...pantry].some(item =>
      item.length >= 4 && (" " + key + " ").includes(" " + item + " "))).length;
    const missing = [...required].filter(([key]) => !pantry.has(key) && !assumed.has(key)).map(([, name]) => name);
    return hits && (!exact || !missing.length) ? [{ recipe, hits, missing }] : [];
  }).sort((a, b) => a.missing.length - b.missing.length || b.hits - a.hits || alphabetical(a.recipe, b.recipe));
}

