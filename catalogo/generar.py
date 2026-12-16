"""Compone fichas completas a partir de técnicas y acabados del recetario."""
from pathlib import Path
import json
import re
import unicodedata

ROOT = Path(__file__).resolve().parent

def records(name):
    for line in (ROOT / name).read_text(encoding="utf-8").splitlines():
        if line.strip():
            yield line.split("|")

def ingredients(raw, water=None):
    amounts = [{"name": name, "amount": amount}
               for name, amount in (part.split("=", 1) for part in raw.split(";"))]
    if water:
        amounts.append({"name": "Agua", "amount": water})
    return amounts

def section(amounts, name):
    return [{**amount, "section": name} for amount in amounts]

def steps(raw, main=""):
    return raw.replace("{principal}", main.lower()).split("~")

def with_finish(before, after, main, finish, method):
    accompaniment = steps(method)
    accompaniment[0] = f"Prepara el acabado de {finish}. {accompaniment[0]}"
    prep = steps(before, main) + accompaniment[:1]
    if finish in ("parmesano al momento", "chocolate fundido y avellanas"):
        return prep + steps(after, main) + accompaniment[1:]
    return prep + accompaniment[1:] + steps(after, main)

def slug(title):
    plain = unicodedata.normalize("NFKD", title).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", plain.lower()).strip("-")

def recipe(title, category, minutes, description, amounts, steps, plating, image="", daily=False):
    entry = {
        "id": slug(title), "title": title, "category": category, "minutes": int(minutes),
        "servings": 2, "description": description, "ingredients": amounts,
        "steps": steps, "plating": plating, "image": image,
    }
    if daily:
        entry["daily"] = True
    return entry

finish_water = {
    "cebolla": "60 ml", "puerro": "40 ml", "pera": "180 ml",
    "coco": "15 ml", "almendra": "12 ml", "citricos": "95 ml",
}
finishes = {key: (name, ingredients(raw, finish_water.get(key)), step, plating)
            for key, name, raw, step, plating in records("guarniciones.txt")}

recipes = []
selection_water = {
    "Vieiras doradas, coliflor y mantequilla de alcaparras": "120 ml",
    "Crémeux de chocolate y frambuesa": "15 ml",
}
for title, category, minutes, description, raw, method, plating, image in records("seleccion.txt"):
    recipes.append(recipe(title, category, minutes, description, ingredients(raw, selection_water.get(title)),
                          steps(method), plating, image))

for category, pattern, minutes, variants, default_amount, raw, first, second, finish_keys in records("preparaciones.txt"):
    for variant in variants.split(";"):
        main, _, quantity = variant.partition("@")
        label = main if pattern.startswith("{}") else main.lower()
        base = pattern.format(label)
        water = "35 ml" if pattern == "Compota especiada de {}" else None
        amounts = section([{"name": main, "amount": quantity or default_amount}, *ingredients(raw, water)],
                          "Preparación principal")
        for key in finish_keys.split(","):
            finish, extra, method, plating = finishes[key]
            recipes.append(recipe(f"{base} con {finish}", category, int(minutes) + 10,
                                  f"{base} acompañado de {finish}.", amounts + section(extra, "Acabado"),
                                  with_finish(first, second, main, finish, method), plating))

for key in ["limon", "avellana", "remolacha", "nuez", "pimiento", "guisante", "alga", "mantequilla", "cereza-salada", "hierbas", "frambuesa", "citricos"]:
    name, raw, method, plating = finishes[key]
    recipes.append(recipe(name[0].upper() + name[1:], "Salsas", 20, "Salsa para servir aparte o para rematar un plato.", raw, steps(method), plating))

original_count = len(recipes)
for title, category, minutes, description, raw, method, plating, image in records("clasicos-diarios.txt"):
    water = "700 ml" if title == "Lentejas estofadas con verduras" else None
    recipes.append(recipe(title, category, minutes, description, ingredients(raw, water), steps(method), plating, image, daily=True))

daily_finishes = {
    key: (name, int(minutes), ingredients(raw, "45 ml" if key == "zanahoria" else None), step, plating)
    for key, name, minutes, raw, step, plating in records("acabados-diarios.txt")
}
alternatives = {
    "champi": (r"champiñones|portobello|shiitake", ("feta", "pan", "mojo")),
    "pimiento": (r"pimiento", ("cebolla", "limon", "aceitunas")),
    "ensalada": (r"tomate", ("pepino", "feta", "pan")),
    "manzana-dulce": (r"manzana", ("coco", "yogur-dulce")),
    "platano": (r"plátano", ("coco", "yogur-dulce")),
    "mermelada": (r"fresa", ("coco", "yogur-dulce")),
}

def daily_finish_choices(main, options):
    used = set(options)
    for key in options:
        pattern, backups = alternatives.get(key, ("^$", ()))
        if re.search(pattern, main, re.IGNORECASE):
            key = next(choice for choice in backups if choice not in used)
            used.add(key)
        yield daily_finishes[key]

for category, pattern, minutes, variants, default_amount, raw, first, second, finish_keys in records("diario.txt"):
    for variant in variants.split(";"):
        main, _, quantity = variant.partition("@")
        base = pattern.format(main if pattern.startswith("{}") else main.lower())
        amounts = section([{"name": main, "amount": quantity or default_amount}, *ingredients(raw)],
                          "Preparación principal")
        for finish, extra_minutes, extra, method, plating in daily_finish_choices(main, finish_keys.split(",")):
            connector = " y " if " con " in base else " con "
            recipes.append(recipe(base + connector + finish, category, max(int(minutes) + 4, extra_minutes + 8),
                                  f"{base}. Prepara {finish} mientras se cocina el plato principal.",
                                  amounts + section(extra, "Acompañamiento"), with_finish(first, second, main, finish, method),
                                  plating, daily=True))

ids = [r["id"] for r in recipes]
assert len(ids) == len(set(ids)) and len(ids) - original_count > 1000
assert all(r["ingredients"] and len(r["steps"]) >= 2 and "{principal}" not in " ".join(r["steps"]) for r in recipes)
(ROOT.parent / "recetas.json").write_text(
    json.dumps(recipes, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n"
)
print(f"{len(recipes)} fichas generadas ({len(recipes) - original_count} de diario)")
