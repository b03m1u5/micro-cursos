/* Diagrama "rc-curve": carga e descarga de um condensador através de uma resistência (Lição 7). */
import { clamp, createMount, feedback, ground, line, readout, slider, soundAndReset, stage, term, toggle } from "./lib/diagram-kit.js";

const SUPPLY = 5; // gate de 5 V
const WINDOW = 3; // segundos visíveis no gráfico
const R_MIN = 1e3, R_MAX = 1e6, R_STEPS = 600;
const CAPS = [0.1, 0.22, 0.47, 1, 2.2, 4.7, 10].map((microfarads) => microfarads * 1e-6);
const DEFAULTS = { ohms: 1e5, cap: 5, gate: true, from: 0 };
const PLOT = { x: 320, y: 50, w: 260, h: 210 };
const TANK = { top: 150, height: 90 };

const VOLTAGE = term("voltage", "Voltage"), CAP_TERM = term("capacitor", "Capacitor"), TAU = term("rc-time-constant", "RC Time Constant");
const ATTACK = term("attack", "Attack"), RELEASE = term("release", "Release");

const ohmsToSlider = (r) => Math.round((Math.log(r / R_MIN) / Math.log(R_MAX / R_MIN)) * R_STEPS);
function sliderToOhms(step) {
  const raw = R_MIN * (R_MAX / R_MIN) ** (step / R_STEPS);
  const unit = 10 ** (Math.floor(Math.log10(raw)) - 1); // 2 algarismos significativos
  return Math.round(raw / unit) * unit;
}
const plotX = (t) => PLOT.x + (PLOT.w * t) / WINDOW;
const plotY = (v) => PLOT.y + PLOT.h * (1 - v / SUPPLY);

const template = ({ id, offerSound }) => `
<div class="diagram-grid">
  ${stage(id, {
    title: "Condensador a carregar e a descarregar através de uma resistência",
    desc: "À esquerda, um gate de 5 V liga a uma resistência R e a um condensador C para a massa. À direita, a curva da tensão no condensador ao longo de 3 segundos, com a marca de uma constante de tempo.",
  }, `
    <rect class="dk-box" x="15" y="58" width="80" height="54"/><text x="55" y="48" text-anchor="middle">Gate</text>
    <text class="dk-v" data-svg-gate x="55" y="92" text-anchor="middle"></text>
    <path class="dk-w" data-svg-wire d="M95 85 H122 L128 71 L140 99 L152 71 L164 99 L176 71 L188 99 L194 85 H235 V188"/>
    <text x="158" y="56" text-anchor="middle">R</text><text class="dk-v" data-svg-r x="158" y="128" text-anchor="middle"></text>
    <path class="dk-w" d="M209 189 H261 M209 203 H261 M235 203 V300"/>${ground(235, 300)}
    <text x="196" y="182" text-anchor="end">C</text><text class="dk-v" data-svg-c x="196" y="204" text-anchor="end"></text>
    <text x="196" y="246" text-anchor="end">Vc</text><text class="dk-v dk-hot" data-svg-vc x="196" y="268" text-anchor="end"></text>
    <rect x="272" y="${TANK.top}" width="14" height="${TANK.height}" style="fill:var(--surface-2)"/><rect data-svg-tank x="272" width="14" style="fill:var(--accent)"/>
    <path class="dk-axis" d="M${PLOT.x} ${PLOT.y} V260 H580"/>
    ${[0, 1, 2, 3].map((s) => `<path class="dk-grid" d="M${plotX(s).toFixed(1)} ${PLOT.y} V260"/><text x="${plotX(s).toFixed(1)}" y="282" text-anchor="${s === 3 ? "end" : "middle"}">${s} s</text>`).join("")}
    <text x="${PLOT.x}" y="36">Vc (0–5 V)</text>
    <path class="dk-guide" data-svg-tau/><text class="dk-v" data-svg-tau-label y="252">τ</text>
    <path data-svg-curve fill="none" stroke-width="3.5" style="stroke:var(--accent)"/><circle data-svg-point r="6.5" style="fill:var(--accent)"/>
    <text class="dk-v" data-svg-tau-value x="${PLOT.x}" y="326"></text>
    <text class="dk-v" data-svg-fc x="${PLOT.x}" y="356"></text>`)}
  <div class="diagram-controls">
    ${readout("Voltage no condensador (Vc)")}
    <div class="toggle-row">${toggle("gate")}</div>
    ${slider(id, "r", { label: "Resistance (R)", min: 0, max: R_STEPS, step: 1, hint: "1 kΩ – 1 MΩ · escala logarítmica" })}
    ${slider(id, "c", { label: "Condensador (C)", min: 0, max: CAPS.length - 1, step: 1, hint: "0,1–10 µF · valores comerciais" })}
    ${slider(id, "t", { label: "Instante (t)", min: 0, max: WINDOW, step: 0.01, hint: "Arrasta para percorrer a curva" })}
    <div class="toggle-row">${soundAndReset(offerSound)}</div>
    ${feedback}
  </div>
</div>`;

export const mount = createMount("rc-curve", (kit) => {
  const { element, format, on, $ } = kit;
  element.innerHTML = template(kit); // só texto fixo deste módulo
  const state = { ...DEFAULTS, t: 0 }; // from: tensão no condensador quando o gate mudou

  const tau = () => state.ohms * CAPS[state.cap];
  const target = () => (state.gate ? SUPPLY : 0);
  const voltageAt = (t) => target() + (state.from - target()) * Math.exp(-t / tau());

  const sound = kit.createSound((context, output) => {
    const oscillator = new OscillatorNode(context, { type: "sawtooth", frequency: 165 });
    const filter = new BiquadFilterNode(context, { type: "lowpass", frequency: 1100 });
    const vca = new GainNode(context, { gain: 0 });
    oscillator.connect(filter).connect(vca).connect(output);
    return { sources: [oscillator], nodes: [filter, vca], apply: (level, now) => vca.gain.setTargetAtTime(level * 0.2, now, 0.008) };
  });

  const loop = kit.createLoop((seconds) => {
    state.t = Math.min(WINDOW, state.t + seconds);
    update({ announce: false, explained: true });
    return state.t < WINDOW;
  });

  function formula() {
    const start = format.volts(state.from, 2);
    if (!state.gate) return `Vc = ${start} × e^(−t/τ)`;
    return state.from < 0.005 ? "Vc = 5 V × (1 − e^(−t/τ))" : `Vc = 5 V − (5 V − ${start}) × e^(−t/τ)`;
  }

  function explain() {
    const time = format.seconds(tau());
    if (tau() > WINDOW) return `τ = ${time}: a curva é mais lenta do que os 3 s do gráfico. É uma mudança muito lenta, própria de um pad.`;
    if (tau() < 0.02) return `τ = ${time}: o ${CAP_TERM} segue o gate quase de imediato. Num envelope ouve-se como um ataque seco. Num carril de alimentação, é assim que se filtra ruído rápido.`;
    if (state.gate) return `A carregar: ao fim de 1 τ (${time}) o ${CAP_TERM} já percorreu 63% do caminho, e ao fim de 5 τ está praticamente cheio. Esta ${TAU} é o ${ATTACK} de um envelope.`;
    return `A descarregar: ao fim de 1 τ (${time}) resta 37% da ${VOLTAGE} inicial. Num envelope é a ${RELEASE}: a nota apaga-se aos poucos.`;
  }

  /* explained: a nota já está certa. Durante a animação não se reescreve, para os termos continuarem clicáveis. */
  function update({ announce = true, explained = false } = {}) {
    const time = tau(), vc = clamp(voltageAt(state.t), 0, SUPPLY);
    const ohms = format.ohms(state.ohms), farads = format.farads(CAPS[state.cap]);

    kit.value("r", ohms);
    kit.value("c", farads);
    kit.value("t", `${format.number(state.t, 2)} s`);
    $("[data-t]").value = state.t;
    kit.toggle("[data-gate]", state.gate, state.gate ? "Gate ligado: a carregar" : "Gate desligado: a descarregar");
    kit.text("[data-main]", format.volts(vc, 2));
    kit.formula(`${formula()} · τ = R × C = ${ohms} × ${farads} = ${format.seconds(time)}`);

    kit.text("[data-svg-gate]", `${target()} V`);
    $("[data-svg-wire]").classList.toggle("live", Math.abs(target() - vc) > 0.05);
    kit.text("[data-svg-r]", ohms);
    kit.text("[data-svg-c]", farads);
    kit.text("[data-svg-vc]", format.volts(vc, 2));
    const level = (TANK.height * vc) / SUPPLY;
    kit.attr("[data-svg-tank]", { y: (TANK.top + TANK.height - level).toFixed(1), height: level.toFixed(1) });
    // Mais pontos no início, onde uma constante de tempo curta varia depressa.
    kit.attr("[data-svg-curve]", { d: line(Array.from({ length: 121 }, (_, i) => { const t = WINDOW * (i / 120) ** 3; return [plotX(t), plotY(voltageAt(t))]; })) });
    kit.attr("[data-svg-point]", { cx: plotX(state.t).toFixed(1), cy: plotY(vc).toFixed(1) });
    const visible = time <= WINDOW;
    kit.attr("[data-svg-tau]", { d: visible ? `M${plotX(time).toFixed(1)} ${PLOT.y} V260 M${PLOT.x} ${plotY(voltageAt(time)).toFixed(1)} H${plotX(time).toFixed(1)}` : "" });
    kit.attr("[data-svg-tau-label]", { x: (plotX(time) + (time > 2.6 ? -18 : 6)).toFixed(1), visibility: visible ? "visible" : "hidden" });
    kit.text("[data-svg-tau-value]", `τ = ${format.seconds(time)}`);
    kit.text("[data-svg-fc]", `fc = ${format.hertz(1 / (2 * Math.PI * time))}`);

    const note = explained ? "" : kit.note(explain());
    if (announce) kit.announce(`Vc: ${format.volts(vc, 2)} ao fim de ${format.number(state.t, 2)} s. ${note}`);
    sound.sync(vc / SUPPLY);
  }

  /* Uma mudança do gate recomeça o tempo. Com movimento reduzido salta logo para t = τ. */
  function restart() {
    state.t = kit.reducedMotion ? Math.min(tau(), WINDOW) : 0;
    update();
    loop.start();
  }

  function reset() {
    loop.stop();
    Object.assign(state, DEFAULTS); // o som fica como o utilizador o deixou
    state.t = tau();
    $("[data-r]").value = ohmsToSlider(state.ohms);
    $("[data-c]").value = state.cap;
  }

  on($("[data-r]"), "input", (event) => { state.ohms = sliderToOhms(Number(event.target.value)); update(); });
  on($("[data-c]"), "input", (event) => { state.cap = Number(event.target.value); update(); });
  on($("[data-t]"), "input", (event) => { loop.stop(); state.t = Number(event.target.value); update(); });
  on($("[data-gate]"), "click", () => {
    state.from = clamp(voltageAt(state.t), 0, SUPPLY);
    state.gate = !state.gate;
    restart();
  });
  on($("[data-reset]"), "click", () => { reset(); update(); });
  reset();
  update({ announce: false });
});
