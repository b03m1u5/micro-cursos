/* Diagrama "git-diff-tree": árvore de commits e leitor de diff (Lição 3). */
import { defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const MODES = [
  {
    name: "Edição limpa",
    status: "1 ficheiro · seguro",
    formula: "−1 linha · +1 linha",
    rem: "− corBotao: #444",
    add: "+ corBotao: #0d6e5b",
    extra: "  testes: intactos",
    warn: false,
    note: "A [[diff]] bate certo com o pedido: 1 ficheiro alterado, zero testes apagados. Pronto para [[commit]] e fusão.",
  },
  {
    name: "Alteração suspeita",
    status: "14 ficheiros · alerta",
    formula: "−42 linhas · +.env",
    rem: "− validarPreco(valor)",
    add: "+ CHAVE_SECRETA=abc123",
    extra: "! 1 teste removido",
    warn: true,
    note: "Sinal vermelho na [[diff]]: o [[agent]] apagou uma validação e incluiu um [[secret]]. Recusa ou descarta este [[branch]].",
  },
  {
    name: "Reverter ramo",
    status: "main protegida",
    formula: "0 dano na main",
    rem: "  ramo descartado",
    add: "+ main voltou ao último ponto bom",
    extra: "  pronto a recomeçar",
    warn: false,
    note: "Como trabalhaste num [[branch]] separado, a `main` ficou intacta. Recomeças limpo em segundos.",
  },
];

const template = (id) => `
<style>
  .${id} .gd-line { fill: none; stroke: var(--ink); stroke-width: 2.5; }
  .${id} .gd-br { fill: none; stroke: var(--accent); stroke-width: 2.5; }
  .${id} .gd-dot { fill: var(--paper); stroke: var(--ink); stroke-width: 2.5; }
  .${id} .gd-dot.ac { fill: var(--accent-soft); stroke: var(--accent); }
  .${id} .gd-dot.bad { fill: var(--warn-soft); stroke: var(--warn); }
  .${id} .gd-card { fill: var(--paper); stroke: var(--rule); stroke-width: 2; }
  .${id} .gd-t { font: 600 13px var(--sans); fill: var(--ink); }
  .${id} .gd-m { font: 600 12px var(--mono); fill: var(--ink-2); }
  .${id} .gd-rem { font: 600 12px var(--mono); fill: var(--warn); }
  .${id} .gd-add { font: 600 12px var(--mono); fill: var(--accent-ink); }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 245" role="img" aria-label="Linha de [[commit|registos de versão]] na main, [[branch]] paralelo e visor de [[diff]].">
    <path class="gd-line" d="M44 52 H460"/>
    <path class="gd-br" d="M160 52 C190 52 195 104 230 104 H360"/>
    <circle class="gd-dot" cx="76" cy="52" r="9"/><circle class="gd-dot" cx="160" cy="52" r="9"/><circle class="gd-dot" cx="430" cy="52" r="9"/>
    <circle data-bdot class="gd-dot ac" cx="310" cy="104" r="10"/>
    <text class="gd-m" x="44" y="30">main</text>
    <text class="gd-m" x="230" y="90">ramo-botao</text>
    <rect class="gd-card" x="24" y="132" width="472" height="96" rx="6"/>
    <text data-rem class="gd-rem" x="40" y="160"></text>
    <text data-add class="gd-add" x="40" y="186"></text>
    <text data-extra class="gd-m" x="40" y="212"></text>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Leitura da [[diff]]</div><div class="r-big" data-status></div><div class="r-formula" data-formula></div></div>
    <div class="toggle-row">
      ${toggle("data-m0", "1. Edição limpa")}
      ${toggle("data-m1", "2. Edição suspeita")}
      ${toggle("data-m2", "3. Descartar ramo")}
    </div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("git-diff-tree", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  let mode = 0;

  function update() {
    const m = MODES[mode];
    MODES.forEach((_, i) => press($(`[data-m${i}]`), mode === i));
    $("[data-bdot]").setAttribute("class", `gd-dot ${mode === 1 ? "bad" : "ac"}`);
    $("[data-rem]").textContent = m.rem;
    $("[data-add]").textContent = m.add;
    $("[data-extra]").textContent = m.extra;
    $("[data-status]").textContent = m.status;
    $("[data-formula]").textContent = m.formula;
    $("[data-note]").innerHTML = rich(m.note);
    $("[data-note]").classList.toggle("warn", m.warn);
    announce(plain(`${m.name}: ${m.status}. ${m.note}`));
  }

  MODES.forEach((_, i) => on($(`[data-m${i}]`), "click", () => { mode = i; update(); }));
  update();
});
