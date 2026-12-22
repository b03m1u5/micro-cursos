/* Diagrama "pot-taper": potenciómetro como divisor de tensão, com curvas linear (B) e áudio (A) (Lição 6). */
import { choice, clamp, createMount, feedback, ground, line, readout, slider, soundAndReset, stage } from "./lib/diagram-kit.js";
import { labels, svgText } from "./lib/terms.js";

const DEFAULTS = { rotation: 50, vin: 5, taper: "B" };
const POT_OHMS = 10000;
const AUDIO_BASE = 81; // curva exponencial que dá 10% a meio curso, como nas datasheets de pots "A"
const CURVES = { B: (x) => x, A: (x) => (AUDIO_BASE ** x - 1) / (AUDIO_BASE - 1) };
const PLOT = { x: 320, y: 40, w: 260, h: 220 };
const POT = { x: 115, top: 90, bottom: 270 };

const plotPoint = (x, y) => [PLOT.x + PLOT.w * x, PLOT.y + PLOT.h * (1 - y)];
const curvePath = (taper) => line(Array.from({ length: 51 }, (_, i) => plotPoint(i / 50, CURVES[taper](i / 50))));

const template = ({ id, offerSound }) => `
<div class="diagram-grid">
  ${stage(id, {
    title: "[[potentiometer]] como [[voltage-divider]], com as duas curvas",
    desc: "À esquerda, um [[potentiometer]] entre Vin e a [[ground]]: o [[wiper]] divide-o em R1 e R2 e entrega Vout. À direita, um gráfico de Vout em função da rotação para as curvas B e A, e uma barra com o volume percebido.",
    height: 430,
  }, `
    <text class="dk-v" data-svg-vin x="${POT.x}" y="34" text-anchor="middle"></text>
    <path class="dk-w" d="M${POT.x} 46 V${POT.top} M${POT.x} ${POT.bottom} V320"/>${ground(POT.x, 320)}
    <rect class="dk-box" x="101" y="${POT.top}" width="28" height="180"/>
    <rect data-svg-r2-fill x="102.25" width="25.5" style="fill:var(--accent);opacity:.25"/>
    <text x="94" y="130" text-anchor="end">R1</text><text class="dk-v" data-svg-r1 x="94" y="152" text-anchor="end"></text>
    <text x="94" y="226" text-anchor="end">R2</text><text class="dk-v" data-svg-r2 x="94" y="248" text-anchor="end"></text>
    <g data-svg-wiper>
      <path class="dk-w live" d="M245 0 H140"/><path d="M128 0 l14 -7 v14z" style="fill:var(--accent)"/>
      <text class="dk-v dk-hot" data-svg-vout x="152" y="-10"></text>
    </g>
    <g transform="translate(205 336)">
      <circle class="dk-box" r="24"/><line data-svg-knob x1="0" y1="-6" x2="0" y2="-22" stroke-width="4" style="stroke:var(--accent)"/>
      <text class="dk-v" data-svg-rotation x="34" y="7"></text>
    </g>
    <path class="dk-grid" d="M${PLOT.x} 150 H580 M450 40 V260"/><path class="dk-axis" d="M${PLOT.x} 40 V260 H580"/>
    <text x="${PLOT.x}" y="28">Vout / Vin</text><text x="450" y="282" text-anchor="middle">Rotação do [[wiper]]</text>
    <path data-curve="B" d="${curvePath("B")}" fill="none"/><path data-curve="A" d="${curvePath("A")}" fill="none"/>
    <text x="425" y="146">B</text><text x="556" y="212">A</text>
    ${svgText(20, 396, "B · [[linear-taper]]")}${svgText(20, 419, "A · [[audio-taper]]")}
    <path class="dk-guide" data-svg-guide/><circle data-svg-point r="6.5" style="fill:var(--accent)"/>
    <text x="${PLOT.x}" y="314">Volume percebido</text>
    <rect x="${PLOT.x}" y="324" width="260" height="14" style="fill:var(--surface-2)"/><rect data-svg-loudness x="${PLOT.x}" y="324" height="14" style="fill:var(--accent)"/>
    <text class="dk-v" data-svg-loud x="${PLOT.x}" y="364"></text>`)}
  <div class="diagram-controls">
    ${readout("Vout no [[wiper]]")}
    ${choice(id, "taper", "Curva do [[potentiometer]]", { B: "B · [[linear-taper]]", A: "A · [[audio-taper]]" })}
    ${slider(id, "rotation", { label: "Rotação do [[wiper]]", min: 0, max: 100, step: 1, hint: "0% = [[ground]] · 100% = Vin" })}
    ${slider(id, "vin", { label: "[[voltage]] de entrada · Vin", min: 0, max: 12, step: 0.5, hint: "0–12 V · [[control-voltage]] típica = 5 V" })}
    <div class="toggle-row">${soundAndReset(offerSound)}</div>
    ${feedback}
  </div>
</div>`;

export const mount = createMount("pot-taper", (kit) => {
  const { element, format, on, $ } = kit;
  element.innerHTML = labels(template(kit)); // só texto fixo deste módulo
  const state = { ...DEFAULTS };

  const sound = kit.createSound((context, output) => {
    const oscillator = new OscillatorNode(context, { type: "sawtooth", frequency: 110 });
    const filter = new BiquadFilterNode(context, { type: "lowpass", frequency: 900 });
    const volume = new GainNode(context, { gain: 0 });
    oscillator.connect(filter).connect(volume).connect(output);
    return { sources: [oscillator], nodes: [filter, volume], apply: (level, now) => volume.gain.setTargetAtTime(level * 0.25, now, 0.02) };
  });

  function explain(fraction, loudness) {
    if (state.vin === 0) return "Sem [[voltage]] de entrada não há nada para dividir: Vout é 0 V em qualquer posição.";
    if (state.rotation === 0) return "O [[wiper]] está encostado à [[ground]]: R2 = 0 Ω, Vout = 0 V e silêncio.";
    if (state.rotation === 100) return "O [[wiper]] está encostado a Vin: Vout = Vin. As duas curvas coincidem no fim do curso.";
    if (state.taper === "B") return `[[linear-taper]]: ${state.rotation}% de rotação dá ${state.rotation}% da [[voltage]]. É o ideal para uma [[control-voltage]], mas num volume o ouvido já percebe cerca de ${format.number(loudness * 100)}%.`;
    return `[[audio-taper]]: ${state.rotation}% de rotação dá só ${format.number(fraction * 100, 1)}% da [[voltage]]. O ouvido percebe cerca de ${format.number(loudness * 100)}%, e o volume sobe de forma gradual.`;
  }

  function update({ announce = true } = {}) {
    const x = state.rotation / 100;
    const fraction = clamp(CURVES[state.taper](x), 0, 1);
    const vout = state.vin * fraction;
    const audible = fraction > 0 && state.vin > 0;
    const decibels = audible ? 20 * Math.log10(fraction) : 0;
    const loudness = audible ? 2 ** (decibels / 10) : 0; // +10 dB ≈ o dobro do volume percebido
    const r2 = POT_OHMS * fraction, r1 = POT_OHMS - r2;
    const vin = format.volts(state.vin), result = format.volts(vout, 2);

    kit.pick("taper", state.taper);
    kit.value("rotation", `${state.rotation}%`);
    kit.value("vin", vin);
    kit.text("[data-main]", result);
    kit.formula(`Vout = Vin × R2 / (R1 + R2) = ${vin} × ${format.ohms(r2)} / ${format.ohms(POT_OHMS)}`);

    kit.text("[data-svg-vin]", `Vin ${vin}`);
    kit.text("[data-svg-r1]", format.ohms(r1));
    kit.text("[data-svg-r2]", format.ohms(r2));
    kit.text("[data-svg-vout]", result);
    kit.text("[data-svg-rotation]", `${state.rotation}%`);
    const wiper = POT.bottom - (POT.bottom - POT.top) * fraction;
    kit.attr("[data-svg-wiper]", { transform: `translate(0 ${wiper.toFixed(1)})` });
    kit.attr("[data-svg-r2-fill]", { y: wiper.toFixed(1), height: (POT.bottom - wiper).toFixed(1) });
    kit.attr("[data-svg-knob]", { transform: `rotate(${(x * 300 - 150).toFixed(1)})` });
    const [px, py] = plotPoint(x, fraction);
    kit.attr("[data-svg-point]", { cx: px.toFixed(1), cy: py.toFixed(1) });
    kit.attr("[data-svg-guide]", { d: `M${PLOT.x} ${py.toFixed(1)} H${px.toFixed(1)} V260` });
    for (const curve of element.querySelectorAll("[data-curve]")) {
      const active = curve.dataset.curve === state.taper;
      curve.style.stroke = active ? "var(--accent)" : "var(--ink-3)";
      curve.style.strokeWidth = active ? 3.5 : 1.5;
    }
    kit.attr("[data-svg-loudness]", { width: (260 * loudness).toFixed(1) });
    kit.text("[data-svg-loud]", audible ? `≈ ${format.number(loudness * 100)}% (${format.number(decibels, 1)} dB)` : "silêncio");

    const note = kit.note(explain(fraction, loudness));
    if (announce) kit.announce(`Vout: ${result}. ${note}`);
    sound.sync(state.vin > 0 ? fraction : 0);
  }

  function reset() {
    Object.assign(state, DEFAULTS); // o som fica como o utilizador o deixou
    $("[data-rotation]").value = state.rotation;
    $("[data-vin]").value = state.vin;
  }

  on($("[data-rotation]"), "input", (event) => { state.rotation = Number(event.target.value); update(); });
  on($("[data-vin]"), "input", (event) => { state.vin = Number(event.target.value); update(); });
  kit.onPick("taper", (taper) => { state.taper = taper; update(); });
  on($("[data-reset]"), "click", () => { reset(); update(); });
  reset();
  update({ announce: false });
});
