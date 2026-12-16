import { readFile, mkdir, readdir, unlink, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { publicRecipes, recipeFile, renderDirectory, renderPublicRecipe, sitemapXml } from "../publicar-recetas.js";

const root = new URL("../", import.meta.url);
const read = name => readFile(new URL(name, root), "utf8");
const write = async (name, content) => {
  const file = new URL(name, root);
  await mkdir(fileURLToPath(new URL(".", file)), { recursive: true });
  await writeFile(file, content);
};

const [template, base, changes] = await Promise.all([read("index.html"), read("recetas.json"), read("cambios.json")]);
const recipes = publicRecipes(JSON.parse(base), JSON.parse(changes));
const published = new Set(recipes.map(recipe => recipe.id));
await mkdir(new URL("recetas/", root), { recursive: true });
for (const entry of await readdir(new URL("recetas/", root), { withFileTypes: true })) {
  if (entry.isDirectory() && /^[a-z0-9-]+$/.test(entry.name) && !published.has(entry.name)) {
    await unlink(new URL(recipeFile(entry.name), root)).catch(error => {
      if (error.code !== "ENOENT") throw error;
    });
  }
}
for (const recipe of recipes) {
  if (!/^[a-z0-9-]+$/.test(recipe.id)) throw new Error("ID de receta inválido.");
  await write(recipeFile(recipe.id), renderPublicRecipe(template, recipe));
}
await write("recetas/index.html", renderDirectory(template, recipes));
await write("sitemap.xml", sitemapXml(recipes));
console.log(recipes.length + " fichas HTML generadas.");

