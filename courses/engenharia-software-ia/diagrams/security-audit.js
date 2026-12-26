/* Diagrama "security-audit": simulação de ataque, permissões e fatura (Lição 13). */
import { defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const THREATS = [
  { key: "key", title: "Chave no browser", def: "srv", bad: "Chave roubada em 2 min", good: "Chave guardada no servidor", noteBad: "Qualquer pessoa lê um [[secret]] colocado no [[client]]. Move a chamada para o [[server]] e roda a chave.", noteGood: "O [[secret]] fica no [[server]] e nunca chega ao browser nem ao [[git]]." },
  { key: "idor", title: "Trocar ID no URL", def: "rls", bad: "Lê faturas de outros!", good: "403 — acesso bloqueado", noteBad: "Esconder o botão não chega: sem [[authorization]] e [[rls]], mudar `/fatura/12` para `/13` expõe dados alheios.", noteGood: "A [[authorization]] no [[server]] e a [[rls]] bloqueiam automaticamente registos de outras contas." },
  { key: "loop", title: "Ciclo de 10 000 pedidos", def: "rate", bad: "Fatura de 480 € numa noite", good: "Travado nos 60 pedidos/min", noteBad: "Sem [[rate-limit]] nem teto de gastos, um erro em ciclo ou um robô esgota o orçamento em horas.", noteGood: "O [[rate-limit]] e o teto de faturação travam o excesso antes de a conta disparar." },
];

const template = (id) => `
<style>
  .${id} .sa-row { fill: var(--paper); stroke: var(--rule); stroke-width: 2; }
  .${id} .sa-row.ok { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 2.3; }
  .${id} .sa-row.bad { fill: var(--warn-soft); stroke: var(--warn); stroke-width: 2.3; }
  .${id} .sa-t { font: 600 13px var(--sans); fill: var(--ink); }
  .${id} .sa-s { font: 600 11.5px var(--mono); fill: var(--ink-2); }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 240" role="img" aria-label="Auditoria de três riscos de segurança — [[secret]], [[authorization]] e [[rate-limit]].">
    ${THREATS.map((t, i) => `
      <rect data-r="${t.key}" class="sa-row" x="20" y="${20 + i * 72}" width="480" height="58" rx="6"/>
      <text class="sa-t" x="38" y="${46 + i * 72}">${t.title}</text>
      <text data-s="${t.key}" class="sa-s" x="38" y="${66 + i * 72}"></text>
    `).join("")}
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Estado da auditoria</div><div class="r-big" data-big></div><div class="r-formula" data-formula></div></div>
    <div class="toggle-row">
      ${toggle("data-srv", "[[secret|segredos]] só no [[server]]")}
      ${toggle("data-rls", "[[authorization]] + [[rls]]")}
      ${toggle("data-rate", "[[rate-limit]] + teto mensal")}
    </div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("security-audit", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  const state = { srv: true, rls: false, rate: false };

  function update() {
    for (const k of ["srv", "rls", "rate"]) press($(`[data-${k}]`), state[k]);
    let safe = 0, firstBad = null;
    THREATS.forEach((t) => {
      const ok = state[t.def];
      if (ok) safe++; else if (!firstBad) firstBad = t;
      $(`[data-r="${t.key}"]`).setAttribute("class", `sa-row ${ok ? "ok" : "bad"}`);
      $(`[data-s="${t.key}"]`).textContent = ok ? t.good : t.bad;
    });
    $("[data-big]").textContent = `${safe} de 3 protegidos`;
    $("[data-formula]").textContent = safe === 3 ? "Pronto para utilizadores reais" : `${3 - safe} falha${3 - safe > 1 ? "s" : ""} crítica${3 - safe > 1 ? "s" : ""}`;
    const note = firstBad ? firstBad.noteBad : "As três defesas estão ligadas: [[secret|segredos]] isolados, [[authorization]] com [[rls]] e [[rate-limit]] a travar abusos.";
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", Boolean(firstBad));
    announce(plain(`${safe} de 3 protegidos. ${note}`));
  }

  for (const k of ["srv", "rls", "rate"]) on($(`[data-${k}]`), "click", () => { state[k] = !state[k]; update(); });
  update();
});
