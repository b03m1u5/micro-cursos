/* Diagrama "switching-jack": SPDT, SPST, botão momentâneo e jack com normalização numa voz semi-modular (Lição 8). */
import { choice, createMount, feedback, line, readout, soundAndReset, stage, toggle } from "./lib/diagram-kit.js";
import { labels, svgText } from "./lib/terms.js";

const DEFAULTS = { wave: "saw", plugged: false, external: true, closed: true, killed: false };
const SCOPE = { x: 425, y: 236, w: 160, h: 100, period: 40 };
const PERIOD_SECONDS = 0.8; // só para o desenho: uma forma de onda lenta que se consegue ver
const SHIFT = 52; // espaço para os nomes por cima das peças

/* Cada sinal: nome para o aluno, desenho de um período (x de 0 a 1, y de −1 a 1) e nota do som. */
const SIGNALS = {
  saw: { name: "Onda em dente de serra (Sawtooth Wave)", shape: [[0, -1], [1, 1], [1, -1]], type: "sawtooth", frequency: 110 },
  square: { name: "Onda quadrada (Square Wave)", shape: [[0, 1], [0.5, 1], [0.5, -1], [1, -1], [1, 1]], type: "square", frequency: 110 },
  external: { name: "Sinal externo", shape: [[0, -1], [0.5, 1], [1, -1]], type: "triangle", frequency: 220 },
};
const wavePath = (signal) => {
  const middle = SCOPE.y + SCOPE.h / 2;
  if (!signal) return line([[SCOPE.x, middle], [SCOPE.x + SCOPE.w, middle]]);
  const periods = SCOPE.w / SCOPE.period + 1; // mais um período à esquerda, para poder deslizar
  return line(Array.from({ length: periods }, (_, n) => SIGNALS[signal].shape.map(([x, y]) => [SCOPE.x + (n - 1 + x) * SCOPE.period, middle - y * 34])).flat());
};
const node = (x, y) => `<circle class="dk-node" cx="${x}" cy="${y}" r="4.5"/>`;

const template = ({ id, offerSound }) => `
<style>.sj .r-big { font-size: 21px; line-height: 1.3; letter-spacing: 0; min-height: 2.6em; }</style>
<div class="diagram-grid sj">
  ${stage(id, {
    title: "Caminho do sinal com [[spdt]], [[switching-jack]], [[spst]] e [[kill-switch]]",
    desc: "Um [[vco]] interno passa por um [[spdt]] que escolhe a forma de onda (Waveform), pelo [[normal-contact]] de um [[switching-jack]], por um [[spst]] e por um [[kill-switch]] até à saída. Ao inserir a ficha, o [[normal-contact]] abre e entra o sinal do cabo.",
    height: 402 + SHIFT,
  }, `
    <defs><clipPath id="${id}-scope"><rect x="${SCOPE.x}" y="${SCOPE.y}" width="${SCOPE.w}" height="${SCOPE.h}"/></clipPath></defs>
    <g transform="translate(0 ${SHIFT})">
    <rect class="dk-box" x="12" y="60" width="86" height="100"/>${svgText(55, 48, "[[vco]]", { max: 11, up: true, attributes: 'text-anchor="middle"' })}
    <path d="M30 95 l14 -14 v14 l14 -14 v14 l14 -14 v14" fill="none" stroke-width="2" style="stroke:var(--ink)"/>
    <path d="M30 139 v-14 h10 v14 h10 v-14 h10 v14 h10 v-14" fill="none" stroke-width="2" style="stroke:var(--ink)"/>
    <path class="dk-w" data-svg-from="saw" d="M98 85 H132"/><path class="dk-w" data-svg-from="square" d="M98 135 H132"/>
    <line class="dk-w" data-svg-spdt x1="186" y1="110" x2="134"/>${node(132, 85)}${node(132, 135)}${node(186, 110)}
    ${svgText(164, 66, "[[spdt]]", { max: 13, up: true, attributes: 'text-anchor="middle"' })}

    <path class="dk-w" data-svg-normal d="M186 110 H268"/>
    <rect x="236" y="74" width="142" height="92" fill="none" stroke-width="1.5" stroke-dasharray="5 4" style="stroke:var(--ink-3)"/>
    ${svgText(307, 66, "[[switching-jack]]", { max: 16, up: true, attributes: 'text-anchor="middle"' })}
    <g data-svg-jack style="cursor:pointer">
      <rect x="236" y="74" width="142" height="200" fill="transparent"/>
      <g class="dk-lever" data-svg-plug>
        <path d="M301 142 l6 -10 l6 10 v14 h-12z" style="fill:var(--ink)"/><rect x="299" y="158" width="16" height="30" style="fill:var(--ink-3)"/>
        <rect class="dk-box" x="290" y="188" width="34" height="48"/><path class="dk-w" data-svg-cable d="M307 236 V255"/>
      </g>
      <line class="dk-w dk-lever" data-svg-spring x1="350" y1="110" x2="270" y2="110" style="transform-origin:350px 110px"/>
      ${node(268, 110)}${node(350, 110)}
    </g>
    <path class="dk-w" data-svg-cable d="M307 310 V325 H112"/><path class="dk-w" data-svg-loose d="M307 255 V310" />
    <rect class="dk-box" x="12" y="290" width="100" height="64"/><text x="8" y="278">Módulo externo</text>
    <path data-svg-external d="M30 334 l13 -24 l13 24 l13 -24 l13 24" fill="none" stroke-width="2" style="stroke:var(--ink)"/>

    <path class="dk-w" data-svg-after="jack" d="M350 110 H410"/>
    <line class="dk-w dk-lever" data-svg-spst x1="410" y1="110" x2="456" y2="110" style="transform-origin:410px 110px"/>${node(410, 110)}${node(456, 110)}
    ${svgText(434, 142, "[[spst]]", { max: 11, attributes: 'text-anchor="middle"' })}
    <path class="dk-w" data-svg-after="spst" d="M456 110 H500"/>
    <g class="dk-lever" data-svg-kill><path class="dk-w" data-svg-after="spst" d="M498 110 H548"/><path class="dk-w" d="M523 110 V84 M510 84 H536"/></g>
    ${node(500, 110)}${node(546, 110)}
    ${svgText(523, 72, "[[kill-switch]]", { max: 8, up: true, attributes: 'text-anchor="middle"' })}
    <path class="dk-w" data-svg-after="kill" d="M546 110 H575 V${SCOPE.y}"/>
    <rect class="dk-box" x="${SCOPE.x}" y="${SCOPE.y}" width="${SCOPE.w}" height="${SCOPE.h}"/>
    <g clip-path="url(#${id}-scope)"><path data-svg-wave fill="none" stroke-width="3" style="stroke:var(--accent)"/></g>
    <text x="${SCOPE.x}" y="${SCOPE.y - 10}">Saída</text><g data-svg-out></g>
    </g>`)}
  <div class="diagram-controls">
    ${readout("O que chega à saída")}
    <div class="toggle-row">${toggle("plug")}${toggle("external")}</div>
    ${choice(id, "wave", "[[spdt]]: escolhe uma de duas ondas", { saw: SIGNALS.saw.name, square: SIGNALS.square.name })}
    <div class="dk-group"><span class="dk-name">[[spst]] e [[kill-switch]]</span>${toggle("spst")}${toggle("kill")}</div>
    <div class="toggle-row">${soundAndReset(offerSound)}</div>
    ${feedback}
  </div>
</div>`;

export const mount = createMount("switching-jack", (kit) => {
  const { element, on, $ } = kit;
  element.innerHTML = labels(template(kit)); // só texto fixo deste módulo
  const state = { ...DEFAULTS };
  let phase = 0;

  /* O sinal que sai do jack, e o que chega à saída depois do SPST e do botão. */
  const afterJack = () => (state.plugged ? (state.external ? "external" : null) : state.wave);
  const output = () => (state.closed && !state.killed ? afterJack() : null);

  const sound = kit.createSound((context, master) => {
    const oscillator = new OscillatorNode(context, { type: "sawtooth", frequency: 110 });
    const filter = new BiquadFilterNode(context, { type: "lowpass", frequency: 1200 });
    const gate = new GainNode(context, { gain: 0 });
    oscillator.connect(filter).connect(gate).connect(master);
    return {
      sources: [oscillator], nodes: [filter, gate],
      apply(signal, now) {
        if (signal) {
          oscillator.type = SIGNALS[signal].type;
          oscillator.frequency.setTargetAtTime(SIGNALS[signal].frequency, now, 0.005);
        }
        gate.gain.setTargetAtTime(signal ? 0.12 : 0, now, 0.008);
      },
    };
  });

  const loop = kit.createLoop((seconds) => {
    phase = (phase + seconds / PERIOD_SECONDS) % 1;
    kit.attr("[data-svg-wave]", { transform: `translate(${(phase * SCOPE.period).toFixed(1)} 0)` });
    return output() !== null;
  });

  function explain() {
    if (state.killed) return "O [[kill-switch]] é um [[momentary-switch]]: só atua enquanto carregas nele. Este é normalmente fechado (NC) e corta o sinal. Larga-o e o som volta.";
    if (!state.closed) return "O [[spst]] está aberto: é um [[open-circuit]]. Fica assim até o voltares a fechar, ao contrário do [[kill-switch]].";
    if (state.plugged && !state.external) return "A ficha está no jack, mas a outra ponta do [[patch-cable]] está solta. O [[normal-contact]] abriu na mesma, por isso não chega nem o sinal interno nem o externo.";
    if (state.plugged) return "A ficha empurrou a mola do [[switching-jack]] e abriu o [[normal-contact]]. O [[vco]] interno ficou desligado, e agora manda o sinal do cabo.";
    return "Sem ficha, o [[normal-contact]] está fechado: o [[vco]] interno está [[normalled]] à entrada e há som sem nenhum cabo.";
  }

  function update({ announce = true } = {}) {
    const signal = output(), jack = afterJack(), beforeButton = state.closed ? jack : null;
    const name = signal ? SIGNALS[signal].name : "Silêncio";
    const live = (selector, active) => { for (const wire of element.querySelectorAll(selector)) wire.classList.toggle("live", Boolean(active)); };

    kit.text("[data-main]", name);
    kit.formula(state.plugged ? "Ficha inserida → [[normal-contact]] aberto" : "Sem ficha → [[normal-contact]] fechado");
    kit.toggle("[data-plug]", state.plugged, state.plugged ? "Cabo no jack" : "Sem cabo no jack");
    kit.toggle("[data-external]", state.external, state.external ? "Outra ponta: ligada" : "Outra ponta: solta");
    kit.pick("wave", state.wave);
    kit.toggle("[data-spst]", state.closed, state.closed ? "[[spst]]: fechado" : "[[spst]]: aberto");
    kit.toggle("[data-kill]", state.killed, state.killed ? "[[kill-switch]]: a cortar" : "[[kill-switch]]: manter premido");

    kit.attr("[data-svg-spdt]", { y2: state.wave === "saw" ? 85 : 135 });
    live('[data-svg-from="saw"]', state.wave === "saw");
    live('[data-svg-from="square"]', state.wave === "square");
    live("[data-svg-spdt], [data-svg-normal]", true);
    live("[data-svg-spring], [data-svg-after=jack], [data-svg-spst]", jack);
    live("[data-svg-after=spst]", beforeButton);
    live("[data-svg-after=kill]", signal);
    live("[data-svg-cable], [data-svg-loose]", state.external);
    $("[data-svg-plug]").style.transform = state.plugged ? "translateY(-22px)" : "translateY(30px)";
    $("[data-svg-spring]").style.transform = state.plugged ? "rotate(12deg)" : "";
    kit.attr("[data-svg-loose]", { d: state.plugged ? "M307 233 V312" : "M307 285 V312" });
    kit.attr("[data-svg-external]", { opacity: state.external ? 1 : 0.25 });
    $("[data-svg-spst]").style.transform = state.closed ? "" : "rotate(-28deg)";
    $("[data-svg-kill]").style.transform = state.killed ? "translateY(12px)" : "";
    kit.attr("[data-svg-wave]", { d: wavePath(signal) });
    $("[data-svg-out]").innerHTML = svgText(505, 358, name, { max: 15, attributes: 'text-anchor="middle"' });

    const note = kit.note(explain());
    if (announce) kit.announce(`À saída: ${name}. ${note}`);
    sound.sync(signal);
    if (signal) loop.start();
  }

  const flip = (key) => () => { state[key] = !state[key]; update(); };
  on($("[data-plug]"), "click", flip("plugged"));
  on($("[data-svg-jack]"), "click", flip("plugged"));
  on($("[data-external]"), "click", flip("external"));
  on($("[data-spst]"), "click", flip("closed"));
  kit.onPick("wave", (wave) => { state.wave = wave; update(); });

  // Botão momentâneo: corta enquanto está premido, com o rato, o dedo ou o teclado.
  const kill = $("[data-kill]");
  const hold = (killed) => { if (state.killed !== killed) { state.killed = killed; update(); } };
  const isPressKey = (event) => event.key === " " || event.key === "Enter";
  on(kill, "pointerdown", (event) => { if (event.button === 0) hold(true); });
  for (const type of ["pointerup", "pointercancel", "blur"]) on(window, type, () => hold(false));
  on(kill, "keydown", (event) => { if (isPressKey(event)) { event.preventDefault(); hold(true); } });
  on(kill, "keyup", (event) => { if (isPressKey(event)) hold(false); });
  on(kill, "blur", () => hold(false));
  on(kill, "contextmenu", (event) => event.preventDefault()); // um toque longo não abre o menu

  on($("[data-reset]"), "click", () => { Object.assign(state, DEFAULTS); update(); }); // o som fica como estava
  update({ announce: false });
});
