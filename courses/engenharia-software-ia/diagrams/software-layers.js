/* Diagrama "software-layers": viagem de um pedido pelas 4 camadas (Lição 1). */
import { defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const ACTIONS = [
  { name: "Abrir página", flow: "Lê HTML e estado inicial", db: "Consulta registo" },
  { name: "Guardar nota", flow: "Envia texto novo", db: "Escreve linha" },
  { name: "Pagar plano", flow: "Valida preço oficial", db: "Regista fatura" },
  { name: "Gravar pontos", flow: "Confirma pontuação", db: "Atualiza tabela" },
];

const LAYERS = [
  { key: "client", x: 24, title: "Cliente", sub: "Browser / App" },
  { key: "api", x: 148, title: "Rotas", sub: "Pedidos JSON" },
  { key: "server", x: 272, title: "Servidor", sub: "Regras" },
  { key: "db", x: 396, title: "Dados", sub: "Tabelas" },
];

const template = (id) => `
<style>
  .${id} text { font-family: var(--sans); }
  .${id} .sl-box { fill: var(--paper); stroke: var(--ink); stroke-width: 2; }
  .${id} .sl-box.ok { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 2.4; }
  .${id} .sl-box.fail { fill: var(--warn-soft); stroke: var(--warn); stroke-width: 2.6; }
  .${id} .sl-t { font: 600 14px var(--sans); fill: var(--ink); }
  .${id} .sl-s { font: 500 11px var(--mono); fill: var(--ink-2); }
  .${id} .sl-arr { fill: none; stroke: var(--ink-2); stroke-width: 2.2; }
  .${id} .sl-arr.cut { stroke: var(--warn); stroke-dasharray: 5 4; }
  .${id} .sl-badge { font: 600 12px var(--mono); fill: var(--accent-ink); }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 220" role="img" aria-label="Quatro [[layer|camadas]] ligadas por setas: [[client]], [[api]], [[server]] e [[database]].">
    ${LAYERS.map((l, i) => `
      <rect data-box="${l.key}" class="sl-box" x="${l.x}" y="58" width="100" height="84" rx="6"/>
      <text class="sl-t" x="${l.x + 50}" y="92" text-anchor="middle">${l.title}</text>
      <text class="sl-s" x="${l.x + 50}" y="114" text-anchor="middle">${l.sub}</text>
      ${i < 3 ? `<path data-arr="${i}" class="sl-arr" d="M${l.x + 102} 100 H${l.x + 122} M${l.x + 116} 94 l6 6 -6 6"/>` : ""}
    `).join("")}
    <text data-step class="sl-badge" x="260" y="34" text-anchor="middle"></text>
    <text data-result class="sl-s" x="260" y="182" text-anchor="middle"></text>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Estado do pedido</div><div class="r-big" data-status></div><div class="r-formula" data-detail></div></div>
    <div class="control"><label for="${id}-act"><span>Ação do utilizador</span><output data-act-out></output></label><input data-act id="${id}-act" type="range" min="0" max="3" value="1"></div>
    <div class="toggle-row">${toggle("data-fail-0", "Falha no [[client]]")}${toggle("data-fail-1", "Falha na [[api]]")}${toggle("data-fail-2", "Falha no [[server]]")}${toggle("data-fail-3", "Falha na [[database]]")}</div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("software-layers", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  let failed = -1;

  function update() {
    const act = ACTIONS[Number($("[data-act]").value)];
    $("[data-act-out]").textContent = act.name;
    LAYERS.forEach((l, i) => {
      const box = $(`[data-box="${l.key}"]`);
      box.classList.toggle("fail", failed === i);
      box.classList.toggle("ok", failed === -1 || i < failed);
      press($(`[data-fail-${i}]`), failed === i);
      if (i < 3) $(`[data-arr="${i}"]`).classList.toggle("cut", failed !== -1 && i >= failed);
    });
    const msgs = [
      ["Parou no ecrã", "O botão não enviou nada; inspeciona a consola do [[client]]."],
      ["Rota recusada", "O endereço ou o formato falhou na [[api]]; verifica o separador Rede."],
      ["Regra falhou", "O [[server]] devolveu erro interno; lê os registos do [[server]]."],
      ["Erro ao gravar", "A [[database]] rejeitou a escrita; confirma tabela e permissões."],
    ];
    if (failed === -1) {
      $("[data-status]").textContent = "4 de 4 OK";
      $("[data-detail]").textContent = `${act.flow} → ${act.db}`;
      $("[data-step]").textContent = `${act.name}: atravessou tudo`;
      $("[data-result]").textContent = "Sem falhas em nenhuma caixa";
      $("[data-note]").innerHTML = rich("O pedido saiu do [[client]], passou pela [[api]] e pelo [[server]] e ficou guardado na [[database]].");
      $("[data-note]").classList.remove("warn");
      announce(plain(`${act.name}: todas as [[layer|camadas]] responderam sem erro.`));
    } else {
      const [head, body] = msgs[failed];
      $("[data-status]").textContent = head;
      $("[data-detail]").textContent = `Bloqueado na caixa ${failed + 1}`;
      $("[data-step]").textContent = `${act.name}: erro na caixa ${failed + 1}`;
      $("[data-result]").textContent = head;
      $("[data-note]").innerHTML = rich(body);
      $("[data-note]").classList.add("warn");
      announce(plain(`${act.name}: ${head}. ${body}`));
    }
  }

  on(element, "input", update);
  LAYERS.forEach((_, i) => on($(`[data-fail-${i}]`), "click", () => { failed = failed === i ? -1 : i; update(); }));
  update();
});
