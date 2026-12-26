/* Diagrama "layer-radar": radar de falhas por camada da Síntese 3 (Lição 15). */
import { defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const SYMPTOMS = [
  { btn: "Botão não grava", layer: 1, title: "Rede / Pedido", action: "Abrir separador Rede", note: "Antes de editar o botão, vê no separador Rede se o pedido [[http]] saiu e que código voltou do [[server]]." },
  { btn: "Erro 403 no ecrã", layer: 4, title: "Autorização", action: "Rever regras no servidor", note: "403 não é falha de login: verifica a [[authorization]] e as regras de [[rls]] para aquele registo." },
  { btn: "Falha só online", layer: 2, title: "Ambiente / Servidor", action: "Conferir .env em produção", note: "Quando funciona em local mas parte online, compara primeiro cada [[env-var]] e as [[migration|migrações]] no [[server]]." },
  { btn: "Fatura disparou", layer: 4, title: "Segurança / Custos", action: "Rodar chave + pôr limite", note: "Ativa logo [[rate-limit]] e teto de gastos, verifica se há ciclos infinitos e roda o [[secret]] se tiver vazado." },
];

const BANDS = ["Cliente", "Rede", "Servidor", "Base de dados", "Segurança"];

const template = (id) => `
<style>
  .${id} .lr-band { fill: var(--paper); stroke: var(--rule); stroke-width: 1.8; }
  .${id} .lr-band.hit { fill: var(--warn-soft); stroke: var(--warn); stroke-width: 2.5; }
  .${id} .lr-t { font: 600 13px var(--sans); fill: var(--ink); }
  .${id} .lr-s { font: 600 11.5px var(--mono); fill: var(--ink-2); }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 248" role="img" aria-label="Radar de cinco [[layer|camadas]] que liga cada sintoma à primeira ação de diagnóstico.">
    ${BANDS.map((b, i) => `
      <rect data-b="${i}" class="lr-band" x="20" y="${16 + i * 44}" width="480" height="36" rx="5"/>
      <text class="lr-t" x="38" y="${39 + i * 44}">${i + 1}. ${b}</text>
      <text data-bs="${i}" class="lr-s" x="482" y="${39 + i * 44}" text-anchor="end"></text>
    `).join("")}
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Onde investigar primeiro</div><div class="r-big" data-big></div><div class="r-formula" data-formula></div></div>
    <div class="toggle-row">${SYMPTOMS.map((s, i) => toggle(`data-s${i}`, s.btn)).join("")}</div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("layer-radar", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  let idx = 0;

  function update() {
    const s = SYMPTOMS[idx];
    SYMPTOMS.forEach((_, i) => press($(`[data-s${i}]`), i === idx));
    BANDS.forEach((_, i) => {
      const hit = i === s.layer;
      $(`[data-b="${i}"]`).classList.toggle("hit", hit);
      $(`[data-bs="${i}"]`).textContent = hit ? "Inspecionar aqui" : "Normal";
    });
    $("[data-big]").textContent = s.title;
    $("[data-formula]").textContent = s.action;
    $("[data-note]").innerHTML = rich(s.note);
    $("[data-note]").classList.remove("warn");
    announce(plain(`${s.btn}: investigar ${s.title}. ${s.note}`));
  }

  SYMPTOMS.forEach((_, i) => on($(`[data-s${i}]`), "click", () => { idx = i; update(); }));
  update();
});
