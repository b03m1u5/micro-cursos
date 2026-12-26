/* Diagrama "light-and-finish": um cilindro impresso, uma lâmpada, cor, material e rugosidade (Lição 8).
   Luz difusa mais brilho de Blinn-Phong, calculados à volta do cilindro e passados a um gradiente. */
import { clamp, defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const CX = 240, R = 88, TOP = 112, BOTTOM = 290, RY = 20;
const COLORS = { accent: ["Laranja", "var(--accent)"], dark: ["Grafite", "var(--ink-2)"], stone: ["Pedra", "var(--rule)"] };
const STOPS = 81, RAD = Math.PI / 180;
const exponent = (roughness) => 2 / roughness ** 4 - 2; // rugosidade → expoente de Blinn-Phong

const ridges = Array.from({ length: 17 }, (_, i) => TOP + 10 + i * 10).map((y) => `M${CX - R} ${y} A${R} ${RY} 0 0 0 ${CX + R} ${y}`).join("");
const body = `M${CX - R} ${TOP} V${BOTTOM} A${R} ${RY} 0 0 0 ${CX + R} ${BOTTOM} V${TOP} A${R} ${RY} 0 0 1 ${CX - R} ${TOP}Z`;

const template = (id) => `
<style>
  .lf-group .toggle[aria-pressed="true"] { border-color: var(--ink); background: var(--surface-2); }
  .lf-legend { font-size: 14px; font-weight: 500; width: 100%; }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg viewBox="0 0 480 330" role="img" aria-label="Um cilindro iluminado por uma lâmpada. O brilho muda com a luz e com a [[roughness]].">
    <defs><linearGradient id="${id}-body">${"<stop/>".repeat(STOPS)}</linearGradient><radialGradient id="${id}-glow"><stop offset="0" style="stop-color:var(--accent)" stop-opacity=".45"/><stop offset="1" style="stop-color:var(--accent)" stop-opacity="0"/></radialGradient></defs>
    <path d="M70 300 H410" style="stroke:var(--rule)" stroke-width="2"/><ellipse data-shadow cy="302" rx="104" ry="12" style="fill:var(--ink)" opacity=".16"/>
    <path d="${body}" fill="url(#${id}-body)"/><path data-ridges d="${ridges}" fill="none" style="stroke:var(--ink)" stroke-width="1.6"/>
    <ellipse data-top cx="${CX}" cy="${TOP}" rx="${R}" ry="${RY}"/>
    <g data-lamp><circle r="34" fill="url(#${id}-glow)"/><circle r="11" style="fill:var(--paper);stroke:var(--ink)" stroke-width="3"/><path d="M0 -17 V-24 M0 17 V24 M-17 0 H-24 M17 0 H24" style="stroke:var(--ink)" stroke-width="3" stroke-linecap="round"/></g>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Largura do brilho</div><div class="r-big" data-big></div><div class="r-formula" data-formula></div></div>
    <div class="control"><label for="${id}-l"><span>Posição da luz</span><output data-l-out></output></label><input data-l id="${id}-l" type="range" min="-75" max="75" step="5" value="-45"></div>
    <div class="control"><label for="${id}-r"><span>[[roughness]]</span><output data-r-out></output></label><input data-r id="${id}-r" type="range" min="0.1" max="0.9" step="0.05" value="0.3"></div>
    <div class="toggle-row lf-group" role="group" aria-label="Cor"><span class="lf-legend">Cor</span>${Object.entries(COLORS).map(([key, [name]]) => `<button type="button" class="toggle" data-color="${key}">${name}</button>`).join("")}</div>
    <div class="toggle-row">${toggle("data-metal", "Metal em vez de plástico")}</div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("light-and-finish", (element, { id, on, announce, number }) => {
  element.innerHTML = labels(template(id));
  const $ = (selector) => element.querySelector(selector);
  const stops = [...element.querySelectorAll(`linearGradient stop`)], swatches = [...element.querySelectorAll("button[data-color]")];
  const state = { color: "accent", metal: false };

  function update() {
    const light = Number($("[data-l]").value), roughness = Number($("[data-r]").value), p = exponent(roughness);
    const base = COLORS[state.color][1], strength = state.metal ? 0.95 : 0.2 + 0.65 * (1 - roughness);
    /* Cor num ponto cuja normal faz `angle` graus com a câmara: sombra → cor → brilho. */
    const shade = (angle) => {
      const diffuse = Math.max(0, Math.cos((angle - light) * RAD)), half = Math.max(0, Math.cos((angle - light / 2) * RAD));
      const lit = clamp(state.metal ? 0.25 + 0.45 * diffuse : 0.22 + 0.78 * diffuse, 0, 1), shine = clamp(strength * half ** p, 0, 1);
      return `color-mix(in srgb, var(--paper) ${(shine * 100).toFixed(1)}%, color-mix(in srgb, ${base} ${(lit * 100).toFixed(1)}%, var(--ink)))`;
    };
    /* Metade dos pontos espalhados, metade apertados à volta do brilho, para um risco estreito não se perder. */
    const width = 2 * (Math.acos(0.5 ** (1 / p)) / RAD), wide = Math.floor(STOPS / 2), tight = STOPS - wide;
    const angles = [
      ...Array.from({ length: wide }, (_, i) => -90 + (180 * i) / (wide - 1)),
      ...Array.from({ length: tight }, (_, i) => clamp(light / 2 + ((i / (tight - 1)) * 2 - 1) * width * 1.6, -90, 90)),
    ].sort((a, b) => a - b);
    angles.forEach((angle, i) => {
      stops[i].setAttribute("offset", ((1 + Math.sin(angle * RAD)) / 2).toFixed(4));
      stops[i].style.stopColor = shade(angle);
    });
    $("[data-top]").style.fill = `color-mix(in srgb, var(--paper) ${state.metal ? 45 : 28}%, ${base})`;
    $("[data-ridges]").setAttribute("opacity", (0.05 + 0.4 * (1 - roughness)).toFixed(2));
    $("[data-shadow]").setAttribute("cx", CX - light * 0.5);
    $("[data-lamp]").setAttribute("transform", `translate(${(CX + 196 * Math.sin(light * RAD)).toFixed(1)} ${(150 - 112 * Math.cos(light * RAD)).toFixed(1)})`);

    const finish = roughness < 0.3 ? "polido" : roughness < 0.6 ? "acetinado" : "mate";
    const where = Math.abs(light) <= 15 ? "de frente" : `${number(Math.abs(light))}° à ${light < 0 ? "esquerda" : "direita"}`;
    $("[data-l-out]").textContent = where;
    $("[data-r-out]").textContent = number(roughness, 2);
    $("[data-big]").textContent = `${number(width, 0)}°`;
    $("[data-formula]").textContent = `${finish} · ${state.metal ? "metal" : "plástico"} · ${COLORS[state.color][0].toLowerCase()}`;
    swatches.forEach((button) => press(button, button.dataset.color === state.color));
    press($("[data-metal]"), state.metal);
    const shape = Math.abs(light) <= 15 ? "Luz de frente: a forma fica plana." : "Luz de lado: a passagem do claro ao escuro mostra a curva.";
    const surface = { polido: "O brilho estreito parece preciso, mas denuncia todos os riscos da impressão.", acetinado: "Um meio-termo: ainda há brilho e os riscos já incomodam menos.", mate: "O brilho espalha-se e disfarça os riscos da impressão." }[finish];
    $("[data-note]").innerHTML = rich(`${shape} ${surface}`);
    announce(plain(`${finish}, luz ${where}. ${shape} ${surface}`));
  }
  on(element, "input", update);
  swatches.forEach((button) => on(button, "click", () => { state.color = button.dataset.color; update(); }));
  on($("[data-metal]"), "click", () => { state.metal = !state.metal; update(); });
  update();
});
