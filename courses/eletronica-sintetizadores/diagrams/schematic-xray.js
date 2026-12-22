/* Diagrama "schematic-xray": o mesmo circuito como montagem física e como esquema (Lição 4).
   Escolher uma peça ou um nó destaca-o nos dois desenhos. Duas avarias: pilha invertida e LED virado. */
import { KIT_STYLE, LED_RAYS, LED_SYMBOL, defineDiagram, flowPath, flowSpeed, glowGradient, keepUnits, press, term, toggle, wire, zigzag } from "./lib/kit.js";

const SUPPLY = 9, DROP = 2, OHMS = 1000; // 9 V, LED vermelho, 1 kΩ
const DEFAULTS = { part: "gnd", batteryFlipped: false, ledFlipped: false };

const CURRENT = term("current", "Current"), VOLTAGE = term("voltage", "Voltage"), GROUND = term("ground", "Ground"), POLARITY = term("polarity", "Polarity"), ANODE = term("anode", "Anode"), CATHODE = term("cathode", "Cathode"), NODE = term("node", "Node"), LED = term("led", "LED");

/* Cada parte existe nos dois desenhos com o mesmo data-part. O halo (data-halo) é o destaque e também a zona clicável. */
const PARTS = {
  battery: { label: "Pilha", kind: "Peça" },
  resistor: { label: "Resistência", kind: "Peça" },
  led: { label: "LED", kind: "Peça" },
  vcc: { label: "Nó de +9 V", kind: "Nó" },
  mid: { label: "Nó do meio", kind: "Nó" },
  gnd: { label: "Ground", kind: "Nó" },
};
const part = (name, halo, content) => `<g class="sx-part" data-part="${name}"><path data-halo d="${halo}"/>${content}</g>`;
const ground = (x, y) => wire(`M${x - 18} ${y} H${x + 18} M${x - 11} ${y + 7} H${x + 11} M${x - 4} ${y + 14} H${x + 4}`);
const colored = (d, color) => `<path d="${d}" fill="none" stroke-width="4" stroke-linejoin="round" stroke="${color}"/>`;

const P = { // montagem física
  vcc: "M44 190 V70 H88", mid: "M166 70 H190 V186 H214", gnd: "M234 186 V252 H126 V174 H84 V190",
  loop: "M44 190 V70 H190 V186 H214 V130 H234 V252 H126 V174 H84 V190",
};
const S = { // esquema
  vcc: "M70 180 V70 H108", mid: "M212 70 H240 V155", gnd: "M240 185 V262 M70 194 V262",
};

const physical = (id) => `
  <svg class="kit-svg" viewBox="0 0 300 330" role="img" aria-labelledby="${id}-physical">
    <title id="${id}-physical">Montagem física: pilha de 9 V, fio vermelho, resistência, LED e fio preto</title>
    <defs>${glowGradient(`${id}-glow`, "#e5322d")}</defs>
    ${part("vcc", P.vcc, colored(P.vcc, "#c62828"))}
    ${part("mid", P.mid, colored(P.mid, "#8d8d8d"))}
    ${part("gnd", P.gnd, colored(P.gnd, "#161616"))}
    ${flowPath("data-flow", P.loop)}
    ${part("battery", "M24 200 H104 V312 H24 Z", `
      <rect x="37" y="190" width="14" height="10" style="fill:var(--ink)"/><rect x="77" y="190" width="14" height="10" style="fill:var(--ink)"/>
      <rect x="24" y="200" width="80" height="112" stroke-width="2.5" style="fill:var(--paper);stroke:var(--ink)"/>
      <rect x="24" y="200" width="80" height="30" stroke-width="2.5" style="fill:var(--accent-soft);stroke:var(--ink)"/>
      <text class="kit-m" data-sign="left" x="44" y="221" text-anchor="middle"></text>
      <text class="kit-m" data-sign="right" x="84" y="221" text-anchor="middle"></text>
      <text class="kit-m" x="64" y="278" text-anchor="middle">9 V</text>`)}
    ${part("resistor", "M98 58 H156 V82 H98 Z", `
      <path d="M82 70 H172" stroke-width="3" style="stroke:var(--ink-3)"/>
      <rect x="98" y="58" width="58" height="24" fill="#e8d3a9" stroke-width="2" style="stroke:var(--ink)"/>
      <path d="M109 58 V82" stroke-width="6" stroke="#6d3f1f"/><path d="M121 58 V82" stroke-width="6" stroke="#161616"/><path d="M133 58 V82" stroke-width="6" stroke="#c62828"/><path d="M147 58 V82" stroke-width="4" stroke="#b8922a"/>
      <text class="kit-s" x="127" y="44" text-anchor="middle">1 kΩ</text>`)}
    ${part("led", "M206 136 V112 A18 18 0 0 1 242 112 V136 Z", `
      <circle data-glow cx="224" cy="114" r="50" fill="url(#${id}-glow)" opacity="0"/>
      <g data-led-body>
        <path d="M214 134 V200 M234 134 V186" stroke-width="3" style="stroke:var(--ink-3)"/>
        <path d="M206 136 V112 A18 18 0 0 1 242 112 V136 Z" stroke-width="2.5" fill="#f3b3b0" style="stroke:var(--ink)"/>
        <path d="M202 136 H242" stroke-width="5" style="stroke:var(--ink)"/>
      </g>
      <text class="kit-s" data-leg="left" x="203" y="164" text-anchor="middle"></text>
      <text class="kit-s" data-leg="right" x="247" y="164" text-anchor="middle"></text>`)}
  </svg>`;

const schematic = (id) => `
  <svg class="kit-svg" viewBox="0 0 300 330" role="img" aria-labelledby="${id}-schematic">
    <title id="${id}-schematic">Esquema do mesmo circuito, com dois símbolos de Ground</title>
    ${part("vcc", S.vcc, wire(S.vcc))}
    ${part("mid", S.mid, wire(S.mid))}
    ${part("gnd", `${S.gnd} M52 270 H88 M222 270 H258`, wire(S.gnd) + ground(70, 262) + ground(240, 262))}
    ${part("battery", "M46 187 H94", `
      <rect x="46" y="178" width="48" height="18" style="fill:var(--paper)"/>
      <g data-battery-symbol>
        <path d="M46 180 H94" stroke-width="3" style="stroke:var(--ink)"/><path d="M58 194 H82" stroke-width="6" style="stroke:var(--ink)"/>
        <path d="M32 164 H44 M38 158 V170" stroke-width="2" style="stroke:var(--accent-ink)"/>
      </g>
      <text class="kit-s" x="102" y="193">9 V</text>`)}
    ${part("resistor", "M112 70 H208", `${wire(zigzag(160, 70))}<text class="kit-s" x="160" y="106" text-anchor="middle">1 kΩ</text>`)}
    ${part("led", "M223 155 H257 L240 184 Z", `
      <circle data-glow cx="240" cy="170" r="50" fill="url(#${id}-glow)" opacity="0"/>
      <g data-led-symbol transform="translate(240 170)">${LED_SYMBOL}</g>
      <g transform="translate(240 170)">${LED_RAYS}</g>
      <text class="kit-s" x="212" y="175" text-anchor="end">LED</text>`)}
    <text class="kit-m" data-node="vcc" x="70" y="54" text-anchor="middle"></text>
    <text class="kit-m" data-node="mid" x="244" y="54" text-anchor="middle"></text>
    <text class="kit-m" data-node="gnd" x="155" y="276" text-anchor="middle">0 V</text>
  </svg>`;

const picker = (kind) => Object.entries(PARTS).filter(([, p]) => p.kind === kind).map(([name, p]) => `<button type="button" class="toggle" data-pick="${name}">${p.label}</button>`).join("");

const template = (id) => `
<style>${KIT_STYLE}
  .sx-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; width: 100%; }
  .sx-pair figure { margin: 0; }
  .sx-pair figcaption { font: 500 12px/1.5 var(--mono); color: var(--accent-ink); padding: 4px 8px; }
  .sx-part { cursor: pointer; }
  .sx-part [data-halo] { fill: none; stroke: var(--accent); stroke-width: 24; stroke-linejoin: round; stroke-opacity: 0; pointer-events: all; }
  .sx-part.sx-on [data-halo] { stroke-opacity: .28; }
  .sx-group .toggle[aria-pressed="true"] { border-color: var(--accent); background: var(--accent-soft); }
  .sx-legend { font: 500 12px/1.5 var(--mono); color: var(--ink-3); width: 100%; }
  .sx-info { margin: 8px 0 0; font-size: 14px; line-height: 1.5; color: var(--ink-2); }
  @media (max-width: 640px) {
    .sx-pair { grid-template-columns: 1fr; }
    .sx-pair figure + figure { border-top: 1px solid var(--rule); }
    .sx-pair .kit-s { font-size: 14px; } .sx-pair .kit-m { font-size: 17px; }
  }
</style>
<div class="diagram-grid">
  <div class="diagram-stage">
    <div class="sx-pair">
      <figure><figcaption>Montagem física</figcaption>${physical(id)}</figure>
      <figure><figcaption>Schematic (esquema)</figcaption>${schematic(id)}</figure>
    </div>
  </div>
  <div class="diagram-controls">
    <div class="toggle-row sx-group" role="group" aria-label="Peças a destacar"><span class="sx-legend">Peças</span>${picker("Peça")}</div>
    <div class="toggle-row sx-group" role="group" aria-label="Nós a destacar"><span class="sx-legend">Nós (Nodes)</span>${picker("Nó")}</div>
    <div class="readout">
      <div class="r-label" data-label></div>
      <div class="r-big" data-reading></div>
      <div class="r-formula" data-formula></div>
      <p class="sx-info" data-info></p>
    </div>
    <div class="toggle-row" role="group" aria-label="Avarias">
      ${toggle("data-flip-battery", "Inverter a pilha")}
      ${toggle("data-flip-led", "Virar o LED")}
      <button type="button" class="toggle" data-reset>Repor</button>
    </div>
    <div class="diag-note" data-note></div>
    <div class="sr-only" aria-live="polite" data-live></div>
  </div>
</div>`;

/* Tensões medidas em relação ao Ground. O LED só conduz se a pilha e ele apontarem no mesmo sentido. */
function solve({ batteryFlipped, ledFlipped }) {
  const sign = batteryFlipped ? -1 : 1;
  const conducts = batteryFlipped === ledFlipped;
  const vcc = sign * SUPPLY;
  const mid = conducts ? sign * DROP : vcc; // sem corrente, a resistência não gasta tensão nenhuma
  return { sign, conducts, vcc, mid, gnd: 0, mA: conducts ? ((SUPPLY - DROP) / OHMS) * 1000 : 0 };
}

export const mount = defineDiagram("schematic-xray", (element, { id, on, announce, flow, volts, milliamps }) => {
  element.innerHTML = template(id); // só texto fixo deste módulo
  const $ = (selector) => element.querySelector(selector);
  const all = (selector) => [...element.querySelectorAll(selector)];
  const state = { ...DEFAULTS };
  const dots = flow($("[data-flow]"));

  function describe({ vcc, mid, conducts, mA }) {
    const across = (from, to) => volts(Math.abs(from - to));
    const current = milliamps(mA);
    return {
      battery: { value: across(vcc, 0), formula: `entre os dois polos · ${current}`, text: `No esquema, o traço comprido é o + e o traço curto é o −. É a ${POLARITY} da pilha.` },
      resistor: { value: across(vcc, mid), formula: conducts ? `aos terminais · ${across(vcc, mid)} / 1 kΩ = ${current}` : `aos terminais · sem Current, não gasta Voltage`, text: `Não tem ${POLARITY}: funciona igual nos dois sentidos. As cores castanho, preto e vermelho dizem 1 kΩ.` },
      led: { value: across(mid, 0), formula: conducts ? `aos terminais · conduz ${current}` : `aos terminais · bloqueado, ${current}`, text: `O triângulo aponta no sentido em que a ${CURRENT} passa. A perna comprida é o ${ANODE} (+). A perna curta, do lado achatado, é o ${CATHODE} (−).` },
      vcc: { value: volts(vcc), formula: "medido em relação ao Ground", text: `O fio vermelho inteiro é um só ${NODE}: tem a mesma ${VOLTAGE} de uma ponta à outra.` },
      mid: { value: volts(mid), formula: "medido em relação ao Ground", text: conducts ? `Entre a resistência e o ${LED}. Lê-se aqui a queda do ${LED}: ${across(mid, 0)}.` : `Lê-se o mesmo que no nó da pilha: não passa ${CURRENT}, por isso não há queda na resistência. É a pista de uma avaria.` },
      gnd: { value: "0 V", formula: "a referência de todas as medições", text: `Repara: no esquema há dois símbolos de ${GROUND} sem fio entre eles. Na montagem são o mesmo fio preto.` },
    }[state.part];
  }

  function explain({ conducts, mA }) {
    if (state.batteryFlipped && state.ledFlipped) return `Dois erros que se anulam: a ${CURRENT} dá a volta ao contrário e o ${LED} acende. Mas o nó de cima está agora a −9 V em relação ao ${GROUND}, o que estragaria outras peças.`;
    if (state.batteryFlipped) return `${POLARITY} invertida: o nó de cima passou a −9 V e o ${LED} bloqueia. Aqui só fica apagado. Num pedal sem proteção, os integrados podem queimar.`;
    if (state.ledFlipped) return `O ${LED} está virado: bloqueia a ${CURRENT} e fica apagado. Compara o nó do meio com o nó de +9 V: leem o mesmo.`;
    return `Tudo certo: ${milliamps(mA)} saem do +, atravessam a resistência e o ${LED} e voltam ao − pelo ${GROUND}.`;
  }

  function update({ silent = false } = {}) {
    const result = solve(state);
    const info = describe(result);
    const { label } = PARTS[state.part];

    for (const group of all("[data-part]")) group.classList.toggle("sx-on", group.dataset.part === state.part);
    for (const button of all("[data-pick]")) press(button, button.dataset.pick === state.part);
    press($("[data-flip-battery]"), state.batteryFlipped);
    press($("[data-flip-led]"), state.ledFlipped);

    $("[data-label]").textContent = label;
    $("[data-reading]").textContent = info.value;
    $("[data-formula]").textContent = keepUnits(info.formula);
    $("[data-info]").innerHTML = keepUnits(info.text); // texto fixo deste módulo e números formatados
    $("[data-note]").innerHTML = keepUnits(explain(result));
    $("[data-note]").classList.toggle("warn", state.batteryFlipped || state.ledFlipped);

    $('[data-sign="left"]').textContent = state.batteryFlipped ? "−" : "+";
    $('[data-sign="right"]').textContent = state.batteryFlipped ? "+" : "−";
    $('[data-leg="left"]').textContent = state.ledFlipped ? "K" : "A";
    $('[data-leg="right"]').textContent = state.ledFlipped ? "A" : "K";
    $("[data-led-body]").setAttribute("transform", state.ledFlipped ? "translate(448 0) scale(-1 1)" : "");
    $("[data-battery-symbol]").setAttribute("transform", state.batteryFlipped ? "rotate(180 70 187)" : "");
    $("[data-led-symbol]").setAttribute("transform", `translate(240 170)${state.ledFlipped ? " rotate(180)" : ""}`);
    $('[data-node="vcc"]').textContent = volts(result.vcc);
    $('[data-node="mid"]').textContent = volts(result.mid);
    for (const glow of all("[data-glow]")) glow.setAttribute("opacity", result.conducts ? 0.8 : 0);
    dots.speed = flowSpeed(result.sign * result.mA);
    if (!silent) announce(`${label}. ${info.value.replace("−", "menos ").replace("V", "volts")}, ${info.formula}. ${$("[data-note]").textContent}`);
  }

  const set = (changes) => { Object.assign(state, changes); update(); };
  for (const button of all("[data-pick]")) on(button, "click", () => set({ part: button.dataset.pick }));
  for (const group of all("[data-part]")) on(group, "click", () => set({ part: group.dataset.part })); // atalho para rato e toque
  on($("[data-flip-battery]"), "click", () => set({ batteryFlipped: !state.batteryFlipped }));
  on($("[data-flip-led]"), "click", () => set({ ledFlipped: !state.ledFlipped }));
  on($("[data-reset]"), "click", () => set(DEFAULTS));
  update({ silent: true });
});
