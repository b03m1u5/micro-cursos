/* Diagrama "http-inspector": códigos de estado HTTP e contratos (Lição 7). */
import { defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const template = (id) => `
<style>
  .${id} .hi-box { fill: var(--paper); stroke: var(--ink); stroke-width: 2; }
  .${id} .hi-code { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 2.5; }
  .${id} .hi-code.bad { fill: var(--warn-soft); stroke: var(--warn); }
  .${id} .hi-t { font: 600 14px var(--sans); fill: var(--ink); }
  .${id} .hi-s { font: 500 11.5px var(--mono); fill: var(--ink-2); }
  .${id} .hi-big { font: 700 32px var(--mono); fill: var(--ink); }
  .${id} .hi-arr { fill: none; stroke: var(--ink-2); stroke-width: 2.2; }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 220" role="img" aria-label="Pedido do [[client]] ao [[server]] pelo [[http]] com código numérico de resposta.">
    <rect class="hi-box" x="20" y="56" width="128" height="96" rx="6"/>
    <text class="hi-t" x="84" y="92" text-anchor="middle">Browser</text>
    <text data-req class="hi-s" x="84" y="122" text-anchor="middle"></text>
    <path class="hi-arr" d="M152 84 H202 M196 78 l6 6 -6 6"/>
    <path class="hi-arr" d="M202 124 H152 M158 118 l-6 6 6 6"/>
    <rect data-cbox class="hi-code" x="206" y="44" width="112" height="120" rx="8"/>
    <text data-code class="hi-big" x="262" y="102" text-anchor="middle"></text>
    <text data-cname class="hi-s" x="262" y="136" text-anchor="middle"></text>
    <path class="hi-arr" d="M322 84 H368 M362 78 l6 6 -6 6"/>
    <path class="hi-arr" d="M368 124 H322 M328 118 l-6 6 6 6"/>
    <rect class="hi-box" x="372" y="56" width="128" height="96" rx="6"/>
    <text class="hi-t" x="436" y="92" text-anchor="middle">Servidor</text>
    <text data-srv class="hi-s" x="436" y="122" text-anchor="middle"></text>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Resposta [[http]]</div><div class="r-big" data-big></div><div class="r-formula" data-formula></div></div>
    <div class="toggle-row">
      ${toggle("data-auth", "Sessão válida")}
      ${toggle("data-perm", "Tem permissão")}
      ${toggle("data-route", "Rota existe")}
      ${toggle("data-ok", "Servidor saudável")}
    </div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("http-inspector", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);
  const state = { auth: true, perm: true, route: true, ok: true };

  function update() {
    for (const k of ["auth", "perm", "route", "ok"]) press($(`[data-${k}]`), state[k]);
    let code = 200, name = "OK", srv = "JSON devolvido", note = "200 OK: o [[contract]] foi cumprido e o [[server]] devolveu os dados pedidos.";
    if (!state.ok) {
      code = 500; name = "Erro interno"; srv = "Falha no código";
      note = "500: o pedido até estava certo, mas algo partiu dentro do [[server]]. Abre os registos do servidor.";
    } else if (!state.route) {
      code = 404; name = "Não encontrado"; srv = "Rota ausente";
      note = "404: esse caminho não existe na [[api]] ou o registo foi apagado. Confirma o URL exato.";
    } else if (!state.auth) {
      code = 401; name = "Sem sessão"; srv = "Falta identidade";
      note = "401: o [[server]] não sabe quem és. Falta iniciar sessão ou enviar o cabeçalho de identificação.";
    } else if (!state.perm) {
      code = 403; name = "Proibido"; srv = "Acesso negado";
      note = "403: o [[server]] sabe quem és, mas as regras de acesso bloqueiam este registo. Não é erro de login.";
    }

    $("[data-req]").textContent = state.route ? "GET /projetos/42" : "GET /rota-errada";
    $("[data-code]").textContent = String(code);
    $("[data-cname]").textContent = name;
    $("[data-srv]").textContent = srv;
    $("[data-cbox]").classList.toggle("bad", code !== 200);
    $("[data-big]").textContent = `${code} · ${name}`;
    $("[data-formula]").textContent = code < 400 ? "Sucesso" : code < 500 ? "Erro do pedido ou permissão" : "Erro interno no servidor";
    $("[data-note]").innerHTML = rich(note);
    $("[data-note]").classList.toggle("warn", code !== 200);
    announce(plain(`Código ${code} ${name}. ${note}`));
  }

  for (const k of ["auth", "perm", "route", "ok"]) on($(`[data-${k}]`), "click", () => { state[k] = !state[k]; update(); });
  update();
});
