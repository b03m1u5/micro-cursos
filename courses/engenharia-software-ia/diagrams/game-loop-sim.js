/* Diagrama "game-loop-sim": 60 Hz vs 120 Hz com/sem delta time e hitbox (Lição 19). */
import { defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const template = (id) => `
<style>
  .${id} .gl-track { fill: var(--surface-2); stroke: var(--rule); stroke-width: 1.5; }
  .${id} .gl-sprite { fill: var(--paper); stroke: var(--ink); stroke-width: 2; }
  .${id} .gl-hit { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 2; stroke-dasharray: 4 2; }
  .${id} .gl-t { font: 600 13px var(--sans); fill: var(--ink); }
  .${id} .gl-s { font: 600 11.5px var(--mono); fill: var(--ink-2); }
  .${id} .gl-mark { stroke: var(--accent); stroke-width: 2; stroke-dasharray: 4 3; }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 240" role="img" aria-label="Corrida entre 60 Hz e 120 Hz no [[game-loop]] com ou sem [[delta-time]] e [[hitbox]] visível.">
    <text class="gl-t" x="24" y="34">Monitor 60 Hz (16,7 ms por fotograma)</text>
    <rect class="gl-track" x="24" y="44" width="472" height="58" rx="6"/>
    <g data-r60>
      <rect class="gl-sprite" x="34" y="53" width="44" height="40" rx="10"/>
      <rect data-h60 class="gl-hit" x="42" y="59" width="28" height="28" rx="3"/>
    </g>

    <text class="gl-t" x="24" y="138">Monitor 120 Hz (8,3 ms por fotograma)</text>
    <rect class="gl-track" x="24" y="148" width="472" height="58" rx="6"/>
    <g data-r120>
      <rect class="gl-sprite" x="34" y="157" width="44" height="40" rx="10"/>
      <rect data-h120 class="gl-hit" x="42" y="163" width="28" height="28" rx="3"/>
    </g>

    <line data-goal class="gl-mark" x1="250" y1="40" x2="250" y2="210"/>
    <text data-dist class="gl-s" x="260" y="230" text-anchor="middle"></text>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Velocidade a 120 Hz vs 60 Hz</div><div class="r-big" data-big></div><div class="r-formula" data-formula></div></div>
    <div class="control"><label for="${id}-t"><span>Tempo de corrida</span><output data-t-out></output></label><input data-t id="${id}-t" type="range" min="2" max="10" value="6"></div>
    <div class="toggle-row">
      ${toggle("data-dt", "Usar [[delta-time]]")}
      ${toggle("data-hb", "Mostrar [[hitbox]]")}
    </div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("game-loop-sim", (element, { id, on, announce, number }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  const state = { dt: true, hb: true };

  function update() {
    const secs = Number($("[data-t]").value) / 10;
    $("[data-t-out]").textContent = `${number(secs, 1)} s`;
    press($("[data-dt]"), state.dt);
    press($("[data-hb]"), state.hb);

    const x60 = Math.round(secs * 190);
    const x120 = state.dt ? x60 : Math.min(406, x60 * 2);

    $("[data-r60]").setAttribute("transform", `translate(${x60} 0)`);
    $("[data-r120]").setAttribute("transform", `translate(${x120} 0)`);
    $("[data-goal]").setAttribute("x1", String(56 + x60));
    $("[data-goal]").setAttribute("x2", String(56 + x60));
    $("[data-h60]").style.display = state.hb ? "inline" : "none";
    $("[data-h120]").style.display = state.hb ? "inline" : "none";

    $("[data-dist]").textContent = `60 Hz: ${x60} px · 120 Hz: ${x120} px`;
    $("[data-big]").textContent = state.dt ? "1,0× igual nos dois" : "2,0× rápido de mais";
    $("[data-formula]").textContent = state.hb ? "Caixa interior justa visível" : "Só desenho visível";

    const note = !state.dt
      ? "Sem [[delta-time]], o [[game-loop]] a 120 Hz executa o dobro dos passos em 1,0 s e o jogo fica o dobro mais rápido."
      : state.hb
        ? "Com [[delta-time]], ambos percorrem exatamente a mesma distância — e a [[hitbox]] interior evita mortes injustas nas bordas da arte."
        : "Com [[delta-time]], 60 Hz e 120 Hz jogam à mesma velocidade. Liga a [[hitbox]] para ver a zona real de toque.";
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", !state.dt);
    announce(plain(`${$("[data-big]").textContent}. ${note}`));
  }

  on(element, "input", update);
  for (const k of ["dt", "hb"]) on($(`[data-${k}]`), "click", () => { state[k] = !state[k]; update(); });
  update();
});
