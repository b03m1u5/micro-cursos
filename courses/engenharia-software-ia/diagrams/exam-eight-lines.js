/* Diagrama "exam-eight-lines": simulador das 8 frases reais de engenharia (Lição 20). */
import { defineDiagram } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

const PHRASES = [
  { short: "1. Tipos na validação", quote: "A validação falhou no pedido por erro de tipos noutro ficheiro.", layer: "Verificação · Contrato", act: "Atualizar o ficheiro antigo ao novo contrato", note: "A [[typecheck]] na [[ci]] apanhou uma quebra noutro ficheiro causada pela tua mudança. Corrige lá sem desligar regras." },
  { short: "2. Variável em produção", quote: "A migração correu em pré-visualização, mas falta variável online.", layer: "Ambiente · Publicação", act: "Definir variável no painel de produção", note: "Cada ambiente tem a sua configuração: falta adicionar a [[env-var]] em produção antes da [[migration]] ou [[deploy]]." },
  { short: "3. Erro 403 e acesso", quote: "A rota devolve 403 porque a regra só deixa ler linhas próprias.", layer: "Rede · Segurança", act: "Confirmar conta e regras de acesso", note: "403 significa falta de [[authorization]]: a [[rls]] na [[database]] está a proteger os registos de outro utilizador." },
  { short: "4. Conflito de versões", quote: "Há conflito no registo de pacotes: regenera em vez de editar.", layer: "Git · Dependências", act: "Aceitar base e correr instalação", note: "Nunca edites um [[conflict]] no [[lockfile]] à mão: aceita a `main` e regenera-o com o gestor de pacotes." },
  { short: "5. Reversão e rastreio", quote: "Reverte a publicação, abre registo com o erro e reproduz local.", layer: "Operação · Depuração", act: "Fazer reversão já e investigar depois", note: "Primeiro estancas o problema em produção com [[rollback]]; só depois lês o [[stack-trace]] e corriges a [[root-cause]]." },
  { short: "6. Tarefa em segundo plano", quote: "Isto devia correr em segundo plano, não durante o pedido.", layer: "Arquitetura · Rede", act: "Mover trabalho lento para segundo plano", note: "Tarefas de vários segundos bloqueiam o pedido [[http]]: responde depressa e processa numa [[queue]] em segundo plano." },
  { short: "7. Chave no histórico", quote: "A chave ficou no Git: apagar o ficheiro não chega, roda-a.", layer: "Segurança · Git", act: "Revogar chave e gerar uma nova já", note: "Um [[secret]] num [[commit]] antigo continua visível no histórico do [[git]]. Revogar e gerar novo segredo é obrigatório." },
  { short: "8. Pastas paralelas e PR", quote: "Pastas paralelas, ambiente pronto, rever alterações e abrir PR.", layer: "Git · Orquestração", act: "Paralelizar isolado e rever antes da main", note: "O teu fluxo completo: vários [[agent|agentes]] em [[worktree|árvores de trabalho]] com [[setup-script]], revisão na [[diff]] e [[pull-request]]." },
];

const template = (id) => `
<style>
  .${id} .ex-card { fill: var(--paper); stroke: var(--accent); stroke-width: 2.3; }
  .${id} .ex-bar { fill: var(--accent-soft); }
  .${id} .ex-t { font: 600 13.5px var(--sans); fill: var(--ink); }
  .${id} .ex-s { font: 600 12px var(--mono); fill: var(--accent-ink); }
  .${id} .ex-m { font: 500 12px var(--sans); fill: var(--ink-2); }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="${id}" viewBox="0 0 520 225" role="img" aria-label="Simulador das oito frases reais de engenharia, com [[layer|camadas]] envolvidas e primeira ação.">
    <rect class="ex-card" x="20" y="18" width="480" height="188" rx="8"/>
    <rect class="ex-bar" x="20" y="18" width="480" height="44" rx="8"/>
    <text data-num class="ex-s" x="38" y="45"></text>
    <text data-layer class="ex-s" x="482" y="45" text-anchor="end"></text>
    <text data-q1 class="ex-t" x="38" y="96"></text>
    <text data-q2 class="ex-m" x="38" y="128"></text>
    <text class="ex-s" x="38" y="164">Primeira ação:</text>
    <text data-act class="ex-t" x="38" y="188"></text>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Frase do exame</div><div class="r-big" data-big></div><div class="r-formula" data-formula></div></div>
    <div class="control"><label for="${id}-p"><span>Escolher frase (1 a 8)</span><output data-p-out></output></label><input data-p id="${id}-p" type="range" min="0" max="7" value="7"></div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("exam-eight-lines", (element, { id, on, announce }) => {
  element.innerHTML = labels(template(id));
  const $ = (s) => element.querySelector(s);

  function update() {
    const i = Number($("[data-p]").value);
    const p = PHRASES[i];
    $("[data-p-out]").textContent = `${i + 1} de 8`;
    $("[data-num]").textContent = `FRASE ${i + 1} DE 8`;
    $("[data-layer]").textContent = p.layer;
    const words = p.quote.split(" ");
    const mid = Math.ceil(words.length / 2);
    $("[data-q1]").textContent = words.slice(0, mid).join(" ");
    $("[data-q2]").textContent = words.slice(mid).join(" ");
    $("[data-act]").textContent = p.act;
    $("[data-big]").textContent = p.short;
    $("[data-formula]").textContent = p.layer;
    $("[data-note]").innerHTML = rich(p.note);
    announce(plain(`${p.short}: ${p.act}. ${p.note}`));
  }

  on(element, "input", update);
  update();
});
