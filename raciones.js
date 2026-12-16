const fractionValues = { "¼": 0.25, "½": 0.5, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 0.125 };
const fractionSymbols = Object.keys(fractionValues).join("");
const numberPattern = `(?:\\d+\\s*[${fractionSymbols}]|[${fractionSymbols}]|\\d+\\s*\\/\\s*[1-9]\\d*|\\d+(?:[.,]\\d+)?)`;
const amountPattern = new RegExp(`^(${numberPattern})(?:\\s*([–—-]|a)\\s*(${numberPattern}))?(?=\\s|$)`, "i");
const countUnits = [
  ["ud.", "uds."], ["unidad", "unidades"], ["cabeza", "cabezas"], ["diente", "dientes"],
  ["hoja", "hojas"], ["pizca", "pizcas"], ["rama", "ramas"], ["ramita", "ramitas"],
  ["tallo", "tallos"], ["trozo", "trozos"], ["vaina", "vainas"], ["tira", "tiras"],
  ["hebra", "hebras"], ["rebanada", "rebanadas"], ["cucharadita", "cucharaditas"],
  ["cucharada", "cucharadas"], ["taza", "tazas"], ["porción", "porciones"],
];
const countByUnit = new Map(countUnits.flatMap(pair => pair.map(unit => [unit, pair])));
const numberFormat = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2, useGrouping: false });

function readNumber(part) {
  const last = part.at(-1);
  if (Object.hasOwn(fractionValues, last)) return Number(part.slice(0, -1)) + fractionValues[last];
  if (part.includes("/")) {
    const [num, den] = part.split("/").map(Number);
    return num / den;
  }
  return Number(part.replace(",", "."));
}

function formatNumber(value, count) {
  if (count) {
    const whole = Math.floor(value);
    const fraction = Object.entries(fractionValues).find(([, amount]) => Math.abs(whole + amount - value) < 1e-8);
    if (fraction) return (whole ? whole + " " : "") + fraction[0];
  }
  if (value > 0 && value < 0.01) return new Intl.NumberFormat("es-ES", { maximumSignificantDigits: 2 }).format(value);
  return numberFormat.format(value);
}

export function scaleAmount(amount, baseline, servings) {
  if (servings === baseline) return amount;
  const match = amount.match(amountPattern);
  if (!match) return amount;
  const [original, min, , max] = match;
  const factor = servings / baseline;
  const first = readNumber(min) * factor;
  const last = max ? readNumber(max) * factor : first;
  if (!Number.isFinite(first) || !Number.isFinite(last)) return amount;

  let suffix = amount.slice(original.length);
  const unit = suffix.trimStart().split(/\s+/, 1)[0].toLowerCase();
  const count = countByUnit.get(unit);
  if (count) {
    const singular = last <= 1;
    suffix = " " + count[singular ? 0 : 1] + suffix.trimStart().slice(unit.length);
  }
  suffix = suffix.replace(/\ben (\d+) porciones?\b/i, (_, number) => {
    const scaled = Number(number) * factor;
    return "en " + formatNumber(scaled, true) + (scaled <= 1 ? " porción" : " porciones");
  });
  return formatNumber(first, count) + (max ? "–" + formatNumber(last, count) : "") + suffix;
}

const metricUnits = new Map([
  ["mg", ["g", 0.001]], ["g", ["g", 1]], ["kg", ["g", 1000]],
  ["ml", ["ml", 1]], ["cl", ["ml", 10]], ["dl", ["ml", 100]], ["l", ["ml", 1000]],
]);

export function measureForShopping(amount, baseline, servings) {
  const match = amount.match(amountPattern);
  if (!match) return { text: amount };
  const [whole, first, , last = first] = match;
  const [unit, ...extra] = amount.slice(whole.length).trim().split(/\s+/);
  const count = countByUnit.get(unit.toLowerCase());
  const metric = metricUnits.get(unit.toLowerCase());
  if ((!count && !metric) || /[+–—]/.test(extra.join(" "))) return { text: scaleAmount(amount, baseline, servings) };
  const multiplier = (metric?.[1] || 1) * servings / baseline;
  const qualifier = count && extra.length ? " " + extra.join(" ") : "";
  const singular = count?.[0] || metric[0];
  return {
    key: singular + qualifier,
    min: readNumber(first) * multiplier, max: readNumber(last) * multiplier,
    singular, plural: count?.[1] || singular, qualifier, count: Boolean(count),
  };
}

export function formatShoppingMeasure({ min, max, singular, plural, qualifier, count }) {
  return formatNumber(min, count) + (max !== min ? "–" + formatNumber(max, count) : "") +
    " " + (max <= 1 ? singular : plural) + qualifier;
}

const ingredientUnits = "mg|kg|g|ml|cl|dl|l|cucharaditas?|cucharadas?";
const quantitiesInSteps = new RegExp(
  `(?<![\\p{L}\\d])(${numberPattern})(?:\\s*[–—-]\\s*(${numberPattern}))?\\s+(${ingredientUnits})(?![\\p{L}])`, "giu",
);
const fixedMeasure = /(?:moldes?|vasos?|recipientes?|fuentes?|capacidad)(?:\s+de\s+(?:unos?\s+)?)$/i;
const perServing = /^\s+(?:de capacidad|por (?:raci[oó]n|persona|plato|pieza|unidad))/i;

export function scaleStep(step, baseline, servings) {
  if (servings === baseline) return step;
  return step.replace(quantitiesInSteps, (text, min, max, unit, position) => {
    if (fixedMeasure.test(step.slice(Math.max(0, position - 40), position)) ||
        perServing.test(step.slice(position + text.length))) return text;
    return scaleAmount(min + (max ? "–" + max : "") + " " + unit, baseline, servings);
  });
}
