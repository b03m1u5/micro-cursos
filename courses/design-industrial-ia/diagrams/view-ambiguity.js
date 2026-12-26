/* Diagrama "view-ambiguity": quantos objetos continuam possíveis com as vistas que mostras (Lição 2).
   Cada objeto é um quadriculado 3 × 3 de alturas, da fila da frente para a de trás. Os contornos são calculados, não desenhados à mão. */
import { KIT_STYLE, defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const N = 3, range = [0, 1, 2];
const TARGET = [[3, 1, 1], [3, 1, 1], [3, 1, 1]];
const OBJECTS = [
  [[1, 1, 1], [3, 1, 1], [1, 1, 1]],
  [[3, 0, 0], [3, 1, 1], [3, 0, 0]],
  TARGET,
  [[1, 1, 3], [1, 1, 3], [1, 1, 3]],
  [[1, 1, 1], [2, 1, 1], [3, 1, 1]],
  [[3, 0, 0], [3, 0, 0], [3, 1, 1]],
  [[1, 1, 1], [1, 1, 1], [3, 1, 1]],
  [[3, 3, 3], [3, 3, 3], [3, 3, 3]],
];

/* Contorno de cada lado, como três colunas de quadrados preenchidos: [coluna][linha a contar de baixo]. */
const VIEWS = {
  front: { name: "Frente", cells: (h) => range.map((x) => range.map((z) => range.some((d) => h[d][x] > z))) },
  side: { name: "Lado", cells: (h) => range.map((d) => range.map((z) => range.some((x) => h[d][x] > z))) },
  top: { name: "Cima", cells: (h) => range.map((x) => range.map((d) => h[d][x] > 0)) },
};
const KEYS = Object.keys(VIEWS);
const same = (key, a, b) => JSON.stringify(VIEWS[key].cells(a)) === JSON.stringify(VIEWS[key].cells(b));

/* Contorno de quadrados preenchidos, sem as linhas entre quadrados vizinhos. */
function silhouette(cells, x, y, size) {
  const on = (a, b) => Boolean(cells[a]?.[b]);
  const fill = [], edge = [];
  for (const a of range) for (const b of range) {
    if (!on(a, b)) continue;
    const left = x + a * size, top = y + (N - 1 - b) * size;
    fill.push(`M${left} ${top}h${size}v${size}h${-size}z`);
    if (!on(a - 1, b)) edge.push(`M${left} ${top}v${size}`);
    if (!on(a + 1, b)) edge.push(`M${left + size} ${top}v${size}`);
    if (!on(a, b + 1)) edge.push(`M${left} ${top}h${size}`);
    if (!on(a, b - 1)) edge.push(`M${left} ${top + size}h${size}`);
  }
  return `<path class="va-face" d="${fill.join("")}"/><path class="va-edge" d="${edge.join("")}"/>`;
}

/* Objeto em perspetiva isométrica, com a frente à esquerda e o lado direito à direita. Pinta de trás para a frente. */
function block(h, ox, oy, s) {
  const at = (x, d, z) => `${(ox + (x + d) * s * 0.866).toFixed(1)} ${(oy + (x - d) * s * 0.5 - z * s).toFixed(1)}`;
  const full = (x, d, z) => (h[d]?.[x] ?? 0) > z;
  const height = (x, d) => h[d]?.[x] ?? 0;
  const columns = range.flatMap((d) => range.map((x) => [x, d])).filter(([x, d]) => h[d][x]).sort((a, b) => (a[0] - a[1]) - (b[0] - b[1]));
  return columns.map(([x, d]) => {
    const top = h[d][x], lines = [];
    for (let z = 0; z < top; z++) {
      const front = full(x, d - 1, z), right = full(x + 1, d, z), left = full(x - 1, d, z);
      if (!front && !(left && !full(x - 1, d - 1, z))) lines.push(`M${at(x, d, z)}L${at(x, d, z + 1)}`);
      if (!right && (!front || full(x + 1, d - 1, z))) lines.push(`M${at(x + 1, d, z)}L${at(x + 1, d, z + 1)}`);
      if (!right && !(full(x, d + 1, z) && !full(x + 1, d + 1, z))) lines.push(`M${at(x + 1, d + 1, z)}L${at(x + 1, d + 1, z + 1)}`);
    }
    if (height(x, d - 1) !== top) lines.push(`M${at(x, d, top)}L${at(x + 1, d, top)}`);
    if (height(x + 1, d) !== top) lines.push(`M${at(x + 1, d, top)}L${at(x + 1, d + 1, top)}`);
    if (height(x, d + 1) !== top) lines.push(`M${at(x, d + 1, top)}L${at(x + 1, d + 1, top)}`);
    if (height(x - 1, d) !== top) lines.push(`M${at(x, d, top)}L${at(x, d + 1, top)}`);
    if (!height(x, d - 1)) lines.push(`M${at(x, d, 0)}L${at(x + 1, d, 0)}`);
    if (!height(x + 1, d)) lines.push(`M${at(x + 1, d, 0)}L${at(x + 1, d + 1, 0)}`);
    return `<path class="va-f1" d="M${at(x, d, 0)}L${at(x + 1, d, 0)}L${at(x + 1, d, top)}L${at(x, d, top)}Z"/>
      <path class="va-f2" d="M${at(x + 1, d, 0)}L${at(x + 1, d + 1, 0)}L${at(x + 1, d + 1, top)}L${at(x + 1, d, top)}Z"/>
      <path class="va-f3" d="M${at(x, d, top)}L${at(x + 1, d, top)}L${at(x + 1, d + 1, top)}L${at(x, d + 1, top)}Z"/>
      <path class="va-edge" d="${lines.join("")}"/>`;
  }).join("");
}

const template = (id) => `
<style>${KIT_STYLE}
  .va-face { fill: var(--surface-2); } .va-edge { fill: none; stroke: var(--ink); stroke-width: 2.2; stroke-linecap: round; }
  .va-f1, .va-f2, .va-f3 { stroke-width: 1; }
  .va-f1 { fill: var(--accent-soft); stroke: var(--accent-soft); } .va-f3 { fill: var(--paper); stroke: var(--paper); }
  .va-f2 { fill: color-mix(in srgb, var(--accent) 45%, var(--paper)); stroke: color-mix(in srgb, var(--accent) 45%, var(--paper)); }
  .va-out .va-f1, .va-out .va-f2, .va-out .va-f3 { fill: var(--surface-2); stroke: var(--surface-2); } .va-out .va-edge { stroke: var(--rule); }
  .va-frame { fill: none; stroke: var(--rule); stroke-width: 1.5; stroke-dasharray: 4 4; }
  .va-off .va-shape, .va-size { display: none; } .va-sized .va-size { display: inline; }
  .kit-svg .va-name { font-size: 16px; fill: var(--ink-2); } .kit-svg .va-off .va-name { fill: var(--ink-3); }
  .kit-svg .va-size text { font: 600 15px var(--mono); fill: var(--accent-ink); }
  @media (max-width: 640px) { .kit-svg .va-name { font-size: 19px; } .kit-svg .va-size text { font-size: 18px; } }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="kit-svg" data-svg viewBox="0 0 480 408" role="img" aria-label="Em cima, as [[view|vistas]] que mostras. Em baixo, oito objetos: os que continuam possíveis estão a cor.">
    ${KEYS.map((key, i) => {
    const x = 48 + i * 146;
    return `<g data-box="${key}"><rect class="va-frame" x="${x}" y="26" width="92" height="92"/><g class="va-shape">${silhouette(VIEWS[key].cells(TARGET), x + 4, 30, 28)}</g>
      <text class="va-name" x="${x + 46}" y="140" text-anchor="middle">${VIEWS[key].name}</text></g>`;
  }).join("")}
    <g class="va-size"><text x="94" y="19" text-anchor="middle">90 mm</text></g>
    <path d="M0 158 H480" style="stroke:var(--rule)"/>
    ${OBJECTS.map((h, i) => `<g data-object>${block(h, 16 + (i % 4) * 118, 238 + Math.floor(i / 4) * 124, 16.5)}</g>`).join("")}
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Objetos ainda possíveis</div><div class="r-big" data-count></div><div class="r-formula" data-size></div></div>
    <div class="toggle-row" role="group" aria-label="O que mostras à IA">
      ${toggle('data-view="front"', "[[view]] de frente")}${toggle('data-view="side"', "[[view]] de lado")}${toggle('data-view="top"', "[[view]] de cima")}${toggle("data-sized", "[[dimension|cotas]]")}
    </div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("view-ambiguity", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (selector) => element.querySelector(selector);
  const objects = [...element.querySelectorAll("[data-object]")];
  const state = { front: true, side: false, top: false, sized: false };

  function update() {
    const shown = KEYS.filter((key) => state[key]);
    const possible = OBJECTS.map((h) => shown.every((key) => same(key, h, TARGET)));
    const count = possible.filter(Boolean).length;
    objects.forEach((object, i) => object.classList.toggle("va-out", !possible[i]));
    for (const key of KEYS) {
      $(`[data-box="${key}"]`).classList.toggle("va-off", !state[key]);
      press($(`[data-view="${key}"]`), state[key]);
    }
    const sized = state.sized && state.front;
    press($("[data-sized]"), state.sized);
    $("[data-svg]").classList.toggle("va-sized", sized);
    $("[data-count]").textContent = `${count} de 8`;
    $("[data-size]").textContent = `tamanho: ${sized ? "90\u00a0mm de largura" : "a IA inventa"}`;
    const note = !shown.length ? "Sem nenhuma [[view]], qualquer objeto serve. É o que acontece quando só escreves “faz-me um suporte”."
      : count > 1 ? `Sobram ${count}. A IA vai escolher um deles, e não te diz que havia outros. ${shown.length === 1 ? "Junta outra [[view]]." : "Falta uma [[view]]."}`
        : sized ? "Um só objeto e um tamanho certo. Já não há nada para adivinhar."
          : state.sized ? "A forma está fechada. A [[dimension]] está na frente: liga essa [[view]] para ela aparecer."
            : "A forma está fechada, mas falta o tamanho. Sem uma [[dimension]], pode sair com 9 mm ou com 9 metros.";
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", count > 1);
    announce(plain(`${count} de 8 objetos possíveis. ${note}`));
  }
  for (const key of KEYS) on($(`[data-view="${key}"]`), "click", () => { state[key] = !state[key]; update(); });
  on($("[data-sized]"), "click", () => { state.sized = !state.sized; update(); });
  update();
});
