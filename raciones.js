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
