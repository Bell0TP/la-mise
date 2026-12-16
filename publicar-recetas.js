import { categories, esc, mergeRecipes } from "./datos.js?v=10";
import { detail, recipePhoto } from "./ficha.js?v=12";

const origin = "https://bell0tp.github.io/la-mise/";
export const publicRecipePath = id => "./recetas/" + encodeURIComponent(id) + "/";
export const recipeFile = id => "recetas/" + id + "/index.html";
export const publicRecipes = (base, changes) => mergeRecipes(base, changes).filter(recipe => !recipe.hidden);
const titleTag = /<title>[^<]*<\/title>/;
const mainTag = /<main\b[^>]*>[\s\S]*?<\/main>/;
const jsonScript = value => JSON.stringify(value).replaceAll("<", "\\u003c");

function pageShell(template, { title, description, canonical, base, content, script = "", og = "" }) {
  return template.replaceAll("\r\n", "\n")
    .replace(titleTag, () => "<title>" + esc(title) + " · La Mise</title>")
    .replace(/<meta name="description"[^>]*>/, () => '<meta name="description" content="' + esc(description) + '">')
    .replace(/^[\t ]*(?:<base\b[^>]*>|<link rel="canonical"[^>]*>|<meta property="og:[^"]*"[^>]*>)[\t ]*\n/gm, "")
    .replace("<head>", '<head>\n  <base href="' + base + '">')
    .replace("</head>", () => '  <link rel="canonical" href="' + esc(canonical) + '">\n' + (og ? og + "\n" : "") + "</head>")
    .replace(/<script src="\.\/web\.js[^"]*" type="module"><\/script>/, () => script)
    .replace(mainTag, () => '<main id="contenido" tabindex="-1">' + content + "</main>")
    .replace('href="#contenido"', () => 'href="./' + esc(canonical.slice(origin.length)) + '#contenido"')
    .replace(/[\t ]+$/gm, "");
}

export function renderPublicRecipe(template, recipe) {
  const canonical = new URL(publicRecipePath(recipe.id), origin).href;
  const photo = recipePhoto(recipe);
  const image = photo ? new URL(photo.url, origin).href : "";
  const schema = image ? {
    "@context": "https://schema.org",
    "@type": "Recipe",
    name: recipe.title,
    description: recipe.description,
    image,
    url: canonical,
    inLanguage: "es",
    author: { "@type": "Organization", name: "La Mise" },
    totalTime: "PT" + recipe.minutes + "M",
    recipeYield: String(recipe.servings),
    recipeCategory: recipe.category,
    recipeIngredient: recipe.ingredients.map(({ amount, name }) => amount + " de " + name),
    recipeInstructions: recipe.steps.map(text => ({ "@type": "HowToStep", text })),
  } : null;
  const og = [
    '  <meta property="og:type" content="article">',
    `  <meta property="og:title" content="${esc(recipe.title)}">`,
    `  <meta property="og:description" content="${esc(recipe.description)}">`,
    `  <meta property="og:url" content="${esc(canonical)}">`,
    image && `  <meta property="og:image" content="${esc(image)}">`,
    schema && '  <script type="application/ld+json">' + jsonScript(schema) + "</script>",
  ].filter(Boolean).join("\n");
  return pageShell(template, {
    title: recipe.title, description: recipe.description, canonical, base: "../../", og,
    script: '<script type="module" src="./ficha-publica.js?v=12"></script>',
    content: detail(recipe, "#indice", undefined, true) +
      '<script id="receta-inicial" type="application/json">' + jsonScript(recipe) + "</script>",
  });
}

export function renderDirectory(template, recipes) {
  const groups = categories.map(category => [category, recipes.filter(recipe => recipe.category === category)])
    .filter(([, group]) => group.length);
  const content = `<section class="wrap page">
    <h1>Recetario completo</h1>
    <p class="page-intro">${recipes.length.toLocaleString("es-ES")} recetas con cantidades, pasos y emplatado. <a href="./#indice">Abrir el índice con buscador ↗</a></p>
    <div class="daily-links">${groups.map(([category], index) => `<a href="./recetas/#grupo-${index}">${esc(category)}</a>`).join("")}</div>
    ${groups.map(([category, group], i) => `<section class="group" id="grupo-${i}"><h2>${esc(category)}</h2>
      <ul class="directory-list">${group.map(recipe => `<li><a href="${publicRecipePath(recipe.id)}">${esc(recipe.title)}</a></li>`).join("")}</ul>
    </section>`).join("")}
  </section>`;
  return pageShell(template, {
    title: "Recetario completo", description: "Todas las recetas de La Mise por categoría, con ingredientes y elaboración.",
    canonical: origin + "recetas/", base: "../", content,
  });
}

export function sitemapXml(recipes) {
  const urls = [origin, origin + "recetas/", ...recipes.map(recipe => new URL(publicRecipePath(recipe.id), origin).href)];
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(url => "  <url><loc>" + esc(url) + "</loc></url>").join("\n") + "\n</urlset>\n";
}

