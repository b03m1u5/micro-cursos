/* Glossário PT/EN num painel lateral. Usa <dialog>: o foco fica preso no painel
   e volta ao elemento de origem quando fecha. */
import { html, keepUnits, render } from "../core/html.js";
import { plainName, plainTerms, termName } from "../core/terms.js";

const ICON_SEARCH = html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;
const ICON_CLOSE = html`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`;

/* Sem maiúsculas, acentos, apóstrofos nem parêntesis; hífenes contam como espaços. */
export function normalize(text) {
  return String(text ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f'’()]/g, "").replace(/[-\s]+/g, " ").trim();
}

const namesOf = (term) => [term.pt, term.en, term.enLong, ...Object.entries(term.forms ?? {}).flat(), plainName(termName(term))].filter(Boolean).map(normalize);

/* Alfabética pela língua escolhida; a outra desempata nomes iguais. */
const byName = (order) => (a, b) => (order === "en"
  ? a.en.localeCompare(b.en, "en") || a.pt.localeCompare(b.pt, "pt")
  : a.pt.localeCompare(b.pt, "pt") || a.en.localeCompare(b.en, "en"));

/* Procura nos nomes em português e em inglês e na definição. Primeiro os nomes iguais ao que se escreveu,
   depois os nomes que o contêm, as definições e por fim as entradas com todas as palavras; dentro de cada grupo, por ordem alfabética. */
export function searchTerms(terms, query, order = "pt") {
  const needle = normalize(query);
  const rank = (term) => {
    const names = namesOf(term);
    if (names.includes(needle)) return 0;
    if (names.some((name) => name.includes(needle))) return 1;
    const definition = normalize(term.definition);
    if (definition.includes(needle)) return 2;
    const everything = `${names.join(" ")} ${definition}`;
    return needle.split(" ").every((word) => everything.includes(word)) ? 3 : 4;
  };
  return terms
    .map((term) => ({ term, rank: needle ? rank(term) : 0 }))
    .filter((found) => found.rank < 4)
    .sort((a, b) => a.rank - b.rank || byName(order)(a.term, b.term))
    .map((found) => found.term);
}

function termItem(term) {
  const { pt, en } = termName(term, { capital: true });
  return html`
    <li class="gl-item" id="gl-${term.id}" tabindex="-1">
      <div class="gl-terms">
        <span class="gl-name"><span class="gl-pt">${pt}</span>${en && html` <span class="gl-en" lang="en">(${en})</span>`}</span>
        ${term.unit && html`<span class="gl-unit">${term.unit}</span>`}
      </div>
      ${term.enLong && html`<div class="gl-long">${term.en} = <span lang="en">${term.enLong}</span></div>`}
      <p class="gl-def">${keepUnits(term.definition)}</p>
      ${term.lesson > 0 && html`<div class="gl-lesson">Tratado na Lição ${term.lesson}</div>`}
    </li>`;
}

function countLabel(count, searching) {
  const noun = count === 1 ? "1 termo" : `${count} termos`;
  if (!searching) return `${noun} no glossário`;
  return `${noun} ${count === 1 ? "encontrado" : "encontrados"}`;
}

export function createGlossary(dialog) {
  let terms = [];
  let order = "pt";

  render(dialog, html`
    <div class="drawer-head">
      <div class="row">
        <div><div class="eyebrow">PT · EN</div><h2 id="gl-title">Glossário</h2></div>
        <button class="icon-btn" type="button" data-close aria-label="Fechar glossário">${ICON_CLOSE}</button>
      </div>
      <div class="search">${ICON_SEARCH}<label class="sr-only" for="gl-q">Pesquisar no glossário</label>
        <input id="gl-q" type="search" placeholder="Pesquisa em português ou inglês…" autocomplete="off"></div>
      <div class="gl-tools">
        <div class="gl-count" aria-live="polite"></div>
        <div class="gl-order" role="group" aria-label="Ordenar o glossário"><span>Ordem:</span>
          <button type="button" data-order="pt" aria-pressed="true">Português</button><button type="button" data-order="en" aria-pressed="false">Inglês</button></div>
      </div>
    </div>
    <ul class="gl-list"></ul>`);

  const input = dialog.querySelector("#gl-q");
  const list = dialog.querySelector(".gl-list");
  const count = dialog.querySelector(".gl-count");
  const close = () => { if (dialog.open) dialog.close(); };

  function renderList() {
    const query = input.value.trim();
    const found = searchTerms(terms, query, order);
    count.textContent = countLabel(found.length, Boolean(query));
    render(list, found.length
      ? html`${found.map(termItem)}`
      : html`<li class="gl-empty">Nenhum termo encontrado para “${query}”.<br>Tenta o termo em português ou em inglês.</li>`);
    list.scrollTop = 0;
  }

  input.addEventListener("input", renderList);
  const orderButtons = [...dialog.querySelectorAll("[data-order]")];
  for (const button of orderButtons) {
    button.addEventListener("click", () => {
      order = button.dataset.order;
      for (const other of orderButtons) other.setAttribute("aria-pressed", String(other === button));
      renderList();
    });
  }
  dialog.querySelector("[data-close]").addEventListener("click", close);
  dialog.addEventListener("click", (event) => { if (event.target === dialog) close(); }); // clique fora do painel
  // Sem isto, o primeiro Escape num campo de pesquisa preenchido só limpa o texto.
  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    close();
  });

  return {
    close,
    // As definições também podem citar termos: aqui aparecem como texto simples, com o nome completo.
    setTerms(glossary) { terms = [...glossary.values()].map((term) => ({ ...term, definition: plainTerms(term.definition, glossary) })); },
    open(termId) {
      input.value = "";
      renderList();
      if (!dialog.open) dialog.showModal();
      const item = termId && document.getElementById(`gl-${termId}`);
      if (!item) return input.focus();
      item.scrollIntoView({ block: "center" });
      item.classList.add("flash");
      item.focus({ preventScroll: true });
    },
  };
}
