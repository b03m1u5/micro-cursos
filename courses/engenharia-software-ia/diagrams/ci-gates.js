/* Diagrama "ci-gates": portões de verificação na integração contínua (Lição 11). */
import { defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const BUGS = [
  { name: "Variável esquecida", caughtBy: "lint", desc: "Erro de padrão no código", note: "Um [[linter]] apanha logo variáveis por usar e padrões perigosos antes mesmo de correr o programa." },
  { name: "Campo renomeado", caughtBy: "type", desc: "Quebra noutro ficheiro", note: "A [[typecheck]] na [[ci]] apanha imediatamente o ficheiro de faturas que ainda usava o nome antigo." },
  { name: "Desconto trocado", caughtBy: "test", desc: "Regra de negócio errada", note: "Só um [[test]] verdadeiro sobre a regra de cálculo apanha este erro — sintaxe e tipos estão certos." },
  { name: "Teste vazio", caughtBy: "none", desc: "Passa sempre sem verificar", note: "Nenhum robô apanha um [[test]] falso que não verifica nada: só a tua leitura da [[diff]] e ver o teste falhar antes da correção." },
];

const template = (id) => `
<style>
  .${id} .cg-box { fill: var(--paper); stroke: var(--rule); stroke-width: 2; }
  .${id} .cg-box.on { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 2.3; }
  .${id} .cg-box.hit { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 3; }
  .${id} .cg-box.miss { fill: var(--warn-soft); stroke: var(--warn); stroke-width: 2.6; }
  .${id} .cg-t { font: 600 13px var(--sans); fill: var(--ink); }
  .${id} .cg-s { font: 500 11px var(--mono); fill: var(--ink-2); }
  .${id} .cg-l { stroke: var(--ink-2); stroke-width: 2; }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 220" role="img" aria-label="Portão de [[ci]] com [[linter]], [[typecheck]] e [[test|testes automáticos]] antes da main.">
    <rect class="cg-box" x="16" y="64" width="96" height="80" rx="6"/>
    <text class="cg-t" x="64" y="96" text-anchor="middle">Erro</text>
    <text data-bname class="cg-s" x="64" y="122" text-anchor="middle"></text>
    <line class="cg-l" x1="112" y1="104" x2="132" y2="104"/>

    <rect data-g-lint class="cg-box" x="132" y="64" width="84" height="80" rx="6"/>
    <text class="cg-t" x="174" y="96" text-anchor="middle">Regras</text>
    <text data-s-lint class="cg-s" x="174" y="122" text-anchor="middle"></text>
    <line class="cg-l" x1="216" y1="104" x2="234" y2="104"/>

    <rect data-g-type class="cg-box" x="234" y="64" width="84" height="80" rx="6"/>
    <text class="cg-t" x="276" y="96" text-anchor="middle">Tipos</text>
    <text data-s-type class="cg-s" x="276" y="122" text-anchor="middle"></text>
    <line class="cg-l" x1="318" y1="104" x2="336" y2="104"/>

    <rect data-g-test class="cg-box" x="336" y="64" width="84" height="80" rx="6"/>
    <text class="cg-t" x="378" y="96" text-anchor="middle">Testes</text>
    <text data-s-test class="cg-s" x="378" y="122" text-anchor="middle"></text>
    <line class="cg-l" x1="420" y1="104" x2="436" y2="104"/>

    <rect data-main class="cg-box" x="436" y="64" width="68" height="80" rx="6"/>
    <text class="cg-t" x="470" y="96" text-anchor="middle">main</text>
    <text data-ms class="cg-s" x="470" y="122" text-anchor="middle"></text>

    <text data-line class="cg-s" x="260" y="184" text-anchor="middle"></text>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Resultado na [[ci]]</div><div class="r-big" data-big></div><div class="r-formula" data-formula></div></div>
    <div class="control"><label for="${id}-bug"><span>Problema injetado</span><output data-bug-out></output></label><input data-bug id="${id}-bug" type="range" min="0" max="3" value="1"></div>
    <div class="toggle-row">
      ${toggle("data-lint", "[[linter]]")}
      ${toggle("data-type", "[[typecheck]]")}
      ${toggle("data-test", "[[test|testes automáticos]]")}
    </div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("ci-gates", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  const state = { lint: true, type: true, test: true };

  function update() {
    const bug = BUGS[Number($("[data-bug]").value)];
    $("[data-bug-out]").textContent = bug.name;
    $("[data-bname]").textContent = bug.name.split(" ")[0];
    for (const k of ["lint", "type", "test"]) {
      press($(`[data-${k}]`), state[k]);
      const hit = bug.caughtBy === k && state[k];
      $(`[data-g-${k}]`).setAttribute("class", `cg-box ${hit ? "hit" : state[k] ? "on" : ""}`);
      $(`[data-s-${k}]`).textContent = hit ? "Apanhou!" : state[k] ? "Ativo" : "Desligado";
    }
    const caught = bug.caughtBy !== "none" && state[bug.caughtBy];
    $("[data-main]").setAttribute("class", `cg-box ${caught ? "on" : "miss"}`);
    $("[data-ms]").textContent = caught ? "Segura" : "Partiu!";
    $("[data-line]").textContent = caught ? `Bloqueado antes de chegar à main: ${bug.desc}` : `Escapou para a main: ${bug.desc}`;
    $("[data-big]").textContent = caught ? "Erro travado" : "Escapou à revisão";
    $("[data-formula]").textContent = bug.desc;
    const note = caught ? bug.note : bug.caughtBy === "none" ? bug.note : `Falta ligar o portão certo: ${bug.note}`;
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", !caught);
    announce(plain(`${$("[data-big]").textContent}. ${note}`));
  }

  on(element, "input", update);
  for (const k of ["lint", "type", "test"]) on($(`[data-${k}]`), "click", () => { state[k] = !state[k]; update(); });
  update();
});
