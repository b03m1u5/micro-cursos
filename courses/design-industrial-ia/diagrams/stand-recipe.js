/* Diagrama "stand-recipe": o suporte refeito a partir de quatro medidas, até a receita partir (Lição 3). */
import { KIT_STYLE, defineDiagram } from "./lib/kit.js";
import { TIPS, dimensionLine, outline, stand } from "./lib/stand.js";
import { labels, plain, rich } from "./lib/terms.js";

const SCALE = 1.7, GROUND = 296;
const to = ([x, y]) => [34 + x * SCALE, GROUND - y * SCALE];
const FIELDS = [ // chave, nome na receita, etiqueta, mínimo, máximo, passo, valor inicial, unidade
  ["base", "base", "Base", 35, 100, 5, 80, "\u00a0mm"],
  ["angle", "ângulo", "Ângulo do encosto", 45, 80, 5, 70, "°"],
  ["thickness", "espessura", "Espessura", 2, 8, 1, 5, "\u00a0mm"],
  ["radius", "raio", "Raio do [[fillet]]", 0, 4, 0.1, 1.5, "\u00a0mm"],
];

const template = (id) => `
<style>${KIT_STYLE}
  .sr-part { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 3; stroke-linejoin: round; }
  .sr-part.sr-broken { fill: none; stroke: var(--warn); stroke-dasharray: 7 6; }
  .sr-phone { fill: var(--surface-2); stroke: var(--ink-3); stroke-width: 2; stroke-linejoin: round; }
  .sr-weight { stroke: var(--ink); stroke-width: 2; stroke-dasharray: 5 5; }
  .sr-dim { fill: none; stroke: var(--ink-3); stroke-width: 1.5; }
  .kit-svg .sr-line { font: 600 16px var(--mono); fill: var(--ink-2); } .kit-svg .sr-line.sr-hot { fill: var(--accent-ink); } .kit-svg .sr-line.sr-bad { fill: var(--warn); }
  @media (max-width: 640px) { .kit-svg .sr-line { font-size: 19px; } }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="kit-svg" viewBox="0 0 480 344" role="img" aria-label="Suporte de telemóvel desenhado de lado, com o telemóvel encostado, e a receita com as quatro medidas.">
    <path d="M10 ${GROUND + 2} H300" style="stroke:var(--ink-3)" stroke-width="2"/>
    <path class="sr-phone" data-phone/><path class="sr-part" data-part/>
    <path class="sr-weight" data-weight/><circle data-centre r="6" style="fill:var(--ink)"/>
    <path class="sr-dim" data-dim/><text class="kit-m" data-dim-text y="338" text-anchor="middle"></text>
    <text class="kit-s" x="318" y="60">receita</text>
    ${FIELDS.map(([key], i) => `<text class="sr-line" data-line="${key}" x="318" y="${92 + i * 30}"></text>`).join("")}
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Resultado</div><div class="r-big" data-result></div><div class="r-formula" data-formula></div></div>
    ${FIELDS.map(([key, , name, min, max, step, value]) => `<div class="control"><label for="${id}-${key}"><span>${name}</span><output data-out="${key}"></output></label><input data-field="${key}" id="${id}-${key}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"></div>`).join("")}
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("stand-recipe", (element, { id, on, announce, number }) => {
  element.innerHTML = labels(template(id));
  const $ = (selector) => element.querySelector(selector);
  let last = null;

  function update() {
    const value = Object.fromEntries(FIELDS.map(([key]) => [key, Number($(`[data-field="${key}"]`).value)]));
    const limit = value.thickness / 2, broken = value.radius >= limit;
    const { profile, phone, weight, stable } = stand(value);
    for (const [key, name, , , , , , unit] of FIELDS) {
      const text = number(value[key], 0, 1);
      $(`[data-out="${key}"]`).textContent = text + unit;
      const line = $(`[data-line="${key}"]`);
      line.textContent = `${name} = ${text}`;
      line.classList.toggle("sr-hot", key === last && !(broken && key === "radius"));
      line.classList.toggle("sr-bad", broken && key === "radius");
    }
    $("[data-part]").setAttribute("d", outline(profile, to, broken ? 0 : value.radius, TIPS));
    $("[data-part]").classList.toggle("sr-broken", broken);
    $("[data-phone]").setAttribute("d", outline(phone, to, 2.5, [0, 1, 2, 3]));
    const [wx, wy] = to(weight);
    $("[data-weight]").setAttribute("d", `M${wx.toFixed(1)} ${wy.toFixed(1)} V${GROUND}`);
    $("[data-weight]").style.stroke = stable ? "" : "var(--warn)";
    $("[data-centre]").setAttribute("cx", wx.toFixed(1));
    $("[data-centre]").setAttribute("cy", wy.toFixed(1));
    const [x1] = to([0, 0]), [x2] = to([value.base, 0]);
    $("[data-dim]").setAttribute("d", dimensionLine(x1, x2, GROUND + 16));
    $("[data-dim-text]").setAttribute("x", (x1 + x2) / 2);
    $("[data-dim-text]").textContent = `${number(value.base)}\u00a0mm`;

    const result = broken ? "Não constrói" : stable ? "Fica de pé" : "Cai para trás";
    $("[data-result]").textContent = result;
    $("[data-formula]").textContent = broken
      ? `raio ${number(value.radius, 1)}\u00a0mm · tem de ser menos de ${number(limit, 1)}\u00a0mm`
      : plain(`[[center-of-gravity]] a ${number(weight[0])}\u00a0mm · base até ${number(value.base)}\u00a0mm`);
    const note = broken ? "A receita parte. As curvas dos dois lados precisam de mais material do que a parede tem. Baixa o raio ou sobe a espessura."
      : !stable ? "O peso cai fora da base. Aumenta a base ou põe o encosto mais a pique."
        : value.base - weight[0] < 8 ? "Fica de pé, mas por pouco: um toque no ecrã deita-o abaixo."
          : value.thickness <= 3 ? "Constrói-se e fica de pé. Com esta espessura, conta com um encosto que abana quando lhe tocas."
            : "Mudaste números e a peça refez-se sozinha. É isso que um [[parameter]] te dá.";
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", broken || !stable);
    announce(plain(`${result}. ${note}`));
  }
  on(element, "input", (event) => { last = event.target.dataset.field; update(); });
  update();
});
