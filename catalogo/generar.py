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

def ingredients(raw):
    return [{"name": name, "amount": amount}
            for name, amount in (part.split("=", 1) for part in raw.split(";"))]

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

finishes = {key: (name, ingredients(raw), step, plating)
            for key, name, raw, step, plating in records("guarniciones.txt")}

recipes = []
for title, category, minutes, description, raw, steps, plating, image in records("seleccion.txt"):
    recipes.append(recipe(title, category, minutes, description, ingredients(raw), steps.split("~"), plating, image))

for category, pattern, minutes, variants, default_amount, raw, first, second, finish_keys in records("preparaciones.txt"):
    for variant in variants.split(";"):
        main, _, quantity = variant.partition("@")
        label = main if pattern.startswith("{}") else main.lower()
        base = pattern.format(label)
        amounts = [{"name": main, "amount": quantity or default_amount}, *ingredients(raw)]
        for key in finish_keys.split(","):
            finish, extra, method, plating = finishes[key]
            recipes.append(recipe(f"{base} con {finish}", category, int(minutes) + 10,
                                  f"{base} acompañado de {finish}.", amounts + extra,
                                  [first, second, "Para el acabado. " + method], plating))

for key in ["limon", "avellana", "remolacha", "nuez", "pimiento", "guisante", "alga", "mantequilla", "cereza-salada", "hierbas", "frambuesa", "citricos"]:
    name, raw, method, plating = finishes[key]
    recipes.append(recipe(name[0].upper() + name[1:], "Salsas", 20, "Salsa para servir aparte o para rematar un plato.", raw, [method], plating))

original_count = len(recipes)
for title, category, minutes, description, raw, steps, plating, image in records("clasicos-diarios.txt"):
    recipes.append(recipe(title, category, minutes, description, ingredients(raw), steps.split("~"), plating, image, daily=True))

daily_finishes = {
    key: (name, int(minutes), ingredients(raw), step, plating)
    for key, name, minutes, raw, step, plating in records("acabados-diarios.txt")
}
for category, pattern, minutes, variants, default_amount, raw, first, second, finish_keys in records("diario.txt"):
    for variant in variants.split(";"):
        main, _, quantity = variant.partition("@")
        base = pattern.format(main if pattern.startswith("{}") else main.lower())
        amounts = [{"name": main, "amount": quantity or default_amount}, *ingredients(raw)]
        for key in finish_keys.split(","):
            finish, extra_minutes, extra, method, plating = daily_finishes[key]
            connector = " y " if " con " in base else " con "
            recipes.append(recipe(base + connector + finish, category, max(int(minutes) + 4, extra_minutes + 8),
                                  f"{base}. Prepara {finish} mientras se cocina el plato principal.",
                                  amounts + extra, [first, "Para el acompañamiento. " + method, second],
                                  plating, daily=True))

ids = [r["id"] for r in recipes]
assert len(ids) == len(set(ids)) and len(ids) - original_count > 1000
assert all(r["ingredients"] and r["steps"] for r in recipes)
(ROOT.parent / "recetas.json").write_text(json.dumps(recipes, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
print(f"{len(recipes)} fichas generadas ({len(recipes) - original_count} de diario)")

