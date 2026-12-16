import { esc, ingredientSections, recipeLink } from "./datos.js?v=12";
import { scaleAmount, scaleStep } from "./raciones.js?v=10";

const sessionKey = "la-mise.temporizadores.v1";
let audio;
const sessions = loadSessions();

function loadSessions() {
  if (typeof window === "undefined") return new Map();
  try { return new Map(JSON.parse(sessionStorage.getItem(sessionKey)) || []); }
  catch { return new Map(); }
}

function saveSessions() {
  try { sessionStorage.setItem(sessionKey, JSON.stringify([...sessions])); } catch { /* The open tab still keeps its timers. */ }
}

function remaining(timer) {
  return timer.end ? Math.max(0, timer.end - Date.now()) : timer.remaining;
}

function alarm() {
  if (!audio || audio.state !== "running") return;
  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  oscillator.frequency.value = 660;
  volume.gain.setValueAtTime(0.13, audio.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.6);
  oscillator.connect(volume);
  volume.connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + 0.6);
}

function checkTimers() {
  let finished = false;
  for (const session of sessions.values()) {
    for (const [, timer] of session.timers) {
      if (!timer.end || remaining(timer) > 0) continue;
      Object.assign(timer, { end: 0, remaining: 0, done: true });
      finished = true;
    }
  }
  if (finished) { saveSessions(); alarm(); }
}

export function bindTimerBanner() {
  const banner = document.querySelector("#temporizador-banner");
  if (!banner) return;
  const link = banner.querySelector("a");
  function update() {
    checkTimers();
    const priority = timer => timer.end ? 0 : timer.done ? 1 : 2;
    const active = location.hash.startsWith("#cocinar/") ? null :
      [...sessions].flatMap(([id, session]) => session.timers.map(([, timer]) => ({ id, session, timer })))
        .sort((a, b) => priority(a.timer) - priority(b.timer) || a.timer.end - b.timer.end)[0];
    banner.hidden = !active;
    if (!active) return;
    const { id, session, timer } = active;
    const text = timer.done ? "Temporizador terminado" : timer.end ?
      "Temporizador activo · " + clockText(remaining(timer) / 1000) : "Temporizador en pausa";
    link.href = "#cocinar/" + encodeURIComponent(id) + "?raciones=" + session.servings;
    if (link.textContent !== text) link.textContent = text;
  }
  update();
  window.addEventListener("hashchange", update);
  setInterval(update, 500);
}

export function cookingLink(recipe, servings = recipe.servings) {
  return "#cocinar/" + encodeURIComponent(recipe.id) + "?raciones=" + servings;
}

export function servingsFrom(value, fallback) {
  const count = Number(value);
  return Number.isInteger(count) && count >= 1 && count <= 1000 ? count : fallback;
}

function clockText(seconds) {
  const elapsed = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(elapsed / 60);
  return minutes + ":" + String(elapsed % 60).padStart(2, "0");
}

function suggestedTime(step) {
  const time = step.match(/\b(\d{1,3})(?:\s*[-–—]\s*\d{1,3})?\s*(segundos?|minutos?|horas?)\b/i);
  if (!time) return 0;
  const unit = time[2].toLowerCase();
  return Number(time[1]) * (unit.startsWith("hora") ? 3600 : unit.startsWith("minuto") ? 60 : 1);
}

export function renderCooking(main, recipe, servings) {
  const back = recipeLink(recipe.id) + "?raciones=" + servings;
  main.innerHTML = `<article class="wrap page cooking-page">
    <a class="detail-back" href="${esc(back)}">← Volver a la ficha</a>
    <p class="recipe-meta">Modo cocina · ${servings} ${servings === 1 ? "ración" : "raciones"}</p>
    <h1>${esc(recipe.title)}</h1>
    <details class="cooking-ingredients">
      <summary>Ver ingredientes</summary>
      ${ingredientSections(recipe.ingredients).map(({ name, items }) => `
        ${name ? `<h3 class="ingredient-heading">${esc(name)}</h3>` : ""}
        <ul>${items.map(({ name, amount }) =>
          `<li><label><input type="checkbox"> <span>${esc(scaleAmount(amount, recipe.servings, servings))} · ${esc(name)}</span></label></li>`).join("")}</ul>`).join("")}
    </details>
    <div class="cook-grid">
      <section class="cook-step" aria-labelledby="paso-titulo">
        <h2 id="paso-titulo" tabindex="-1"></h2>
        <p id="paso-texto"></p>
        <button id="sugerir-temporizador" class="btn" type="button" hidden></button>
        <p id="reloj-activo" class="feedback" aria-label="Último temporizador"></p>
        <div class="recipe-actions">
          <button id="paso-anterior" class="btn btn-line" type="button">← Anterior</button>
          <button id="paso-siguiente" class="btn" type="button">Siguiente →</button>
          <a id="terminar" class="btn" href="${esc(back)}" hidden>Terminar</a>
        </div>
      </section>
      <section class="cook-timers" aria-labelledby="temporizador-titulo">
        <h2 id="temporizador-titulo">Temporizadores</h2>
        <form class="fields" id="temporizador-form">
          <label>Minutos<input id="temporizador-min" type="number" inputmode="numeric" min="1" max="600" step="1" value="10" required></label>
          <button type="submit" class="btn btn-line">Iniciar</button>
        </form>
        <p id="temporizador-aviso" class="note feedback" role="status"></p>
        <ul class="result-list" id="temporizadores"></ul>
      </section>
    </div>
    <p class="note">Los temporizadores se recuperan al cambiar de vista o recargar esta pestaña. Mantén la pestaña abierta para recibir el aviso.</p>
  </article>`;

  const get = id => document.getElementById(id);
  const title = get("paso-titulo");
  const suggestion = get("sugerir-temporizador");
  const list = get("temporizadores");
  const feedback = get("temporizador-aviso");
  const activeClock = get("reloj-activo");
  const session = sessions.get(recipe.id) || { step: 0, timers: [] };
  sessions.set(recipe.id, session);
  session.servings = servings;
  const timers = new Map(session.timers);
  const announced = new Set();
  let step = Math.min(session.step, recipe.steps.length - 1);
  let nextId = Math.max(0, ...timers.keys()) + 1;

  function save() {
    Object.assign(session, { step, servings, timers: [...timers] });
    saveSessions();
  }

  function showStep(focus = false) {
    title.textContent = "Paso " + (step + 1) + " de " + recipe.steps.length;
    get("paso-texto").textContent = scaleStep(recipe.steps[step], recipe.servings, servings);
    get("paso-anterior").disabled = step === 0;
    get("paso-siguiente").hidden = step + 1 === recipe.steps.length;
    get("terminar").hidden = step + 1 !== recipe.steps.length;
    const time = suggestedTime(recipe.steps[step]);
    suggestion.hidden = !time;
    suggestion.textContent = "Temporizador · " + clockText(time);
    if (focus) title.focus();
  }

  function renderTimers() {
    list.innerHTML = [...timers].map(([id, timer]) => `<li class="cook-timer">
      <div><p>Paso ${timer.step + 1}</p><strong id="reloj-${id}" role="timer">${clockText(remaining(timer) / 1000)}</strong></div>
      <div class="recipe-actions">
        <button type="button" class="btn btn-line" data-pause="${id}" ${timer.done ? "hidden" : ""}>${timer.end ? "Pausar" : "Reanudar"}</button>
        <button type="button" class="btn btn-line" data-remove="${id}" aria-label="Quitar temporizador del paso ${timer.step + 1}">Quitar</button>
      </div>
    </li>`).join("");
    updateActiveClock();
  }

  function updateActiveClock() {
    const timer = [...timers.values()].at(-1);
    const text = timer ? "Paso " + (timer.step + 1) + " · " +
      (timer.done ? "Tiempo terminado" : clockText(remaining(timer) / 1000) + (timer.end ? "" : " en pausa")) : "";
    if (activeClock.textContent !== text) activeClock.textContent = text;
  }

  function start(seconds) {
    if (timers.size >= 8) {
      feedback.textContent = "Quita un temporizador antes de añadir otro.";
      return;
    }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (Audio) {
      try {
        audio ||= new Audio();
        audio.resume().catch(() => {});
      } catch { /* The visual timer works without audio. */ }
    }
    timers.set(nextId++, { step, end: Date.now() + seconds * 1000, remaining: 0, done: false });
    save();
    renderTimers();
    feedback.textContent = "Temporizador iniciado para el paso " + (step + 1) + ".";
  }

  const interval = setInterval(() => {
    checkTimers();
    let finished = false;
    for (const [id, timer] of timers) {
      if (timer.done && !announced.has(id)) {
        announced.add(id);
        feedback.textContent = "Ha terminado el temporizador del paso " + (timer.step + 1) + ".";
        finished = true;
      }
      if (!timer.end) continue;
      const left = remaining(timer);
      const output = get("reloj-" + id);
      const shown = clockText(left / 1000);
      if (output && output.textContent !== shown) output.textContent = shown;
    }
    if (finished) renderTimers();
    else updateActiveClock();
  }, 250);

  get("paso-anterior").onclick = () => { step--; save(); showStep(true); };
  get("paso-siguiente").onclick = () => { step++; save(); showStep(true); };
  suggestion.onclick = () => start(suggestedTime(recipe.steps[step]));
  get("temporizador-form").onsubmit = event => {
    event.preventDefault();
    start(get("temporizador-min").valueAsNumber * 60);
  };
  list.onclick = event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.pause) {
      const timer = timers.get(Number(button.dataset.pause));
      if (timer.end) {
        timer.remaining = remaining(timer);
        timer.end = 0;
      } else {
        timer.end = Date.now() + timer.remaining;
      }
    } else if (button.dataset.remove) {
      timers.delete(Number(button.dataset.remove));
    }
    save();
    renderTimers();
    const next = button.dataset.pause && list.querySelector('[data-pause="' + button.dataset.pause + '"]');
    (next || get("temporizador-min")).focus();
  };
  checkTimers();
  showStep();
  renderTimers();
  return () => {
    clearInterval(interval);
  };
}

