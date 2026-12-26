/* Diagrama "state-migration": onde sobrevivem os dados e migrações seguras (Lição 8). */
import { defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const STORES = [
  { key: "ram", name: "Memória RAM", close: "Perde tudo", device: "Só neste separador", okClose: false, okDev: false },
  { key: "local", name: "localStorage", close: "Mantém aqui", device: "Não vai ao telemóvel", okClose: true, okDev: false },
  { key: "db", name: "Base de dados", close: "Mantém tudo", device: "Partilhado entre aparelhos", okClose: true, okDev: true },
];

const template = (id) => `
<style>
  .${id} .sm-box { fill: var(--paper); stroke: var(--rule); stroke-width: 2; }
  .${id} .sm-box.ok { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 2.3; }
  .${id} .sm-box.bad { fill: var(--warn-soft); stroke: var(--warn); stroke-width: 2.3; }
  .${id} .sm-t { font: 600 13.5px var(--sans); fill: var(--ink); }
  .${id} .sm-s { font: 500 11.5px var(--mono); fill: var(--ink-2); }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 250" role="img" aria-label="Comparação de persistência de [[state]] e resultado de uma [[migration]] sobre 200 registos.">
    <rect data-sbox class="sm-box" x="20" y="20" width="230" height="104" rx="6"/>
    <text class="sm-t" x="135" y="48" text-anchor="middle">1. Onde vive o dado</text>
    <text data-sname class="sm-s" x="135" y="76" text-anchor="middle"></text>
    <text data-sres class="sm-s" x="135" y="102" text-anchor="middle"></text>

    <rect data-mbox class="sm-box" x="270" y="20" width="230" height="104" rx="6"/>
    <text class="sm-t" x="385" y="48" text-anchor="middle">2. Nova coluna em 200 contas</text>
    <text data-mname class="sm-s" x="385" y="76" text-anchor="middle"></text>
    <text data-mres class="sm-s" x="385" y="102" text-anchor="middle"></text>

    <rect class="sm-box" x="20" y="144" width="480" height="84" rx="6"/>
    <text class="sm-s" x="38" y="174">id=1 · Ana · email=ana@exemplo</text>
    <text data-row class="sm-s" x="38" y="204"></text>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Diagnóstico de dados</div><div class="r-big" data-big></div><div class="r-formula" data-formula></div></div>
    <div class="control"><label for="${id}-st"><span>Onde guardas o [[state]]</span><output data-st-out></output></label><input data-st id="${id}-st" type="range" min="0" max="2" value="2"></div>
    <div class="toggle-row">
      ${toggle("data-other", "Abrir noutro aparelho")}
      ${toggle("data-safe", "Coluna opcional + preenchimento")}
    </div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("state-migration", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  const state = { other: false, safe: true };

  function update() {
    const store = STORES[Number($("[data-st]").value)];
    $("[data-st-out]").textContent = store.name;
    press($("[data-other]"), state.other);
    press($("[data-safe]"), state.safe);

    const storeOk = state.other ? store.okDev : store.okClose;
    $("[data-sbox]").setAttribute("class", `sm-box ${storeOk ? "ok" : "bad"}`);
    $("[data-sname]").textContent = store.name;
    $("[data-sres]").textContent = state.other ? store.device : store.close;

    $("[data-mbox]").setAttribute("class", `sm-box ${state.safe ? "ok" : "bad"}`);
    $("[data-mname]").textContent = state.safe ? "Opcional + valor base" : "Obrigatória sem valor";
    $("[data-mres]").textContent = state.safe ? "200 contas intactas" : "Falha imediata!";
    $("[data-row]").textContent = state.safe ? "pais = PT (preenchido com segurança)" : "ERRO: pais em falta nas 200 linhas antigas";

    const ok = storeOk && state.safe;
    $("[data-big]").textContent = ok ? "Dados seguros" : !state.safe ? "Migração falhou" : "Dados presos ou perdidos";
    $("[data-formula]").textContent = `${store.name} · ${state.safe ? "passo seguro" : "quebra em produção"}`;
    const note = !state.safe
      ? "Uma [[migration]] com campo obrigatório sem valor por omissão parte imediatamente sobre registos antigos na [[database]]."
      : !storeOk
        ? `${store.name} não acompanha o utilizador neste cenário. Para contas reais, guarda o [[state]] oficial numa [[database]].`
        : "Os dados sobrevivem e a [[migration]] evolui as 200 contas existentes sem perda nem paragem.";
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", !ok);
    announce(plain(`${$("[data-big]").textContent}. ${note}`));
  }

  on(element, "input", update);
  for (const k of ["other", "safe"]) on($(`[data-${k}]`), "click", () => { state[k] = !state[k]; update(); });
  update();
});
