/* Nome de um termo do glossário tal como o aluno o lê: "português (English)".
   É a única regra de nomenclatura da aplicação: usam-na as lições, o glossário e os diagramas dos cursos.

   Um termo tem `pt` e `en`. Com `forms` ({ "plural": "Plural form" }) indica o par inglês de um plural ou de outra flexão.
   Quando `pt` e `en` são a mesma palavra, aparece só ela, sem parêntesis. */

/* [[id]] usa o nome do glossário; [[id|texto]] usa outra flexão em português. */
export const TERM_MARKUP = /\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g;

export const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const uncapitalize = (text) => text.charAt(0).toLowerCase() + text.slice(1);

/* Devolve { pt, en }. `en` é null quando não há nada a acrescentar ao português. */
export function termName(term, { label, capital = false } = {}) {
  const pt = label ?? term.pt;
  const en = term.forms?.[pt] ?? term.forms?.[uncapitalize(pt)] ?? term.en;
  const same = term.pt.toLowerCase() === term.en.toLowerCase();
  return { pt: capital ? capitalize(pt) : pt, en: same ? null : en };
}

/* Um termo leva maiúscula no início do texto e depois de um ponto final, de interrogação ou de exclamação. */
export const startsSentence = (before) => /(?:^|[.!?…]["”»)]*\s)\s*["“«(]*$/.test(before);

export const plainName = (name) => (name.en ? `${name.pt} (${name.en})` : name.pt);

/* Texto simples: troca cada [[id]] pelo nome completo. Um id desconhecido fica à vista, sem partir a página. */
export function plainTerms(text, glossary) {
  const source = String(text ?? "");
  return source.replace(TERM_MARKUP, (whole, id, label, index) => {
    const term = glossary.get(id);
    return term ? plainName(termName(term, { label, capital: startsSentence(source.slice(0, index)) })) : label ?? id;
  });
}
