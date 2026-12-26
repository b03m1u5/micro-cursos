/* Diagrama "context-meter": saúde do contexto e precisão do agente (Lição 14). */
import { defineDiagram, clamp, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const template = (id) => `
<style>
  .${id} .cm-bg { fill: var(--surface-2); stroke: var(--rule); stroke-width: 1.5; }
  .${id} .cm-fill { fill: var(--accent); }
  .${id} .cm-fill.warn { fill: var(--warn); }
  .${id} .cm-t { font: 600 13.5px var(--sans); fill: var(--ink); }
  .${id} .cm-s { font: 500 11.5px var(--mono); fill: var(--ink-2); }
  .${id} .cm-card { fill: var(--paper); stroke: var(--rule); stroke-width: 2; }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 240" role="img" aria-label="Medidor de ruído no [[context]] e taxa de acerto do [[agent]].">
    <rect class="cm-card" x="20" y="18" width="480" height="92" rx="6"/>
    <text class="cm-t" x="38" y="46">Qualidade do trabalho à primeira</text>
    <rect class="cm-bg" x="38" y="62" width="444" height="24" rx="4"/>
    <rect data-qbar class="cm-fill" x="38" y="62" width="360" height="24" rx="4"/>

    <rect class="cm-card" x="20" y="128" width="480" height="92" rx="6"/>
    <text class="cm-t" x="38" y="156">Ruído acumulado na sessão</text>
    <rect class="cm-bg" x="38" y="172" width="444" height="24" rx="4"/>
    <rect data-nbar class="cm-fill" x="38" y="172" width="90" height="24" rx="4"/>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Acerto estimado</div><div class="r-big" data-big></div><div class="r-formula" data-formula></div></div>
    <div class="control"><label for="${id}-size"><span>Tamanho da tarefa</span><output data-size-out></output></label><input data-size id="${id}-size" type="range" min="1" max="5" value="2"></div>
    <div class="control"><label for="${id}-turns"><span>Mensagens na mesma sessão</span><output data-turns-out></output></label><input data-turns id="${id}-turns" type="range" min="5" max="80" step="5" value="15"></div>
    <div class="toggle-row">
      ${toggle("data-spec", "[[spec]] + fora do âmbito")}
      ${toggle("data-plan", "Rever plano antes")}
      ${toggle("data-rev", "2.º [[agent]] revisor")}
    </div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("context-meter", (element, { id, on, announce, number }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  const state = { spec: true, plan: true, rev: true };

  function update() {
    const size = Number($("[data-size]").value), turns = Number($("[data-turns]").value);
    const sizeNames = ["", "1 fatia", "Pequena", "Média", "Grande", "App inteira"];
    $("[data-size-out]").textContent = sizeNames[size];
    $("[data-turns-out]").textContent = `${number(turns)} msgs`;
    for (const k of ["spec", "plan", "rev"]) press($(`[data-${k}]`), state[k]);

    const noise = clamp(Math.round(turns * 0.9 + (size - 1) * 11 - (state.spec ? 12 : 0)), 8, 98);
    const quality = clamp(Math.round(62 - (size - 1) * 9 - turns * 0.45 + (state.spec ? 18 : 0) + (state.plan ? 10 : 0) + (state.rev ? 12 : 0)), 12, 96);

    $("[data-qbar]").setAttribute("width", String(Math.round(444 * quality / 100)));
    $("[data-qbar]").classList.toggle("warn", quality < 55);
    $("[data-nbar]").setAttribute("width", String(Math.round(444 * noise / 100)));
    $("[data-nbar]").classList.toggle("warn", noise > 60);

    $("[data-big]").textContent = `${quality}% acerto`;
    $("[data-formula]").textContent = `Ruído ${noise}% · ${sizeNames[size]}`;
    const note = quality < 55
      ? "O [[context]] está saturado ou a tarefa é grande de mais. Fecha a sessão, escreve uma [[spec]] curta e parte numa fatia pequena."
      : !state.rev
        ? "Bom nível. Juntar um segundo [[agent]] sem o [[context]] do primeiro costuma apanhar falhas subtis na [[diff]]."
        : "Zona ótima: tarefa pequena, sessão limpa, [[spec]] clara, plano revisto e segundo [[agent]] a verificar.";
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", quality < 55);
    announce(plain(`${quality}% de acerto estimado, ruído ${noise}%. ${note}`));
  }

  on(element, "input", update);
  for (const k of ["spec", "plan", "rev"]) on($(`[data-${k}]`), "click", () => { state[k] = !state[k]; update(); });
  update();
});
