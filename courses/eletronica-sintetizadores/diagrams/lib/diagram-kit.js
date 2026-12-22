/* Peças comuns aos diagramas das Lições 6–10. Não é um diagrama: não exporta mount().
   createMount(prefix, setup) devolve um mount() que cumpre o contrato do motor:
   - mount() repetido no mesmo elemento devolve a instância existente;
   - destroy() pode ser chamado várias vezes e liberta listeners, temporizadores, animação e som;
   - o som só é criado no primeiro clique do utilizador no botão "Som". */

export const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

/* Termo destacado: o motor abre o glossário a partir de data-term. */
export const term = (id, label) => `<button type="button" class="term" data-term="${id}">${label}</button>`;

/* ---------- Marcação ---------- */

/* Tamanhos de letra e traços dos SVG. Em ecrãs estreitos o texto cresce para continuar legível. */
const STYLE = `<style>
  .dk-svg text { font-family: var(--sans); font-size: 13px; fill: var(--ink-3); }
  .dk-svg .dk-v { font-family: var(--mono); font-weight: 600; font-size: 17px; fill: var(--ink); }
  .dk-svg .dk-hot { fill: var(--accent); }
  .dk-svg .dk-w { fill: none; stroke: var(--ink); stroke-width: 3; }
  .dk-svg .dk-w.live { stroke: var(--accent); }
  .dk-svg .dk-w.bad { stroke: var(--warn); }
  .dk-svg .dk-box { fill: var(--paper); stroke: var(--ink); stroke-width: 2.5; }
  .dk-svg .dk-node { fill: var(--ink); }
  .dk-svg .dk-axis { fill: none; stroke: var(--ink-3); stroke-width: 1; }
  .dk-svg .dk-grid { fill: none; stroke: var(--rule); stroke-width: 1; }
  .dk-svg .dk-guide { fill: none; stroke: var(--ink-3); stroke-width: 1.5; stroke-dasharray: 5 4; }
  .dk-svg .dk-lever { transform-box: view-box; transition: transform .18s; }
  .dk-group { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .dk-group .dk-name { flex-basis: 100%; font-size: 14px; font-weight: 500; }
  @media (max-width: 640px) {
    .dk-svg text { font-size: 18px; }
    .dk-svg .dk-v { font-size: 21px; }
  }
</style>`;

/* SVG acessível: title e desc ligados por aria-labelledby. */
export const stage = (id, { title, desc, height = 380 }, content) => `${STYLE}
  <div class="diagram-stage">
    <svg class="dk-svg" viewBox="0 0 600 ${height}" role="img" aria-labelledby="${id}-title ${id}-desc">
      <title id="${id}-title">${title}</title><desc id="${id}-desc">${desc}</desc>
      ${content}
    </svg>
  </div>`;

export const readout = (label) => `
  <div class="readout"><div class="r-label">${label}</div><div class="r-big" data-main></div><div class="r-formula" data-formula></div></div>`;

/* Slider com label, valor em <output> e dica. Os elementos ficam em [data-<name>] e [data-<name>-out]. */
export const slider = (id, name, { label, min, max, step, hint }) => `
  <div class="control">
    <label for="${id}-${name}"><span>${label}</span> <output for="${id}-${name}" data-${name}-out></output></label>
    <input id="${id}-${name}" type="range" min="${min}" max="${max}" step="${step}" data-${name}>
    <div class="hint">${hint}</div>
  </div>`;

export const toggle = (name) => `<button type="button" class="toggle" data-${name}><span class="dot" aria-hidden="true"></span><span data-label></span></button>`;

/* Escolha entre opções: um botão por opção, com aria-pressed no que está ativo. */
export const choice = (id, name, label, options) => `
  <div class="dk-group" role="group" aria-labelledby="${id}-${name}">
    <span class="dk-name" id="${id}-${name}">${label}</span>
    ${Object.entries(options).map(([value, text]) => `<button type="button" class="toggle" data-${name}="${value}"><span class="dot" aria-hidden="true"></span><span data-label>${text}</span></button>`).join("")}
  </div>`;

export const soundAndReset = (offerSound) => `${offerSound ? toggle("sound") : ""}<button type="button" class="toggle" data-reset>Repor</button>`;

export const feedback = '<div class="diag-note" data-note></div><div class="sr-only" aria-live="polite" data-live></div>';

/* Símbolo de massa com o topo em (x, y). */
export const ground = (x, y) => `<path class="dk-w" d="M${x - 14} ${y} H${x + 14} M${x - 9} ${y + 6} H${x + 9} M${x - 4} ${y + 12} H${x + 4}"/>`;

/* Pontos [x, y] → atributo "d" de um <path>. */
export const line = (points) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

/* ---------- Números em pt-PT ---------- */

function formatters(lang) {
  const number = (value, digits = 0) => {
    const text = Math.abs(value).toLocaleString(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits });
    return value < 0 && /[1-9]/.test(text) ? `−${text}` : text;
  };
  // Até 3 algarismos significativos, sem zeros à direita: 470, 4,7 ou 0,34.
  const short = (value) => value.toLocaleString(lang, { maximumFractionDigits: value >= 100 ? 0 : value >= 10 ? 1 : 2 });
  const scaled = (value, units) => {
    const [factor, unit] = units.find(([size]) => value >= size * 0.9995) ?? units.at(-1);
    return `${short(value / factor)} ${unit}`;
  };
  return {
    number,
    volts: (v, digits = 1) => `${number(v, digits)} V`,
    ohms: (r) => scaled(r, [[1e6, "MΩ"], [1e3, "kΩ"], [1, "Ω"]]),
    farads: (f) => `${short(f * 1e6)} µF`,
    seconds: (s) => scaled(s, [[1, "s"], [1e-3, "ms"]]),
    hertz: (f) => scaled(f, [[1e3, "kHz"], [1, "Hz"]]),
  };
}

/* Texto para leitores de ecrã, com as unidades por extenso. */
const UNITS = { "MΩ": "mega-ohms", "kΩ": "quilo-ohms", "Ω": "ohms", "µF": "microfarads", mA: "miliamperes", ms: "milissegundos", s: "segundos", V: "volts", W: "watts", "°C": "graus Celsius" };
export const spoken = (text) => text.replace(/(\d)\s(MΩ|kΩ|Ω|µF|mA|ms|s|V|W|°C)(?!\p{L})/gu, (_, digit, unit) => `${digit} ${UNITS[unit]}`);

/* Impede a quebra de linha entre um valor e a sua unidade. */
const keepUnits = (text) => text.replace(/(\d) (?=(?:MΩ|kΩ|Ω|µF|kHz|Hz|mA|ms|s|V|W|°C)(?!\p{L}))/gu, "$1\u00a0");

/* ---------- Ciclo de vida ---------- */

export function createMount(prefix, setup) {
  const instances = new WeakMap(); // elemento -> instância montada
  let nextId = 1;
  return function mount(element, options = {}) {
    if (!instances.has(element)) {
      const instance = create(element, options, `${prefix}-${nextId++}`, setup, () => instances.delete(element));
      instances.set(element, instance);
    }
    return instances.get(element);
  };
}

function create(element, { lang = "pt-PT", reducedMotion = false, audio = true }, id, setup, forget) {
  const listeners = new AbortController();
  const cleanups = [];
  let liveTimer = 0, destroyed = false;

  const $ = (selector) => element.querySelector(selector);
  const on = (target, type, handler) => target?.addEventListener(type, handler, { signal: listeners.signal });

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    listeners.abort();
    clearTimeout(liveTimer);
    for (const cleanup of cleanups) cleanup();
    element.replaceChildren();
    forget();
  }

  /* Animação: step(segundos) corre a cada frame até devolver false. Com movimento reduzido nunca arranca. */
  function createLoop(step) {
    let frame = 0, last = 0;
    const tick = (time) => {
      const seconds = last ? clamp((time - last) / 1000, 0, 0.05) : 0;
      last = time;
      frame = step(seconds) === false ? 0 : requestAnimationFrame(tick);
    };
    const stop = () => { cancelAnimationFrame(frame); frame = 0; };
    cleanups.push(stop);
    return { stop, start() { if (!reducedMotion && !frame) { last = 0; frame = requestAnimationFrame(tick); } } };
  }

  /* Som opcional. build(context, output) cria os nós e devolve { nodes, sources, apply(state, now) }. */
  function createSound(build) {
    const button = $("[data-sound]");
    let enabled = false, graph = null, state;
    const sync = (next = state) => {
      state = next;
      if (graph) graph.apply(state, graph.context.currentTime);
    };
    function start() {
      const context = new AudioContext();
      const output = new GainNode(context, { gain: 0 });
      output.connect(context.destination);
      graph = { context, output, ...build(context, output) };
      for (const source of graph.sources) source.start();
    }
    const show = () => setToggle(button, enabled, enabled ? "Som ligado" : "Som desligado");
    on(button, "click", () => {
      enabled = !enabled;
      if (enabled && !graph) start();
      if (enabled && graph.context.state === "suspended") graph.context.resume();
      sync();
      graph.output.gain.setTargetAtTime(enabled ? 1 : 0, graph.context.currentTime, 0.03);
      show();
    });
    if (button) show();
    cleanups.push(() => {
      if (!graph) return;
      for (const source of graph.sources) source.stop();
      for (const node of [...graph.sources, ...graph.nodes, graph.output]) node.disconnect();
      graph.context.close();
      graph = null;
    });
    return { sync };
  }

  /* Anuncia o resultado a leitores de ecrã, depois de o utilizador parar de mexer. */
  function announce(text) {
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => { $("[data-live]").textContent = spoken(text); }, 400);
  }

  const kit = {
    element, id, reducedMotion, offerSound: Boolean(audio) && "AudioContext" in window,
    $, on, createLoop, createSound, announce,
    format: formatters(lang),
    text: (selector, value) => { $(selector).textContent = value; },
    formula: (value) => { $("[data-formula]").textContent = keepUnits(value); },
    attr: (selector, attributes) => { for (const [name, value] of Object.entries(attributes)) $(selector).setAttribute(name, value); },
    toggle: (selector, pressed, label) => setToggle($(selector), pressed, label),
    /* Mostra o valor de um slider no <output> e em aria-valuetext. */
    value(name, text) {
      $(`[data-${name}-out]`).textContent = text;
      $(`[data-${name}]`).setAttribute("aria-valuetext", spoken(text));
    },
    pick(name, value) {
      for (const button of element.querySelectorAll(`button[data-${name}]`)) button.setAttribute("aria-pressed", String(button.dataset[name] === value));
    },
    onPick(name, handler) {
      for (const button of element.querySelectorAll(`button[data-${name}]`)) on(button, "click", () => handler(button.dataset[name]));
    },
    /* Nota ao aluno: só recebe texto fixo dos módulos e números formatados. */
    note(markup, warn = false) {
      $("[data-note]").innerHTML = keepUnits(markup);
      $("[data-note]").classList.toggle("warn", warn);
      return $("[data-note]").textContent;
    },
  };

  try {
    setup(kit);
  } catch (error) {
    destroy(); // uma montagem falhada não deixa nada para trás
    throw error;
  }
  return { destroy };
}

function setToggle(button, pressed, label) {
  button.setAttribute("aria-pressed", String(pressed));
  if (label !== undefined) button.querySelector("[data-label]").textContent = label;
}
