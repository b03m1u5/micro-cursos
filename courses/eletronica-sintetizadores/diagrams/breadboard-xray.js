/* Diagrama "breadboard-xray": dimmer de LED a 9 V numa breadboard, com as tiras internas à vista (Lição 5, Síntese 1).
   Inclui o mini-exercício opcional de 20 min: cada passo mostra na placa a tira de que fala. */
import { KIT_STYLE, clamp, defineDiagram, flowPath, flowSpeed, glowGradient, keepUnits, press, spokenOhms, term, toggle } from "./lib/kit.js";

const SUPPLY = 9, DROP = 2, FIXED = 470, POT = 10000;
const DEFAULTS = { knob: 50, fault: "none", xray: true, strip: 9 };

/* Geometria da placa: 18 colunas, filas a–e e f–j, e um par de barramentos. */
const COLUMNS = 18;
const X = (column) => 74 + (column - 1) * 27.5;
const ROWS = { a: 126, b: 148, c: 170, d: 192, e: 214, f: 258, g: 280, h: 302, i: 324, j: 346 };
const PLUS = 60, MINUS = 82;
const columns = Array.from({ length: COLUMNS }, (_, i) => i + 1);

/* Tiras metálicas: 0 e 1 são os barramentos, depois as colunas de cima e as de baixo. */
const STRIPS = [
  { rail: "+", y: PLUS }, { rail: "−", y: MINUS },
  ...columns.map((column) => ({ column, half: "a–e", y1: ROWS.a, y2: ROWS.e })),
  ...columns.map((column) => ({ column, half: "f–j", y1: ROWS.f, y2: ROWS.j })),
];
const upper = (column) => 1 + column; // índice da tira a–e de uma coluna

const LED = term("led", "LED"), CURRENT = term("current", "Current"), VOLTAGE = term("voltage", "Voltage"), RESISTANCE = term("resistance", "Resistance"), GROUND = term("ground", "Ground"), RAIL = term("power-rail", "Power Rail"), POTENTIOMETER = term("potentiometer", "Potentiometer"), BREADBOARD = term("breadboard", "Breadboard"), JUMPER = term("jumper-wire", "Jumper Wire"), OPEN = term("open-circuit", "Open Circuit"), MULTIMETER = term("multimeter", "Multimeter");

/* Caminho da corrente na montagem certa e com o LED em curto; nos dois casos passa por dentro das tiras. */
const START = `M40 ${PLUS} H${X(3)} V${ROWS.b} H${X(8)} V272 H${X(10)}`;
const PATHS = {
  none: `${START} V${ROWS.b} H${X(14)} V${ROWS.a} V${MINUS} H40`,
  short: `${START} V${ROWS.a} V${MINUS} H40`,
};

const hole = (x, y) => `<rect x="${x - 3}" y="${y - 3}" width="6" height="6"/>`;
const holes = columns.flatMap((c) => [PLUS, MINUS, ...Object.values(ROWS)].map((y) => hole(X(c), y))).join("");
const stripRect = (strip, i, attribute) => (strip.rail
  ? `<rect ${attribute}="${i}" x="${X(1) - 9}" y="${strip.y - 8}" width="${X(COLUMNS) - X(1) + 18}" height="16"/>`
  : `<rect ${attribute}="${i}" x="${X(strip.column) - 9}" y="${strip.y1 - 10}" width="18" height="${strip.y2 - strip.y1 + 20}"/>`);
const jumper = (attribute, x, y1, y2, color) => `<g ${attribute}><path d="M${x} ${y1} V${y2}" stroke-width="5" stroke="${color}"/><circle cx="${x}" cy="${y1}" r="4" fill="${color}"/><circle cx="${x}" cy="${y2}" r="4" fill="${color}"/></g>`;
const ledTop = (id, fault, x, y, legs) => `<g data-led="${fault}"><path d="${legs}" stroke-width="3" style="stroke:var(--ink-3)"/><circle data-glow cx="${x}" cy="${y}" r="48" fill="url(#${id}-glow)" opacity="0"/><circle cx="${x}" cy="${y}" r="13" fill="#f3b3b0" stroke-width="2.5" style="stroke:var(--ink)"/></g>`;

const EXERCISE = {
  materials: [`${BREADBOARD} de 400 ou 830 furos`, "pilha de 9 V com clip", `${LED} vermelho`, "resistência de 470 Ω (amarelo, violeta, castanho)", `${POTENTIOMETER} de 10 kΩ`, `3 ou 4 fios (${JUMPER})`, `opcional: ${MULTIMETER}`],
  steps: [
    { time: "2 min", title: "Prepara", text: `Deixa a pilha fora do clip até ao passo 5. Liga os fios do clip aos barramentos: vermelho no +, preto no −.`, strip: 0 },
    { time: "3 min", title: "Traz os 9 V para a coluna 3", text: `Um ${JUMPER} vermelho vai do barramento + ao furo a3. Todos os furos a3–e3 ficam a 9 V.`, strip: upper(3) },
    { time: "4 min", title: "Resistência e potenciómetro", text: `Põe a resistência entre b3 e b8. Encaixa o ${POTENTIOMETER} em e8, e10 e e12: só usas o pino da esquerda e o do meio. Se os pinos do teu ficarem noutras colunas, muda as peças para as mesmas colunas dos pinos.`, strip: upper(8) },
    { time: "3 min", title: "LED e regresso ao Ground", text: `Perna comprida do ${LED} em b10, perna curta em b14. Um ${JUMPER} preto liga a14 ao barramento −.`, strip: upper(14) },
    { time: "4 min", title: "Liga e mede", text: `Compara com o diagrama antes de ligares a pilha. Roda o eixo: o ${LED} deve ir de fraco a forte (se for ao contrário, o potenciómetro está só virado). Com o ${MULTIMETER} em V, ponta preta no barramento −, conta com cerca de 9 V na coluna 3 e 2 V na coluna 10.`, strip: upper(10) },
    { time: "4 min", title: "Provoca uma avaria", text: `Desliga a pilha, passa a perna da resistência de b8 para b7 e volta a ligar. O ${LED} apaga-se. Explica porquê antes de carregares em “Coluna errada” no diagrama. No fim, desliga a pilha.`, strip: upper(7) },
  ],
};

const template = (id) => `
<style>${KIT_STYLE}
  .bx-strip { fill: var(--accent); fill-opacity: .16; stroke: var(--accent); stroke-opacity: .5; }
  .bx-strip.bx-on { fill-opacity: .55; stroke-opacity: 1; stroke-width: 2; }
  .bx-hidden .bx-strip:not(.bx-on) { display: none; }
  .bx-hit { fill: transparent; cursor: pointer; }
  .kit-svg .bx-tag { font: 500 12px var(--mono); fill: var(--ink-3); }
  .bx-group .toggle[aria-pressed="true"] { border-color: var(--ink); background: var(--surface-2); }
  .bx-legend { font-size: 14px; font-weight: 500; width: 100%; }
  .bx-info { font-size: 13.5px; line-height: 1.5; color: var(--ink-2); margin: 4px 0 0; min-height: 3em; }
  .bx-ex { border-top: 1px solid var(--ink); padding: 24px 20px; }
  .bx-ex h3 { margin: 4px 0 8px; font-size: 20px; }
  .bx-ex p { margin: 0; }
  .bx-ex-body { display: grid; grid-template-columns: 1fr 1.9fr; gap: 28px; margin-top: 18px; }
  .bx-ex-body > * { min-width: 0; }
  .bx-ex h4 { font: 500 12px/1.5 var(--mono); color: var(--accent-ink); margin: 0 0 8px; }
  .bx-ex ul { margin: 0 0 16px; padding-left: 18px; font-size: 15px; line-height: 1.6; }
  .bx-ex ol { list-style: none; margin: 0; padding: 0; counter-reset: step; }
  .bx-ex ol li { counter-increment: step; display: grid; grid-template-columns: 28px 1fr; padding: 12px 0; border-top: 1px solid var(--rule); font-size: 15px; line-height: 1.55; }
  .bx-ex ol li::before { content: counter(step); font: 600 15px/1.55 var(--mono); color: var(--accent-ink); }
  .bx-ex ol b { font-weight: 600; }
  .bx-ex ol small { font: 12px var(--mono); color: var(--ink-3); margin-left: 6px; white-space: nowrap; }
  .bx-ex ol .toggle { margin-top: 8px; }
  .bx-safety { font-size: 14px; line-height: 1.5; padding: 10px 12px; background: var(--warn-soft); border-left: 2px solid var(--warn); }
  @media (max-width: 640px) {
    .bx-ex-body { grid-template-columns: 1fr; gap: 8px; }
    .kit-svg .bx-tag { font-size: 16px; }
    .bx-even { display: none; }
  }
</style>
<div class="diagram-grid">
  <div class="diagram-stage">
    <svg class="kit-svg" data-board viewBox="0 0 600 380" role="img" aria-labelledby="${id}-title ${id}-desc">
      <title id="${id}-title">Breadboard vista de cima com um dimmer de LED a 9 V</title>
      <desc id="${id}-desc">Fio vermelho do barramento positivo à coluna 3, resistência de 470 ohms da coluna 3 à 8, potenciómetro de 10 quilo-ohms nas colunas 8, 10 e 12, LED da coluna 10 à 14 e fio preto da coluna 14 ao barramento negativo. O Raio-X mostra as tiras que ligam os furos por dentro.</desc>
      <defs>${glowGradient(`${id}-glow`, "#e5322d")}</defs>
      <rect x="54" y="42" width="506" height="332" style="fill:var(--surface-2);stroke:var(--ink-3)"/>
      <rect x="54" y="228" width="506" height="16" style="fill:var(--rule)"/>
      <g>${STRIPS.map((strip, i) => stripRect(strip, i, 'class="bx-strip" data-strip')).join("")}</g>
      <g style="fill:var(--ink-3)">${holes}</g>
      ${["a", "e", "f", "j"].map((row) => `<text class="bx-tag" x="575" y="${ROWS[row] + 4}" text-anchor="middle">${row}</text>`).join("")}
      ${columns.map((c) => `<text class="bx-tag ${c % 2 ? "" : "bx-even"}" x="${X(c)}" y="109" text-anchor="middle">${c}</text>`).join("")}
      <path d="M36 ${PLUS} H${X(1)}" stroke-width="5" stroke="#c62828"/><path d="M36 ${MINUS} H${X(1)}" stroke-width="5" stroke="#161616"/>
      <rect x="2" y="44" width="36" height="54" stroke-width="2.5" style="fill:var(--paper);stroke:var(--ink)"/>
      <text class="kit-s" x="20" y="66" text-anchor="middle" style="fill:var(--ink)">9 V</text>
      <text class="kit-s" x="20" y="88" text-anchor="middle">+ −</text>
      ${jumper("data-wire-plus", X(3), PLUS, ROWS.a, "#c62828")}
      ${jumper('data-return="none"', X(14), MINUS, ROWS.a, "#161616")}
      ${jumper('data-return="short"', X(10), MINUS, ROWS.a, "#161616")}
      <g data-resistor>
        <path data-resistor-leg stroke-width="3" style="stroke:var(--ink-3)"/>
        <rect x="${X(5) - 20}" y="${ROWS.b - 9}" width="54" height="18" fill="#e8d3a9" stroke-width="2" style="stroke:var(--ink)"/>
        <path d="M${X(5) - 9} ${ROWS.b - 9} v18" stroke-width="5" stroke="#f2b400"/><path d="M${X(5) + 1} ${ROWS.b - 9} v18" stroke-width="5" stroke="#7b3fa0"/><path d="M${X(5) + 11} ${ROWS.b - 9} v18" stroke-width="5" stroke="#6d3f1f"/><path d="M${X(5) + 24} ${ROWS.b - 9} v18" stroke-width="4" stroke="#b8922a"/>
      </g>
      ${ledTop(id, "none", X(12), ROWS.b, `M${X(10)} ${ROWS.b} H${X(14)}`)}
      ${ledTop(id, "short", X(10), ROWS.c, `M${X(10)} ${ROWS.b} V${ROWS.d}`)}
      <g>
        <path d="M${X(8)} ${ROWS.e} V262 H${X(10)} M${X(10)} ${ROWS.e} V262 M${X(12)} ${ROWS.e} V262 H${X(10)}" fill="none" stroke-width="4" style="stroke:var(--ink-3)"/>
        <circle cx="${X(10)}" cy="286" r="40" stroke-width="2.5" style="fill:var(--paper);stroke:var(--ink)"/>
        <g data-knob><circle cx="${X(10)}" cy="286" r="22" style="fill:var(--ink)"/><path d="M${X(10)} 286 V268" stroke-width="4" style="stroke:var(--paper)"/></g>
      </g>
      <rect x="${X(5) - 28}" y="225" width="70" height="22" style="fill:var(--paper)"/>
      <text class="kit-s" x="${X(5) + 7}" y="241" text-anchor="middle" style="fill:var(--ink)">470 Ω</text>
      <rect x="${X(13) - 8}" y="225" width="70" height="22" style="fill:var(--paper)"/>
      <text class="kit-s" x="${X(13) + 27}" y="241" text-anchor="middle" style="fill:var(--ink)">10 kΩ</text>
      ${flowPath("data-flow", PATHS.none)}
      <g>${STRIPS.map((strip, i) => stripRect(strip, i, 'class="bx-hit" data-hit')).join("")}</g>
    </svg>
  </div>
  <div class="diagram-controls">
    <div class="readout">
      <div class="r-label">Current no LED (I)</div>
      <div class="r-big" data-i></div>
      <div class="r-formula" data-formula></div>
    </div>
    <div class="control">
      <label for="${id}-k">Dimmer (Potentiometer) <output for="${id}-k" data-k-out></output></label>
      <input id="${id}-k" type="range" min="0" max="100" step="1" data-k>
      <div class="hint">mínimo = 10 kΩ · máximo = 0 Ω</div>
    </div>
    <div class="toggle-row bx-group" role="group" aria-label="Montagem">
      <span class="bx-legend">Montagem</span>
      <button type="button" class="toggle" data-fault="none">Certa</button>
      <button type="button" class="toggle" data-fault="open">Coluna errada</button>
      <button type="button" class="toggle" data-fault="short">LED numa só coluna</button>
    </div>
    <div class="control">
      <label for="${id}-s">Tira a examinar <output for="${id}-s" data-s-out></output></label>
      <input id="${id}-s" type="range" min="0" max="${STRIPS.length - 1}" step="1" data-s>
      <p class="bx-info" data-s-info></p>
    </div>
    <div class="toggle-row">
      ${toggle("data-xray", "Raio-X")}
      <button type="button" class="toggle" data-reset>Repor</button>
    </div>
    <div class="diag-note" data-note></div>
    <div class="sr-only" aria-live="polite" data-live></div>
  </div>
</div>
<section class="bx-ex" data-exercise aria-labelledby="${id}-exercise">
  <div class="eyebrow">Mini-exercício opcional · 20 min</div>
  <h3 id="${id}-exercise">Monta o dimmer na tua breadboard</h3>
  <p>Junta as Lições 1 a 4 em cima da mesa: ${VOLTAGE}, ${RESISTANCE}, ${term("series", "Series")}, ${term("polarity", "Polarity")} e ${GROUND}. Sem material, faz os passos 5 e 6 só com o diagrama.</p>
  <div class="bx-ex-body">
    <div>
      <h4>Material</h4>
      <ul>${EXERCISE.materials.map((item) => `<li>${item}</li>`).join("")}</ul>
      <p class="bx-safety">9 V de uma pilha não dão choque, mas um ${term("short-circuit", "Short Circuit")} aquece a pilha e os fios. Se algo aquecer ou cheirar a queimado, desliga logo o clip.</p>
    </div>
    <div>
      <h4>Passos</h4>
      <ol>${EXERCISE.steps.map((step) => `<li><div><b>${step.title}</b><small>${step.time}</small><p>${step.text}</p><button type="button" class="toggle" data-show="${step.strip}">Ver no diagrama</button></div></li>`).join("")}</ol>
    </div>
  </div>
</section>`;

export const mount = defineDiagram("breadboard-xray", (element, { id, on, announce, flow, volts, ohms, milliamps }) => {
  element.innerHTML = keepUnits(template(id)); // só texto fixo deste módulo
  const $ = (selector) => element.querySelector(selector);
  const all = (selector) => [...element.querySelectorAll(selector)];
  const state = { ...DEFAULTS };
  const dots = flow($("[data-flow]"));

  /* total = corrente na pilha; led = corrente que atravessa mesmo o LED. */
  function solve() {
    const pot = POT * (1 - state.knob / 100);
    const resistance = FIXED + pot; // nunca desce abaixo de 470 Ω
    if (state.fault === "open") return { pot, resistance, total: 0, led: 0 };
    if (state.fault === "short") return { pot, resistance, total: (SUPPLY / resistance) * 1000, led: 0 };
    const mA = ((SUPPLY - DROP) / resistance) * 1000;
    return { pot, resistance, total: mA, led: mA };
  }

  /* O que está ligado a cada tira ocupada e a tensão que lá se mede. */
  function contents({ total }) {
    const { fault } = state;
    const afterFixed = volts(SUPPLY - (total * FIXED) / 1000);
    const wiring = {
      0: ["o + da pilha e o fio vermelho", volts(SUPPLY)],
      1: ["o − da pilha e o fio preto. É o Ground", volts(0)],
      [upper(3)]: ["o fio vermelho e a resistência de 470 Ω", volts(SUPPLY)],
      [upper(8)]: ["a resistência de 470 Ω e o pino da esquerda do potenciómetro", afterFixed],
      [upper(10)]: ["o pino do meio do potenciómetro e a perna comprida do LED (Anode)", volts(DROP)],
      [upper(12)]: ["só o pino da direita do potenciómetro, que aqui não se usa", null],
      [upper(14)]: ["a perna curta do LED (Cathode) e o fio preto", volts(0)],
    };
    if (fault === "open") {
      wiring[upper(7)] = ["a resistência, uma coluna ao lado do sítio certo", volts(SUPPLY)];
      wiring[upper(8)] = ["só o pino da esquerda do potenciómetro: a resistência não chega cá", volts(0)];
      wiring[upper(10)][1] = volts(0);
    }
    if (fault === "short") {
      wiring[upper(10)] = ["o potenciómetro, as duas pernas do LED e o fio preto", volts(0)];
      delete wiring[upper(14)];
    }
    return wiring;
  }

  const stripName = ({ rail, column, half }) => (rail ? `barramento ${rail}` : `coluna ${column}, ${half}`);

  function describeStrip(result) {
    const strip = STRIPS[state.strip];
    const [what, measured] = contents(result)[state.strip] ?? [];
    const reach = strip.rail ? "Todos os furos desta linha estão ligados entre si." : `Os 5 furos ${strip.half} desta coluna são o mesmo Node.`;
    if (!what) return `${reach} Nada ligado aqui.${strip.half === "f–j" ? " O rego do meio separa-a da metade de cima." : ""}`;
    return `${reach} Ligado aqui: ${what}.${measured ? ` Mede-se cerca de ${measured} em relação ao Ground.` : ""}`;
  }

  function explain({ led, total }) {
    if (state.fault === "open") return `A resistência acaba na coluna 7 e o ${POTENTIOMETER} começa na 8. Colunas vizinhas não se tocam: é um ${OPEN}, e a ${CURRENT} é 0 mA.`;
    if (state.fault === "short") return `As duas pernas do ${LED} estão na mesma tira, ou seja, no mesmo ponto. A ${CURRENT} (${milliamps(total)}) passa pela tira e ignora o ${LED}, que fica apagado.`;
    if (state.knob === 100) return `Dimmer no máximo: o ${POTENTIOMETER} vale 0 Ω. Sem a resistência fixa de 470 Ω, nada limitava a ${CURRENT}. Com ela, ficas nos ${milliamps(led)}.`;
    if (state.knob === 0) return `Dimmer no mínimo: 470 Ω + 10 kΩ em ${term("series", "Series")} deixam passar só ${milliamps(led)}. O ${LED} mal se vê.`;
    return `Segue os pontos: + da pilha, coluna 3, resistência, coluna 8, ${POTENTIOMETER}, coluna 10, ${LED}, coluna 14 e ${GROUND}. Dentro de cada coluna viajam pela tira.`;
  }

  function update({ silent = false } = {}) {
    const result = solve();
    const { pot, resistance, total, led } = result;
    const { fault } = state;
    const strip = STRIPS[state.strip];

    $("[data-k]").value = state.knob;
    $("[data-k-out]").textContent = ohms(pot);
    $("[data-k]").setAttribute("aria-valuetext", `${state.knob}%, ${spokenOhms(ohms(pot))}`);
    $("[data-s]").value = state.strip;
    $("[data-s-out]").textContent = stripName(strip);
    $("[data-s]").setAttribute("aria-valuetext", stripName(strip).replace("+", "positivo").replace("−", "negativo"));
    $("[data-s-info]").textContent = keepUnits(describeStrip(result));
    for (const button of all("[data-fault]")) press(button, button.dataset.fault === fault);
    press($("[data-xray]"), state.xray);
    $("[data-board]").classList.toggle("bx-hidden", !state.xray);
    for (const rect of all("[data-strip]")) rect.classList.toggle("bx-on", Number(rect.dataset.strip) === state.strip);

    $("[data-i]").textContent = milliamps(led);
    $("[data-formula]").textContent = keepUnits({
      none: `I = (9 V − 2 V) / (470 Ω + ${ohms(pot)}) = ${milliamps(led)}`,
      open: "Malha aberta → I = 0 mA",
      short: `LED em curto. Na pilha: 9 V / ${ohms(resistance)} = ${milliamps(total)}`,
    }[fault]);

    const end = X(fault === "open" ? 7 : 8);
    $("[data-resistor-leg]").setAttribute("d", `M${X(3)} ${ROWS.b} H${end}`);
    const layout = fault === "short" ? "short" : "none";
    for (const group of all("[data-led]")) group.style.display = group.dataset.led === layout ? "" : "none";
    for (const group of all("[data-return]")) group.style.display = group.dataset.return === layout ? "" : "none";
    for (const glow of all("[data-glow]")) glow.setAttribute("opacity", clamp(Math.sqrt(led / 15), 0, 1));
    $("[data-knob]").setAttribute("transform", `rotate(${-135 + 2.7 * state.knob} ${X(10)} 286)`);
    $("[data-flow]").setAttribute("d", PATHS[layout]);
    $("[data-flow]").style.display = fault === "open" ? "none" : "";
    dots.speed = flowSpeed(total * 2); // o dobro da escala habitual, para se ver o mínimo do dimmer

    $("[data-note]").innerHTML = keepUnits(explain(result)); // texto fixo deste módulo e números formatados
    $("[data-note]").classList.toggle("warn", fault !== "none");
    return result;
  }

  const announceCircuit = () => announce(`Current no LED: ${$("[data-i]").textContent.replace("mA", "miliamperes")}. ${$("[data-note]").textContent}`);
  const announceStrip = () => announce(`${stripName(STRIPS[state.strip])}. ${$("[data-s-info]").textContent}`);
  const set = (changes, say = announceCircuit) => { Object.assign(state, changes); update(); say(); };
  on($("[data-k]"), "input", (event) => set({ knob: Number(event.target.value) }));
  on($("[data-s]"), "input", (event) => set({ strip: Number(event.target.value) }, announceStrip));
  for (const button of all("[data-fault]")) on(button, "click", () => set({ fault: button.dataset.fault }));
  for (const rect of all("[data-hit]")) on(rect, "click", () => set({ strip: Number(rect.dataset.hit) }, announceStrip)); // atalho para rato e toque
  on($("[data-xray]"), "click", () => set({ xray: !state.xray }));
  on($("[data-reset]"), "click", () => set(DEFAULTS));
  for (const button of all("[data-show]")) {
    on(button, "click", () => {
      set({ strip: Number(button.dataset.show) }, announceStrip);
      $("[data-board]").scrollIntoView({ block: "center" });
    });
  }
  update();
});
