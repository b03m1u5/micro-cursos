/* Diagrama "mobile-release": modo offline e tempo de correção nas lojas (Lição 18). */
import { defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const template = (id) => `
<style>
  .${id} .mr-box { fill: var(--paper); stroke: var(--rule); stroke-width: 2; }
  .${id} .mr-box.ok { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 2.3; }
  .${id} .mr-box.bad { fill: var(--warn-soft); stroke: var(--warn); stroke-width: 2.3; }
  .${id} .mr-t { font: 600 13.5px var(--sans); fill: var(--ink); }
  .${id} .mr-s { font: 500 11.5px var(--mono); fill: var(--ink-2); }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 235" role="img" aria-label="Comparação de [[offline-sync]] no telemóvel e prazo de [[store-review]] versus publicação web.">
    <rect data-obox class="mr-box" x="20" y="18" width="230" height="196" rx="6"/>
    <text class="mr-t" x="135" y="48" text-anchor="middle">1. Modo sem rede</text>
    <text data-o1 class="mr-s" x="135" y="86" text-anchor="middle"></text>
    <text data-o2 class="mr-s" x="135" y="120" text-anchor="middle"></text>
    <text data-o3 class="mr-s" x="135" y="160" text-anchor="middle"></text>

    <rect data-rbox class="mr-box" x="270" y="18" width="230" height="196" rx="6"/>
    <text class="mr-t" x="385" y="48" text-anchor="middle">2. Corrigir um erro urgente</text>
    <text data-r1 class="mr-s" x="385" y="86" text-anchor="middle"></text>
    <text data-r2 class="mr-s" x="385" y="120" text-anchor="middle"></text>
    <text data-r3 class="mr-s" x="385" y="160" text-anchor="middle"></text>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Tempo para corrigir</div><div class="r-big" data-big></div><div class="r-formula" data-formula></div></div>
    <div class="toggle-row">
      ${toggle("data-net", "Com internet")}
      ${toggle("data-sync", "[[offline-sync]] ativa")}
      ${toggle("data-store", "App na loja móvel")}
    </div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("mobile-release", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  const state = { net: false, sync: true, store: true };

  function update() {
    for (const k of ["net", "sync", "store"]) press($(`[data-${k}]`), state[k]);

    const offOk = state.net || state.sync;
    $("[data-obox]").setAttribute("class", `mr-box ${offOk ? "ok" : "bad"}`);
    $("[data-o1]").textContent = state.net ? "Ligação estável" : "No metro, sem rede";
    $("[data-o2]").textContent = state.net ? "Grava direto no servidor" : state.sync ? "Guarda em fila local" : "Erro: trabalho perdido";
    $("[data-o3]").textContent = state.net ? "Sincronizado" : state.sync ? "Sincroniza ao voltar" : "Bloqueado sem sinal";

    $("[data-rbox]").setAttribute("class", `mr-box ${state.store ? "bad" : "ok"}`);
    $("[data-r1]").textContent = state.store ? "Assinar + enviar à loja" : "Publicar no servidor";
    $("[data-r2]").textContent = state.store ? "Espera 24 a 48 h" : "Pronto em 2 min";
    $("[data-r3]").textContent = state.store ? "Versões antigas continuam vivas" : "Todos veem logo a nova";

    $("[data-big]").textContent = state.store ? "24–48 h + atualização" : "2 min na web";
    $("[data-formula]").textContent = offOk ? "Utilização contínua" : "Falha sem internet";
    const note = !offOk
      ? "Sem rede e sem [[offline-sync]], o utilizador perde o que escreveu no telemóvel. Guarda localmente antes de enviar."
      : state.store
        ? "Numa app sujeita a [[code-signing]] e [[store-review]], não existe [[rollback]] imediato: mantém o [[contract]] da [[api]] compatível com versões antigas."
        : "Na web publicas correções em minutos e todos recebem a nova versão mal recarregam a página.";
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", !offOk);
    announce(plain(`${$("[data-big]").textContent}. ${note}`));
  }

  for (const k of ["net", "sync", "store"]) on($(`[data-${k}]`), "click", () => { state[k] = !state[k]; update(); });
  update();
});
