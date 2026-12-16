import { bindDetail } from "./ficha.js?v=12";
import { bindTimerBanner, servingsFrom } from "./modo-cocina.js?v=12";

const recipe = JSON.parse(document.querySelector("#receta-inicial").textContent);
const servings = servingsFrom(new URLSearchParams(location.search).get("raciones"), recipe.servings);
bindDetail(recipe, servings, location.pathname);
bindTimerBanner();

