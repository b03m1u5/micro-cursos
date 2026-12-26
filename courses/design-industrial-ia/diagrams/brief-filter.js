/* Diagrama "brief-filter": nove ideias de suporte e um enunciado que as vai riscando (Lição 1). */
import { KIT_STYLE, defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

/* depth: fundo em mm · parts: peças · cable: deixa passar o cabo · folds: dobra.
   Desenho numa célula de 160 × 104, com a mesa em y = 72 e o fundo à escala: 0,8 px por mm. */
const IDEAS = [
  { name: "Cunha", depth: 90, parts: 1, cable: false, folds: false, shape: "M42 60 V72 H114 L90 32 L56 72", phone: "M49 66 L82 12" },
  { name: "Chapa dobrada", depth: 100, parts: 1, cable: true, folds: false, shape: "M40 60 V72 H120 M56 72 L82 28", phone: "M48 67 L80 12" },
  { name: "Arco", depth: 80, parts: 1, cable: true, folds: false, shape: "M46 60 V72 H60 Q76 14 110 72", phone: "M53 66 L76 8" },
  { name: "Bloco", depth: 60, parts: 1, cable: false, folds: false, shape: "M56 72 V48 H68 L65 62 H75 L79 48 H104 V72 Z", phone: "M70 59 L84 6" },
  { name: "Cavalete", depth: 110, parts: 2, cable: true, folds: true, shape: "M36 62 V72 H52 L78 24 L124 72 M65 48 H101", phone: "M44 67 L74 10" },
  { name: "Disco", depth: 70, parts: 1, cable: false, folds: false, shape: "M66 19 A28 28 0 1 0 96 20 L86 40 H75 Z", phone: "M80 37 L94 0" },
  { name: "Placas cruzadas", depth: 95, parts: 2, cable: true, folds: true, shape: "M48 72 L108 36 M44 46 L118 72 M44 46 L39 54", phone: "M50 43 L82 8" },
  { name: "Braço", depth: 130, parts: 3, cable: true, folds: false, shape: "M28 72 H132 M120 72 V34 L83 40 M64 60 L73 64", phone: "M70 60 L88 6" },
  { name: "Cartão", depth: 75, parts: 2, cable: false, folds: true, shape: "M50 64 V72 H110 L78 36", phone: "M56 67 L84 10" },
];
const CELL = [160, 108];

const template = (id) => `
<style>${KIT_STYLE}
  .bf-shape { fill: none; stroke: var(--ink); stroke-width: 4; stroke-linejoin: round; stroke-linecap: round; }
  .bf-phone { fill: none; stroke: var(--accent); stroke-width: 6; stroke-linecap: round; }
  .bf-table { stroke: var(--rule); stroke-width: 2; }
  .bf-strike { stroke: var(--ink-3); stroke-width: 2.5; display: none; }
  .bf-out .bf-shape, .bf-out .bf-phone { stroke: var(--rule); }
  .bf-out .bf-strike { display: inline; }
  .kit-svg .bf-name { font-size: 15px; fill: var(--ink); }
  .kit-svg .bf-out .bf-name { fill: var(--ink-3); }
  @media (max-width: 640px) { .kit-svg .bf-name { font-size: 18px; } }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="kit-svg" viewBox="0 0 480 330" role="img" aria-label="Nove [[variant|variantes]] de um suporte de telemóvel. As que não cumprem o [[brief]] ficam riscadas.">
    ${IDEAS.map((idea, i) => `<g data-idea transform="translate(${(i % 3) * CELL[0]} ${Math.floor(i / 3) * CELL[1] + 2})">
      <path class="bf-table" d="M24 75 H136"/><path class="bf-shape" d="${idea.shape}"/><path class="bf-phone" d="${idea.phone}"/>
      <path class="bf-strike" d="M34 74 L126 8"/><text class="bf-name" x="80" y="96" text-anchor="middle">${idea.name}</text></g>`).join("")}
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">[[variant|variantes]] que passam</div><div class="r-big" data-count></div><div class="r-formula" data-names></div></div>
    <div class="control"><label for="${id}-d"><span>Fundo máximo na mesa</span><output data-d-out></output></label><input data-d id="${id}-d" type="range" min="50" max="130" step="5" value="130"></div>
    <div class="control"><label for="${id}-p"><span>Peças, no máximo</span><output data-p-out></output></label><input data-p id="${id}-p" type="range" min="1" max="3" value="3"></div>
    <div class="toggle-row">${toggle("data-cable", "Carrega enquanto segura")}${toggle("data-folds", "Dobra para levar na mochila")}</div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("brief-filter", (element, { id, on, announce, number }) => {
  element.innerHTML = labels(template(id));
  const $ = (selector) => element.querySelector(selector);
  const cells = [...element.querySelectorAll("[data-idea]")];
  const state = { cable: false, folds: false };

  function update() {
    const depth = Number($("[data-d]").value), parts = Number($("[data-p]").value);
    const passes = IDEAS.map((idea) => idea.depth <= depth && idea.parts <= parts && (!state.cable || idea.cable) && (!state.folds || idea.folds));
    const left = IDEAS.filter((_, i) => passes[i]);
    cells.forEach((cell, i) => cell.classList.toggle("bf-out", !passes[i]));
    $("[data-d-out]").textContent = `${number(depth)}\u00a0mm`;
    $("[data-p-out]").textContent = number(parts);
    press($("[data-cable]"), state.cable);
    press($("[data-folds]"), state.folds);
    $("[data-count]").textContent = `${left.length} de 9`;
    $("[data-names]").textContent = left.length === 0 ? "nenhuma" : left.length > 4 ? "ainda são muitas" : left.map((idea) => idea.name.toLowerCase()).join(" · ");
    const note = left.length === 9 ? "Passam todas. Sem [[constraint|restrições]], o [[brief]] não te ajuda a escolher."
      : left.length > 4 ? "Ainda são muitas. Que mais tem de ser verdade para este produto servir?"
        : left.length > 1 ? "Bom sítio para parar de cortar e começar a desenhar a sério."
          : left.length === 1 ? "Sobra uma. Antes de a aceitares, confirma se a última [[constraint]] é mesmo verdade."
            : "Não passa nenhuma. Relaxa uma [[constraint]] ou inventa uma [[variant]] nova: é muitas vezes aqui que aparece a melhor ideia.";
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", left.length === 0);
    announce(plain(`Passam ${left.length} de 9. ${note}`));
  }
  on(element, "input", update);
  for (const key of ["cable", "folds"]) on($(`[data-${key}]`), "click", () => { state[key] = !state[key]; update(); });
  update();
});
