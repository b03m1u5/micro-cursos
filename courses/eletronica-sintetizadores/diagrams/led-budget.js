/* Diagrama "led-budget": o orçamento de tensão de um LED (Lição 2).
   Fonte, resistência em série e LED. A resistência fica com a tensão que sobra: I = (Vs − Vf) / R. */
import { KIT_STYLE, LED_RAYS, LED_SYMBOL, battery, clamp, defineDiagram, e12Between, flowPath, flowSpeed, glowGradient, keepUnits, press, spokenOhms, toggle, wire, zigzag } from "./lib/kit.js";
import { labels, plain, rich, svgText } from "./lib/terms.js";

const LEDS = {
  red: { name: "vermelho", drop: 2.0, color: "#e5322d" },
  yellow: { name: "amarelo", drop: 2.1, color: "#f2b400" },
  green: { name: "verde", drop: 2.2, color: "#2fa84f" },
  blue: { name: "azul", drop: 3.2, color: "#2f6bff" },
  white: { name: "branco", drop: 3.2, color: "#f5e9b8" },
};
const SUPPLIES = [[5, "5 V · USB"], [9, "9 V · pedal"], [12, "+12 V · Eurorack"], [24, "±12 V · 24 V"]];
const RESISTORS = [0, ...e12Between(47, 10000)]; // 0 = sem resistência
const DEFAULTS = { volts: 9, ohms: 470, led: "red" };
const TARGET_MA = 10, SAFE_MA = 20, BURN_MA = 30, MAX_WATTS = 0.25;
const LOOP = "M100 110 V62 H480 V262 H100 V110";
const BAR = { x: 20, width: 560 };

const template = (id) => labels(`
<style>${KIT_STYLE}
  .lb-swatch { width: 10px; height: 10px; border: 1px solid var(--ink-3); }
  .lb-group .toggle[aria-pressed="true"] { border-color: var(--ink); background: var(--surface-2); }
</style>
<div class="diagram-grid">
  <div class="diagram-stage">
    <svg class="kit-svg" viewBox="0 0 600 380" role="img" aria-labelledby="${id}-title ${id}-desc">
      <title id="${id}-title">Orçamento de [[voltage]] de um LED: [[power-supply]], [[resistor]] em [[series]] e LED</title>
      <desc id="${id}-desc">[[loop]] com uma [[power-supply]] à esquerda, uma [[resistor]] em cima e um LED à direita. Por baixo, uma barra mostra como a [[voltage]] se divide entre a [[resistor]] e o LED.</desc>
      <defs>${glowGradient(`${id}-glow`, LEDS.red.color)}</defs>
      ${wire(LOOP)}
      ${flowPath("data-flow", LOOP)}
      ${battery(100, 102)}
      ${svgText(114, 248, "[[power-supply]]", { attributes: 'class="kit-s"' })}
      <g data-svg-resistor>
        <rect x="238" y="44" width="104" height="36" style="fill:var(--paper)"/>
        ${wire(zigzag(290, 62))}
      </g>
      <path data-svg-bypass d="M238 62 H342" stroke-width="3" stroke-dasharray="6 5" style="stroke:var(--warn)"/>
      ${svgText(290, 97, "[[series-resistor]]", { max: 24, attributes: 'class="kit-s" text-anchor="middle"' })}
      <text class="kit-m" data-svg-r x="290" y="138" text-anchor="middle"></text>
      <circle data-glow cx="480" cy="162" r="60" fill="url(#${id}-glow)" opacity="0"/>
      <g transform="translate(480 162)">${LED_SYMBOL}${LED_RAYS}</g>
      <path data-burnt d="M456 138 L504 186 M504 138 L456 186" stroke-width="4" style="stroke:var(--warn)"/>
      <text class="kit-m" data-svg-drop x="510" y="196"></text>
      ${svgText(510, 216, "[[forward-voltage]]", { max: 9, attributes: 'class="kit-s"' })}
      <text class="kit-s" data-svg-state x="480" y="283" text-anchor="end" font-weight="600" style="fill:var(--ink-2)"></text>
      <rect x="172" y="150" width="236" height="74" style="fill:var(--paper);stroke:var(--rule)"/>
      <text class="kit-s" x="290" y="172" text-anchor="middle">[[current]] · I</text>
      <text class="kit-l" data-svg-i x="290" y="210" text-anchor="middle"></text>
      <g>
        <text class="kit-s" data-budget x="${BAR.x}" y="308" style="fill:var(--ink)"></text>
        <rect x="${BAR.x}" y="318" width="${BAR.width}" height="34" style="fill:var(--surface-2)"/>
        <rect data-bar-r y="318" x="${BAR.x}" height="34"/>
        <rect data-bar-led y="318" height="34"/>
        <rect x="${BAR.x}" y="318" width="${BAR.width}" height="34" fill="none" stroke-width="2" style="stroke:var(--ink)"/>
        <text class="kit-s" x="${BAR.x}" y="373">[[resistor]]</text>
        <text class="kit-s" x="${BAR.x + BAR.width}" y="373" text-anchor="end">LED</text>
      </g>
    </svg>
  </div>
  <div class="diagram-controls">
    <div class="readout">
      <div class="r-label">[[current]] · I</div>
      <div class="r-big" data-i></div>
      <div class="r-formula" data-formula></div>
      <div class="r-formula" data-power></div>
    </div>
    <div class="control lb-group">
      <label for="${id}-v"><span>[[voltage]] da [[power-supply]] · Vs</span> <output for="${id}-v" data-v-out></output></label>
      <input id="${id}-v" type="range" min="0" max="24" step="0.5" data-v>
      <div class="toggle-row" role="group" aria-label="[[power-supply|Fontes de alimentação]] típicas">${SUPPLIES.map(([volts, label]) => `<button type="button" class="toggle" data-supply="${volts}">${label}</button>`).join("")}</div>
    </div>
    <div class="toggle-row lb-group" role="group" aria-label="Cor do LED">${Object.entries(LEDS).map(([key, led]) => `<button type="button" class="toggle" data-led="${key}"><span class="lb-swatch" style="background:${led.color}" aria-hidden="true"></span>${led.name}</button>`).join("")}</div>
    <div class="control">
      <label for="${id}-r"><span>[[series-resistor]] · R</span> <output for="${id}-r" data-r-out></output></label>
      <input id="${id}-r" type="range" min="0" max="${RESISTORS.length - 1}" step="1" data-r>
      <div class="hint" data-hint></div>
    </div>
    <div class="toggle-row">
      <button type="button" class="toggle" data-pick>Escolher R para ${TARGET_MA} mA</button>
      ${toggle("data-bypass", "Sem [[resistor]]")}
      <button type="button" class="toggle" data-reset>Repor</button>
    </div>
    <div class="diag-note" data-note></div>
    <div class="sr-only" aria-live="polite" data-live></div>
  </div>
</div>`);

export const mount = defineDiagram("led-budget", (element, { id, on, announce, flow, volts, ohms, milliamps, watts }) => {
  element.innerHTML = template(id); // só texto fixo deste módulo
  const $ = (selector) => element.querySelector(selector);
  const all = (selector) => [...element.querySelectorAll(selector)];
  const state = { ...DEFAULTS };
  const dots = flow($("[data-flow]"));
  let lastOhms = DEFAULTS.ohms; // valor a repor quando a resistência volta ao circuito

  /* Resistência E12 igual ou acima da ideal para TARGET_MA; null se o LED nem chega a conduzir. */
  function recommended() {
    const spare = state.volts - LEDS[state.led].drop;
    if (spare <= 0) return null;
    const ideal = (spare / TARGET_MA) * 1000;
    return { ideal, value: RESISTORS.find((r) => r > 0 && r >= ideal - 1e-6) };
  }

  function solve() {
    const { drop } = LEDS[state.led];
    const spare = Math.max(0, state.volts - drop); // tensão que sobra para a resistência
    const conducts = spare > 0;
    const unlimited = conducts && state.ohms === 0;
    const mA = conducts && !unlimited ? (spare / state.ohms) * 1000 : 0;
    return { drop, spare, conducts, unlimited, mA, burnt: unlimited || mA > BURN_MA, power: (spare * mA) / 1000 };
  }

  function explain({ drop, spare, conducts, unlimited, mA, burnt, power }) {
    if (state.volts === 0) return "Sem [[voltage]] não há nada para distribuir: a [[current]] é 0 mA.";
    if (!conducts) return `${volts(state.volts)} não ultrapassa a [[forward-voltage]] deste [[led]] (${volts(drop)}). Ele não conduz e fica apagado.`;
    if (unlimited) return `Sem [[series-resistor]], nada trava a [[current]]: sobram ${volts(spare)} e o [[led]] queima num instante.`;
    if (burnt) return `A conta dá ${milliamps(mA)}, muito acima dos ${SAFE_MA} mA que um [[led]] comum aguenta. Queima, e deixa de passar [[current]]. Sobe R para experimentar com um [[led]] novo.`;
    if (mA > SAFE_MA) return `Acima de ${SAFE_MA} mA: o [[led]] acende, mas aquece e dura menos. Sobe R.`;
    if (power > MAX_WATTS) return `O [[led]] está bem, mas a [[resistor]] dissipa ${watts(power)}. Uma comum aguenta 0,25 W: usa uma maior ou sobe R.`;
    if (mA < 1) return `Só ${milliamps(mA)}: um [[led]] moderno ainda se vê, mas fraco. É assim que se poupa a pilha.`;
    return `Orçamento certo: o [[led]] fica com ${volts(drop)} e a [[resistor]] com os ${volts(spare)} que sobram. Muda a cor ou a [[power-supply]] e vê a barra mexer.`;
  }

  function update({ silent = false } = {}) {
    const result = solve();
    const { drop, spare, conducts, unlimited, mA, burnt, power } = result;
    const led = LEDS[state.led];
    const brightness = burnt ? 0 : clamp(Math.sqrt(mA / SAFE_MA), 0, 1);
    const current = unlimited ? "sem limite" : milliamps(mA);
    const resistor = state.ohms ? ohms(state.ohms) : "0 Ω";
    const best = recommended();

    $("[data-v]").value = state.volts;
    $("[data-r]").value = RESISTORS.indexOf(state.ohms);
    $("[data-v-out]").textContent = volts(state.volts);
    $("[data-r-out]").textContent = resistor;
    $("[data-v]").setAttribute("aria-valuetext", volts(state.volts).replace("V", "volts"));
    $("[data-r]").setAttribute("aria-valuetext", state.ohms ? spokenOhms(resistor) : plain("sem [[resistor]]"));
    for (const button of all("[data-supply]")) press(button, Number(button.dataset.supply) === state.volts);
    for (const button of all("[data-led]")) press(button, button.dataset.led === state.led);
    press($("[data-bypass]"), state.ohms === 0);
    $("[data-hint]").textContent = best ? `Para ${TARGET_MA} mA: ${ohms(best.ideal)} → valor E12: ${ohms(best.value)}` : plain("Com tão pouca [[voltage]], este LED não acende");
    $("[data-pick]").disabled = !best;

    $("[data-i]").textContent = current;
    $("[data-formula]").textContent = keepUnits(conducts ? `I = (Vs − Vf) / R = (${volts(state.volts)} − ${volts(drop)}) / ${resistor}${unlimited ? "" : ` = ${current}`}` : "Vs não passa de Vf → I = 0 mA");
    $("[data-power]").textContent = unlimited ? "" : plain(`[[power]] em R: ${watts(power)}`);

    $("[data-svg-v]").textContent = volts(state.volts);
    $("[data-svg-r]").textContent = state.ohms ? resistor : "sem R";
    $("[data-svg-i]").textContent = current;
    $("[data-svg-drop]").textContent = volts(drop);
    $("[data-svg-state]").textContent = `LED ${led.name}: ${burnt ? "queimado" : mA > SAFE_MA ? "a aquecer" : conducts ? "aceso" : "apagado"}`;
    $("[data-svg-resistor]").style.display = state.ohms ? "" : "none";
    $("[data-svg-bypass]").style.display = state.ohms ? "none" : "";
    $("[data-burnt]").style.display = burnt ? "" : "none";
    for (const stop of all("[data-glow-stop]")) stop.setAttribute("stop-color", led.color);
    $("[data-glow]").setAttribute("opacity", brightness);
    $("[data-glow]").setAttribute("r", 36 + 30 * brightness);

    const ledShare = state.volts ? Math.min(drop, state.volts) / state.volts : 0;
    const ledWidth = BAR.width * ledShare;
    $("[data-bar-r]").setAttribute("width", state.volts ? BAR.width - ledWidth : 0);
    $("[data-bar-r]").style.fill = unlimited ? "var(--warn)" : "var(--ink)";
    $("[data-bar-led]").setAttribute("x", BAR.x + BAR.width - ledWidth);
    $("[data-bar-led]").setAttribute("width", ledWidth);
    $("[data-bar-led]").setAttribute("fill", led.color);
    $("[data-budget]").textContent = plain(unlimited ? `Sobram ${volts(spare)} sem [[resistor]] que fique com eles` : `${volts(state.volts)} = ${volts(spare)} na [[resistor]] + ${volts(Math.min(drop, state.volts))} no LED`);

    $("[data-note]").innerHTML = keepUnits(rich(explain(result))); // texto fixo deste módulo e números formatados
    $("[data-note]").classList.toggle("warn", burnt || mA > SAFE_MA || power > MAX_WATTS);
    dots.speed = burnt ? 0 : flowSpeed(mA); // um LED queimado abre o circuito
    if (!silent) announce(plain(`[[current]]: ${current.replace("mA", "miliamperes")}. ${$("[data-note]").textContent}`));
  }

  const set = (changes) => {
    Object.assign(state, changes);
    if (state.ohms) lastOhms = state.ohms;
    update();
  };
  on($("[data-v]"), "input", (event) => set({ volts: Number(event.target.value) }));
  on($("[data-r]"), "input", (event) => set({ ohms: RESISTORS[Number(event.target.value)] }));
  on($("[data-pick]"), "click", () => set({ ohms: recommended().value }));
  on($("[data-bypass]"), "click", () => set({ ohms: state.ohms ? 0 : lastOhms }));
  on($("[data-reset]"), "click", () => set(DEFAULTS));
  for (const button of all("[data-supply]")) on(button, "click", () => set({ volts: Number(button.dataset.supply) }));
  for (const button of all("[data-led]")) on(button, "click", () => set({ led: button.dataset.led }));
  update({ silent: true });
});
