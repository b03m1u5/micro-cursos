/* Nomes dos termos nos diagramas. Vêm de glossary.json, a mesma tabela das lições, e seguem a regra do motor:
   "português (English)". Usa-se a mesma marcação: [[id]] e [[id|flexão]]. Não é um diagrama: não exporta mount(). */
import { TERM_MARKUP, capitalize, plainName, plainTerms, startsSentence, termName } from "../../../../engine/core/terms.js";

/* Sem glossário o diagrama continua a funcionar: os termos ficam com o texto do id, como nas lições. */
const glossary = await fetch(new URL("../../glossary.json", import.meta.url))
  .then((response) => response.json())
  .then(({ terms }) => new Map(terms.map((term) => [term.id, term])))
  .catch(() => new Map());

/* Texto simples: SVG, leitores de ecrã, <label> e botões. */
export const plain = (text) => plainTerms(text, glossary);

/* Um template inteiro. Também leva maiúscula o termo que abre um elemento ou um atributo. */
export const labels = (template) => template.replace(TERM_MARKUP, (whole, id, label, index) => {
  const term = glossary.get(id), before = template.slice(Math.max(0, index - 200), index);
  return term ? plainName(termName(term, { label, capital: startsSentence(before) || /(?:>|=")\s*$/.test(before) })) : label ?? id;
});

/* Nota ao aluno: cada termo abre a sua entrada no glossário (o motor trata do clique e do teclado). */
export const rich = (text) => text.replace(TERM_MARKUP, (whole, id, label, index) => {
  const term = glossary.get(id);
  if (!term) return label ?? id;
  const { pt, en } = termName(term, { label, capital: startsSentence(text.slice(0, index)) });
  return `<span role="button" tabindex="0" class="term" data-term="${id}">${pt}${en ? ` <span class="term-en" lang="en">(${en})</span>` : ""}</span>`;
});

/* Parte um texto em linhas com `max` caracteres no máximo. O inglês entre parêntesis começa uma linha nova, se não couber inteiro na anterior. */
function wrap(text, max) {
  if (text.length <= max) return [text];
  const lines = [];
  for (const piece of text.split(/ (?=\()/)) {
    let line = "";
    for (const word of piece.split(" ")) {
      if (line && `${line} ${word}`.length > max) { lines.push(line); line = word; } else line = line ? `${line} ${word}` : word;
    }
    // O parêntesis só fica na mesma linha se couber inteiro.
    if (lines.length && `${lines.at(-1)} ${line}`.length <= max && line === piece) lines.push(`${lines.pop()} ${line}`); else lines.push(line);
  }
  return lines;
}

/* Rótulo de um desenho, partido em linhas quando não cabe em `max` caracteres. `y` é a base da primeira linha,
   ou da última com up: true. Os avanços são em em, para acompanharem o texto maior dos ecrãs estreitos. */
export function svgText(x, y, text, { max = 99, up = false, attributes = "" } = {}) {
  const lines = wrap(capitalize(plain(text)), max);
  const first = up ? -1.15 * (lines.length - 1) : 0;
  return `<text x="${x}" y="${y}" ${attributes}>${lines.map((line, i) => `<tspan x="${x}" dy="${i ? 1.15 : first}em">${line}</tspan>`).join("")}</text>`;
}
