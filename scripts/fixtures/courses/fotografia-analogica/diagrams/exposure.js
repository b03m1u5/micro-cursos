/* Diagrama "exposure": abertura e velocidade numa escala de fotómetro. */
import { defineDiagram } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const F = ["2", "2,8", "4", "5,6", "8", "11", "16"];
const T = [15, 30, 60, 125, 250, 500, 1000];

const template = (id) => `
<style>.${id} text { font: 600 18px var(--mono); fill: var(--ink-2); }</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 400 140" role="img" aria-label="Escala do [[light-meter]], de −3 a +3">
    <path d="M50 80H350" style="stroke:var(--ink)" stroke-width="2"/>
    ${[-3, -2, -1, 0, 1, 2, 3].map((n) => `<path d="M${200 + n * 50} 72v16" style="stroke:var(--ink)" stroke-width="2"/><text x="${200 + n * 50}" y="118" text-anchor="middle">${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}</text>`).join("")}
    <path data-needle d="M191 36h18l-9 24z" style="fill:var(--accent)"/>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">[[exposure]]</div><div class="r-big" data-ev></div><div class="r-formula" data-formula></div></div>
    <div class="control"><label for="${id}-a"><span>[[aperture]]</span><output data-a-out></output></label><input data-a id="${id}-a" type="range" min="0" max="6" value="4"></div>
    <div class="control"><label for="${id}-t"><span>[[shutter-speed]]</span><output data-t-out></output></label><input data-t id="${id}-t" type="range" min="0" max="6" value="3"></div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("exposure", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (selector) => element.querySelector(selector);
  function update() {
    const a = Number($("[data-a]").value), t = Number($("[data-t]").value);
    const ev = 7 - a - t, size = Math.abs(ev), text = `${ev > 0 ? "+" : ev < 0 ? "−" : ""}${size} EV`;
    $("[data-a-out]").textContent = `f/${F[a]}`;
    $("[data-t-out]").textContent = `1/${T[t]} s`;
    $("[data-ev]").textContent = text;
    $("[data-formula]").textContent = `f/${F[a]} · 1/${T[t]} s`;
    $("[data-needle]").setAttribute("transform", `translate(${Math.max(-3, Math.min(3, ev)) * 50} 0)`);
    $("[data-note]").innerHTML = rich(ev === 0 ? "O ponteiro está no zero: a [[exposure]] está certa." : `${ev > 0 ? "Luz a mais" : "Luz a menos"}: ${size === 1 ? "1 [[stop]]" : `${size} [[stop|pontos]]`}.`);
    $("[data-note]").classList.toggle("warn", size >= 2);
    announce(plain(`[[exposure]]: ${text}`));
  }
  on(element, "input", update);
  update();
});
