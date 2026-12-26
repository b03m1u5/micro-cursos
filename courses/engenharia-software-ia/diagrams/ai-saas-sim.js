/* Diagrama "ai-saas-sim": custos, margem e avaliação num SaaS com IA (Lição 17). */
import { defineDiagram, clamp, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const MODELS = [
  { name: "Leve", unit: 0.008 },
  { name: "Misto", unit: 0.02 },
  { name: "Pesado", unit: 0.06 },
];

const template = (id) => `
<style>
  .${id} .as-card { fill: var(--paper); stroke: var(--rule); stroke-width: 2; }
  .${id} .as-bar { fill: var(--accent); }
  .${id} .as-bar.bad { fill: var(--warn); }
  .${id} .as-t { font: 600 13.5px var(--sans); fill: var(--ink); }
  .${id} .as-s { font: 600 12px var(--mono); fill: var(--ink-2); }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 230" role="img" aria-label="Gráfico de receita mensal, custo de IA por utilizador e margem num [[saas]].">
    <rect class="as-card" x="20" y="18" width="480" height="192" rx="6"/>
    <text class="as-t" x="38" y="48">Receita mensal por cliente</text>
    <rect x="38" y="58" width="320" height="22" rx="4" style="fill:var(--surface-2)"/>
    <rect data-rbar class="as-bar" x="38" y="58" width="200" height="22" rx="4"/>
    <text data-rval class="as-s" x="372" y="74"></text>

    <text class="as-t" x="38" y="116">Custo estimado de IA</text>
    <rect x="38" y="126" width="320" height="22" rx="4" style="fill:var(--surface-2)"/>
    <rect data-cbar class="as-bar" x="38" y="126" width="80" height="22" rx="4"/>
    <text data-cval class="as-s" x="372" y="142"></text>

    <text data-eval-line class="as-s" x="38" y="186"></text>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Margem por utilizador</div><div class="r-big" data-big></div><div class="r-formula" data-formula></div></div>
    <div class="control"><label for="${id}-price"><span>Subscrição mensal</span><output data-price-out></output></label><input data-price id="${id}-price" type="range" min="5" max="30" step="5" value="10"></div>
    <div class="control"><label for="${id}-calls"><span>Pedidos de IA por mês</span><output data-calls-out></output></label><input data-calls id="${id}-calls" type="range" min="50" max="600" step="50" value="200"></div>
    <div class="control"><label for="${id}-mod"><span>Peso do modelo</span><output data-mod-out></output></label><input data-mod id="${id}-mod" type="range" min="0" max="2" value="1"></div>
    <div class="toggle-row">
      ${toggle("data-cap", "[[rate-limit]] por plano")}
      ${toggle("data-ev", "[[eval]] antes de publicar")}
    </div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("ai-saas-sim", (element, { id, on, announce, number }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  const state = { cap: true, ev: true };

  function update() {
    const price = Number($("[data-price]").value);
    const rawCalls = Number($("[data-calls]").value);
    const model = MODELS[Number($("[data-mod]").value)];
    const calls = state.cap ? Math.min(rawCalls, 250) : rawCalls;
    const cost = calls * model.unit;
    const margin = price - cost;

    $("[data-price-out]").textContent = `${number(price)} €`;
    $("[data-calls-out]").textContent = state.cap && rawCalls > 250 ? `${number(calls)} (teto)` : number(calls);
    $("[data-mod-out]").textContent = model.name;
    press($("[data-cap]"), state.cap);
    press($("[data-ev]"), state.ev);

    $("[data-rbar]").setAttribute("width", String(Math.round(clamp(price / 30, 0.05, 1) * 320)));
    $("[data-rval]").textContent = `${number(price, 2)} €`;
    $("[data-cbar]").setAttribute("width", String(Math.round(clamp(cost / 30, 0.03, 1) * 320)));
    $("[data-cbar]").classList.toggle("bad", margin <= 0);
    $("[data-cval]").textContent = `${number(cost, 2)} €`;
    $("[data-eval-line]").textContent = state.ev ? "Avaliação ativa: 20 casos testados antes de mudar a instrução" : "Sem avaliação: risco alto de partir casos antigos";

    const neg = margin <= 0;
    $("[data-big]").textContent = `${margin < 0 ? "−" : ""}${number(Math.abs(margin), 2)} €/mês`;
    $("[data-formula]").textContent = `Modelo ${model.name} · ${number(calls)} pedidos`;
    const note = neg
      ? "Prejuízo por cliente: reduz o peso do modelo nas tarefas simples, ajusta o preço ou ativa um [[rate-limit]] por plano."
      : !state.ev
        ? "A margem é positiva, mas sem [[eval]] automática cada edição na [[prompt]] pode estragar respostas sem dares por isso."
        : "Equilíbrio saudável: o [[saas]] tem margem positiva, [[rate-limit]] previsível e [[eval]] a proteger cada [[prompt]].";
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", neg || !state.ev);
    announce(plain(`Margem ${$("[data-big]").textContent}. ${note}`));
  }

  on(element, "input", update);
  for (const k of ["cap", "ev"]) on($(`[data-${k}]`), "click", () => { state[k] = !state[k]; update(); });
  update();
});
