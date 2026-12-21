/* Renderização segura. Todo o texto passa por escapeHtml antes de chegar ao innerHTML:
   os templates html`...` escapam cada valor interpolado e render() só aceita o resultado deles. */

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ENTITIES[c]);
}

class SafeHtml {
  constructor(markup) { this.markup = markup; }
  toString() { return this.markup; }
}

function toMarkup(value) {
  if (value instanceof SafeHtml) return value.markup;
  if (Array.isArray(value)) return value.map(toMarkup).join("");
  if (value === null || value === undefined || value === false) return "";
  return escapeHtml(value);
}

export function html(strings, ...values) {
  return new SafeHtml(strings.reduce((out, part, i) => out + part + (i < values.length ? toMarkup(values[i]) : ""), ""));
}

export function render(element, content) {
  if (!(content instanceof SafeHtml)) throw new TypeError("render() só aceita conteúdo criado com html`...`");
  element.innerHTML = content.markup;
}

/* Impede a quebra de linha entre um valor e a sua unidade ("19,1 mA") e dentro de intervalos ("5–20"). */
const VALUE_AND_UNIT = /(\d) (?=(?:[pnuµmkM]?(?:V|A|Ah|Ω|W|F|Hz|s)|min|%)(?![\p{L}\d]))/gu;
export const keepUnits = (text) => String(text ?? "").replace(VALUE_AND_UNIT, "$1\u00a0").replace(/(\d)–(?=\d)/g, "$1\u2060–\u2060");

/* Marcação mínima permitida nos textos dos cursos:
     [[id]]          termo do glossário, com o nome em inglês
     [[id|texto]]    termo do glossário, com outro texto
     **texto**       negrito
   Tudo o resto é texto simples. */
const MARKUP = /\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]|\*\*(.+?)\*\*/g;

export function richText(text, glossary) {
  const source = String(text ?? "");
  const parts = [];
  let last = 0;
  for (const match of source.matchAll(MARKUP)) {
    const [whole, termId, label, bold] = match;
    parts.push(keepUnits(source.slice(last, match.index)));
    parts.push(bold === undefined ? termButton(termId, glossary, label) : html`<b>${richText(bold, glossary)}</b>`);
    last = match.index + whole.length;
  }
  parts.push(keepUnits(source.slice(last)));
  return html`${parts}`;
}

export function termButton(termId, glossary, label) {
  const term = glossary.get(termId);
  if (!term) {
    if (glossary.size) console.warn(`Termo sem entrada no glossário: ${termId}`);
    return html`${label ?? termId}`;
  }
  return html`<button type="button" class="term" data-term="${termId}" title="${term.pt} · abrir no glossário">${label ?? term.en}</button>`;
}

/* Um texto ou uma lista de textos → parágrafos. */
export function paragraphs(texts, glossary, className = "") {
  return [texts ?? []].flat().map((text) => html`<p class="${className}">${richText(text, glossary)}</p>`);
}
