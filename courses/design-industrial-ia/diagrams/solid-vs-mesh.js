/* Diagrama "solid-vs-mesh": mover um furo num ficheiro STEP e num STL (Lição 4). */
import { KIT_STYLE, defineDiagram, press } from "./lib/kit.js";
import { dimensionLine } from "./lib/stand.js";
import { labels, plain, rich } from "./lib/terms.js";

const PLATE = { width: 80, height: 50 }, R = 10, SCALE = 5, START = 40;
const X = (mm) => 40 + mm * SCALE, Y = (mm) => 24 + mm * SCALE;
const CORNERS = [[PLATE.width, PLATE.height], [0, PLATE.height], [0, 0], [PLATE.width, 0]]; // um por quadrante, a partir de 0°

/* Triângulos da face de cima: cada lado do furo liga ao canto do seu quadrante. São n + 4. */
function triangles(n) {
  const point = (i) => { const a = (i / n) * 2 * Math.PI; return [START + R * Math.cos(a), PLATE.height / 2 + R * Math.sin(a)]; };
  const list = [];
  for (let i = 0; i < n; i++) list.push([point(i), point(i + 1), CORNERS[Math.floor((i / n) * 4)]]);
  for (let q = 0; q < 4; q++) list.push([point((q * n) / 4), CORNERS[(q + 3) % 4], CORNERS[q]]);
  return list;
}
const path = (points) => `M${points.map(([x, y]) => `${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join("L")}Z`;

const template = (id) => `
<style>${KIT_STYLE}
  .sm-plate { fill: var(--accent-soft); stroke: var(--ink); stroke-width: 3; }
  .sm-hole { fill: var(--paper); stroke: var(--accent); stroke-width: 4; }
  .sm-tri { fill: var(--surface-2); stroke: var(--ink-3); stroke-width: 1.2; stroke-linejoin: round; }
  .sm-ghost { fill: none; stroke: var(--accent); stroke-width: 3; stroke-dasharray: 7 6; }
  .sm-dim { fill: none; stroke: var(--ink-3); stroke-width: 1.5; }
  .sm-stage[data-kind="solid"] .sm-mesh, .sm-stage[data-kind="mesh"] .sm-solid { display: none; }
  .sm-group .toggle[aria-pressed="true"] { border-color: var(--ink); background: var(--surface-2); }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="kit-svg sm-stage" data-stage viewBox="0 0 480 322" role="img" aria-label="Uma placa com um furo, desenhada a olhar de cima.">
    <g class="sm-solid"><rect class="sm-plate" x="${X(0)}" y="${Y(0)}" width="${PLATE.width * SCALE}" height="${PLATE.height * SCALE}"/><circle class="sm-hole" data-hole cy="${Y(PLATE.height / 2)}" r="${R * SCALE}"/>
      <path class="sm-dim" data-dim/><text class="kit-m" data-dim-text y="314" text-anchor="middle"></text></g>
    <g class="sm-mesh"><path class="sm-tri" data-tri/><circle class="sm-ghost" data-ghost cy="${Y(PLATE.height / 2)}" r="${R * SCALE}"/>
      <text class="kit-s" x="240" y="308" text-anchor="middle">a tracejado: onde querias o furo</text></g>
  </svg></div>
  <div class="diagram-controls">
    <div class="toggle-row sm-group" role="group" aria-label="Ficheiro aberto"><button type="button" class="toggle" data-kind="solid">STEP · [[solid]]</button><button type="button" class="toggle" data-kind="mesh">STL · [[mesh]]</button></div>
    <div class="readout"><div class="r-label" data-label></div><div class="r-big" data-big></div><div class="r-formula" data-formula></div></div>
    <div class="control"><label for="${id}-x"><span>Mover o furo para</span><output data-x-out></output></label><input data-x id="${id}-x" type="range" min="15" max="65" step="1" value="${START}"></div>
    <div class="control"><label for="${id}-n"><span>Lados do furo</span><output data-n-out></output></label><input data-n id="${id}-n" type="range" min="8" max="64" step="4" value="16"><div class="hint">só conta no STL</div></div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("solid-vs-mesh", (element, { id, on, announce, number }) => {
  element.innerHTML = labels(template(id));
  const $ = (selector) => element.querySelector(selector);
  const buttons = [...element.querySelectorAll("button[data-kind]")];
  let kind = "solid";

  function update() {
    const x = Number($("[data-x]").value), n = Number($("[data-n]").value), solid = kind === "solid";
    const error = R * (1 - Math.cos(Math.PI / n)), count = 4 * n + 16; // duas faces com n + 4, 8 nos lados e 2n na parede do furo
    $("[data-stage]").dataset.kind = kind;
    buttons.forEach((button) => press(button, button.dataset.kind === kind));
    $("[data-n]").disabled = solid;
    $("[data-x-out]").textContent = `${number(x)}\u00a0mm`;
    $("[data-n-out]").textContent = solid ? "—" : number(n);
    $("[data-hole]").setAttribute("cx", X(x));
    $("[data-ghost]").setAttribute("cx", X(x));
    $("[data-ghost]").style.display = x === START ? "none" : "";
    $("[data-dim]").setAttribute("d", dimensionLine(X(0), X(x), 288));
    $("[data-dim-text]").setAttribute("x", (X(0) + X(x)) / 2);
    $("[data-dim-text]").textContent = `${number(x)}\u00a0mm`;
    $("[data-tri]").setAttribute("d", triangles(n).map(path).join(""));
    $("[data-label]").textContent = "O que o ficheiro sabe";
    $("[data-big]").textContent = solid ? "1 furo" : `${number(count)} triângulos`;
    $("[data-formula]").textContent = solid ? `diâmetro 20\u00a0mm · centro a ${number(x)}\u00a0mm da borda` : `0 furos · erro na curva ${number(error, 2)}\u00a0mm`;
    const note = solid
      ? (x === START ? "O furo tem centro e diâmetro. Arrasta o cursor para o mover." : "Uma medida mudou e o resto acompanhou. Isto é [[direct-modeling]].")
      : x !== START ? "Nada se mexeu. Não há furo para agarrar: só triângulos que, por acaso, deixam um buraco no meio."
        : n >= 40 ? "Quase redondo. Para imprimir chega bem. Para mudar o diâmetro, estás na mesma."
          : "Olha para o contorno do furo: são lados a direito. Sobe o número de lados e depois tenta movê-lo.";
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", !solid && x !== START);
    announce(plain(`${$("[data-big]").textContent}. ${note}`));
  }
  on(element, "input", update);
  buttons.forEach((button) => on(button, "click", () => { kind = button.dataset.kind; update(); }));
  update();
});
