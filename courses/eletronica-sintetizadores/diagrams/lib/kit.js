/* Peças partilhadas pelos diagramas das Lições 2–5: ciclo de vida, formatação pt-PT e símbolos SVG.
   Não é um diagrama: não exporta mount(). */

/* Ciclo de vida comum. defineDiagram(nome, criar) devolve mount(element, { lang, reducedMotion, audio }) -> { destroy() }.
   mount() repetido no mesmo elemento devolve a instância existente; destroy() pode ser chamado várias vezes.
   `criar(element, scope)` regista tudo através de scope, e é isso que destroy() liberta:
     scope.on(alvo, tipo, handler)  listener
     scope.announce(texto)          aria-live com atraso, em [data-live]
     scope.flow(path)               pontos de corrente: devolve { speed } em px/s (negativo inverte o sentido) */
export function defineDiagram(name, create) {
  const instances = new WeakMap(); // elemento -> instância montada
  let nextId = 1;

  return function mount(element, options = {}) {
    if (instances.has(element)) return instances.get(element);
    const { lang = "pt-PT", reducedMotion = false } = options;
    const listeners = new AbortController();
    const flows = [];
    let frame = 0, lastTime = 0, liveTimer = 0, destroyed = false;

    function animate(time) {
      const seconds = lastTime ? Math.min(0.05, (time - lastTime) / 1000) : 0;
      lastTime = time;
      for (const flow of flows) {
        if (!flow.speed) continue;
        flow.offset = (flow.offset - flow.speed * seconds) % DOT_GAP;
        flow.path.setAttribute("stroke-dashoffset", flow.offset.toFixed(2));
      }
      frame = requestAnimationFrame(animate);
    }

    function dispose() {
      listeners.abort();
      cancelAnimationFrame(frame);
      clearTimeout(liveTimer);
      element.replaceChildren();
      instances.delete(element);
    }

    const scope = {
      id: `${name}-${nextId++}`,
      ...formatters(lang),
      on(target, type, handler) { target.addEventListener(type, handler, { signal: listeners.signal }); },
      announce(text) {
        clearTimeout(liveTimer);
        liveTimer = setTimeout(() => { element.querySelector("[data-live]").textContent = text; }, 400);
      },
      flow(path) {
        const flow = { path, speed: 0, offset: 0 };
        flows.push(flow);
        return flow;
      },
    };

    try {
      create(element, scope);
    } catch (error) {
      dispose();
      throw error;
    }
    if (flows.length && !reducedMotion) frame = requestAnimationFrame(animate);

    const instance = {
      destroy() {
        if (destroyed) return;
        destroyed = true;
        dispose();
      },
    };
    instances.set(element, instance);
    return instance;
  };
}

export const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
export const flowSpeed = (mA) => clamp(mA, -120, 120) * 3; // 20 mA → 60 px/s

/* Números em pt-PT. Exportado para os testes; os diagramas recebem-nos em scope. */
export function formatters(lang) {
  const number = (value, min = 0, max = min) => value.toLocaleString(lang, { minimumFractionDigits: min, maximumFractionDigits: max });
  // O sinal depende do texto já arredondado: nunca aparece "−0,0 V".
  const volts = (v) => {
    const text = number(Math.abs(v), 1);
    return `${v < 0 && /[1-9]/.test(text) ? "−" : ""}${text} V`;
  };
  return {
    number, volts,
    ohms: (r) => (Math.round(r) >= 1000 ? `${number(r / 1000, 0, 2)} kΩ` : `${number(Math.round(r))} Ω`),
    milliamps: (mA) => `${number(mA, mA >= 99.95 ? 0 : mA >= 9.995 ? 1 : 2)} mA`,
    watts: (w) => `${number(w, 2)} W`,
  };
}
export const spokenOhms = (text) => text.replace("kΩ", "quilo-ohms").replace("Ω", "ohms");

/* Evita a quebra de linha entre um valor e a sua unidade, como o motor faz nos textos das lições. */
export const keepUnits = (text) => text.replace(/(\d) (?=(?:[mk]?[VAWΩ]|min)(?![\p{L}\d]))/gu, "$1\u00a0");

/* Valores de resistência que se compram mesmo (série E12). */
const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
export const e12Between = (min, max) => [1, 10, 100, 1000].flatMap((decade) => E12.map((r) => r * decade)).filter((r) => r >= min && r <= max);

/* Termo destacado: o motor abre o glossário a partir de data-term. */
export const term = (id, label) => `<button type="button" class="term" data-term="${id}">${label}</button>`;

export const toggle = (attribute, label) => `<button type="button" class="toggle" ${attribute} aria-pressed="false"><span class="dot" aria-hidden="true"></span><span data-label>${label}</span></button>`;
export const press = (button, pressed) => button.setAttribute("aria-pressed", String(pressed));

/* ---------- SVG ---------- */

const DOT_GAP = 26;
/* Pontos de corrente: um traço de comprimento quase nulo com pontas redondas. */
export const flowPath = (attribute, d) => `<path ${attribute} d="${d}" fill="none" stroke-width="9" stroke-linecap="round" stroke-dasharray="0.01 ${DOT_GAP - 0.01}" style="stroke:var(--accent)"/>`;
export const wire = (d, extra = "") => `<path d="${d}" fill="none" stroke-width="3" stroke-linejoin="round" style="stroke:var(--ink)" ${extra}/>`;

/* Resistência em ziguezague com 104 de comprimento, centrada em (x, y). */
export function zigzag(x, y, vertical = false) {
  const points = [[-52, 0], [-42, 0], [-35, -13], [-21, 13], [-7, -13], [7, 13], [21, -13], [35, 13], [42, 0], [52, 0]];
  return `M${points.map(([along, across]) => (vertical ? `${x + across} ${y + along}` : `${x + along} ${y + across}`)).join(" L")}`;
}

/* Pilha vertical com o + em cima; (x, y) é o topo do terminal e o corpo acaba em y + 110. */
export const battery = (x, y) => `
  <rect x="${x - 10}" y="${y}" width="20" height="8" style="fill:var(--ink)"/>
  <rect x="${x - 36}" y="${y + 8}" width="72" height="102" stroke-width="2.5" style="fill:var(--paper);stroke:var(--ink)"/>
  <rect x="${x - 36}" y="${y + 8}" width="72" height="28" stroke-width="2.5" style="fill:var(--accent-soft);stroke:var(--ink)"/>
  <text x="${x}" y="${y + 28}" text-anchor="middle" font-size="16" font-weight="600" style="fill:var(--accent-ink)">+</text>
  <text data-svg-v class="kit-m" x="${x}" y="${y + 70}" text-anchor="middle"></text>
  <text x="${x}" y="${y + 99}" text-anchor="middle" font-size="16" font-weight="600" style="fill:var(--ink-3)">−</text>`;

/* Símbolo do LED centrado na origem, com a corrente a descer (Anode em cima, Cathode em baixo).
   Os raios vão à parte para não rodarem quando o LED é virado. */
export const LED_SYMBOL = `
  <path d="M-17 -15 H17 L0 14 Z" stroke-width="2.5" stroke-linejoin="round" style="fill:var(--paper);stroke:var(--ink)"/>
  <path d="M-17 15 H17" stroke-width="3" style="stroke:var(--ink)"/>`;
export const LED_RAYS = `<path d="M22 -8 L34 -20 M27 -20 H34 V-13 M26 6 L38 -6 M31 -6 H38 V1" fill="none" stroke-width="2" style="stroke:var(--ink)"/>`;

/* Brilho do LED: gradiente radial a pôr em <defs>. */
export const glowGradient = (id, color) => `<radialGradient id="${id}"><stop data-glow-stop offset="0" stop-color="${color}" stop-opacity=".85"/><stop data-glow-stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

/* Tamanhos de texto dos SVG: crescem em ecrãs estreitos, onde o desenho encolhe. */
export const KIT_STYLE = `
  .kit-svg text { font-family: var(--sans); }
  .kit-svg .kit-s { font-size: 13px; fill: var(--ink-3); }
  .kit-svg .kit-m { font: 600 17px var(--mono); fill: var(--ink); }
  .kit-svg .kit-l { font: 600 28px var(--mono); fill: var(--accent); }
  @media (max-width: 640px) {
    .kit-svg .kit-s { font-size: 18px; }
    .kit-svg .kit-m { font-size: 20px; }
    .kit-svg .kit-l { font-size: 31px; }
  }`;
