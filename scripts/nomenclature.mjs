// Regra de nomenclatura: cada termo aparece sempre como "português (English)". A tabela é o glossary.json do curso.
// Não corre sozinho: é usado por verify-engine.mjs, verify-catalog.mjs e validate-course.mjs.

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const anyCase = (text) => [...text].map((c) => (c.toLowerCase() === c.toUpperCase() ? escape(c) : `[${c.toLowerCase()}${c.toUpperCase()}]`)).join(""); // os títulos usam maiúsculas
const word = (text, flags) => new RegExp(`(?<![\\p{L}\\d])${escape(text)}(?![\\p{L}\\d])`, flags);
const sameWord = ({ pt, en }) => pt.toLowerCase() === en.toLowerCase();

/* Pares [português, inglês] de uma entrada: o nome e as outras flexões. */
const pairsOf = (entry) => [[entry.pt, entry.en], ...Object.entries(entry.forms ?? {})];

/* Devolve check(texto) → lista de problemas, cada um com um pouco do texto à volta. */
export function nomenclature({ terms, names = [] }) {
  const entries = [...terms, ...names], bilingual = entries.filter((entry) => !sameWord(entry));
  const longestFirst = (a, b) => b.text.length - a.text.length;
  const valid = bilingual.flatMap(pairsOf).map(([pt, en]) => ({ text: `${pt} (${en})`, pattern: new RegExp(`(?<![\\p{L}\\d])${anyCase(pt)} \\(${escape(en)}\\)`, "gu") })).sort(longestFirst);
  const single = entries.filter(sameWord).flatMap(pairsOf).map(([pt]) => ({ text: pt, pattern: word(pt, "giu") })).sort(longestFirst);
  const wrong = [
    ...entries.filter(sameWord).flatMap(pairsOf).map(([pt, en]) => ({ text: `${pt} (${en})`, why: "repetido", pattern: new RegExp(`${escape(pt)} \\(${escape(en)}\\)`, "iu") })),
    ...bilingual.flatMap((entry) => pairsOf(entry).flatMap(([pt, en]) => [
      { text: en, why: "só em inglês", pattern: word(en, /^[A-Z\d]{2,}s?$/.test(en) ? "u" : "iu") }, // siglas: só em maiúsculas
      ...(entry.everyday ? [] : [{ text: pt, why: "só em português", pattern: word(pt, "iu") }]), // everyday: também é palavra comum
    ])),
    ...terms.flatMap((term) => (term.avoid ?? []).map((text) => ({ text, why: `forma a evitar, usa “${term.pt} (${term.en})”`, pattern: word(text, "iu") }))),
  ].sort(longestFirst);

  return (source) => {
    let text = String(source).replace(/\s+/g, " ");
    const [repeated, others] = [wrong.filter((w) => w.why === "repetido"), wrong.filter((w) => w.why !== "repetido")];
    const problems = [];
    const search = (list) => {
      for (const { text: name, why, pattern } of list) {
        for (let found = pattern.exec(text); found; found = pattern.exec(text)) {
          problems.push(`“${name}” ${why}: …${text.slice(Math.max(0, found.index - 30), found.index + found[0].length + 30).trim()}…`);
          text = text.slice(0, found.index) + "▪".repeat(found[0].length) + text.slice(found.index + found[0].length);
        }
      }
    };
    search(repeated);
    // Tira primeiro o que está certo. O que sobrar da tabela está errado.
    for (const { pattern } of [...valid, ...single]) text = text.replace(pattern, (match) => "▫".repeat(match.length));
    search(others);
    return problems;
  };
}

/* Parêntesis com palavras dentro de outros parêntesis: "(a corrente (Current))". Os das fórmulas, como (1 − e^(−t/τ)), não contam. */
export function nestedParentheses(source) {
  const text = String(source).replace(/\s+/g, " "), open = [], problems = [];
  [...text].forEach((c, i, all) => {
    if (c === "(") open.push(i);
    if (c !== ")" || !open.length) return;
    const start = open.pop(), inner = all.slice(start, i + 1).join("");
    if (open.length && /\p{L}{2,}/u.test(inner)) problems.push(`parêntesis dentro de parêntesis: …${all.slice(Math.max(0, open.at(-1) - 20), i + 20).join("").trim()}…`);
  });
  return problems;
}

/* Todos os textos de um ficheiro de dados, como [caminho, texto]. Ficam de fora os campos que não são texto
   para o aluno e os que são a própria tabela de termos. */
const NOT_PROSE = new Set(["id", "slug", "file", "status", "lang", "diagramId", "diagramModule", "icon", "term", "show", "unit", "pt", "en", "enLong", "forms", "avoid", "names", "theme", "coverTerm", "coverImage"]);
export const proseOf = (value, where = "") => (typeof value === "string" ? [[where, value]]
  : Object.entries(value ?? {}).filter(([key]) => !NOT_PROSE.has(key)).flatMap(([key, inner]) => proseOf(inner, where ? `${where}.${key}` : key)));

/* Formas pt-BR conhecidas. Os ids em [[capacitor]] não são texto para o aluno: o motor mostra o nome do glossário. */
export const brazilianForms = (text) => (text.replace(/\[\[[a-z0-9-]+/g, "[[").match(/(?<!\p{L})(?:tela|arquivo|usuário|você|capacitor(?!")|elétrons|registrar|contato)(?!\p{L})/giu) ?? []).filter((word) => word !== "Capacitor");

/* Corre no browser: todo o texto que o aluno vê ou ouve dentro de um elemento, um pedaço por linha. */
export function readableText(root) {
  const attributes = ["aria-label", "aria-valuetext", "title", "alt", "placeholder"];
  const drawn = [...root.querySelectorAll("svg text, svg title, svg desc")];
  const joined = new Set(drawn.map((node) => node.textContent)); // o innerText cola as linhas de um rótulo: lêem-se à parte
  const lines = root.innerText.split("\n").filter((line) => !joined.has(line));
  for (const node of drawn) lines.push([...node.childNodes].map((n) => n.textContent).join(" "));
  for (const node of root.querySelectorAll("[aria-live], .sr-only")) lines.push(node.textContent);
  for (const node of [root, ...root.querySelectorAll("*")]) for (const name of attributes) if (node.hasAttribute(name)) lines.push(node.getAttribute(name));
  return [...new Set(lines.map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean))];
}

/* Corre no browser: rótulos do desenho que se sobrepõem ou saem do SVG. */
export function labelCollisions(svg) {
  const frame = svg.getBoundingClientRect(), labels = [], problems = [];
  for (const text of svg.querySelectorAll("text")) {
    if (!text.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    for (const line of text.querySelector("tspan") ? text.querySelectorAll("tspan") : [text]) {
      const box = line.getBoundingClientRect();
      if (box.width && line.textContent.trim()) labels.push({ text, box, name: line.textContent });
    }
  }
  labels.forEach((a, i) => {
    if (a.box.left < frame.left - 1 || a.box.right > frame.right + 1 || a.box.top < frame.top - 1 || a.box.bottom > frame.bottom + 0.5) problems.push(`fora do desenho: ${a.name}`);
    for (const b of labels.slice(i + 1)) {
      const x = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left), y = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
      if (a.text !== b.text && x > 1 && y > a.box.height * 0.28) problems.push(`sobrepostos: ${a.name} × ${b.name}`);
    }
  });
  return problems;
}
