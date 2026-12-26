/* Diagrama "root-cause-hunt": sintoma vs remendo vs causa raiz (Lição 12). */
import { defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const CASES = [
  { name: "Lista vazia", trace: "src/encomendas.js:48 — campo em falta", cause: "A resposta mudou o nome do campo." },
  { name: "Preço a zero", trace: "src/desconto.js:19 — texto em vez de número", cause: "O formulário enviou texto sem converter." },
  { name: "Ecrã bloqueado", trace: "src/perfil.js:72 — ciclo infinito de pedidos", cause: "O efeito voltou a disparar sem condição." },
];

const APPROACH = [
  { name: "Pedido vago", res: "5 rondas perdidas", state: "bad", line: "Pedido: «não funciona, corrige»", out: "A IA adivinha e parte outro ficheiro.", note: "Sem passos de reprodução nem [[stack-trace]], o [[agent]] atira ao escuro e cria novos erros." },
  { name: "Remendo silencioso", res: "Erro escondido", state: "bad", line: "Código: try { ... } catch { return [] }", out: "O erro cala-se mas mente ao utilizador.", note: "Um remendo tapa o sintoma e esconde a [[root-cause]]. Recusa sempre blocos vazios na [[diff]]." },
  { name: "Diagnóstico + teste", res: "Origem corrigida", state: "ok", line: "Linha exata + teste que falha primeiro", out: "Corrigido de vez e protegido contra regresso.", note: "Ler o [[stack-trace]], exigir explicação da [[root-cause]] e juntar um [[test]] resolve à primeira." },
];

const template = (id) => `
<style>
  .${id} .rc-box { fill: var(--paper); stroke: var(--rule); stroke-width: 2; }
  .${id} .rc-box.ok { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 2.4; }
  .${id} .rc-box.bad { fill: var(--warn-soft); stroke: var(--warn); stroke-width: 2.4; }
  .${id} .rc-dark { fill: var(--ink); }
  .${id} .rc-t { font: 600 13.5px var(--sans); fill: var(--ink); }
  .${id} .rc-m { font: 600 12px var(--mono); fill: var(--paper); }
  .${id} .rc-s { font: 500 11.5px var(--mono); fill: var(--ink-2); }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 245" role="img" aria-label="Leitura do [[stack-trace]] comparando pedido vago, remendo silencioso e correção da [[root-cause]].">
    <rect class="rc-dark" x="20" y="18" width="480" height="68" rx="6"/>
    <text class="rc-m" x="36" y="44">Rastreio no teu código:</text>
    <text data-trace class="rc-m" x="36" y="70"></text>

    <rect data-abox class="rc-box" x="20" y="106" width="480" height="118" rx="6"/>
    <text data-amode class="rc-t" x="38" y="136"></text>
    <text data-aline class="rc-s" x="38" y="166"></text>
    <text data-aout class="rc-s" x="38" y="196"></text>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Resultado da [[debugging]]</div><div class="r-big" data-big></div><div class="r-formula" data-formula></div></div>
    <div class="control"><label for="${id}-c"><span>Cenário de erro</span><output data-c-out></output></label><input data-c id="${id}-c" type="range" min="0" max="2" value="0"></div>
    <div class="toggle-row">
      ${toggle("data-a0", "1. Pedido vago")}
      ${toggle("data-a1", "2. Remendo silencioso")}
      ${toggle("data-a2", "3. [[root-cause]] + teste")}
    </div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("root-cause-hunt", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  let mode = 2;

  function update() {
    const c = CASES[Number($("[data-c]").value)];
    const a = APPROACH[mode];
    $("[data-c-out]").textContent = c.name;
    APPROACH.forEach((_, i) => press($(`[data-a${i}]`), mode === i));
    $("[data-trace]").textContent = c.trace;
    $("[data-abox]").setAttribute("class", `rc-box ${a.state}`);
    $("[data-amode]").textContent = `${a.name} — ${a.res}`;
    $("[data-aline]").textContent = a.line;
    $("[data-aout]").textContent = mode === 2 ? `Causa: ${c.cause}` : a.out;
    $("[data-big]").textContent = a.res;
    $("[data-formula]").textContent = c.name;
    $("[data-note]").innerHTML = rich(a.note);
    $("[data-note]").classList.toggle("warn", a.state === "bad");
    announce(plain(`${c.name}, ${a.name}: ${a.res}. ${a.note}`));
  }

  on(element, "input", update);
  APPROACH.forEach((_, i) => on($(`[data-a${i}]`), "click", () => { mode = i; update(); }));
  update();
});
