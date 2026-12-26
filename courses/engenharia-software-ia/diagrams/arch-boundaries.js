/* Diagrama "arch-boundaries": acoplamento e fila de tarefas (Lição 9). */
import { defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const template = (id) => `
<style>
  .${id} .ab-box { fill: var(--paper); stroke: var(--rule); stroke-width: 2; }
  .${id} .ab-box.ok { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 2.3; }
  .${id} .ab-box.bad { fill: var(--warn-soft); stroke: var(--warn); stroke-width: 2.3; }
  .${id} .ab-t { font: 600 13.5px var(--sans); fill: var(--ink); }
  .${id} .ab-s { font: 500 11.5px var(--mono); fill: var(--ink-2); }
  .${id} .ab-bar { fill: var(--accent); }
  .${id} .ab-bar.bad { fill: var(--warn); }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 240" role="img" aria-label="Comparação entre [[coupling]] alto ou baixo e execução direta ou com [[queue]].">
    <rect data-cbox class="ab-box" x="20" y="20" width="230" height="196" rx="6"/>
    <text class="ab-t" x="135" y="48" text-anchor="middle">Impacto de 1 mudança</text>
    <text data-ctext class="ab-s" x="135" y="76" text-anchor="middle"></text>
    <rect x="44" y="106" width="182" height="22" rx="4" style="fill:var(--surface-2)"/>
    <rect data-cbar class="ab-bar" x="44" y="106" width="32" height="22" rx="4"/>
    <text data-cnum class="ab-s" x="135" y="160" text-anchor="middle"></text>
    <text data-csub class="ab-s" x="135" y="186" text-anchor="middle"></text>

    <rect data-qbox class="ab-box" x="270" y="20" width="230" height="196" rx="6"/>
    <text class="ab-t" x="385" y="48" text-anchor="middle">Gerar relatório PDF</text>
    <text data-qtext class="ab-s" x="385" y="76" text-anchor="middle"></text>
    <rect x="294" y="106" width="182" height="22" rx="4" style="fill:var(--surface-2)"/>
    <rect data-qbar class="ab-bar" x="294" y="106" width="20" height="22" rx="4"/>
    <text data-qnum class="ab-s" x="385" y="160" text-anchor="middle"></text>
    <text data-qsub class="ab-s" x="385" y="186" text-anchor="middle"></text>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Saúde da [[architecture]]</div><div class="r-big" data-big></div><div class="r-formula" data-formula></div></div>
    <div class="toggle-row">
      ${toggle("data-mod", "Separar interface, regras e dados")}
      ${toggle("data-q", "Usar [[queue]] para PDF lento")}
    </div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("arch-boundaries", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  const state = { mod: true, q: true };

  function update() {
    press($("[data-mod]"), state.mod);
    press($("[data-q]"), state.q);

    $("[data-cbox]").setAttribute("class", `ab-box ${state.mod ? "ok" : "bad"}`);
    $("[data-ctext]").textContent = state.mod ? "Módulos separados" : "Tudo num ficheiro";
    $("[data-cbar]").setAttribute("width", state.mod ? "34" : "172");
    $("[data-cbar]").setAttribute("class", `ab-bar ${state.mod ? "" : "bad"}`);
    $("[data-cnum]").textContent = state.mod ? "1 ficheiro tocado" : "6 ficheiros partidos";
    $("[data-csub]").textContent = state.mod ? "Fácil de testar" : "Efeito dominó";

    $("[data-qbox]").setAttribute("class", `ab-box ${state.q ? "ok" : "bad"}`);
    $("[data-qtext]").textContent = state.q ? "Em segundo plano" : "Bloqueia o pedido";
    $("[data-qbar]").setAttribute("width", state.q ? "20" : "178");
    $("[data-qbar]").setAttribute("class", `ab-bar ${state.q ? "" : "bad"}`);
    $("[data-qnum]").textContent = state.q ? "Resposta em 120 ms" : "Espera 18 s (expira)";
    $("[data-qsub]").textContent = state.q ? "Utilizador livre" : "Cliques repetidos";

    const ok = state.mod && state.q;
    $("[data-big]").textContent = ok ? "Desenho limpo" : "Risco estrutural";
    $("[data-formula]").textContent = `${state.mod ? "Baixo" : "Alto"} acoplamento · ${state.q ? "120 ms" : "18 s"}`;
    const note = !state.mod
      ? "Com [[coupling]] alto, cada pedido novo à IA corre o risco de estragar ecrãs que nada tinham a ver."
      : !state.q
        ? "Trabalho de 18 segundos dentro do pedido bloqueia o utilizador e provoca falhas. Empurra-o para uma [[queue]]."
        : "Com [[architecture]] modular e [[queue]] para tarefas lentas, a app cresce sem travar nem partir.";
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", !ok);
    announce(plain(`${$("[data-big]").textContent}. ${note}`));
  }

  for (const k of ["mod", "q"]) on($(`[data-${k}]`), "click", () => { state[k] = !state[k]; update(); });
  update();
});
