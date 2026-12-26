/* Diagrama "paper-to-part": o caminho do papel ao ajuste à mão, com ou sem a cota da base (Lição 5, Síntese 1).
   Cada passo do mini-exercício da lição pode pedir-lhe que mostre o passo de que fala. */
import { KIT_STYLE, defineDiagram, press, toggle } from "./lib/kit.js";
import { STAND, dimensionLine, outline, stand } from "./lib/stand.js";
import { labels, plain, rich } from "./lib/terms.js";

const ASKED = STAND.base, GUESS = 35;
const STEPS = ["Papel", "Pedido", "Modelo", "Medir", "Ajustar"];
const SCALE = 1.5, GROUND = 268;
const to = ([x, y]) => [150 + x * SCALE, GROUND - y * SCALE];
const PAPER = 2.1, onPaper = ([x, y]) => [150 + x * PAPER, 252 - y * PAPER]; // a folha tem uma escala própria
const lines = (written) => ["medidas em mm", `base = ${written ? ASKED : "?"}`, "largura = 60", "espessura = 5", "ranhura = 12", "encosto = 90, a 70°", "aba = 12"];

const template = (id) => `
<style>${KIT_STYLE}
  .pp-sheet { fill: var(--paper); stroke: var(--rule); stroke-width: 2; }
  .pp-hand { fill: none; stroke: var(--ink); stroke-width: 3; stroke-linejoin: round; stroke-linecap: round; }
  .pp-depth { fill: color-mix(in srgb, var(--accent) 30%, var(--paper)); stroke: color-mix(in srgb, var(--accent) 45%, var(--paper)); stroke-width: 1; }
  .pp-part { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 3; stroke-linejoin: round; }
  .pp-phone { fill: var(--surface-2); stroke: var(--ink-3); stroke-width: 2; } .pp-phone.pp-falls { stroke: var(--warn); stroke-dasharray: 6 5; }
  .pp-dim { fill: none; stroke: var(--ink-3); stroke-width: 1.5; } .pp-pull { fill: none; stroke: var(--ink); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
  .kit-svg .pp-line { font: 500 19px var(--mono); fill: var(--ink-2); } .kit-svg .pp-missing { fill: var(--warn); font-weight: 700; }
  .pp-stage > g { display: none; } .pp-stage[data-step="1"] .pp-s1, .pp-stage[data-step="2"] .pp-s2, .pp-stage:is([data-step="3"], [data-step="4"], [data-step="5"]) .pp-s3 { display: inline; }
  .pp-stage[data-step="3"] .pp-measure { display: none; } .pp-stage:not([data-step="5"]) .pp-pull { display: none; }
  .pp-group .toggle { padding: 7px 10px; } .pp-group .toggle[aria-pressed="true"] { border-color: var(--ink); background: var(--surface-2); }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="kit-svg pp-stage" data-stage viewBox="0 0 480 326" role="img" aria-label="Um suporte de telemóvel, do desenho no papel ao modelo ajustado.">
    <defs><filter id="${id}-hand" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="1" seed="7"/><feDisplacementMap in="SourceGraphic" scale="9" xChannelSelector="R" yChannelSelector="G"/></filter></defs>
    <g class="pp-s1"><rect class="pp-sheet" x="60" y="10" width="360" height="306"/>
      <g filter="url(#${id}-hand)"><path class="pp-hand" d="${outline(stand().profile, onPaper)}"/><path class="pp-hand" style="stroke-width:1.8" d="${dimensionLine(150, 318, 274)}"/></g>
      <text class="kit-m" data-paper-base x="234" y="302" text-anchor="middle"></text>
      <text class="kit-m" x="268" y="140">90</text><text class="kit-m" x="214" y="232">70°</text><text class="kit-m" x="112" y="226">12</text><text class="kit-m" x="166" y="212">12</text><text class="kit-m" x="334" y="250">5</text>
      <text class="kit-s" x="78" y="40">de lado · largura 60 · em mm</text></g>
    <g class="pp-s2"><rect class="pp-sheet" x="60" y="10" width="360" height="306"/><g data-lines></g></g>
    <g class="pp-s3"><g data-depth></g><path class="pp-part" data-part/><path class="pp-phone" data-phone/>
      <g class="pp-measure"><path class="pp-dim" data-dim/><text class="kit-m" data-dim-text y="316" text-anchor="middle"></text></g>
      <path class="pp-pull" data-pull-arrow/></g>
  </svg></div>
  <div class="diagram-controls">
    <div class="toggle-row pp-group" role="group" aria-label="Passo">${STEPS.map((name, i) => `<button type="button" class="toggle" data-step="${i + 1}">${i + 1} · ${name}</button>`).join("")}</div>
    <div class="readout"><div class="r-label">Base do suporte</div><div class="r-big" data-big></div><div class="r-formula" data-formula></div></div>
    <div class="toggle-row">${toggle("data-written", "[[dimension]] da base no papel")}</div>
    <div class="control"><label for="${id}-pull"><span>Puxar a face da base</span><output data-pull-out></output></label><input data-pull id="${id}-pull" type="range" min="0" max="60" step="5" value="0"><div class="hint">só no passo 5</div></div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("paper-to-part", (element, { id, on, announce, number }) => {
  element.innerHTML = labels(template(id));
  const $ = (selector) => element.querySelector(selector);
  const buttons = [...element.querySelectorAll("button[data-step]")];
  const state = { step: 1, written: true };

  function update() {
    const { step, written } = state, slider = $("[data-pull]");
    slider.disabled = step !== 5;
    const pull = step === 5 ? Number(slider.value) : 0;
    const base = (written ? ASKED : GUESS) + pull, gap = base - ASKED;
    const model = stand({ base });
    const modelled = step >= 3, measured = step >= 4;
    $("[data-stage]").dataset.step = step;
    buttons.forEach((button) => press(button, Number(button.dataset.step) === step));
    press($("[data-written]"), written);
    $("[data-pull-out]").textContent = `+${number(pull)}\u00a0mm`;

    $("[data-paper-base]").textContent = written ? String(ASKED) : "?";
    $("[data-paper-base]").classList.toggle("pp-missing", !written);
    $("[data-lines]").innerHTML = lines(written).map((text, i) => `<text class="pp-line${text.includes("?") ? " pp-missing" : ""}" x="92" y="${56 + i * 38}">${text}</text>`).join("");

    $("[data-part]").setAttribute("d", outline(model.profile, to));
    $("[data-depth]").innerHTML = Array.from({ length: 18 }, (_, i) => 18 - i).map((i) => `<path class="pp-depth" d="${outline(model.profile, (p) => { const [x, y] = to(p); return [x + i * 2.2, y - i * 1.3]; })}"/>`).join("");
    $("[data-phone]").setAttribute("d", outline(model.phone, to, 2.5, [0, 1, 2, 3]));
    $("[data-phone]").classList.toggle("pp-falls", !model.stable);
    const [x1] = to([0, 0]), [x2, y2] = to([base, STAND.thickness / 2]);
    $("[data-dim]").setAttribute("d", dimensionLine(x1, x2, 288));
    $("[data-dim-text]").setAttribute("x", (x1 + x2) / 2);
    $("[data-dim-text]").textContent = `${number(base)}\u00a0mm`;
    $("[data-pull-arrow]").setAttribute("d", `M${x2 + 48} ${y2} h34 m-10 -9 l10 9 l-10 9`);

    $("[data-big]").textContent = modelled ? `${number(base)}\u00a0mm` : written ? `${ASKED}\u00a0mm` : "por dizer";
    $("[data-formula]").textContent = measured ? `querias ${ASKED}\u00a0mm · diferença ${gap > 0 ? "+" : gap < 0 ? "−" : ""}${number(Math.abs(gap))}\u00a0mm` : modelled ? "saiu do modelo, ainda por medir" : "o que o papel diz";
    const note = {
      1: written ? "Tudo o que interessa está escrito. A altura total não está, porque se calcula." : "Falta um número. Tu sabes que é 80, mas o papel não o diz.",
      2: written ? "O pedido repete as medidas com nome. Cada uma vai ser um [[parameter]] da receita." : "O pedido leva um ponto de interrogação. Se não pedires para perguntar, o [[agent]] escolhe por ti.",
      3: written ? "O [[agent]] correu a receita e entregou um [[step]]. Parece bem. Agora confirma." : "Parece um suporte, mas o telemóvel está a cair. Só quem conhece a intenção é que repara.",
      4: written ? "Pedido e obtido batem certo. Não tens nada a corrigir, só a melhorar." : `Mediste e apanhaste: faltam ${number(-gap)}\u00a0mm. Podes corrigir à mão ou escrever o número e pedir outra vez.`,
      5: gap === 0 ? (written ? "Já está certo. Experimenta puxar mais 10 mm, como no exercício." : "Corrigido à mão. Ficou bem, mas a receita continua com 35: aponta o que mudaste.")
        : gap > 0 ? `A base ficou ${number(gap)}\u00a0mm maior do que no papel. Se foi de propósito, aponta.` : model.stable ? `Já não cai, mas ainda faltam ${number(-gap)}\u00a0mm para o que querias.` : "Puxa a face de trás da base até o telemóvel deixar de cair.",
    }[step];
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", step >= 3 ? !model.stable : !written);
    announce(plain(`Passo ${step}, ${STEPS[step - 1].toLowerCase()}. ${note}`));
  }
  on($("[data-pull]"), "input", update);
  buttons.forEach((button) => on(button, "click", () => { state.step = Number(button.dataset.step); update(); }));
  on($("[data-written]"), "click", () => { state.written = !state.written; $("[data-pull]").value = 0; update(); });
  on(element, "diagram:show", (event) => {
    const step = Number(event.detail);
    if (step >= 1 && step <= STEPS.length) { state.step = step; update(); }
  });
  update();
});
