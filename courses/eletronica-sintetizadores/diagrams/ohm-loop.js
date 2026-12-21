/* Diagrama "ohm-loop": simulador da malha de Ohm (Lição 1).
   Contrato: mount(element, { lang, reducedMotion, audio }) -> { destroy() }.
   mount() repetido no mesmo elemento devolve a instância existente; destroy() pode ser
   chamado várias vezes e liberta listeners, temporizadores, animação e som. */

const DEFAULTS = { volts: 9, ohms: 470, closed: true };
const R_MIN = 100, R_MAX = 10000, R_STEPS = 1000;
const DOTS = 22;
const LOOP = "M110 190 L110 80 L490 80 L490 300 L110 300 Z"; // do + da pilha, pela carga, até ao −

const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const ohmsToSlider = (r) => Math.round((Math.log(r / R_MIN) / Math.log(R_MAX / R_MIN)) * R_STEPS);
function sliderToOhms(step) {
  const raw = R_MIN * (R_MAX / R_MIN) ** (step / R_STEPS);
  const unit = 10 ** (Math.floor(Math.log10(raw)) - 1); // 2 algarismos significativos
  return Math.round(raw / unit) * unit;
}

/* Termo destacado: o motor abre o glossário a partir de data-term. */
const term = (id, label) => `<button type="button" class="term" data-term="${id}">${label}</button>`;
const VOLTAGE = term("voltage", "Voltage"), CURRENT = term("current", "Current"), RESISTANCE = term("resistance", "Resistance");

const SMALL = 'font-size="13" style="fill:var(--ink-3)"';
const template = (id, offerSound) => `
<style>
  .ol-svg text { font-family: var(--sans); }
  .ol-svg .ol-value { font-family: var(--mono); font-weight: 600; }
  .ol-svg .ol-lever { transform-origin: 268px 300px; transition: transform .18s; }
  @media (max-width: 640px) {
    .ol-svg text[font-size="13"] { font-size: 18px; }
    .ol-svg text[font-size="17"] { font-size: 21px; }
    .ol-svg text[font-size="28"] { font-size: 32px; }
  }
</style>
<div class="diagram-grid">
  <div class="diagram-stage" data-stage>
    <svg class="ol-svg" viewBox="0 0 600 380" role="img" aria-labelledby="${id}-title ${id}-desc">
      <title id="${id}-title">Malha de Ohm: pilha, resistência, lâmpada e interruptor</title>
      <desc id="${id}-desc">Circuito fechado com uma pilha à esquerda, uma resistência em cima, uma lâmpada à direita e um interruptor em baixo. Pontos animados mostram a corrente a circular.</desc>
      <defs>
        <radialGradient id="${id}-glow"><stop offset="0" stop-color="#ffd36b" stop-opacity=".95"/><stop offset=".45" stop-color="#ffb84a" stop-opacity=".45"/><stop offset="1" stop-color="#ffb84a" stop-opacity="0"/></radialGradient>
        <marker id="${id}-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 10 5 0 10z" style="fill:var(--accent)"/></marker>
      </defs>
      <path class="ol-wire" d="${LOOP}" fill="none" stroke-width="3" style="stroke:var(--ink)"/>
      <path class="ol-flow" d="${LOOP}" fill="none" stroke-width="7" opacity="0" style="stroke:var(--accent)"/>
      <g class="ol-dots">${'<circle r="4.5" style="fill:var(--accent)"/>'.repeat(DOTS)}</g>
      <path d="M186 58 L240 58" stroke-width="2" marker-end="url(#${id}-arrow)" style="stroke:var(--accent)"/>
      <text x="178" y="62" text-anchor="end" ${SMALL}>sentido convencional</text>
      <g>
        <rect x="100" y="130" width="20" height="8" style="fill:var(--ink)"/>
        <rect x="76" y="138" width="68" height="112" stroke-width="2.5" style="fill:var(--paper);stroke:var(--ink)"/>
        <rect x="76" y="138" width="68" height="30" stroke-width="2.5" style="fill:var(--accent-soft);stroke:var(--ink)"/>
        <text x="110" y="159" text-anchor="middle" font-size="16" font-weight="600" style="fill:var(--accent-ink)">+</text>
        <text class="ol-value" data-svg-v x="110" y="209" text-anchor="middle" font-size="17" style="fill:var(--ink)"></text>
        <text x="110" y="238" text-anchor="middle" font-size="16" font-weight="600" style="fill:var(--ink-3)">−</text>
        <text x="68" y="199" text-anchor="end" ${SMALL}>Voltage</text>
      </g>
      <g>
        <rect x="232" y="64" width="136" height="32" style="fill:var(--paper)"/>
        <path d="M232 80 L248 80 L256 66 L272 94 L288 66 L304 94 L320 66 L336 94 L344 80 L368 80" fill="none" stroke-width="3" stroke-linejoin="round" style="stroke:var(--ink)"/>
        <text x="300" y="119" text-anchor="middle" ${SMALL}>Resistance</text>
        <text class="ol-value" data-svg-r x="300" y="141" text-anchor="middle" font-size="17" style="fill:var(--ink)"></text>
      </g>
      <g>
        <circle data-glow cx="490" cy="190" r="70" fill="url(#${id}-glow)" opacity="0"/>
        <circle cx="490" cy="190" r="24" fill="#e0e0e0"/>
        <circle data-bulb cx="490" cy="190" r="24" fill="#ffd36b" opacity="0"/>
        <path d="M473 173 L507 207 M507 173 L473 207" stroke-width="2" style="stroke:var(--ink)"/>
        <circle cx="490" cy="190" r="24" fill="none" stroke-width="2.5" style="stroke:var(--ink)"/>
        <text x="462" y="242" text-anchor="end" ${SMALL}>Load</text>
        <text data-svg-glow x="462" y="262" text-anchor="end" font-size="13" font-weight="600" style="fill:var(--ink-2)"></text>
      </g>
      <g data-svg-switch style="cursor:pointer">
        <rect x="268" y="270" width="64" height="60" style="fill:var(--paper)"/>
        <circle cx="268" cy="300" r="5" style="fill:var(--ink)"/><circle cx="332" cy="300" r="5" style="fill:var(--ink)"/>
        <line class="ol-lever" x1="268" y1="300" x2="332" y2="300" stroke-width="3.5" style="stroke:var(--ink)"/>
        <text data-svg-switch-label x="300" y="348" text-anchor="middle" ${SMALL}></text>
      </g>
      <g>
        <rect x="205" y="162" width="190" height="78" style="fill:var(--paper);stroke:var(--rule)"/>
        <text x="300" y="185" text-anchor="middle" ${SMALL}>Current (I)</text>
        <text class="ol-value" data-svg-i x="300" y="222" text-anchor="middle" font-size="28" style="fill:var(--accent)"></text>
      </g>
    </svg>
  </div>
  <div class="diagram-controls">
    <div class="readout">
      <div class="r-label">Current (I)</div>
      <div class="r-big" data-i></div>
      <div class="r-formula" data-formula></div>
    </div>
    <div class="control">
      <label for="${id}-v">Voltage (V) <output for="${id}-v" data-v-out></output></label>
      <input id="${id}-v" type="range" min="0" max="12" step="0.5" data-v>
      <div class="hint">0–12 V · pilha de pedal = 9 V</div>
    </div>
    <div class="control">
      <label for="${id}-r">Resistance (R) <output for="${id}-r" data-r-out></output></label>
      <input id="${id}-r" type="range" min="0" max="${R_STEPS}" step="1" data-r>
      <div class="hint">100 Ω – 10 kΩ · escala logarítmica</div>
    </div>
    <div class="toggle-row">
      <button type="button" class="toggle" data-switch><span class="dot" aria-hidden="true"></span><span data-label></span></button>
      ${offerSound ? '<button type="button" class="toggle" data-sound title="Um tom cujo volume acompanha a corrente. Começa sempre desligado."><span class="dot" aria-hidden="true"></span><span data-label></span></button>' : ""}
      <button type="button" class="toggle" data-reset>Repor</button>
    </div>
    <div class="diag-note" data-note></div>
    <div class="sr-only" aria-live="polite" data-live></div>
  </div>
</div>`;

const instances = new WeakMap(); // elemento -> instância montada
let nextId = 1;

export function mount(element, options = {}) {
  if (!instances.has(element)) instances.set(element, create(element, options));
  return instances.get(element);
}

function create(element, { lang = "pt-PT", reducedMotion = false, audio: offerSound = true }) {
  element.innerHTML = template(`ohm-loop-${nextId++}`, offerSound && "AudioContext" in window); // só texto fixo deste módulo
  const $ = (selector) => element.querySelector(selector);
  const ui = {
    volts: $("[data-v]"), ohms: $("[data-r]"), switch: $("[data-switch]"), sound: $("[data-sound]"), reset: $("[data-reset]"),
    voltsOut: $("[data-v-out]"), ohmsOut: $("[data-r-out]"), current: $("[data-i]"), formula: $("[data-formula]"), note: $("[data-note]"), live: $("[data-live]"),
    svgVolts: $("[data-svg-v]"), svgOhms: $("[data-svg-r]"), svgCurrent: $("[data-svg-i]"), svgGlow: $("[data-svg-glow]"), svgSwitch: $("[data-svg-switch]"), svgSwitchLabel: $("[data-svg-switch-label]"),
    wire: $(".ol-wire"), flow: $(".ol-flow"), glow: $("[data-glow]"), bulb: $("[data-bulb]"), lever: $(".ol-lever"), dots: [...element.querySelectorAll(".ol-dots circle")],
  };

  const state = { ...DEFAULTS, sound: false };
  const listeners = new AbortController();
  const loopLength = ui.wire.getTotalLength();
  let offset = 0, frame = 0, lastTime = 0, liveTimer = 0;
  let synth = null; // nós de Web Audio, criados só no primeiro clique em "Som"
  let destroyed = false;

  const number = (value, digits) => value.toLocaleString(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const formatOhms = (r) => (r >= 1000 ? `${number(r / 1000, r % 1000 ? 1 : 0)} kΩ` : `${number(r, 0)} Ω`);
  const formatCurrent = (mA) => number(mA, mA >= 100 ? 0 : mA >= 10 ? 1 : 2);
  const milliamps = () => (state.closed ? (state.volts / state.ohms) * 1000 : 0);

  function explain(mA) {
    if (!state.closed) return `Circuito aberto: sem caminho, a ${CURRENT} é 0 mA, por mais ${VOLTAGE} que a pilha tenha.`;
    if (state.volts === 0) return `Sem ${VOLTAGE} não há nada a empurrar a carga: a ${CURRENT} é 0 mA e a lâmpada fica apagada.`;
    if (mA > 40) return `${CURRENT} alta (${formatCurrent(mA)} mA). Um ${term("led", "LED")} típico aguenta cerca de 20 mA. Na Lição 2 vais ver como escolher a ${RESISTANCE} certa.`;
    if (mA < 2) return `Pouca ${CURRENT}: a ${RESISTANCE} é grande para esta ${VOLTAGE}. A lâmpada mal acende.`;
    return `Experimenta: duplica a ${VOLTAGE} e a ${CURRENT} duplica. Duplica a ${RESISTANCE} e a ${CURRENT} cai para metade.`;
  }

  function update({ announce = true } = {}) {
    const mA = milliamps();
    const brightness = clamp(Math.sqrt(mA / 30), 0, 1); // brilho percetual, satura perto dos 30 mA
    const volts = `${number(state.volts, 1)} V`, ohms = formatOhms(state.ohms), current = `${formatCurrent(mA)} mA`;

    ui.voltsOut.textContent = volts;
    ui.ohmsOut.textContent = ohms;
    ui.volts.setAttribute("aria-valuetext", `${number(state.volts, 1)} volts`);
    ui.ohms.setAttribute("aria-valuetext", ohms.replace("kΩ", "quilo-ohms").replace("Ω", "ohms"));
    ui.current.textContent = current;
    ui.formula.textContent = state.closed ? `I = V / R = ${volts} / ${ohms} = ${current}` : "Circuito aberto → I = 0 mA";
    ui.svgVolts.textContent = `${number(state.volts, state.volts % 1 ? 1 : 0)} V`;
    ui.svgOhms.textContent = ohms;
    ui.svgCurrent.textContent = current;
    ui.svgGlow.textContent = `brilho ${Math.round(brightness * 100)}%`;
    ui.flow.setAttribute("opacity", clamp(mA / 60, 0, 0.35));
    ui.glow.setAttribute("opacity", brightness);
    ui.glow.setAttribute("r", 40 + 50 * brightness);
    ui.bulb.setAttribute("opacity", brightness);
    ui.lever.style.transform = state.closed ? "" : "rotate(-32deg)";
    ui.svgSwitchLabel.textContent = `Interruptor: ${state.closed ? "fechado" : "aberto"}`;
    showToggle(ui.switch, state.closed, state.closed ? "Interruptor fechado" : "Interruptor aberto");
    if (ui.sound) showToggle(ui.sound, state.sound, state.sound ? "Som ligado" : "Som desligado");
    ui.note.innerHTML = explain(mA); // texto fixo deste módulo e números formatados
    ui.note.classList.toggle("warn", mA > 40);

    clearTimeout(liveTimer);
    if (announce) liveTimer = setTimeout(() => { ui.live.textContent = `Current: ${formatCurrent(mA)} miliamperes. ${ui.note.textContent}`; }, 400);
    synth?.gain.gain.setTargetAtTime(state.sound ? 0.12 * brightness : 0, synth.context.currentTime, 0.05);
  }

  function showToggle(button, pressed, label) {
    button.setAttribute("aria-pressed", String(pressed));
    button.querySelector("[data-label]").textContent = label;
  }

  function placeDots() {
    ui.dots.forEach((dot, i) => {
      const point = ui.wire.getPointAtLength((offset + (i * loopLength) / DOTS) % loopLength);
      dot.setAttribute("cx", point.x.toFixed(1));
      dot.setAttribute("cy", point.y.toFixed(1));
    });
  }

  function animate(time) {
    const seconds = lastTime ? Math.min(0.05, (time - lastTime) / 1000) : 0;
    lastTime = time;
    offset = (offset + Math.min(milliamps(), 120) * 3 * seconds) % loopLength; // 20 mA → 60 px/s
    placeDots();
    frame = requestAnimationFrame(animate);
  }

  function createSynth() {
    const context = new AudioContext();
    const oscillator = new OscillatorNode(context, { type: "sawtooth", frequency: 110 });
    const filter = new BiquadFilterNode(context, { type: "lowpass", frequency: 700 });
    const gain = new GainNode(context, { gain: 0 });
    oscillator.connect(filter).connect(gain).connect(context.destination);
    oscillator.start();
    return { context, oscillator, filter, gain };
  }

  function toggleSound() {
    state.sound = !state.sound;
    if (state.sound) {
      synth ??= createSynth();
      if (synth.context.state === "suspended") synth.context.resume();
    }
    update({ announce: false });
  }

  function toggleSwitch() { state.closed = !state.closed; update(); }

  function reset() {
    Object.assign(state, DEFAULTS); // o som fica como o utilizador o deixou
    ui.volts.value = state.volts;
    ui.ohms.value = ohmsToSlider(state.ohms);
    update();
  }

  const on = (target, type, handler) => target?.addEventListener(type, handler, { signal: listeners.signal });
  on(ui.volts, "input", () => { state.volts = Number(ui.volts.value); update(); });
  on(ui.ohms, "input", () => { state.ohms = sliderToOhms(Number(ui.ohms.value)); update(); });
  on(ui.switch, "click", toggleSwitch);
  on(ui.svgSwitch, "click", toggleSwitch);
  on(ui.sound, "click", toggleSound);
  on(ui.reset, "click", reset);

  ui.volts.value = state.volts;
  ui.ohms.value = ohmsToSlider(state.ohms);
  update({ announce: false });
  placeDots();
  if (!reducedMotion) frame = requestAnimationFrame(animate);

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      listeners.abort();
      cancelAnimationFrame(frame);
      clearTimeout(liveTimer);
      if (synth) {
        synth.oscillator.stop();
        for (const node of [synth.oscillator, synth.filter, synth.gain]) node.disconnect();
        synth.context.close();
        synth = null;
      }
      element.replaceChildren();
      instances.delete(element);
    },
  };
}
