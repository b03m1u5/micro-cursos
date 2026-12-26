/* Diagrama "project-xray": raio-X das pastas e ficheiros de um projeto (Lição 6). */
import { defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const ITEMS = [
  { label: "src/", kind: "Código-fonte", git: "Sim", edit: "Editas aqui", warn: false, note: "É o coração do projeto. Tu e o [[agent]] alteram os ficheiros aqui e guardam cada passo no [[git]]." },
  { label: "package.json", kind: "Manifesto", git: "Sim", edit: "Scripts e lista", warn: false, note: "Lista cada [[dependency]] direta e os comandos de arranque, testes e [[build]]." },
  { label: "package-lock.json", kind: "Bloqueio exato", git: "Sim", edit: "Regenera sempre", warn: false, note: "É o [[lockfile]]: grava a versão exata de cada biblioteca. Em conflito, regenera em vez de editar à mão." },
  { label: "node_modules/", kind: "Pacotes locais", git: "Não", edit: "Reinstala-se", warn: false, note: "Milhares de ficheiros descarregados para cada [[dependency]]. Fica fora do [[git]] e volta a criar-se com um comando." },
  { label: ".env", kind: "Chaves locais", git: "Nunca", edit: "Só na máquina", warn: true, note: "Guarda cada [[secret]] e [[env-var]] da tua máquina. Tem de estar no `.gitignore` para nunca entrar no histórico." },
  { label: "dist/", kind: "Saída gerada", git: "Não", edit: "Nunca edites", warn: true, note: "Ficheiros prontos produzidos pela [[build]]. Se editares aqui à mão, a próxima [[build]] apaga tudo." },
];

const template = (id) => `
<style>
  .${id} .px-row { fill: var(--paper); stroke: var(--rule); stroke-width: 1.8; }
  .${id} .px-row.sel { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 2.3; }
  .${id} .px-row.sel.warn { fill: var(--warn-soft); stroke: var(--warn); }
  .${id} .px-m { font: 600 12.5px var(--mono); fill: var(--ink); }
  .${id} .px-s { font: 500 12px var(--sans); fill: var(--ink-2); }
  .${id} .px-h { font: 600 11px var(--mono); fill: var(--ink-3); }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 264" role="img" aria-label="Raio-X das seis zonas de um projeto: código-fonte, manifesto, [[lockfile]], pacotes, ambiente e [[build]].">
    <text class="px-h" x="34" y="24">FICHEIRO / PASTA</text>
    <text class="px-h" x="255" y="24">NO GIT?</text>
    <text class="px-h" x="355" y="24">REGRA</text>
    ${ITEMS.map((item, i) => `
      <rect data-r="${i}" class="px-row" x="20" y="${34 + i * 36}" width="480" height="30" rx="5"/>
      <text class="px-m" x="34" y="${54 + i * 36}">${item.label}</text>
      <text class="px-s" x="255" y="${54 + i * 36}">${item.git}</text>
      <text class="px-s" x="355" y="${54 + i * 36}">${item.edit}</text>
    `).join("")}
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Zona selecionada</div><div class="r-big" data-title></div><div class="r-formula" data-meta></div></div>
    <div class="toggle-row">${ITEMS.map((item, i) => toggle(`data-i-${i}`, item.label)).join("")}</div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("project-xray", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  let idx = 0;

  function update() {
    const cur = ITEMS[idx];
    ITEMS.forEach((item, i) => {
      const row = $(`[data-r="${i}"]`);
      row.setAttribute("class", `px-row ${i === idx ? (item.warn ? "sel warn" : "sel") : ""}`);
      press($(`[data-i-${i}]`), i === idx);
    });
    $("[data-title]").textContent = cur.label;
    $("[data-meta]").textContent = `${cur.kind} · Git: ${cur.git} · ${cur.edit}`;
    $("[data-note]").innerHTML = rich(cur.note);
    $("[data-note]").classList.toggle("warn", cur.warn);
    announce(plain(`${cur.label}: ${cur.kind}. ${cur.note}`));
  }

  ITEMS.forEach((_, i) => on($(`[data-i-${i}]`), "click", () => { idx = i; update(); }));
  update();
});
