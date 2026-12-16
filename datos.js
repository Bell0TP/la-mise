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

export function ingredientSections(ingredients) {
  const sections = [];
  for (const ingredient of ingredients) {
    const name = ingredient.section || "";
    if (sections.at(-1)?.name !== name) sections.push({ name, items: [] });
    sections.at(-1).items.push(ingredient);
  }
  return sections;
}

const searchAliases = new Map([
  ["macarones", "macarrones"], ["macaron", "macarron"], ["spaghetti", "espaguetis"],
  ["espagueti", "espaguetis"], ["espageti", "espaguetis"], ["espagetis", "espaguetis"],
  ["carbonarra", "carbonara"],
]);
const searchFillers = new Set(["a", "al", "de", "del", "el", "la", "las", "los", "con", "y", "en", "para"]);

function searchTerms(query) {
  const words = normalize(query).match(/[a-z0-9]+/g) || [];
  const content = words.filter(word => !searchFillers.has(word));
  return (content.length ? content : words).map(word => searchAliases.get(word) || word);
}

export function recipeSearch(recipes, query) {
  const terms = searchTerms(query);
  if (!terms.length) return recipes;
  return recipes.filter(recipe => {
    const title = normalize(recipe.title);
    return terms.every(term => title.includes(term));
  });
}

function nearWord(term, word) {
  if (term.length < 4 || Math.abs(term.length - word.length) > 1) return false;
  const firstDifference = [...term].findIndex((letter, index) => letter !== word[index]);
  if (firstDifference === -1) return true;
  const tail = firstDifference + 1;
  if (term.length > word.length) return term.slice(tail) === word.slice(firstDifference);
  if (term.length < word.length) return term.slice(firstDifference) === word.slice(tail);
  return term.slice(tail) === word.slice(tail) ||
    (term[firstDifference] === word[tail] && term[tail] === word[firstDifference] && term.slice(tail + 1) === word.slice(tail + 1));
}

export function similarRecipes(recipes, query) {
  const terms = searchTerms(query);
  if (!terms.some(term => term.length >= 4)) return [];
  return recipes.filter(recipe => {
    const title = normalize(recipe.title);
    const words = title.match(/[a-z0-9]+/g) || [];
    return terms.every(term => title.includes(term) || words.some(word => nearWord(term, word)));
  }).slice(0, 3);
}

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
  nata: "nata liquida", "crema de leche": "nata liquida", huevos: "huevo", limones: "limon", limas: "lima",
  almendras: "almendra", frambuesas: "frambuesa", fresas: "fresa", zanahorias: "zanahoria",
  "aceite": "aceite", "aove": "aceite de oliva",
  "tomates maduros": "tomate", "tomate maduro": "tomate", "tomates cherry": "tomate cherry",
  naranjas: "naranja", chalotas: "chalota", langostinos: "langostino", vieiras: "vieira",
  gambas: "gamba", perejil: "perejil", pimientos: "pimiento", manzanas: "manzana",
  peras: "pera", cerezas: "cereza", guisantes: "guisante", champinones: "champinon",
  "vino de jerez": "jerez seco", "azucar blanco": "azucar",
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

const nearbyIngredients = new Map([
  ["nata para montar", ["nata para cocinar", "nata liquida"]],
  ["nata para cocinar", ["nata para montar", "nata liquida"]],
  ["cebolla morada", ["cebolla"]], ["cebolla", ["cebolla morada"]],
  ["tomate cherry", ["tomate"]], ["tomate", ["tomate cherry"]],
  ["aceite de oliva", ["aceite"]], ["bacalao fresco", ["bacalao"]],
]);

export function pantryMatches(recipes, selected, basics, exact) {
  const pantry = new Map(selected.map(name => [ingredientKey(name), name]));
  const assumed = basics ? new Set(["agua", "sal", "aceite de oliva"]) : new Set();
  return recipes.flatMap(recipe => {
    const required = new Map(recipe.ingredients.map(({ name }) => [ingredientKey(name), name]));
    const hits = [...required.keys()].filter(key => pantry.has(key)).length;
    const pending = [...required].filter(([key]) => !pantry.has(key) && !assumed.has(key));
    const missing = pending.map(([, name]) => name);
    const related = pending.flatMap(([key, name]) => {
      const option = (nearbyIngredients.get(key) || []).find(item => pantry.has(item))
        || [...pantry.keys()].find(item => item.length >= 4 && (" " + key + " ").includes(" " + item + " "));
      return option ? [{ needed: name, have: pantry.get(option) }] : [];
    });
    return (hits || related.length) && (!exact || !missing.length) ? [{ recipe, hits, missing, related }] : [];
  }).sort((a, b) => a.missing.length - b.missing.length || b.hits - a.hits || alphabetical(a.recipe, b.recipe));
}

