/* Diagrama "worktree-yard": agentes em paralelo com worktrees, setup e PR (Lição 4). */
import { defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const template = (id) => `
<style>
  .${id} .wy-box { fill: var(--paper); stroke: var(--ink); stroke-width: 2; }
  .${id} .wy-box.ok { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 2.2; }
  .${id} .wy-box.bad { fill: var(--warn-soft); stroke: var(--warn); stroke-width: 2.2; }
  .${id} .wy-t { font: 600 13px var(--sans); fill: var(--ink); }
  .${id} .wy-s { font: 500 11px var(--mono); fill: var(--ink-2); }
  .${id} .wy-l { fill: none; stroke: var(--ink-2); stroke-width: 2; }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 250" role="img" aria-label="Estaleiro com [[agent|agentes]] ligados a um [[repository]], [[worktree|árvores de trabalho]] e portão de [[pull-request]].">
    <rect class="wy-box" x="20" y="92" width="108" height="66" rx="6"/>
    <text class="wy-t" x="74" y="120" text-anchor="middle">Repo Git</text>
    <text class="wy-s" x="74" y="140" text-anchor="middle">main limpa</text>
    ${[0, 1, 2].map((i) => `
      <g data-lane="${i}">
        <path class="wy-l" d="M130 125 H166 V${44 + i * 80} H188"/>
        <rect data-wbox="${i}" class="wy-box" x="190" y="${16 + i * 80}" width="166" height="58" rx="6"/>
        <text data-wt="${i}" class="wy-t" x="273" y="${40 + i * 80}" text-anchor="middle"></text>
        <text data-ws="${i}" class="wy-s" x="273" y="${60 + i * 80}" text-anchor="middle"></text>
        <path class="wy-l" d="M358 ${44 + i * 80} H384 V125 H402"/>
      </g>
    `).join("")}
    <rect data-pr class="wy-box" x="404" y="88" width="96" height="74" rx="6"/>
    <text class="wy-t" x="452" y="118" text-anchor="middle">Portão PR</text>
    <text data-prs class="wy-s" x="452" y="140" text-anchor="middle"></text>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Estado do estaleiro</div><div class="r-big" data-status></div><div class="r-formula" data-formula></div></div>
    <div class="control"><label for="${id}-n"><span>[[agent|agentes]] em paralelo</span><output data-n-out></output></label><input data-n id="${id}-n" type="range" min="1" max="3" value="2"></div>
    <div class="toggle-row">
      ${toggle("data-wt", "[[worktree|árvores de trabalho]] isoladas")}
      ${toggle("data-setup", "[[setup-script]] + .worktreeinclude")}
    </div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("worktree-yard", (element, { id, on, announce, number }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  const state = { wt: true, setup: true };

  function update() {
    const n = Number($("[data-n]").value);
    $("[data-n-out]").textContent = number(n);
    press($("[data-wt]"), state.wt);
    press($("[data-setup]"), state.setup);

    const collide = n > 1 && !state.wt;
    const missing = state.wt && !state.setup;

    [0, 1, 2].forEach((i) => {
      const active = i < n;
      $(`[data-lane="${i}"]`).style.opacity = active ? "1" : "0.18";
      const cls = !active ? "" : collide || missing ? "bad" : "ok";
      $(`[data-wbox="${i}"]`).setAttribute("class", `wy-box ${cls}`);
      $(`[data-wt="${i}"]`).textContent = state.wt ? `Pasta tarefa-${i + 1}` : "Mesma pasta";
      $(`[data-ws="${i}"]`).textContent = !active ? "Inativo" : collide ? "Colisão de ficheiros" : missing ? "Falta .env / pacotes" : "Pronta + lista limpa";
    });

    const ok = !collide && !missing;
    $("[data-pr]").setAttribute("class", `wy-box ${ok ? "ok" : "bad"}`);
    $("[data-prs]").textContent = ok ? `${n} PR limpo${n > 1 ? "s" : ""}` : "Bloqueado";
    $("[data-status]").textContent = ok ? "Paralelo seguro" : collide ? "Colisão local" : "Ambiente incompleto";
    $("[data-formula]").textContent = `${n} tarefa${n > 1 ? "s" : ""} · ${state.wt ? "pastas separadas" : "pasta única"}`;

    const note = collide
      ? "Vários [[agent|agentes]] na mesma pasta pisam os ficheiros uns dos outros. Liga [[worktree|árvores de trabalho]] isoladas."
      : missing
        ? "Cada [[worktree]] nasce só com o [[git]]: sem [[setup-script]] e `.worktreeinclude`, faltam `.env` e dependências."
        : "Cada [[agent]] trabalha isolado na sua [[worktree]], com ambiente pronto, e entrega uma [[diff]] limpa no [[pull-request]].";
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", !ok);
    announce(plain(`${$("[data-status]").textContent}. ${note}`));
  }

  on(element, "input", update);
  for (const k of ["wt", "setup"]) on($(`[data-${k}]`), "click", () => { state[k] = !state[k]; update(); });
  update();
});
