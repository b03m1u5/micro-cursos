/* Diagrama "deploy-rollback": ambientes, alertas e reversão em produção (Lição 16). */
import { defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const template = (id) => `
<style>
  .${id} .dr-box { fill: var(--paper); stroke: var(--rule); stroke-width: 2; }
  .${id} .dr-box.ok { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 2.3; }
  .${id} .dr-box.bad { fill: var(--warn-soft); stroke: var(--warn); stroke-width: 2.3; }
  .${id} .dr-t { font: 600 13.5px var(--sans); fill: var(--ink); }
  .${id} .dr-s { font: 600 11.5px var(--mono); fill: var(--ink-2); }
  .${id} .dr-l { stroke: var(--ink-2); stroke-width: 2; }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 220" role="img" aria-label="Linha de [[deploy]] em três ambientes com alerta de erros, [[feature-flag]] e [[rollback]].">
    <rect class="dr-box ok" x="20" y="54" width="132" height="84" rx="6"/>
    <text class="dr-t" x="86" y="88" text-anchor="middle">1. Local</text>
    <text class="dr-s" x="86" y="114" text-anchor="middle">v1.8 com bug</text>
    <line class="dr-l" x1="152" y1="96" x2="188" y2="96"/>

    <rect data-prevb class="dr-box" x="188" y="54" width="144" height="84" rx="6"/>
    <text class="dr-t" x="260" y="88" text-anchor="middle">2. Pré-visualização</text>
    <text data-prevs class="dr-s" x="260" y="114" text-anchor="middle"></text>
    <line class="dr-l" x1="332" y1="96" x2="368" y2="96"/>

    <rect data-prodb class="dr-box" x="368" y="54" width="132" height="84" rx="6"/>
    <text class="dr-t" x="434" y="88" text-anchor="middle">3. Produção</text>
    <text data-prods class="dr-s" x="434" y="114" text-anchor="middle"></text>

    <text data-line class="dr-s" x="260" y="180" text-anchor="middle"></text>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Impacto nos utilizadores</div><div class="r-big" data-big></div><div class="r-formula" data-formula></div></div>
    <div class="toggle-row">
      ${toggle("data-prev", "Pré-visualização por PR")}
      ${toggle("data-obs", "Alertas de erros")}
      ${toggle("data-flag", "[[feature-flag]]")}
      ${toggle("data-rb", "[[rollback]] pronto")}
    </div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("deploy-rollback", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  const state = { prev: false, obs: true, flag: false, rb: true };

  function update() {
    for (const k of ["prev", "obs", "flag", "rb"]) press($(`[data-${k}]`), state[k]);

    let big = "4 horas parado", formula = "Descoberto por um cliente", prodCls = "bad", prodTxt = "v1.8 partida", prevCls = "", prevTxt = "Saltada";
    let note = "Sem pré-visualização, alertas nem [[rollback]], só sabes que a [[deploy]] partiu quando os utilizadores reclamam.";

    if (state.prev) {
      big = "0 min fora"; formula = "Travado antes de produção"; prevCls = "ok"; prevTxt = "Bug apanhado!"; prodCls = "ok"; prodTxt = "v1.7 intacta";
      note = "A pré-visualização por [[pull-request]] detetou o problema antes de tocar nos utilizadores reais.";
    } else if (state.obs && state.flag) {
      big = "5 s afetados"; formula = "Desligado sem nova publicação"; prodCls = "ok"; prodTxt = "Novidade oculta";
      note = "Os alertas avisaram de imediato e o [[feature-flag]] desligou a novidade em segundos sem precisar de outra [[build]].";
    } else if (state.obs && state.rb) {
      big = "20 s afetados"; formula = "Voltou à v1.7"; prodCls = "ok"; prodTxt = "Voltou à v1.7";
      note = "O registo de erros disparou logo e o [[rollback]] repôs a versão estável enquanto depuras em calma.";
    } else if (state.obs) {
      big = "45 min afetados"; formula = "A corrigir à pressa"; prodCls = "bad"; prodTxt = "Erro 500 ativo";
      note = "Os alertas avisaram cedo, mas sem [[rollback]] nem [[feature-flag]] ficas a remendar sob pressão com utilizadores parados.";
    }

    $("[data-prevb]").setAttribute("class", `dr-box ${prevCls}`);
    $("[data-prevs]").textContent = prevTxt;
    $("[data-prodb]").setAttribute("class", `dr-box ${prodCls}`);
    $("[data-prods]").textContent = prodTxt;
    $("[data-line]").textContent = `${big} · ${formula}`;
    $("[data-big]").textContent = big;
    $("[data-formula]").textContent = formula;
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", prodCls === "bad");
    announce(plain(`${big}. ${note}`));
  }

  for (const k of ["prev", "obs", "flag", "rb"]) on($(`[data-${k}]`), "click", () => { state[k] = !state[k]; update(); });
  update();
});
