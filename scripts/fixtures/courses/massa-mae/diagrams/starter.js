/* Diagrama "starter": horas até ao pico conforme a temperatura. */
import { defineDiagram } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const template = (id) => `
<style>.${id} text { font: 600 18px var(--mono); fill: var(--ink-2); }</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 400 120" role="img" aria-label="Barra com as horas até ao [[peak]]">
    <rect x="20" y="30" width="360" height="26" style="fill:var(--surface-2)"/><rect data-bar x="20" y="30" height="26" style="fill:var(--accent)"/>
    <text x="20" y="86">0 h</text><text x="380" y="86" text-anchor="end">12 h</text>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">[[peak]]</div><div class="r-big" data-hours></div></div>
    <div class="control"><label for="${id}-c"><span>Temperatura</span><output data-c-out></output></label><input data-c id="${id}-c" type="range" min="16" max="30" value="24"></div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("starter", (element, { id, on, announce, number }) => {
  element.innerHTML = labels(template(id));
  const $ = (selector) => element.querySelector(selector);
  function update() {
    const celsius = Number($("[data-c]").value), hours = 6 * 2 ** ((24 - celsius) / 8), text = `${number(hours, 0, 1)} h`;
    $("[data-c-out]").textContent = `${celsius} °C`;
    $("[data-hours]").textContent = text;
    $("[data-bar]").setAttribute("width", (hours * 30).toFixed(1));
    $("[data-note]").innerHTML = rich(celsius < 20 ? "Está frio: o [[starter]] demora mais a chegar ao [[peak]]." : "Com calor, o [[starter]] gasta o alimento mais depressa.");
    announce(plain(`[[peak]]: ${text}`));
  }
  on(element, "input", update);
  update();
});
