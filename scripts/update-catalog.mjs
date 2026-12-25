#!/usr/bin/env node
// Gera courses/index.json a partir das pastas courses/<slug>/ que têm course.json.
// Um site estático não consegue listar pastas: é este ficheiro que diz ao motor que cursos existem.
// Uso:  node scripts/update-catalog.mjs [--check] [pasta-de-cursos]
//   --check  não escreve: sai com código 1 se o index.json estiver desatualizado
// Mantém a ordem que já existe; os cursos novos entram no fim, por ordem alfabética do slug.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { root } from "./static-server.mjs";

const SLUG = /^[a-z0-9-]+$/;

/* Conteúdo que o index.json deve ter. Lança um erro se um course.json não puder ser lido. */
export function buildCatalog(coursesDir) {
  const slugs = fs.readdirSync(coursesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(coursesDir, entry.name, "course.json")))
    .map((entry) => entry.name)
    .sort();
  let known = [];
  try {
    known = JSON.parse(fs.readFileSync(path.join(coursesDir, "index.json"), "utf8")).courses.map((course) => course.slug);
  } catch { /* ainda não existe ou está estragado: é gerado de novo */ }
  const position = (slug) => (known.includes(slug) ? known.indexOf(slug) : known.length);

  const courses = slugs.sort((a, b) => position(a) - position(b)).map((slug) => {
    if (!SLUG.test(slug)) throw new Error(`${slug}: o nome da pasta só pode ter a-z, 0-9 e -`);
    let course;
    try {
      course = JSON.parse(fs.readFileSync(path.join(coursesDir, slug, "course.json"), "utf8"));
    } catch (error) {
      throw new Error(`${slug}/course.json: ${error.message}`);
    }
    for (const field of ["title", "summary"]) if (typeof course[field] !== "string" || !course[field].trim()) throw new Error(`${slug}/course.json: falta ${field}`);
    return { slug, title: course.title, summary: course.summary };
  });
  return `${JSON.stringify({ courses }, null, 2)}\n`;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const check = args.includes("--check");
  const [dir = path.join(root, "courses")] = args.filter((arg) => arg !== "--check");
  try {
    const file = path.join(dir, "index.json"), next = buildCatalog(dir);
    const current = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
    const list = JSON.parse(next).courses.map((course) => course.slug).join(", ") || "nenhum curso";
    if (current === next) console.log(`OK: ${file} está em dia (${list})`);
    else if (check) {
      console.error(`ERRO: ${file} está desatualizado. Corre: node scripts/update-catalog.mjs`);
      process.exitCode = 1;
    } else {
      fs.writeFileSync(file, next);
      console.log(`Escrito: ${file} (${list})`);
    }
  } catch (error) {
    console.error(`ERRO: ${error.message}`);
    process.exitCode = 1;
  }
}
