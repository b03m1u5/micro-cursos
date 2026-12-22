/* Diagrama "mini-module-power": alimentação regulada + interruptor + pot + jack normalizado + suavização RC (Lição 10, Síntese 2). */
import { clamp, createMount, feedback, ground, line, readout, slider, soundAndReset, stage, toggle } from "./lib/diagram-kit.js";
import { labels, svgText } from "./lib/terms.js";

const DEFAULTS = { vin: 9, rotation: 50, cap: 2, on: true, reversed: false, plugged: false };
const SERIES_OHMS = 10000;
const CAPS = [0, 1, 10, 47, 100]; // µF; 0 = sem condensador
const RAIL = 5, DIODE_DROP = 0.3, DROPOUT = 2;
const SEQUENCE = [1, 3, 2, 4], STEP_SECONDS = 0.5; // CV externo: um sequenciador de 4 passos
const WINDOW = 4; // segundos no gráfico
const CV_MAX = 5, BASE_HZ = 55; // 0 V = 55 Hz e cada volt sobe uma oitava
const PLOT = { x: 52, y: 292, w: 536, h: 84 };
const POT = { x: 40, top: 142, bottom: 226 };

const SHIFT = 60; // espaço para os nomes por cima das peças

const plotX = (age) => PLOT.x + PLOT.w * (1 - age / WINDOW); // age: há quantos segundos
const plotY = (volts) => PLOT.y + PLOT.h * (1 - clamp(volts, 0, CV_MAX) / CV_MAX);
const node = (x, y) => `<circle class="dk-node" cx="${x}" cy="${y}" r="4.5"/>`;

const template = ({ id, offerSound }) => `
<div class="diagram-grid">
  ${stage(id, {
    title: "Mini-módulo: alimentação de 5 V, [[potentiometer]], jack [[normalled]] e [[smoothing]] RC",
    desc: "Em cima, uma pilha passa por um [[spst]], um [[schottky-diode]] e um [[voltage-regulator]] 7805 e cria um [[power-rail]] de 5 V. Em baixo, um [[potentiometer]] divide essa [[voltage]], um [[switching-jack]] escolhe entre ele e uma [[control-voltage]] externa, e um par RC suaviza o resultado que controla um [[vco]]. Um gráfico mostra a [[control-voltage]] antes e depois do RC.",
    height: 432 + SHIFT,
  }, `
    <g transform="translate(0 ${SHIFT})">
    <rect class="dk-box" x="14" y="36" width="92" height="46"/><text x="60" y="26" text-anchor="middle">Pilha</text><text class="dk-v" data-svg-vin x="60" y="66" text-anchor="middle"></text>
    <path class="dk-w" data-svg-supply="battery" d="M106 59 H136"/>
    <line class="dk-w dk-lever" data-svg-switch x1="136" y1="59" x2="182" y2="59" style="transform-origin:136px 59px"/>${node(136, 59)}${node(182, 59)}
    ${svgText(152, 26, "[[spst]]", { max: 11, up: true, attributes: 'text-anchor="middle"' })}
    <path class="dk-w" data-svg-supply="switched" d="M182 59 H222"/><path d="M222 45 L246 59 L222 73z" style="fill:var(--ink)"/><path class="dk-w" d="M248 44 V74"/>
    ${svgText(244, 26, "[[schottky-diode]]", { max: 9, up: true, attributes: 'text-anchor="middle"' })}
    <path class="dk-w" data-svg-supply="protected" d="M248 59 H292"/>
    <rect class="dk-box" x="292" y="36" width="92" height="46"/>${svgText(338, 26, "[[voltage-regulator]]", { max: 11, up: true, attributes: 'text-anchor="middle"' })}<text class="dk-v" x="338" y="66" text-anchor="middle">7805</text>
    <path class="dk-w" data-svg-supply="rail" d="M384 59 H586 V112 H${POT.x} V${POT.top} M530 112 V146"/>
    ${svgText(404, 26, "[[power-rail]]")}<text class="dk-v" data-svg-rail x="404" y="48"></text>

    <rect class="dk-box" x="28" y="${POT.top}" width="24" height="84"/><rect data-svg-r2-fill x="29.25" width="21.5" style="fill:var(--accent);opacity:.25"/>
    <path class="dk-w" d="M${POT.x} ${POT.bottom} V240"/>${ground(POT.x, 240)}
    <path class="dk-w" data-svg-wiper/><text class="dk-v" data-svg-rotation x="66" y="248"></text>
    <rect x="152" y="140" width="124" height="70" fill="none" stroke-width="1.5" stroke-dasharray="5 4" style="stroke:var(--ink-3)"/><text x="214" y="132" text-anchor="middle">Jack de [[control-voltage]]</text>
    <g data-svg-jack style="cursor:pointer">
      <rect x="152" y="140" width="124" height="120" fill="transparent"/>
      <g class="dk-lever" data-svg-plug><path d="M208 204 l6 -10 l6 10 v14 h-12z" style="fill:var(--ink)"/><rect class="dk-box" x="201" y="220" width="26" height="24"/></g>
      <line class="dk-w dk-lever" data-svg-spring x1="256" y1="176" x2="180" y2="176" style="transform-origin:256px 176px"/>${node(178, 176)}${node(256, 176)}
    </g>
    <path class="dk-w" data-svg-cv d="M256 176 H296 L301 162 L311 190 L321 162 L331 190 L341 162 L351 190 L356 176 H470 M400 176 V206"/>
    <text class="dk-v" x="326" y="214" text-anchor="middle">10 kΩ</text>
    <g data-svg-cap-symbol><path class="dk-w" d="M382 207 H418 M382 219 H418 M400 219 V240"/>${ground(400, 240)}</g><text class="dk-v" data-svg-cap x="374" y="238" text-anchor="end"></text>
    <rect class="dk-box" x="470" y="146" width="120" height="62"/>${svgText(530, 229, "[[vco]]", { max: 14, attributes: 'text-anchor="middle"' })}<text class="dk-v dk-hot" data-svg-hertz x="530" y="183" text-anchor="middle"></text>

    <path class="dk-grid" d="M${PLOT.x} ${PLOT.y} H${PLOT.x + PLOT.w}"/><path class="dk-axis" d="M${PLOT.x} ${PLOT.y} V${PLOT.y + PLOT.h} H${PLOT.x + PLOT.w}"/>
    <text x="46" y="${PLOT.y + 6}" text-anchor="end">5 V</text><text x="46" y="${PLOT.y + PLOT.h + 4}" text-anchor="end">0 V</text>
    <path data-svg-target fill="none" stroke-width="2" stroke-dasharray="5 4" style="stroke:var(--ink-3)"/><path data-svg-trace fill="none" stroke-width="3" style="stroke:var(--accent)"/>
    <text x="${PLOT.x}" y="400">- - antes do RC</text><text x="${PLOT.x}" y="422">— [[control-voltage]] na saída (últimos 4 s)</text>
    </g>`)}
  <div class="diagram-controls">
    ${readout("[[control-voltage]] na saída")}
    ${slider(id, "vin", { label: "[[voltage]] da pilha", min: 0, max: 15, step: 0.1, hint: "0–15 V · o 7805 precisa de ≈ 7,3 V aqui" })}
    ${slider(id, "rotation", { label: "[[potentiometer]] B10k", min: 0, max: 100, step: 1, hint: "Divide o [[power-rail]]: 0–5 V" })}
    ${slider(id, "cap", { label: "[[capacitor]] de [[smoothing]]", min: 0, max: CAPS.length - 1, step: 1, hint: "0–100 µF, com R = 10 kΩ" })}
    <div class="toggle-row">${toggle("switch")}${toggle("polarity")}${toggle("plug")}</div>
    <div class="toggle-row">${soundAndReset(offerSound)}</div>
    ${feedback}
  </div>
</div>`;

export const mount = createMount("mini-module-power", (kit) => {
  const { element, format, on, $ } = kit;
  element.innerHTML = labels(template(kit)); // só texto fixo deste módulo
  const state = { ...DEFAULTS };
  let clock = 0; // segundos, para o sequenciador externo
  let output = 0; // tensão no condensador
  let history = []; // { time, target, output }

  const tau = () => SERIES_OHMS * CAPS[state.cap] * 1e-6;
  const rail = () => (state.on && !state.reversed ? clamp(state.vin - DIODE_DROP - DROPOUT, 0, RAIL) : 0);
  const potVolts = () => (rail() * state.rotation) / 100;
  const targetAt = (time) => (state.plugged ? SEQUENCE[Math.floor(time / STEP_SECONDS) % SEQUENCE.length] : potVolts());
  const hertz = (volts) => BASE_HZ * 2 ** volts;

  const sound = kit.createSound((context, master) => {
    const oscillator = new OscillatorNode(context, { type: "triangle", frequency: BASE_HZ });
    const level = new GainNode(context, { gain: 0 });
    oscillator.connect(level).connect(master);
    return {
      sources: [oscillator], nodes: [level],
      apply({ volts, powered }, now) {
        oscillator.frequency.setTargetAtTime(hertz(volts), now, 0.005);
        level.gain.setTargetAtTime(powered ? 0.15 : 0, now, 0.02);
      },
    };
  });

  /* Avança a simulação. Sem condensador (τ = 0) a saída segue o alvo de imediato. */
  function advance(seconds) {
    clock += seconds;
    const target = targetAt(clock);
    output = tau() > 0 ? target + (output - target) * Math.exp(-seconds / tau()) : target;
    history.push({ time: clock, target, output });
    while (history.length > 2 && history[1].time < clock - WINDOW) history.shift();
  }

  /* Preenche o gráfico sem animação: o valor anterior, a mudança e o que acontece a seguir. */
  function fastForward() {
    for (let i = 0; i < 160; i++) advance((WINDOW * 0.9) / 160);
  }

  function draw() {
    const volts = format.volts(output, 2), powered = rail() > 1;
    kit.text("[data-main]", volts);
    kit.text("[data-svg-hertz]", powered ? format.hertz(hertz(output)) : "parado");
    const points = (key) => line(history.map((sample) => [Math.max(PLOT.x, plotX(clock - sample.time)), plotY(sample[key])]));
    kit.attr("[data-svg-target]", { d: points("target") });
    kit.attr("[data-svg-trace]", { d: points("output") });
    sound.sync({ volts: output, powered });
  }

  function explain() {
    const volts = format.volts(rail());
    if (!state.on) return [`[[spst]] aberto: o [[power-rail]] cai para 0 V e o [[vco]] desliga-se.${state.plugged ? " A [[control-voltage]] do cabo ainda chega ao RC, mas não há nada ligado para a ouvir." : " O [[capacitor]] descarrega-se devagar através de R e do [[potentiometer]]."}`, false];
    if (state.reversed) return ["Pilha ao contrário: o [[schottky-diode]] bloqueia, o [[power-rail]] fica a 0 V e nada se estraga. Foi para isto que o puseste lá.", true];
    if (rail() < RAIL - 0.001) return [`A pilha está fraca: depois do [[schottky-diode]] e da [[dropout-voltage]], o [[power-rail]] fica em ${volts} em vez de 5 V. O curso do [[potentiometer]] encolhe com ele.`, true];
    if (state.plugged) return [`O cabo abriu o [[normal-contact]]: o [[potentiometer]] já não conta e manda o [[sequencer]]. ${tau() > 0 ? `Com τ = ${format.seconds(tau())}, os degraus ficam arredondados: é o [[glide]] entre notas.` : "Sem [[capacitor]], os degraus passam intactos."}`, false];
    if (tau() === 0) return ["Sem [[capacitor]] não há [[smoothing]]: qualquer salto ou [[noise]] do [[wiper]] passa direto para a [[control-voltage]].", false];
    return [`[[power-rail]] a 5 V, e o [[potentiometer]] escolhe a [[control-voltage]]. Mexe nele depressa: a saída chega ao novo valor ao fim de cerca de 5 τ (${format.seconds(5 * tau())}).`, false];
  }

  function update({ announce = true } = {}) {
    const time = tau(), powered = rail() > 0, cap = format.farads(CAPS[state.cap] * 1e-6);
    const live = (selector, active) => $(selector).classList.toggle("live", active);

    kit.value("vin", format.volts(state.vin));
    kit.value("rotation", `${state.rotation}%`);
    kit.value("cap", time > 0 ? cap : "sem C");
    kit.toggle("[data-switch]", state.on, state.on ? "[[spst]]: ligado" : "[[spst]]: desligado");
    kit.toggle("[data-polarity]", state.reversed, state.reversed ? "Pilha invertida" : "Pilha correta");
    kit.toggle("[data-plug]", state.plugged, state.plugged ? "[[control-voltage]] externa no jack" : "Sem cabo no jack");
    kit.formula(`[[power-rail]]: ${format.volts(rail())} · ${time > 0 ? `τ = 10 kΩ × ${cap} = ${format.seconds(time)}` : "τ = 0 s"}`);

    kit.text("[data-svg-vin]", format.volts(state.reversed ? -state.vin : state.vin));
    $("[data-svg-switch]").style.transform = state.on ? "" : "rotate(-28deg)";
    const fed = state.vin > 0 && !state.reversed;
    live('[data-svg-supply="battery"]', fed);
    live("[data-svg-switch]", fed && state.on);
    live('[data-svg-supply="switched"]', fed && state.on);
    live('[data-svg-supply="protected"]', fed && state.on && state.vin > DIODE_DROP);
    live('[data-svg-supply="rail"]', powered);
    kit.text("[data-svg-rail]", format.volts(rail()));
    const wiper = POT.bottom - ((POT.bottom - POT.top) * state.rotation) / 100;
    kit.attr("[data-svg-r2-fill]", { y: wiper.toFixed(1), height: (POT.bottom - wiper).toFixed(1) });
    kit.attr("[data-svg-wiper]", { d: `M54 ${wiper.toFixed(1)} H112 V176 H178` });
    live("[data-svg-wiper]", powered && state.rotation > 0);
    kit.text("[data-svg-rotation]", `${state.rotation}%`);
    $("[data-svg-plug]").style.transform = state.plugged ? "translateY(-14px)" : "translateY(10px)";
    $("[data-svg-spring]").style.transform = state.plugged ? "rotate(12deg)" : "";
    live("[data-svg-spring]", state.plugged || potVolts() > 0);
    live("[data-svg-cv]", state.plugged || potVolts() > 0);
    $("[data-svg-cap-symbol]").style.opacity = time > 0 ? 1 : 0.2;
    kit.text("[data-svg-cap]", time > 0 ? cap : "sem C");

    if (kit.reducedMotion) fastForward();
    draw();
    const note = kit.note(...explain());
    const goal = state.plugged ? "segue o [[sequencer]] externo" : `tende para ${format.volts(potVolts(), 2)}`;
    if (announce) kit.announce(`[[power-rail]]: ${format.volts(rail())}. A [[control-voltage]] na saída ${goal}. ${note}`);
  }

  const loop = kit.createLoop((seconds) => { advance(seconds); draw(); });

  function reset() {
    Object.assign(state, DEFAULTS); // o som fica como o utilizador o deixou
    for (const name of ["vin", "rotation", "cap"]) $(`[data-${name}]`).value = state[name];
  }

  for (const name of ["vin", "rotation", "cap"]) on($(`[data-${name}]`), "input", (event) => { state[name] = Number(event.target.value); update(); });
  for (const [button, key] of [["switch", "on"], ["polarity", "reversed"], ["plug", "plugged"], ["svg-jack", "plugged"]]) {
    on($(`[data-${button}]`), "click", () => { state[key] = !state[key]; update(); });
  }
  on($("[data-reset]"), "click", () => { reset(); update(); });

  reset();
  output = potVolts();
  clock = WINDOW;
  history = [{ time: 0, target: output, output }, { time: clock, target: output, output }]; // começa em repouso
  update({ announce: false });
  loop.start();
});
