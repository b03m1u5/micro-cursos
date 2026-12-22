/* Diagrama "power-stage": fonte → díodo de proteção → condensador de filtragem → regulador linear (Lição 9). */
import { choice, clamp, createMount, feedback, ground, line, readout, slider, stage, toggle } from "./lib/diagram-kit.js";
import { labels, svgText } from "./lib/terms.js";

const DEFAULTS = { vin: 12, reversed: false, diode: "silicon", regulator: "7805", load: 100, cap: 3, heatsink: false, burnt: false };
const DIODES = { none: { drop: 0, label: "retirado" }, silicon: { drop: 0.7, label: "−0,7 V" }, schottky: { drop: 0.3, label: "−0,3 V" } };
const REGULATORS = { 7805: { volts: 5, name: "7805" }, 7812: { volts: 12, name: "7812" }, dual: { volts: 12, name: "7812", mirror: "+ 7912" } };
const CAPS = [10, 100, 470, 1000, 2200]; // µF
const DROPOUT = 2; // V que um 78xx precisa a mais do que a saída
const RIPPLE_HZ = 100; // rede de 50 Hz com retificação de onda completa
const AMBIENT = 25, SHUTDOWN = 125; // °C
const THERMAL = { bare: 65, heatsink: 15 }; // °C por watt, num encapsulamento TO-220
const VIN_MAX = 24;
const PLOT = { x: 52, y: 214, w: 320, h: 130, cycles: 4 };
const HEAT = { y: 214, h: 130 };

const SHIFT = 52; // espaço para os nomes por cima das peças

/* Um ciclo da ondulação residual em amostras: o condensador descarrega durante 80% do tempo e volta a carregar em 20%. */
const SHAPE = Array.from({ length: 21 }, (_, i) => { const t = i / 20; return [t, t <= 0.8 ? 1 - t / 0.8 : (t - 0.8) / 0.2]; });

/* Modelo da etapa. Valores por carril; nunca devolve NaN nem Infinity. */
export function solve({ vin, reversed, diode, regulator, load, cap, heatsink, burnt }) {
  const { volts: nominal } = REGULATORS[regulator];
  const peak = burnt || reversed ? 0 : Math.max(0, vin - DIODES[diode].drop);
  const amps = load / 1000;
  const ripple = Math.min(peak, amps / (RIPPLE_HZ * CAPS[cap] * 1e-6));
  const wave = SHAPE.map(([t, level]) => {
    const input = peak - ripple * (1 - level);
    return { t, input, output: clamp(input - DROPOUT, 0, nominal) };
  });
  const average = (pick) => wave.slice(0, 20).reduce((sum, sample) => sum + pick(sample), 0) / 20; // a última amostra repete a primeira
  // Sem saída, a carga não puxa corrente.
  const watts = average(({ input, output }) => (output > 0 ? (input - output) * amps : 0));
  const celsius = AMBIENT + watts * (heatsink ? THERMAL.heatsink : THERMAL.bare);
  const shutdown = celsius > SHUTDOWN;
  if (shutdown) for (const sample of wave) sample.output = 0;
  const lowest = Math.min(...wave.map((sample) => sample.output));
  return { nominal, peak, ripple, wave, input: average((s) => s.input), watts, celsius, shutdown, output: lowest, regulated: lowest >= nominal - 0.001 };
}

const plotY = (volts) => PLOT.y + PLOT.h * (1 - volts / VIN_MAX);
const wavePath = (wave, key) => line(Array.from({ length: PLOT.cycles }, (_, n) => wave.map((s) => [PLOT.x + (PLOT.w * (n + s.t)) / PLOT.cycles, plotY(s[key])])).flat());

const template = ({ id }) => `
<div class="diagram-grid">
  ${stage(id, {
    title: "Etapa de alimentação: [[power-supply]], [[diode]] de proteção, [[capacitor]] e [[voltage-regulator]] linear",
    desc: "Em cima, o [[circuit]]: [[power-supply]], [[diode]] em [[series]], [[capacitor]] para a [[ground]], [[voltage-regulator]] e [[load]]. Em baixo, a [[voltage]] antes e depois do [[voltage-regulator]] ao longo do tempo, e o calor que ele gera.",
    height: 404 + SHIFT,
  }, `
    <g transform="translate(0 ${SHIFT})">
    <path class="dk-w" d="M60 116 V166 H532 V104 M222 134 V166 M336 104 V166"/>
    <path class="dk-w" data-svg-flow d="M106 74 H280 M222 74 V120"/><path class="dk-w" data-svg-out-wire d="M392 74 H472"/>
    ${ground(120, 166)}
    <rect class="dk-box" x="14" y="44" width="92" height="72"/>${svgText(60, 32, "[[power-supply]]", { max: 11, up: true, attributes: 'text-anchor="middle"' })}
    <text class="dk-v" data-svg-vin x="60" y="76" text-anchor="middle"></text><text data-svg-polarity x="60" y="102" text-anchor="middle"></text>
    <g data-svg-diode><rect x="146" y="60" width="32" height="28" style="fill:var(--paper)"/><path d="M148 60 L174 74 L148 88z" style="fill:var(--ink)"/><path class="dk-w" d="M176 59 V89"/></g>
    ${svgText(164, 22, "[[diode]]", { max: 8, up: true, attributes: 'text-anchor="middle"' })}<text data-svg-diode-label x="164" y="44" text-anchor="middle"></text>
    <path class="dk-w" d="M202 121 H242 M202 133 H242"/><text class="dk-v" data-svg-cap x="194" y="152" text-anchor="end"></text>
    <rect class="dk-box" data-svg-regulator x="280" y="44" width="112" height="60"/>${svgText(336, 32, "[[voltage-regulator]]", { max: 11, up: true, attributes: 'text-anchor="middle"' })}
    <text class="dk-v" data-svg-name x="336" y="80" text-anchor="middle"></text><text data-svg-mirror x="336" y="94" text-anchor="middle"></text>
    <rect class="dk-box" x="472" y="44" width="114" height="60"/>${svgText(529, 32, "[[load]]", { attributes: 'text-anchor="middle"' })}
    <text class="dk-v dk-hot" data-svg-vout x="529" y="71" text-anchor="middle"></text><text data-svg-load x="529" y="94" text-anchor="middle"></text>

    <path class="dk-grid" d="M${PLOT.x} ${plotY(12)} H${PLOT.x + PLOT.w} M${PLOT.x} ${plotY(24)} H${PLOT.x + PLOT.w}"/><path class="dk-axis" d="M${PLOT.x} ${PLOT.y} V${PLOT.y + PLOT.h} H${PLOT.x + PLOT.w}"/>
    ${[0, 12, 24].map((v) => `<text x="${PLOT.x - 6}" y="${plotY(v) + 5}" text-anchor="end">${v} V</text>`).join("")}
    <path data-svg-input fill="none" stroke-width="2.5" style="stroke:var(--ink)"/><path data-svg-output fill="none" stroke-width="3.5" style="stroke:var(--accent)"/>
    <path d="M${PLOT.x} 366 h22" stroke-width="2.5" style="stroke:var(--ink)"/><text x="${PLOT.x + 28}" y="372">antes</text>
    <path d="M${PLOT.x} 388 h22" stroke-width="3.5" style="stroke:var(--accent)"/><text x="${PLOT.x + 28}" y="394">depois do [[voltage-regulator]]</text>

    <rect x="412" y="${HEAT.y}" width="18" height="${HEAT.h}" style="fill:var(--surface-2)"/><rect data-svg-heat x="412" width="18"/>
    <text x="446" y="226">Calor</text><text class="dk-v" data-svg-watts x="446" y="256"></text><text class="dk-v" data-svg-celsius x="446" y="284"></text>
    <g data-svg-heatsink></g>
    </g>`)}
  <div class="diagram-controls">
    ${readout("[[voltage]] na [[load]] · Vout")}
    ${slider(id, "vin", { label: "[[voltage]] da [[power-supply]] · Vin", min: 0, max: VIN_MAX, step: 0.5, hint: "0–24 V · valor de pico" })}
    ${choice(id, "regulator", "[[voltage-regulator]]", { 7805: "7805 · 5 V", 7812: "7812 · 12 V", dual: "±12 V Eurorack" })}
    ${choice(id, "diode", "[[diode]] de proteção", { none: "Sem [[diode]]", silicon: "1N4007", schottky: "[[schottky-diode]]" })}
    ${slider(id, "load", { label: "[[current]] da [[load]] · I", min: 0, max: 500, step: 10, hint: "0–500 mA por [[power-rail]]" })}
    ${slider(id, "cap", { label: "[[capacitor]] de filtragem", min: 0, max: CAPS.length - 1, step: 1, hint: "10–2200 µF · mais C = menos [[ripple]]" })}
    <div class="toggle-row">${toggle("polarity")}${toggle("heatsink")}<button type="button" class="toggle" data-reset>Repor</button></div>
    ${feedback}
  </div>
</div>`;

export const mount = createMount("power-stage", (kit) => {
  const { element, format, on, $ } = kit;
  element.innerHTML = labels(template(kit)); // só texto fixo deste módulo
  const state = { ...DEFAULTS };

  /* Devolve [texto, é aviso?]. A ordem vai da avaria mais grave para a situação normal. */
  function explain(stageNow) {
    const { peak, ripple, watts, celsius, shutdown, regulated, nominal, output } = stageNow;
    if (state.burnt) return ["Fumo mágico! A [[polarity]] esteve invertida sem [[diode]] de proteção, e o [[voltage-regulator]] e o [[capacitor]] queimaram. Corrigir os fios já não chega: carrega em “Repor” para trocar os componentes.", true];
    if (state.reversed) return ["[[polarity]] invertida, mas o [[diode]] bloqueia a [[current]]: Vout = 0 V e nada se estraga. Basta corrigir a ligação.", true];
    if (peak === 0) return ["A [[voltage]] de entrada não chega para vencer o [[diode]]: não há nada para regular.", false];
    if (shutdown) return [`Quente demais: ${format.number(watts, 1)} W levariam o [[voltage-regulator]] a mais de ${SHUTDOWN} °C. A [[thermal-shutdown]] desliga a saída. Baixa Vin, baixa a [[current]] ou monta um [[heatsink]].`, true];
    if (!regulated) {
      const cause = peak - DROPOUT >= nominal ? "a [[ripple]] é tão grande que, nos vales, a entrada desce abaixo desse mínimo. Aumenta o [[capacitor]]" : "a [[power-supply]] não chega. Sobe Vin";
      return [`Fora de regulação: a saída cai até ${format.volts(output)}. Com ${format.volts(DROPOUT, 0)} de [[dropout-voltage]], são precisos ${format.volts(nominal + DROPOUT, 0)} na entrada, e ${cause}.`, true];
    }
    if (celsius > 80) return [`Regula bem, mas aquece: ${format.number(watts, 1)} W de [[power-dissipation]]. Toda a diferença entre a entrada e a saída sai em calor. Um [[heatsink]] ou uma [[power-supply]] mais baixa resolvem.`, true];
    return [`Tudo em ordem: a entrada varia ${format.volts(ripple)}, que é a [[ripple]], e mesmo assim a saída fica em ${format.volts(nominal, 0)}. O que sobra transforma-se em calor.`, false];
  }

  function update({ announce = true } = {}) {
    if (state.reversed && state.diode === "none" && state.vin > 1) state.burnt = true; // a avaria fica até "Repor"
    const now = solve(state);
    const { mirror, name } = REGULATORS[state.regulator];
    const sign = mirror ? "±" : "";
    const vin = format.volts(state.vin), vout = `${sign}${format.volts(now.output)}`, load = `${format.number(state.load)} mA`;
    const cap = format.farads(CAPS[state.cap] * 1e-6), watts = `${format.number(now.watts, 2)} W`;
    const celsius = now.shutdown ? `> ${SHUTDOWN} °C` : `${format.number(now.celsius)} °C`;
    const powered = now.wave.some((sample) => sample.output > 0);

    kit.value("vin", vin);
    kit.value("load", load);
    kit.value("cap", cap);
    kit.pick("regulator", state.regulator);
    kit.pick("diode", state.diode);
    kit.toggle("[data-polarity]", state.reversed, state.reversed ? "[[polarity]] invertida" : "[[polarity]] correta");
    kit.toggle("[data-heatsink]", state.heatsink, state.heatsink ? "Com [[heatsink]]" : "Sem [[heatsink]]");
    kit.text("[data-main]", vout);
    kit.formula(state.burnt || state.reversed ? "Sem [[current]] útil → P = 0 W"
      : now.shutdown ? `[[thermal-shutdown]]: P seria ${watts}${mirror ? " por [[power-rail]]" : ""}`
      : `P = (V antes − V depois) × I = ${watts}${mirror ? " por [[power-rail]]" : ""} → ${celsius}`);

    kit.text("[data-svg-vin]", `${sign}${format.volts(state.vin, state.vin % 1 ? 1 : 0)}`);
    kit.text("[data-svg-polarity]", state.reversed ? "− / +" : "+ / −");
    $("[data-svg-polarity]").style.fill = state.reversed ? "var(--warn)" : "";
    $("[data-svg-diode]").style.display = state.diode === "none" ? "none" : "";
    kit.text("[data-svg-diode-label]", state.reversed && state.diode !== "none" ? "bloqueia" : DIODES[state.diode].label);
    kit.text("[data-svg-cap]", cap);
    kit.text("[data-svg-name]", state.burnt ? "queimado" : name);
    kit.attr("[data-svg-name]", { y: mirror && !state.burnt ? 71 : 80 });
    kit.text("[data-svg-mirror]", mirror && !state.burnt ? mirror : "");
    $("[data-svg-regulator]").style.fill = state.burnt || now.shutdown ? "var(--warn-soft)" : "";
    $("[data-svg-flow]").classList.toggle("live", now.peak > 0);
    $("[data-svg-flow]").classList.toggle("bad", state.burnt);
    $("[data-svg-out-wire]").classList.toggle("live", powered);
    kit.text("[data-svg-vout]", vout);
    kit.text("[data-svg-load]", powered ? load : "0 mA");
    kit.attr("[data-svg-input]", { d: wavePath(now.wave, "input") });
    kit.attr("[data-svg-output]", { d: wavePath(now.wave, "output") });
    const heat = HEAT.h * clamp((now.celsius - AMBIENT) / (SHUTDOWN - AMBIENT), 0.02, 1);
    kit.attr("[data-svg-heat]", { y: (HEAT.y + HEAT.h - heat).toFixed(1), height: heat.toFixed(1) });
    $("[data-svg-heat]").style.fill = now.celsius > 80 ? "var(--warn)" : "var(--accent)";
    kit.text("[data-svg-watts]", watts);
    kit.text("[data-svg-celsius]", celsius);
    $("[data-svg-heatsink]").innerHTML = svgText(446, 312, `${state.heatsink ? "Com" : "Sem"} [[heatsink]]`, { max: 14 });

    const note = kit.note(...explain(now));
    if (announce) kit.announce(`Vout: ${vout}. [[voltage-regulator]]: ${watts}, ${celsius.replace(">", "mais de")}. ${note}`);
  }

  function reset() {
    Object.assign(state, DEFAULTS);
    for (const name of ["vin", "load", "cap"]) $(`[data-${name}]`).value = state[name];
  }

  for (const name of ["vin", "load", "cap"]) on($(`[data-${name}]`), "input", (event) => { state[name] = Number(event.target.value); update(); });
  kit.onPick("regulator", (regulator) => { state.regulator = regulator; update(); });
  kit.onPick("diode", (diode) => { state.diode = diode; update(); });
  on($("[data-polarity]"), "click", () => { state.reversed = !state.reversed; update(); });
  on($("[data-heatsink]"), "click", () => { state.heatsink = !state.heatsink; update(); });
  on($("[data-reset]"), "click", () => { reset(); update(); });
  reset();
  update({ announce: false });
});
