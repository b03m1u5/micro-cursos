#!/usr/bin/env node
// Testes de validate-course.mjs, update-catalog.mjs e install-skill-micro-curso.sh. Não usa browser nem rede.
// Uso:  node scripts/test-course-tools.mjs
// Só escreve numa pasta temporária de /tmp, que apaga no fim.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { after, test } from "node:test";
import { root } from "./static-server.mjs";
import { externalRequests, LOCAL_FONTS, validateCourse } from "./validate-course.mjs";

const temp = fs.mkdtempSync("/tmp/micro-cursos-testes.");
after(() => fs.rmSync(temp, { recursive: true, force: true }));

const fixture = (slug) => path.join(root, "scripts/fixtures/courses", slug);
const run = (command, args, options = {}) => spawnSync(command, args, { encoding: "utf8", cwd: root, ...options });
const node = (script, ...args) => run(process.execPath, [path.join(root, "scripts", script), ...args]);

let count = 0;
/* Copia uma fixture válida para /tmp, estraga-a e devolve a pasta. */
function broken(change, slug = "fotografia-analogica") {
  const dir = path.join(temp, `caso-${++count}`, slug);
  fs.cpSync(fixture(slug), dir, { recursive: true });
  change(dir);
  return dir;
}
const write = (file, text) => (dir) => { fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); fs.writeFileSync(path.join(dir, file), text); };
const append = (file, text) => (dir) => fs.appendFileSync(path.join(dir, file), text);
const edit = (file, change) => (dir) => {
  const data = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
  change(data);
  fs.writeFileSync(path.join(dir, file), JSON.stringify(data, null, 2));
};
const course = (change) => edit("course.json", change);
const theme = (change) => edit("theme.json", change);
const LESSON = "lessons/01-abertura-e-velocidade.json";
const lesson = (change) => edit(LESSON, change);
const DIAGRAM = "diagrams/exposure.js";

test("cursos válidos passam com código 0", () => {
  for (const args of [[], ["eletronica-sintetizadores"], [fixture("fotografia-analogica")], [fixture("massa-mae")], [broken(() => {})]]) {
    const { status, stdout, stderr } = node("validate-course.mjs", ...args);
    assert.equal(status, 0, `${args}\n${stdout}${stderr}`);
    assert.match(stdout, /OK: tudo válido/);
  }
});

test("a linha de comandos falha com código 1 e diz o ficheiro e o motivo", () => {
  const { status, stdout } = node("validate-course.mjs", broken(theme((t) => { t.fonts.text = ["Roboto", "sans-serif"]; })));
  assert.equal(status, 1);
  assert.match(stdout, /theme\.json: fonts\.text: “Roboto” não vem com o macOS\/iOS/);
  assert.match(stdout, /FALHOU: 1 problema/);
});

test("um curso que não existe sai com código 2", () => {
  const { status, stderr } = node("validate-course.mjs", "nao-existe");
  assert.equal(status, 2);
  assert.match(stderr, /não encontro um curso/);
});

// Cada caso: [nome, alteração, problema esperado]
const invalid = {
  "pedidos externos": [
    ["URL https num diagrama", append(DIAGRAM, '\nfetch("https://example.com/x.json");'), /exposure\.js: pedido externo proibido — URL externo: https:\/\/example\.com/],
    ["URL sem protocolo", append(DIAGRAM, '\nnew Image().src = "//cdn.example.com/x.png";'), /URL externo sem protocolo/],
    ["URL com barras escapadas no JSON", (dir) => fs.writeFileSync(path.join(dir, LESSON), fs.readFileSync(path.join(dir, LESSON), "utf8").replace("Pensa em", "Vê https:\\/\\/example.com. Pensa em")), /URL externo: https:\/\/example\.com/],
    ["@import remoto num SVG", write("icons/x.svg", '<svg xmlns="http://www.w3.org/2000/svg"><style>@import "fontes.css";</style></svg>'), /icons\/x\.svg: pedido externo proibido — @import/],
    ["imagem remota num SVG", write("icons/x.svg", '<svg xmlns="http://www.w3.org/2000/svg"><image href="http://example.com/a.png"/></svg>'), /URL externo: http:\/\/example\.com/],
    ["script num SVG", write("icons/x.svg", '<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>'), /um SVG não pode ter scripts/],
    ["WebSocket", append(DIAGRAM, "\nconst s = () => new WebSocket(x);"), /API de rede: WebSocket/],
    ["import() dinâmico", append(DIAGRAM, "\nconst m = () => import(x);"), /import\(\) dinâmico/],
    ["import remoto", append(DIAGRAM, '\nimport "https://cdn.example.com/x.js";'), /tem de ser um caminho relativo/],
    ["import de outro curso", append(DIAGRAM, '\nimport "../../eletronica-sintetizadores/diagrams/lib/kit.js";'), /sai da pasta do curso/],
    ["folha de estilos solta", write("extra.css", "body{}"), /extra\.css: tipo de ficheiro não permitido/],
    ["ligação simbólica", (dir) => fs.symlinkSync("/etc/hosts", path.join(dir, "icons/x.svg")), /icons\/x\.svg: é uma ligação simbólica/],
  ],
  "tema": [
    ["fonte online em faces", theme((t) => { t.faces = [{ family: "Roboto", file: "https://fonts.gstatic.com/roboto.woff2" }]; }), /theme\.json: faces\[0\]\.file tem de ser um caminho relativo/],
    ["…e o URL também é apanhado", theme((t) => { t.faces = [{ family: "Roboto", file: "https://fonts.gstatic.com/roboto.woff2" }]; }), /theme\.json: pedido externo proibido/],
    ["Google Fonts no nome", theme((t) => { t.fonts.text = ["https://fonts.googleapis.com/css?family=Roboto", "serif"]; }), /tema inválido — fonts\.text tem um nome de fonte inválido/],
    ["fonte que não está no Mac nem no curso", theme((t) => { t.fonts.display = ["Lobster", "serif"]; }), /“Lobster” não vem com o macOS\/iOS nem está em faces/],
    ["ficheiro de fonte em falta", theme((t) => { t.faces = [{ family: "X", file: "fonts/x.woff2" }]; }), /fonts\/x\.woff2, que não existe/],
    ["ficheiro que não é woff2", (dir) => { write("fonts/x.woff2", "<html>")(dir); write("fonts/OFL.txt", "licença")(dir); theme((t) => { t.faces = [{ family: "X", file: "fonts/x.woff2" }]; })(dir); }, /fonts\/x\.woff2: não é um ficheiro woff2/],
    ["fonte sem licença", (dir) => fs.rmSync(path.join(dir, "fonts/LICENSE-OFL.txt")), /falta o ficheiro \.txt da licença/, "massa-mae"],
    ["uma só família", theme((t) => { t.fonts.text = t.fonts.label = t.fonts.display; }), /precisa de um par/],
    ["cor inválida", theme((t) => { t.colors.page = "white"; }), /colors\.page tem de ser uma cor #rrggbb/],
    ["cor em falta", theme((t) => { delete t.colors.accentInk; }), /colors\.accentInk tem de ser uma cor/],
    ["contraste fraco", theme((t) => { t.colors.ink3 = "#b0b6ba"; }), /contraste insuficiente: ink3 sobre page/],
    ["textura em falta", theme((t) => { t.texture.image = "theme/nada.svg"; }), /theme\/nada\.svg, que não existe/],
    ["campo desconhecido", theme((t) => { t.css = "body{}"; }), /theme\.css não existe/],
    ["sem tema", course((c) => { delete c.theme; }), /course\.json: theme tem de ser um caminho/],
    ["fundo e fontes iguais aos de outro curso", (dir) => { fs.cpSync(fixture("fotografia-analogica"), path.join(path.dirname(dir), "outro"), { recursive: true }); }, /o fundo #e9ecee é igual ao do curso outro/],
    ["tema de base repetido", (dir) => { course((c) => { c.theme = "default"; })(dir); fs.cpSync(path.join(root, "courses/eletronica-sintetizadores"), path.join(path.dirname(dir), "eletronica-sintetizadores"), { recursive: true }); }, /as fontes .* são iguais às do curso eletronica-sintetizadores/],
  ],
  "curso, lições e glossário": [
    ["JSON inválido", write("course.json", "{"), /course\.json: JSON inválido/],
    ["sem resumo para o catálogo", course((c) => { delete c.summary; }), /falta summary/],
    ["sem lições publicadas", course((c) => { c.lessons = [c.lessons[2]]; }), /pelo menos uma lição "published"/],
    ["lições fora de ordem", course((c) => { c.lessons.reverse(); }), /numerada de seguida/],
    ["ficheiro da lição fora do curso", course((c) => { c.lessons[0].file = "../../package.json"; }), /file tem de ser um caminho relativo à pasta do curso/],
    ["ficheiro da lição em falta", (dir) => fs.rmSync(path.join(dir, LESSON)), /01-abertura-e-velocidade\.json, que não existe/],
    ["diagrama sem mount()", write(DIAGRAM, "export const x = 1;"), /não exporta mount\(\)/],
    ["diagrama com erro de sintaxe", append(DIAGRAM, "\nconst = 1;"), /erro de sintaxe/],
    ["import em falta", (dir) => fs.rmSync(path.join(dir, "diagrams/lib/terms.js")), /aponta para um ficheiro que não existe/],
    ["falta um bloco", lesson((l) => { delete l.blocks.applications; }), /blocks tem de ter exatamente/],
    ["só 2 termos-chave", lesson((l) => { l.blocks.mentalModel.terms.pop(); }), /3 termos do glossário/],
    ["sem resposta", lesson((l) => { l.blocks.check.answer = []; }), /precisa de scenario e de answer/],
    ["escolha múltipla", lesson((l) => { l.blocks.check.options = ["a", "b"]; }), /não leva options/],
    ["mini-exercício fora de uma Síntese", lesson((l) => { l.exercise = { title: "X", steps: [{ title: "A" }] }; }), /só as Sínteses têm exercise/],
    ["termo sem entrada no glossário", lesson((l) => { l.blocks.check.scenario += " [[tripod]]"; }), /\[\[tripod\]\] não está no glossário/],
    ["termo só em português", lesson((l) => { l.blocks.check.scenario += " Fecha a abertura."; }), /“abertura” só em português/],
    ["termo só em inglês", lesson((l) => { l.blocks.check.scenario += " Fecha a Aperture."; }), /“Aperture” só em inglês/],
    ["marcação num título", lesson((l) => { l.blocks.diagram.title = "A [[aperture]]"; }), /este campo não aceita/],
    ["pt-BR", lesson((l) => { l.blocks.check.scenario += " Você olha para a tela."; }), /“tela” é pt-BR/],
    ["ponto decimal", lesson((l) => { l.blocks.check.scenario += " São 2.5 s."; }), /fora do formato pt-PT/],
    ["definição em falta", edit("glossary.json", (g) => { delete g.terms[0].definition; }), /term aperture: precisa de definition/],
  ],
};
for (const [group, cases] of Object.entries(invalid)) {
  for (const [name, change, expected, slug] of cases) {
    test(`${group}: ${name} → falha`, () => {
      const problems = validateCourse(broken(change, slug));
      assert.ok(problems.some((problem) => expected.test(problem)), `esperava ${expected}, obtive:\n${problems.join("\n") || "(nenhum problema)"}`);
    });
  }
}

test("dados com tipos errados dão problemas, nunca uma exceção", () => {
  const files = ["course.json", "glossary.json", "theme.json", LESSON];
  for (const file of files) for (const value of ["null", "[]", "5", '"x"', "{}", '{"terms":[null],"names":5,"lessons":[null,5],"phases":{},"blocks":{"mentalModel":null},"colors":[],"faces":{}}']) {
    const problems = validateCourse(broken(write(file, value)));
    assert.ok(problems.length, `${file} = ${value}`);
  }
});

test("uma Síntese precisa do número e do mini-exercício", () => {
  const dir = broken((d) => course((c) => {
    const [first] = c.lessons;
    c.lessons = [1, 2, 3, 4, 5].map((number) => ({ ...first, number, slug: `l${number}` }));
  })(d));
  assert.ok(validateCourse(dir).some((problem) => /lição 5: cada 5\.ª lição é uma Síntese/.test(problem)));
});

test("externalRequests ignora o namespace SVG e aceita caminhos relativos", () => {
  assert.deepEqual(externalRequests('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">'), []);
  assert.deepEqual(externalRequests('fetch(new URL("../../glossary.json", import.meta.url)); // 1/125 // comentário'), []);
  assert.equal(externalRequests("http://www.w3.org/2000/svg/x.js").length, 1);
});

test("update-catalog: descobre as pastas, mantém a ordem e deteta um catálogo desatualizado", () => {
  const dir = path.join(temp, "catalogo");
  fs.mkdirSync(path.join(dir, "sem-curso"), { recursive: true });
  const list = () => JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8")).courses.map((one) => one.slug).join();
  assert.equal(node("update-catalog.mjs", dir).status, 0);
  assert.equal(list(), "", "sem cursos → lista vazia");
  fs.cpSync(fixture("massa-mae"), path.join(dir, "massa-mae"), { recursive: true });
  assert.equal(node("update-catalog.mjs", "--check", dir).status, 1, "--check deteta o curso por registar");
  assert.equal(list(), "", "--check não escreve");
  node("update-catalog.mjs", dir);
  fs.cpSync(fixture("fotografia-analogica"), path.join(dir, "fotografia-analogica"), { recursive: true });
  node("update-catalog.mjs", dir);
  assert.equal(list(), "massa-mae,fotografia-analogica", "o curso novo entra no fim");
  assert.equal(node("update-catalog.mjs", "--check", dir).status, 0);
  fs.writeFileSync(path.join(dir, "massa-mae/course.json"), "{");
  const { status, stderr } = node("update-catalog.mjs", dir);
  assert.equal(status, 1);
  assert.match(stderr, /massa-mae\/course\.json/);
  assert.equal(list(), "massa-mae,fotografia-analogica", "um curso estragado não apaga o catálogo");
});

/* ---------- Skill e instalador ---------- */

const skill = path.join(root, "skills/micro-curso");
const installer = path.join(root, "scripts/install-skill-micro-curso.sh");
const listing = (dir) => fs.readdirSync(dir, { recursive: true }).sort();
/* Nomes, tamanhos e datas de uma pasta real, só para confirmar que não mudou. */
function snapshot(dir) {
  if (!fs.existsSync(dir)) return "não existe";
  const lines = fs.readdirSync(dir, { recursive: true }).sort().map((name) => { const s = fs.lstatSync(path.join(dir, name)); return `${name} ${s.size} ${s.mtimeMs}`; });
  return crypto.createHash("sha256").update(lines.join("\n")).digest("hex");
}

test("SKILL.md: cabeçalho, passos e só comandos e modelos que existem", () => {
  const text = fs.readFileSync(path.join(skill, "SKILL.md"), "utf8");
  assert.match(text, /^---\nname: micro-curso\ndescription: "[^"\n]{100,1024}"\n---\n/);
  for (const [, file] of text.matchAll(/(?<![\w/])((?:scripts|courses\/eletronica-sintetizadores)\/[\w./-]+\.(?:mjs|json|js|sh))/g)) assert.ok(fs.existsSync(path.join(root, file)), `${file} não existe`);
  for (const font of LOCAL_FONTS) assert.ok(text.includes(font), `falta a fonte ${font}`);
  const order = ["### 1. Perguntas", "### 2. Índice proposto", "### 3. Esperar pelo “ok”", "### 4. Gerar", "### 5. Registar no catálogo", "### 6. Validar", "### 7. Entregar"].map((title) => text.indexOf(title));
  assert.ok(order.every((at, i) => at > (order[i - 1] ?? 0)), "passos por ordem");
});

test("instalador: instala em /tmp, atualiza e não toca no perfil real", () => {
  const real = path.join(os.homedir(), ".claude-pessoal/skills");
  const before = snapshot(real);
  const target = path.join(temp, "skills com espaço");
  for (const round of ["instala", "volta a instalar"]) {
    const { status, stdout, stderr } = run(installer, [target]);
    assert.equal(status, 0, `${round}: ${stderr}`);
    assert.ok(stdout.includes(path.join(target, "micro-curso")));
  }
  assert.deepEqual(listing(target), ["micro-curso", ...listing(skill).map((name) => path.join("micro-curso", name))].sort());
  assert.ok(fs.readFileSync(path.join(target, "micro-curso/SKILL.md")).equals(fs.readFileSync(path.join(skill, "SKILL.md"))));
  assert.equal(snapshot(real), before, "~/.claude-pessoal/skills mudou");
});

test("instalador: sem argumentos usa $HOME/.claude-pessoal/skills", () => {
  const home = path.join(temp, "home"); // um HOME falso: o real não é usado
  fs.mkdirSync(home);
  assert.equal(run(installer, [], { env: { ...process.env, HOME: home } }).status, 0);
  assert.ok(fs.existsSync(path.join(home, ".claude-pessoal/skills/micro-curso/SKILL.md")));
});

test("instalador: recusa argumentos errados e pastas que não são esta skill", () => {
  for (const args of [["--ajuda"], ["a", "b"], [""]]) assert.equal(run(installer, args, { cwd: temp }).status, 2, JSON.stringify(args));
  const target = path.join(temp, "ocupada");
  fs.mkdirSync(path.join(target, "micro-curso"), { recursive: true });
  fs.writeFileSync(path.join(target, "micro-curso/SKILL.md"), "---\nname: outra\n---\n");
  const { status, stderr } = run(installer, [target]);
  assert.equal(status, 1);
  assert.match(stderr, /não é esta skill/);
  assert.equal(fs.readFileSync(path.join(target, "micro-curso/SKILL.md"), "utf8"), "---\nname: outra\n---\n");
});
