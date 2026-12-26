/* Diagrama "phase1-flow": simulador dos 5 portões da Fase 1 (Lição 5). */
import { defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const GATES = [
  { key: "branch", title: "1. Ramo", btn: "1. [[branch]]", risk: "Mexe direto na main e perde [[reversibility]]." },
  { key: "setup", title: "2. Arranque", btn: "2. [[setup-script]]", risk: "A [[worktree]] falha ao arrancar por falta de `.env` ou pacotes." },
  { key: "commit", title: "3. Registo", btn: "3. [[commit]]", risk: "Sem [[commit]] pequeno, não consegues desfazer só uma parte." },
  { key: "diff", title: "4. Revisão", btn: "4. [[diff]]", risk: "Passam ficheiros extra ou segredos sem ninguém ver." },
  { key: "pr", title: "5. Portão", btn: "5. [[pull-request]]", risk: "A `main` recebe código sem portão final de controlo." },
];

const template = (id) => `
<style>
  .${id} .pf-box { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 2; }
  .${id} .pf-box.off { fill: var(--warn-soft); stroke: var(--warn); stroke-dasharray: 5 3; }
  .${id} .pf-t { font: 600 12.5px var(--sans); fill: var(--ink); }
  .${id} .pf-s { font: 600 11px var(--mono); fill: var(--ink-2); }
  .${id} .pf-l { stroke: var(--ink-2); stroke-width: 2; }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 210" role="img" aria-label="Cinco portões do fluxo da Fase 1 até à main.">
    ${GATES.map((g, i) => `
      <rect data-g="${g.key}" class="pf-box" x="${16 + i * 100}" y="62" width="88" height="76" rx="6"/>
      <text class="pf-t" x="${60 + i * 100}" y="94" text-anchor="middle">${g.title}</text>
      <text data-gs="${g.key}" class="pf-s" x="${60 + i * 100}" y="118" text-anchor="middle"></text>
      ${i < 4 ? `<line class="pf-l" x1="${104 + i * 100}" y1="100" x2="${116 + i * 100}" y2="100"/>` : ""}
    `).join("")}
    <text data-verdict class="pf-t" x="260" y="178" text-anchor="middle"></text>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Portões ativos</div><div class="r-big" data-count></div><div class="r-formula" data-state></div></div>
    <div class="toggle-row">${GATES.map((g) => toggle(`data-t-${g.key}`, g.btn)).join("")}</div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("phase1-flow", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  const state = Object.fromEntries(GATES.map((g) => [g.key, true]));

  function update() {
    const off = GATES.filter((g) => !state[g.key]);
    GATES.forEach((g) => {
      const onGate = state[g.key];
      $(`[data-g="${g.key}"]`).classList.toggle("off", !onGate);
      $(`[data-gs="${g.key}"]`).textContent = onGate ? "Ativo" : "Saltado";
      press($(`[data-t-${g.key}]`), onGate);
    });
    const active = 5 - off.length;
    $("[data-count]").textContent = `${active} de 5`;
    $("[data-state]").textContent = active === 5 ? "main protegida" : `${off.length} ponto${off.length > 1 ? "s" : ""} exposto${off.length > 1 ? "s" : ""}`;
    $("[data-verdict]").textContent = active === 5 ? "Fluxo completo: reversível e limpo" : `Atenção: saltaste ${off.map((g) => g.title).join(", ")}`;
    const note = active === 5
      ? "Todos os portões ativos: cada alteração no [[repository]] chega à `main` isolada, revista na [[diff]] e reversível."
      : `Primeiro risco aberto — ${off[0].risk}`;
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", active < 5);
    announce(plain(`${active} de 5 portões ativos. ${note}`));
  }

  GATES.forEach((g) => on($(`[data-t-${g.key}]`), "click", () => { state[g.key] = !state[g.key]; update(); }));
  update();
});
