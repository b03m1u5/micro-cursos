/* Diagrama "terminal-ports": processos locais, portas e ficheiro .env (Lição 2). */
import { defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const template = (id) => `
<style>
  .${id} .tp-term { fill: var(--ink); stroke: var(--ink); stroke-width: 2; }
  .${id} .tp-box { fill: var(--paper); stroke: var(--rule); stroke-width: 2; }
  .${id} .tp-box.on { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 2.4; }
  .${id} .tp-box.bad { fill: var(--warn-soft); stroke: var(--warn); stroke-width: 2.4; }
  .${id} .tp-mono { font: 600 12.5px var(--mono); fill: var(--paper); }
  .${id} .tp-t { font: 600 14px var(--sans); fill: var(--ink); }
  .${id} .tp-s { font: 500 11.5px var(--mono); fill: var(--ink-2); }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 240" role="img" aria-label="Janela de [[terminal]] ligada às [[port|portas]] 3000 e 4173 e às [[env-var|variáveis de ambiente]].">
    <rect class="tp-term" x="24" y="18" width="472" height="74" rx="6"/>
    <text data-cmd class="tp-mono" x="40" y="46"></text>
    <text data-out class="tp-mono" x="40" y="72"></text>
    <rect data-p1 class="tp-box" x="24" y="116" width="144" height="96" rx="6"/>
    <text class="tp-t" x="96" y="148" text-anchor="middle">Porta 3000</text>
    <text data-p1-t class="tp-s" x="96" y="176" text-anchor="middle"></text>
    <rect data-p2 class="tp-box" x="188" y="116" width="144" height="96" rx="6"/>
    <text class="tp-t" x="260" y="148" text-anchor="middle">Porta 4173</text>
    <text data-p2-t class="tp-s" x="260" y="176" text-anchor="middle"></text>
    <rect data-envb class="tp-box" x="352" y="116" width="144" height="96" rx="6"/>
    <text class="tp-t" x="424" y="148" text-anchor="middle">Ficheiro .env</text>
    <text data-env-t class="tp-s" x="424" y="176" text-anchor="middle"></text>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Código de saída</div><div class="r-big" data-code></div><div class="r-formula" data-summary></div></div>
    <div class="toggle-row">
      ${toggle("data-env", "Ficheiro .env pronto")}
      ${toggle("data-dup", "Arrancar 2.º na porta 3000")}
      ${toggle("data-alt", "Usar porta 4173 livre")}
    </div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("terminal-ports", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  const state = { env: true, dup: false, alt: false };

  function update() {
    press($("[data-env]"), state.env);
    press($("[data-dup]"), state.dup);
    press($("[data-alt]"), state.alt);

    let code = 0, cmd = "$ npm run dev", out = "Servidor pronto na porta 3000", note = "Arranque limpo: o [[process]] leu a [[env-var]] e escuta na [[port]] 3000.";
    let p1 = "on", p1t = "App ativa", p2 = "", p2t = "Livre", envc = "on", envt = "Chave carregada";

    if (!state.env) {
      code = 1; out = "ERRO: falta DB_KEY no ambiente"; p1 = "bad"; p1t = "Parado"; envc = "bad"; envt = "Em falta";
      note = "Código 1: o código não tem erro — falta definir a [[env-var]] no `.env` local.";
    } else if (state.dup && !state.alt) {
      code = 1; cmd = "$ npm run dev  # segunda janela"; out = "ERRO: porta 3000 ja ocupada"; p1 = "bad"; p1t = "Conflito x2";
      note = "Código 1: dois [[process|processos]] não partilham a mesma [[port]]. Para o antigo ou muda para a 4173.";
    } else if (state.alt) {
      cmd = "$ PORT=4173 npm run dev"; out = "Segundo servidor pronto na 4173"; p2 = "on"; p2t = "2.ª app ativa";
      note = "Código 0: com uma [[env-var]] de porta diferente, os dois [[process|processos]] correm lado a lado.";
    }

    $("[data-cmd]").textContent = cmd;
    $("[data-out]").textContent = out;
    $("[data-p1]").setAttribute("class", `tp-box ${p1}`);
    $("[data-p1-t]").textContent = p1t;
    $("[data-p2]").setAttribute("class", `tp-box ${p2}`);
    $("[data-p2-t]").textContent = p2t;
    $("[data-envb]").setAttribute("class", `tp-box ${envc}`);
    $("[data-env-t]").textContent = envt;
    $("[data-code]").textContent = `Saída ${code}`;
    $("[data-summary]").textContent = code === 0 ? "Sucesso no arranque" : "Arranque interrompido";
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", code !== 0);
    announce(plain(`Código de saída ${code}. ${note}`));
  }

  for (const k of ["env", "dup", "alt"]) on($(`[data-${k}]`), "click", () => { state[k] = !state[k]; update(); });
  update();
});
