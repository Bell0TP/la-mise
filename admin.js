import { repo, categories, difficulties, esc, ingredientSections, recipeSearch, photoUrl, mergeRecipes } from "./datos.js?v=12";
import { publicRecipes, recipeFile, renderDirectory, renderPublicRecipe, sitemapXml } from "./publicar-recetas.js?v=12";

const get = id => document.getElementById(id);
const editor = get("editor");
const form = get("receta-form");
const fields = form.elements;
const perPage = 20;
let token = "";
let base = [];
let changes = {};
let sha = "";
let baseSha = "";
let page = 1;
let editing = null;
let busy = false;

for (const name of categories) {
  get("categoria").add(new Option(name));
  fields.category.add(new Option(name));
}
for (const difficulty of difficulties) fields.difficulty.add(new Option(difficulty));

function message(text, inEditor = false) {
  get(inEditor ? "editor-aviso" : "aviso").textContent = text;
}

async function github(path, options = {}) {
  const response = await fetch("https://api.github.com" + path, {
    ...options,
    headers: {
      "Accept": "application/vnd.github+json",
      "Authorization": "Bearer " + token,
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  if (!response.ok) {
    if (response.status === 401) throw new Error("GitHub no acepta el token. Comprueba que sigue activo.");
    if (response.status === 403 || response.status === 404) throw new Error("Comprueba que el token tenga acceso a la-mise y permiso Contents de lectura y escritura.");
    if (response.status === 409 || response.status === 422) throw new Error("GitHub rechazó el guardado. Vuelve a conectar para cargar los últimos cambios y reintentar.");
    throw new Error("GitHub respondió con un error. Inténtalo de nuevo.");
  }
  return response.json();
}

const root = "/repos/" + repo;
const ref = root + "/git/ref/heads/main";
const decode = content => new TextDecoder().decode(Uint8Array.from(atob(content), char => char.charCodeAt(0)));

function fileAt(name, commit) {
  return github(root + "/contents/" + name + "?ref=" + commit, { headers: { Accept: "application/vnd.github.object+json" } });
}

async function fileText(file) {
  return decode(file.content || (await github(root + "/git/blobs/" + file.sha)).content);
}

function writeGit(path, data, method = "POST") {
  return github(root + "/git/" + path, { method, body: JSON.stringify(data) });
}

function treeFile(path, content) {
  return { path, mode: "100644", type: "blob", ...(content === null ? { sha: null } : { content }) };
}

function showRows() {
  const filter = get("filtro").value;
  const state = get("estado").value;
  const category = get("categoria").value;
  const isTrash = state === "deleted";
  const source = isTrash ? mergeRecipes(base, Object.fromEntries(
    Object.entries(changes).map(([id, change]) => [id, { ...change, deleted: false }]))) : mergeRecipes(base, changes);
  const list = recipeSearch(source, filter).filter(recipe => {
    return (!category || recipe.category === category)
      && (!isTrash || changes[recipe.id]?.deleted)
      && (state !== "visible" || !recipe.hidden) && (state !== "hidden" || recipe.hidden);
  });
  const maxPage = Math.ceil(list.length / perPage) || 1;
  page = Math.max(1, Math.min(page, maxPage));
  get("total").textContent = list.length ? `${list.length} ${list.length === 1 ? "receta" : "recetas"}` : "No se encontraron recetas.";
  get("anterior").disabled = page === 1;
  get("siguiente").disabled = page === maxPage;
  get("pagina").textContent = page + " de " + maxPage;
  get("filas").innerHTML = list.slice((page - 1) * perPage, page * perPage).map(recipe => {
    const button = (action, label) => `<button type="button" class="btn btn-line" data-action="${action}" data-id="${esc(recipe.id)}">${label}</button>`;
    return `<li class="admin-row">
      <div><p>${esc(recipe.title)}</p><span class="subline">${esc(recipe.category)} · ${isTrash ? "En papelera" : recipe.hidden ? "Oculta" : "Visible"}${recipe.tested ? " · Probada en cocina" : ""}</span></div>
      <div class="row-actions">${isTrash ? button("restore", "Restaurar") : button("edit", "Editar") +
        button("visibility", recipe.hidden ? "Mostrar" : "Ocultar") + button("delete", "Eliminar")}</div>
    </li>`;
  }).join("");
}

get("conectar").onsubmit = async event => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  const button = event.currentTarget.querySelector("button");
  button.disabled = true;
  token = get("token").value.trim();
  get("token").value = "";
  message("Conectando…");
  try {
    const [account, branch] = await Promise.all([github("/user"), github(ref)]);
    if (account.login.toLowerCase() !== repo.split("/")[0].toLowerCase()) {
      throw new Error("Conecta con la cuenta propietaria de este recetario.");
    }
    const [file, original] = await Promise.all([
      fileAt("cambios.json", branch.object.sha), fileAt("recetas.json", branch.object.sha),
    ]);
    const [current, originalText] = await Promise.all([fileText(file), fileText(original)]);
    changes = JSON.parse(current);
    base = JSON.parse(originalText);
    sha = file.sha;
    baseSha = original.sha;
    get("acceso").hidden = true;
    get("catalogo").hidden = false;
    get("desconectar").hidden = false;
    page = 1;
    message("Conectado como " + account.login + ".");
    showRows();
    get("filtro").focus();
  } catch (error) {
    token = "";
    message(error.message);
  } finally {
    button.disabled = false;
    busy = false;
  }
};

get("desconectar").onclick = () => {
  if (busy) return;
  token = "";
  sha = "";
  get("acceso").hidden = false;
  get("catalogo").hidden = true;
  get("desconectar").hidden = true;
  message("Sesión cerrada.");
  get("token").focus();
};

for (const id of ["filtro", "categoria", "estado"]) {
  get(id).oninput = () => { page = 1; showRows(); };
}
get("anterior").onclick = () => { page--; showRows(); };
get("siguiente").onclick = () => { page++; showRows(); };
get("cerrar").onclick = () => { if (!busy) editor.close(); };
editor.addEventListener("cancel", event => { if (busy) event.preventDefault(); });

function openEditor(recipe = null) {
  form.reset();
  editing = recipe?.id || null;
  get("editor-titulo").textContent = recipe ? "Editar receta" : "Nueva receta";
  fields.title.value = recipe?.title || "";
  fields.category.value = recipe?.category || categories[0];
  fields.minutes.value = recipe?.minutes || 30;
  fields.servings.value = recipe?.servings || 2;
  fields.description.value = recipe?.description || "";
  fields.ingredients.value = recipe ? ingredientSections(recipe.ingredients).map(({ name, items }) =>
    [...(name ? ["[" + name + "]"] : []), ...items.map(item => item.name + " | " + item.amount)].join("\n")
  ).join("\n\n") : "";
  fields.steps.value = recipe?.steps.join("\n") || "";
  fields.plating.value = recipe?.plating || "";
  fields.tip.value = recipe?.tip || "";
  fields.swap.value = recipe?.swap || "";
  fields.photo.value = recipe?.photo || "";
  fields.image.value = recipe?.image || "";
  fields.hidden.checked = recipe?.hidden || false;
  fields.daily.checked = recipe?.daily || false;
  fields.tested.checked = recipe?.tested || false;
  fields.testedNote.value = recipe?.testedNote || "";
  fields.difficulty.value = recipe?.difficulty || "";
  message("", true);
  editor.showModal();
}

async function save(id, change, note) {
  const inEditor = editor.open;
  if (busy || !token) return;
  busy = true;
  get("desconectar").disabled = true;
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  message("Guardando en GitHub…", inEditor);
  const updated = { ...changes, [id]: change };
  try {
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error("La receta tiene un identificador inválido.");
    const head = (await github(ref)).object.sha;
    const [commit, current, original, templateFile] = await Promise.all([
      github(root + "/git/commits/" + head),
      fileAt("cambios.json", head), fileAt("recetas.json", head), fileAt("index.html", head),
    ]);
    if (current.sha !== sha || original.sha !== baseSha) {
      throw new Error("El catálogo cambió durante esta sesión. Desconecta y vuelve a entrar antes de guardar.");
    }
    const template = await fileText(templateFile);
    const visible = publicRecipes(base, updated);
    const before = publicRecipes(base, changes).find(item => item.id === id);
    const after = visible.find(item => item.id === id);
    const entries = [treeFile("cambios.json", JSON.stringify(updated, null, 2) + "\n")];
    if (before || after) entries.push(treeFile(recipeFile(id), after ? renderPublicRecipe(template, after) : null));
    if (Boolean(before) !== Boolean(after) || before?.title !== after?.title || before?.category !== after?.category) {
      entries.push(treeFile("recetas/index.html", renderDirectory(template, visible)), treeFile("sitemap.xml", sitemapXml(visible)));
    }
    const tree = await writeGit("trees", { base_tree: commit.tree.sha, tree: entries });
    const saved = await writeGit("commits", { message: note, tree: tree.sha, parents: [head] });
    await writeGit("refs/heads/main", { sha: saved.sha, force: false }, "PATCH");
    sha = tree.tree.find(file => file.path === "cambios.json")?.sha || (await fileAt("cambios.json", saved.sha)).sha;
    changes = updated;
    if (inEditor) editor.close();
    showRows();
    message("Guardado en GitHub. Pages puede tardar unos minutos en reflejar el cambio.");
  } catch (error) {
    message(error.message, inEditor);
  } finally {
    busy = false;
    get("desconectar").disabled = false;
    submit.disabled = false;
  }
}

get("nueva").onclick = () => { if (!busy) openEditor(); };
get("filas").onclick = event => {
  const button = event.target.closest("button");
  if (!button || busy) return;
  const { id, action } = button.dataset;
  const current = changes[id] || {};
  if (action === "restore") { save(id, { ...current, deleted: false }, "Restaurar receta"); return; }
  const recipe = mergeRecipes(base, changes).find(item => item.id === id);
  if (!recipe) return;
  if (action === "edit") openEditor(recipe);
  if (action === "visibility") save(id, { ...current, hidden: !recipe.hidden }, recipe.hidden ? "Mostrar receta" : "Ocultar receta");
  if (action === "delete" && confirm(`¿Enviar «${recipe.title}» a la papelera?`)) save(id, { ...current, deleted: true }, "Enviar receta a la papelera");
};

form.onsubmit = event => {
  event.preventDefault();
  const lines = text => text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const data = new FormData(form);
  const value = name => data.get(name).trim();
  let section = "";
  const ingredients = lines(value("ingredients")).flatMap(line => {
    const heading = line.match(/^\[([^\[\]]+)\]$/);
    if (heading) { section = heading[1].trim(); return []; }
    const separator = line.indexOf("|");
    if (separator <= 0) return [{}];
    return [{ name: line.slice(0, separator).trim(), amount: line.slice(separator + 1).trim(), ...(section ? { section } : {}) }];
  });
  const steps = lines(value("steps"));
  const photo = photoUrl(value("photo"));
  if (value("photo") && !photo) {
    message("Usa una dirección HTTPS pública para la foto.", true);
    return;
  }
  if (!ingredients.length || ingredients.some(item => !item.name || !item.amount) || !steps.length || !value("title") || !value("description")) {
    message("Revisa el nombre, la descripción, los pasos y el formato de los ingredientes.", true);
    return;
  }
  const id = editing || "receta-" + crypto.randomUUID();
  const recipe = {
    id, title: value("title"), category: value("category"), minutes: Number(value("minutes")),
    servings: Number(value("servings")), description: value("description"), ingredients,
    steps, plating: value("plating"), image: value("image"), daily: fields.daily.checked,
    difficulty: value("difficulty"), tested: fields.tested.checked,
    testedNote: fields.tested.checked ? value("testedNote") : "",
    photo, tip: value("tip"), swap: value("swap"),
  };
  save(id, { recipe, hidden: fields.hidden.checked }, editing ? "Editar receta" : "Añadir receta");
};

