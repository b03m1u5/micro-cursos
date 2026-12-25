/* Tema de um curso: fundo, cores e par de fontes. A estrutura das páginas é igual em todos os cursos.
   parseTheme() é o único sítio que conhece o formato em bruto do theme.json: usam-no a app e scripts/validate-course.mjs.
   Os valores só chegam ao CSS por setProperty() e FontFace, depois de validados. Sem tema, valem os tokens de styles/tokens.css. */

/* Cor no theme.json → token de CSS. */
const COLORS = {
  page: "--page", paper: "--paper", surface: "--surface-2",
  ink: "--ink", ink2: "--ink-2", ink3: "--ink-3", rule: "--rule",
  accent: "--accent", accentInk: "--accent-ink", accentSoft: "--accent-soft",
};
/* display: títulos · text: texto corrido · label: etiquetas, números e termos em inglês. */
const FONTS = { display: "--display", text: "--sans", label: "--mono" };
const NUMBERS = { // campo → [token, mínimo, máximo]
  headingWeight: ["--h-weight", 300, 800], titleWeight: ["--h1-weight", 300, 800], labelScale: ["--label-scale", 1, 1.25],
};
const TOKENS = [...Object.values(COLORS), ...Object.values(FONTS), ...Object.values(NUMBERS).map(([token]) => token), "--texture", "--texture-size"];

const GENERIC = new Set(["serif", "sans-serif", "monospace"]);
const FAMILY = /^[\p{L}\d]+(?:[ -][\p{L}\d]+)*$/u; // sem aspas, vírgulas nem parêntesis
const WEIGHT = /^[1-9]00(?: [1-9]00)?$/;

function fail(field, rule) {
  throw new TypeError(`${field} ${rule}`);
}
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const isMissing = (value) => value === undefined || value === null;

function section(raw, field, keys) {
  if (!isObject(raw)) fail(field, "tem de ser um objeto");
  for (const key of Object.keys(raw)) if (!keys.includes(key)) fail(`${field}.${key}`, `não existe; usa ${keys.join(", ")}`);
  return raw;
}

function fontStack(list, field) {
  if (!Array.isArray(list) || list.length < 2) fail(field, "tem de ser uma lista com a fonte e a família genérica no fim");
  if (!GENERIC.has(list.at(-1))) fail(field, `tem de acabar em ${[...GENERIC].join(", ")}`);
  for (const name of list.slice(0, -1)) if (typeof name !== "string" || !FAMILY.test(name)) fail(field, `tem um nome de fonte inválido: ${JSON.stringify(name)}`);
  return [...list.slice(0, -1).map((name) => `"${name}"`), list.at(-1)].join(", ");
}

function readFace(face, field) {
  section(face, field, ["family", "file", "weight", "style"]);
  const { family, file, weight = "400", style = "normal" } = face;
  if (typeof family !== "string" || !FAMILY.test(family)) fail(`${field}.family`, "tem de ser o nome de uma fonte");
  if (typeof file !== "string" || !file.endsWith(".woff2")) fail(`${field}.file`, "tem de ser um ficheiro .woff2 do curso");
  if (typeof weight !== "string" || !WEIGHT.test(weight)) fail(`${field}.weight`, 'tem de ser texto, como "400" ou "600 700"');
  if (style !== "normal" && style !== "italic") fail(`${field}.style`, "tem de ser normal ou italic");
  return { family, file, weight, style };
}

/* Devolve { tokens, texture: { image, size } | null, faces } ou lança TypeError com o campo e o motivo.
   Os caminhos (texture.image e faces[].file) ficam por resolver: quem chama passa-os por courseFile(). */
export function parseTheme(raw) {
  section(raw, "theme", ["colors", "texture", "fonts", "faces", ...Object.keys(NUMBERS)]);
  const tokens = {};

  const colors = section(raw.colors, "colors", Object.keys(COLORS));
  for (const [name, token] of Object.entries(COLORS)) {
    if (typeof colors[name] !== "string" || !/^#[0-9a-f]{6}$/i.test(colors[name])) fail(`colors.${name}`, "tem de ser uma cor #rrggbb");
    tokens[token] = colors[name].toLowerCase();
  }
  const fonts = section(raw.fonts, "fonts", Object.keys(FONTS));
  for (const [name, token] of Object.entries(FONTS)) tokens[token] = fontStack(fonts[name], `fonts.${name}`);
  for (const [name, [token, min, max]] of Object.entries(NUMBERS)) {
    if (isMissing(raw[name])) continue;
    if (!Number.isFinite(raw[name]) || raw[name] < min || raw[name] > max) fail(name, `tem de ser um número de ${min} a ${max}`);
    tokens[token] = String(raw[name]);
  }

  let texture = null;
  if (!isMissing(raw.texture)) {
    const { image, size } = section(raw.texture, "texture", ["image", "size"]);
    if (typeof image !== "string" || !/\.(?:svg|png)$/.test(image)) fail("texture.image", "tem de ser um ficheiro .svg ou .png do curso");
    if (!Number.isFinite(size) || size < 2 || size > 1000) fail("texture.size", "tem de ser o lado do padrão em px, de 2 a 1000");
    texture = { image, size };
  }
  if (!isMissing(raw.faces) && !Array.isArray(raw.faces)) fail("faces", "tem de ser uma lista");
  const faces = (raw.faces ?? []).map((face, i) => readFace(face, `faces[${i}]`));
  return { tokens, texture, faces };
}

/* Tema pronto a aplicar. `resolve` transforma um caminho do curso num URL e recusa os que saem da pasta do curso. */
export function resolveTheme(raw, resolve) {
  const { tokens, texture, faces } = parseTheme(raw);
  if (texture) Object.assign(tokens, { "--texture": `url("${resolve(texture.image)}")`, "--texture-size": `${texture.size}px ${texture.size}px` });
  return { tokens, faces: faces.map((face) => ({ ...face, url: resolve(face.file) })) };
}

/* Aplica o tema a um elemento e ao que está lá dentro; sem tema, repõe o de base.
   As fontes só são pedidas quando houver texto que as use. */
const registered = new Set();
export function applyTheme(element, theme) {
  for (const token of TOKENS) {
    const value = theme?.tokens[token];
    if (value === undefined) element.style.removeProperty(token);
    else element.style.setProperty(token, value);
  }
  for (const { family, url, weight, style } of theme?.faces ?? []) {
    if (registered.has(url)) continue;
    registered.add(url);
    document.fonts.add(new FontFace(family, `url("${url}")`, { weight, style, display: "swap" }));
  }
}
