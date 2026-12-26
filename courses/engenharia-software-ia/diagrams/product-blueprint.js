/* Diagrama "product-blueprint": mesa de desenho da Síntese 2 (Lição 10). */
import { defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const PILLARS = [
  { key: "truth", title: "1. Fonte única", btn: "[[source-of-truth]] única", risk: "Sem [[source-of-truth]], telemóvel e computador criam dados contraditórios." },
  { key: "cache", title: "2. Limpar cópia", btn: "Invalidar [[cache]] ao gravar", risk: "A [[cache]] continua a mostrar dados velhos depois de o utilizador gravar." },
  { key: "queue", title: "3. Segundo plano", btn: "[[queue]] em tarefas lentas", risk: "Tarefas demoradas congelam o pedido e provocam cliques duplicados." },
  { key: "backup", title: "4. Restauro", btn: "[[backup]] testada", risk: "Uma [[backup]] nunca testada pode falhar no único dia em que precisas dela." },
];

const template = (id) => `
<style>
  .${id} .pb-box { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 2.2; }
  .${id} .pb-box.off { fill: var(--warn-soft); stroke: var(--warn); stroke-dasharray: 5 3; }
  .${id} .pb-t { font: 600 13.5px var(--sans); fill: var(--ink); }
  .${id} .pb-s { font: 600 11.5px var(--mono); fill: var(--ink-2); }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 225" role="img" aria-label="Quatro pilares de desenho de um produto real: [[source-of-truth]], [[cache]], [[queue]] e [[backup]].">
    ${PILLARS.map((p, i) => `
      <rect data-p="${p.key}" class="pb-box" x="${20 + (i % 2) * 246}" y="${18 + Math.floor(i / 2) * 96}" width="234" height="78" rx="6"/>
      <text class="pb-t" x="${137 + (i % 2) * 246}" y="${50 + Math.floor(i / 2) * 96}" text-anchor="middle">${p.title}</text>
      <text data-ps="${p.key}" class="pb-s" x="${137 + (i % 2) * 246}" y="${76 + Math.floor(i / 2) * 96}" text-anchor="middle"></text>
    `).join("")}
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Robustez da base</div><div class="r-big" data-big></div><div class="r-formula" data-formula></div></div>
    <div class="toggle-row">${PILLARS.map((p) => toggle(`data-t-${p.key}`, p.btn)).join("")}</div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("product-blueprint", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  const state = Object.fromEntries(PILLARS.map((p) => [p.key, true]));

  function update() {
    const off = PILLARS.filter((p) => !state[p.key]);
    PILLARS.forEach((p) => {
      $(`[data-p="${p.key}"]`).classList.toggle("off", !state[p.key]);
      $(`[data-ps="${p.key}"]`).textContent = state[p.key] ? "Definido" : "Em falta";
      press($(`[data-t-${p.key}]`), state[p.key]);
    });
    const score = 4 - off.length;
    $("[data-big]").textContent = `${score} de 4 sólidos`;
    $("[data-formula]").textContent = score === 4 ? "Pronto para construir" : `${off.length} fragilidade${off.length > 1 ? "s" : ""}`;
    const note = score === 4
      ? "Base sólida: tens [[source-of-truth]], [[cache]] coerente, [[queue]] para lentidão e [[backup]] testada."
      : off[0].risk;
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", score < 4);
    announce(plain(`${score} de 4 pilares definidos. ${note}`));
  }

  PILLARS.forEach((p) => on($(`[data-t-${p.key}]`), "click", () => { state[p.key] = !state[p.key]; update(); }));
  update();
});
