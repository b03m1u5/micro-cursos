/* Diagrama "series-parallel": as mesmas duas resistências em série e em paralelo (Lição 3).
   Em série a corrente é partilhada e a tensão divide-se; em paralelo é ao contrário. */
import { KIT_STYLE, battery, defineDiagram, e12Between, flowPath, flowSpeed, keepUnits, press, spokenOhms, term, toggle, wire, zigzag } from "./lib/kit.js";

const RESISTORS = e12Between(100, 10000);
const DEFAULTS = { topology: "series", volts: 9, r1: 1000, r2: 2200, open: false };
const HIGH_MA = 100;

const CURRENT = term("current", "Current"), VOLTAGE = term("voltage", "Voltage"), SERIES = term("series", "Series"), PARALLEL = term("parallel", "Parallel"), TOTAL = term("total-resistance", "Total Resistance");

const resistor = (name, x, y) => `
  <g data-body="${name}">
    <rect x="${x - 16}" y="${y - 52}" width="32" height="104" style="fill:var(--paper)"/>
    ${wire(zigzag(x, y, true))}
  </g>
  <text class="kit-s" x="${x + 26}" y="${y - 32}">${name.toUpperCase()}</text>
  <text class="kit-m" data-svg="${name}-r" x="${x + 26}" y="${y - 9}"></text>
  <text class="kit-m" data-svg="${name}-v" x="${x + 26}" y="${y + 16}"></text>
  <text class="kit-m" data-svg="${name}-i" x="${x + 26}" y="${y + 41}"></text>`;

const template = (id) => `
<style>${KIT_STYLE}
  .sp-group .toggle[aria-pressed="true"] { border-color: var(--ink); background: var(--surface-2); }
  .kit-svg .kit-m.sp-shared { fill: var(--accent); }
  .sp-table { width: 100%; border-collapse: collapse; font: 13px/1.5 var(--mono); }
  .sp-table caption { text-align: left; font: 500 14px/1.5 var(--sans); padding-bottom: 6px; }
  .sp-table th, .sp-table td { padding: 5px 6px; border-top: 1px solid var(--rule); text-align: right; font-weight: 400; color: var(--ink-3); }
  .sp-table th:first-child { text-align: left; padding-left: 0; }
  .sp-table .sp-on { color: var(--ink); font-weight: 600; background: var(--surface-2); }
</style>
<div class="diagram-grid">
  <div class="diagram-stage">
    <svg class="kit-svg" viewBox="0 0 600 380" role="img" aria-labelledby="${id}-title ${id}-desc">
      <title id="${id}-title">Duas resistências em série ou em paralelo</title>
      <desc id="${id}-desc">Uma pilha alimenta as resistências R1 e R2. Junto de cada uma aparecem o valor, a tensão e a corrente. Pontos animados mostram a corrente em cada ramo.</desc>
      <g data-topology="series">
        ${wire("M80 134 V50 H380 V340 H80 V134")}
        ${flowPath('data-flow="loop"', "M80 134 V50 H380 V340 H80 V134")}
        ${resistor("r1", 380, 122)}${resistor("r2", 380, 268)}
      </g>
      <g data-topology="parallel">
        ${wire("M80 134 V50 H450 V340 H80 V134 M270 50 V340")}
        ${flowPath('data-flow="total"', "M270 340 H80 V50 H270")}
        ${flowPath('data-flow="r1"', "M270 50 V340")}
        ${flowPath('data-flow="r2"', "M270 50 H450 V340 H270")}
        <circle cx="270" cy="50" r="6" style="fill:var(--ink)"/><circle cx="270" cy="340" r="6" style="fill:var(--ink)"/>
        ${resistor("r1", 270, 195)}${resistor("r2", 450, 195)}
      </g>
      ${battery(80, 134)}
      <text class="kit-s" x="182" y="112" text-anchor="middle">I total</text>
      <text class="kit-m" data-svg-total x="182" y="136" text-anchor="middle" style="fill:var(--accent)"></text>
      <text class="kit-s" x="182" y="272" text-anchor="middle">R total</text>
      <text class="kit-m" data-svg-req x="182" y="296" text-anchor="middle"></text>
    </svg>
  </div>
  <div class="diagram-controls">
    <div class="toggle-row sp-group" role="group" aria-label="Ligação das resistências">
      ${toggle('data-pick="series"', "Em série")}
      ${toggle('data-pick="parallel"', "Em paralelo")}
    </div>
    <div class="readout">
      <div class="r-label">Current total (I)</div>
      <div class="r-big" data-i></div>
      <div class="r-formula" data-formula></div>
    </div>
    <div class="control">
      <label for="${id}-v">Voltage da pilha <output for="${id}-v" data-out="volts"></output></label>
      <input id="${id}-v" type="range" min="0" max="12" step="0.5" data-v>
    </div>
    ${["r1", "r2"].map((name) => `
    <div class="control">
      <label for="${id}-${name}">${name.toUpperCase()} <output for="${id}-${name}" data-out="${name}"></output></label>
      <input id="${id}-${name}" type="range" min="0" max="${RESISTORS.length - 1}" step="1" data-${name}>
    </div>`).join("")}
    <div class="toggle-row">
      ${toggle("data-open", "Desligar R2")}
      <button type="button" class="toggle" data-reset>Repor</button>
    </div>
    <table class="sp-table">
      <caption>As mesmas peças, ligadas das duas formas</caption>
      <tr><th scope="col"></th><th scope="col" data-col="series">Série</th><th scope="col" data-col="parallel">Paralelo</th></tr>
      <tr><th scope="row">R total</th><td data-col="series" data-cell="series-r"></td><td data-col="parallel" data-cell="parallel-r"></td></tr>
      <tr><th scope="row">I total</th><td data-col="series" data-cell="series-i"></td><td data-col="parallel" data-cell="parallel-i"></td></tr>
    </table>
    <div class="diag-note" data-note></div>
    <div class="sr-only" aria-live="polite" data-live></div>
  </div>
</div>`;

/* Tensões em V, correntes em mA e resistências em Ω. req = null quando não há caminho. */
function solve({ volts: v, r1, r2, open }, topology) {
  const branch = (volts, ohms) => ({ v: volts, i: (volts / ohms) * 1000 });
  const none = { v: null, i: 0 }; // R2 fora do circuito
  if (topology === "series") {
    if (open) return { req: null, total: 0, r1: { v: 0, i: 0 }, r2: none };
    const total = v / (r1 + r2);
    return { req: r1 + r2, total: total * 1000, r1: branch(total * r1, r1), r2: branch(total * r2, r2) };
  }
  const one = branch(v, r1), two = open ? none : branch(v, r2);
  return { req: open ? r1 : (r1 * r2) / (r1 + r2), total: one.i + two.i, r1: one, r2: two };
}

export const mount = defineDiagram("series-parallel", (element, { id, on, announce, flow, volts, ohms, milliamps }) => {
  element.innerHTML = template(id); // só texto fixo deste módulo
  const $ = (selector) => element.querySelector(selector);
  const all = (selector) => [...element.querySelectorAll(selector)];
  const state = { ...DEFAULTS };
  const flows = Object.fromEntries(all("[data-flow]").map((path) => [path.dataset.flow, flow(path)]));

  function explain(result) {
    if (state.volts === 0) return `Sem ${VOLTAGE} não passa ${CURRENT} em nenhuma das ligações.`;
    if (state.topology === "series") {
      if (state.open) return `R2 saiu e a malha abriu: em ${SERIES} há um só caminho, por isso R1 também fica sem ${CURRENT}. É o que acontece com um mau contacto num cabo.`;
      if (state.r1 === state.r2) return `Em ${SERIES} a ${CURRENT} é a mesma nas duas. Com valores iguais, cada resistência fica com metade da ${VOLTAGE}.`;
      return `Em ${SERIES} a ${CURRENT} é a mesma nas duas (${milliamps(result.total)}). A ${VOLTAGE} divide-se: ${volts(result.r1.v)} + ${volts(result.r2.v)} = ${volts(state.volts)}, e a maior resistência fica com a maior parte.`;
    }
    if (state.open) return `R2 saiu, mas R1 continua ligada aos ${volts(state.volts)}: em ${PARALLEL} cada ramo é independente. Só a ${CURRENT} total diminuiu.`;
    if (result.total > HIGH_MA) return `${milliamps(result.total)} no total: cada ramo novo em ${PARALLEL} pede mais ${CURRENT} à fonte. Uma pilha de 9 V esgota-se depressa assim.`;
    return `Em ${PARALLEL} a ${VOLTAGE} é a mesma nas duas (${volts(state.volts)}). A ${CURRENT} divide-se: ${milliamps(result.r1.i)} + ${milliamps(result.r2.i)}. A ${TOTAL} é menor do que a mais pequena das duas.`;
  }

  function formula({ req }) {
    if (req === null) return "Malha aberta → I = 0 mA";
    if (state.open) return `R total = R1 = ${ohms(req)}`;
    return state.topology === "series"
      ? `R total = R1 + R2 = ${ohms(state.r1)} + ${ohms(state.r2)} = ${ohms(req)}`
      : `R total = (R1 × R2) / (R1 + R2) = ${ohms(req)}`;
  }

  function update({ silent = false } = {}) {
    const results = { series: solve(state, "series"), parallel: solve(state, "parallel") };
    const result = results[state.topology];
    const total = milliamps(result.total);
    const req = (r) => (r === null ? "aberto" : ohms(r));

    $("[data-v]").value = state.volts;
    $("[data-v]").setAttribute("aria-valuetext", volts(state.volts).replace("V", "volts"));
    $('[data-out="volts"]').textContent = volts(state.volts);
    for (const name of ["r1", "r2"]) {
      const value = ohms(state[name]);
      $(`[data-${name}]`).value = RESISTORS.indexOf(state[name]);
      $(`[data-${name}]`).setAttribute("aria-valuetext", spokenOhms(value));
      $(`[data-out="${name}"]`).textContent = value;
    }

    for (const group of all("[data-topology]")) {
      const { topology } = group.dataset;
      group.style.display = topology === state.topology ? "" : "none";
      for (const name of ["r1", "r2"]) {
        const part = results[topology][name], out = name === "r2" && state.open;
        const [r, v, i] = ["r", "v", "i"].map((kind) => group.querySelector(`[data-svg="${name}-${kind}"]`));
        r.textContent = ohms(state[name]);
        v.textContent = out ? "desligada" : volts(part.v);
        i.textContent = out ? "" : milliamps(part.i);
        (topology === "series" ? i : v).classList.toggle("sp-shared", !out); // a grandeza partilhada fica a azul
        group.querySelector(`[data-body="${name}"]`).lastElementChild.style.opacity = out ? 0.2 : 1;
      }
    }
    for (const button of all("[data-pick]")) press(button, button.dataset.pick === state.topology);
    press($("[data-open]"), state.open);
    for (const [topology, { req: r, total: i }] of Object.entries(results)) {
      $(`[data-cell="${topology}-r"]`).textContent = req(r);
      $(`[data-cell="${topology}-i"]`).textContent = milliamps(i);
    }
    for (const cell of all("[data-col]")) cell.classList.toggle("sp-on", cell.dataset.col === state.topology);

    $("[data-svg-v]").textContent = volts(state.volts);
    $("[data-svg-total]").textContent = total;
    $("[data-svg-req]").textContent = req(result.req);
    $("[data-i]").textContent = total;
    $("[data-formula]").textContent = keepUnits(formula(result));
    $("[data-note]").innerHTML = keepUnits(explain(result)); // texto fixo deste módulo e números formatados
    $("[data-note]").classList.toggle("warn", result.total > HIGH_MA);

    flows.loop.speed = flowSpeed(results.series.total);
    flows.total.speed = flowSpeed(results.parallel.total);
    flows.r1.speed = flowSpeed(results.parallel.r1.i);
    flows.r2.speed = flowSpeed(results.parallel.r2.i);
    if (!silent) announce(`${state.topology === "series" ? "Em série" : "Em paralelo"}. Current total: ${total.replace("mA", "miliamperes")}. ${$("[data-note]").textContent}`);
  }

  const set = (changes) => { Object.assign(state, changes); update(); };
  on($("[data-v]"), "input", (event) => set({ volts: Number(event.target.value) }));
  on($("[data-r1]"), "input", (event) => set({ r1: RESISTORS[Number(event.target.value)] }));
  on($("[data-r2]"), "input", (event) => set({ r2: RESISTORS[Number(event.target.value)] }));
  on($("[data-open]"), "click", () => set({ open: !state.open }));
  on($("[data-reset]"), "click", () => set(DEFAULTS));
  for (const button of all("[data-pick]")) on(button, "click", () => set({ topology: button.dataset.pick }));
  update({ silent: true });
});
