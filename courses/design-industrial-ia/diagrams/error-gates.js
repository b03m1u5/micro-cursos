/* Diagrama "error-gates": seis erros e os controlos que os param antes da impressora (Lição 6). */
import { KIT_STYLE, defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const GATES = [
  { key: "measure", name: "Medir", x: 196 }, { key: "cut", name: "Cortar", x: 262 },
  { key: "look", name: "Olhar", x: 328 }, { key: "test", name: "Testar", x: 394 },
];
const ERRORS = [
  { name: "Base curta", by: ["measure", "test"] },
  { name: "Escala trocada", by: ["measure", "test"] },
  { name: "Furo tapado", by: ["cut", "look", "test"] },
  { name: "Parede fina", by: ["cut", "test"] },
  { name: "Aba ao contrário", by: ["look", "test"] },
  { name: "Escorrega na mesa", by: ["test"] },
];
const Y = (i) => 58 + i * 40, END = 452;

const template = (id) => `
<style>${KIT_STYLE}
  .eg-track { stroke: var(--rule); stroke-width: 2; } .eg-run { stroke: var(--ink-3); stroke-width: 3; } .eg-pass .eg-run { stroke: var(--accent); }
  .eg-gate rect { fill: var(--surface-2); stroke: var(--rule); stroke-width: 2; stroke-dasharray: 5 5; } .eg-gate.eg-on rect { fill: var(--paper); stroke: var(--ink); stroke-dasharray: none; }
  .kit-svg .eg-gate text { font-size: 15px; fill: var(--ink-3); } .kit-svg .eg-gate.eg-on text { fill: var(--ink); font-weight: 600; }
  .kit-svg .eg-name { font-size: 15px; fill: var(--ink); }
  .eg-stop { fill: var(--paper); stroke: var(--ok); stroke-width: 3; } .eg-tick { fill: none; stroke: var(--ok); stroke-width: 3; } .eg-bad { fill: var(--accent); }
  .eg-pass .eg-caught, .eg-error:not(.eg-pass) .eg-bad { display: none; }
  @media (max-width: 640px) { .kit-svg .eg-name, .kit-svg .eg-gate text { font-size: 17.5px; } }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="kit-svg" viewBox="0 0 480 322" role="img" aria-label="Seis erros a caminho da impressora. Cada controlo ligado para os que consegue ver.">
    <rect x="428" y="32" width="48" height="252" style="fill:var(--accent-soft)"/>
    <text class="kit-s" x="476" y="22" text-anchor="end">impressora</text>
    ${ERRORS.map((_, i) => `<path class="eg-track" d="M158 ${Y(i)} H${END}"/>`).join("")}
    ${GATES.map(({ key, name, x }) => `<g class="eg-gate" data-gate="${key}"><rect x="${x - 15}" y="36" width="30" height="244"/><text x="${x}" y="306" text-anchor="middle">${name}</text></g>`).join("")}
    ${ERRORS.map(({ name }, i) => `<g class="eg-error" data-error><text class="eg-name" x="6" y="${Y(i) + 5}">${name}</text><path class="eg-run" data-run/>
      <g data-token><g class="eg-caught"><circle class="eg-stop" r="11"/><path class="eg-tick" d="M-5 0 l4 4 l7 -8"/></g><path class="eg-bad" d="M0 -12 L12 0 L0 12 L-12 0Z"/></g></g>`).join("")}
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Erros que chegam à impressora</div><div class="r-big" data-count></div><div class="r-formula" data-names></div></div>
    <div class="toggle-row" role="group" aria-label="Controlos">${toggle('data-check="measure"', "Medir: [[bounding-box]]")}${toggle('data-check="cut"', "Cortar: [[section-view]]")}${toggle('data-check="look"', "Olhar: quatro imagens")}${toggle('data-check="test"', "Testar: imprimir um bocado")}</div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("error-gates", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (selector) => element.querySelector(selector);
  const rows = [...element.querySelectorAll("[data-error]")];
  const active = { measure: false, cut: false, look: false, test: false };

  function update() {
    const passed = [];
    ERRORS.forEach((error, i) => {
      const gate = GATES.find(({ key }) => active[key] && error.by.includes(key)); // o primeiro que o vê fica com ele
      const x = gate ? gate.x : END;
      if (!gate) passed.push(error.name.toLowerCase());
      rows[i].classList.toggle("eg-pass", !gate);
      rows[i].querySelector("[data-run]").setAttribute("d", `M158 ${Y(i)} H${x}`);
      rows[i].querySelector("[data-token]").setAttribute("transform", `translate(${x} ${Y(i)})`);
    });
    for (const { key } of GATES) {
      $(`[data-gate="${key}"]`).classList.toggle("eg-on", active[key]);
      press($(`[data-check="${key}"]`), active[key]);
    }
    const screen = active.measure && active.cut && active.look;
    $("[data-count]").textContent = `${passed.length} de 6`;
    $("[data-names]").textContent = passed.length ? passed.join(" · ") : "nenhum";
    const note = !Object.values(active).some(Boolean) ? "Sem [[verification]], passam todos. E no ecrã a peça parecia perfeita."
      : active.test && !screen ? "O teste real apanha tudo, mas é o mais lento. Se um erro se vê no ecrã em segundos, não gastes plástico para o descobrir."
        : active.test ? "Nenhum passa. Repara na ordem: primeiro o que é rápido e só no fim o que gasta plástico."
          : screen ? "Fizeste tudo o que dá para fazer no ecrã. O que sobra é físico: atrito, peso, uso. Só se descobre com a peça na mão."
            : "Cada controlo vê uma parte. Junta outro e repara no que ainda passa.";
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", passed.length > 1);
    announce(plain(`${passed.length} de 6 erros chegam à impressora. ${note}`));
  }
  for (const { key } of GATES) on($(`[data-check="${key}"]`), "click", () => { active[key] = !active[key]; update(); });
  update();
});
