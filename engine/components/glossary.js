/* Glossário PT/EN num painel lateral. Usa <dialog>: o foco fica preso no painel
   e volta ao elemento de origem quando fecha. */
import { html, keepUnits, render } from "../core/html.js";

const ICON_SEARCH = html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;
const ICON_CLOSE = html`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`;

/* Sem maiúsculas, acentos nem apóstrofos; hífenes contam como espaços. */
export function normalize(text) {
  return String(text ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f'’]/g, "").replace(/[-\s]+/g, " ").trim();
}

/* Procura no termo EN, no termo PT e na definição. O termo exato aparece primeiro; o resto por ordem alfabética. */
export function searchTerms(terms, query) {
  const needle = normalize(query);
  const isExact = (term) => normalize(term.en) === needle || normalize(term.pt) === needle;
  return terms
    .filter((term) => [term.en, term.pt, term.definition].some((field) => normalize(field).includes(needle)))
    .sort((a, b) => isExact(b) - isExact(a) || a.en.localeCompare(b.en, "en"));
}

function termItem(term) {
  return html`
    <li class="gl-item" id="gl-${term.id}" tabindex="-1">
      <div class="gl-terms">
        <span class="gl-en" lang="en">${term.en}</span>
        ${term.pt !== term.en && html`<span class="gl-pt">${term.pt}</span>`}
        ${term.unit && html`<span class="gl-unit">${term.unit}</span>`}
      </div>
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

  render(dialog, html`
    <div class="drawer-head">
      <div class="row">
        <div><div class="eyebrow">PT · EN</div><h2 id="gl-title">Glossário</h2></div>
        <button class="icon-btn" type="button" data-close aria-label="Fechar glossário">${ICON_CLOSE}</button>
      </div>
      <div class="search">${ICON_SEARCH}<label class="sr-only" for="gl-q">Pesquisar no glossário</label>
        <input id="gl-q" type="search" placeholder="Pesquisa em português ou inglês…" autocomplete="off"></div>
      <div class="gl-count" aria-live="polite"></div>
    </div>
    <ul class="gl-list"></ul>`);

  const input = dialog.querySelector("#gl-q");
  const list = dialog.querySelector(".gl-list");
  const count = dialog.querySelector(".gl-count");
  const close = () => { if (dialog.open) dialog.close(); };

  function renderList() {
    const query = input.value.trim();
    const found = searchTerms(terms, query);
    count.textContent = countLabel(found.length, Boolean(query));
    render(list, found.length
      ? html`${found.map(termItem)}`
      : html`<li class="gl-empty">Nenhum termo encontrado para “${query}”.<br>Tenta o termo em inglês ou em português.</li>`);
    list.scrollTop = 0;
  }

  input.addEventListener("input", renderList);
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
    setTerms(glossary) { terms = [...glossary.values()]; },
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
