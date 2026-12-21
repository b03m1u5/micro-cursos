#!/usr/bin/env node
// Verificação headless dos mockups (Fase 0).
// Uso:  node scripts/verify-mockups.mjs
// Requer playwright-core + um Chromium do Playwright instalado.
// Se o playwright-core não estiver resolúvel, define PLAYWRIGHT_CORE=/caminho/para/node_modules/playwright-core
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";

const require = createRequire(import.meta.url);
const pw = require(process.env.PLAYWRIGHT_CORE || "playwright-core");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mock = (f) => { const [file, q] = f.split("?"); return pathToFileURL(path.join(root, "mockups", file)).href + (q ? "?" + q : ""); };
const shots = path.join(root, "mockups", "screenshots");
fs.mkdirSync(shots, { recursive: true });

const pages = [
  { name: "index", file: "index.html" },
  { name: "index-primeira-visita", file: "index.html?estado=primeira-visita" },
  { name: "index-com-progresso", file: "index.html?estado=progresso-demo" },
  { name: "index-erro-diagrama", file: "index.html?estado=erro-diagrama" },
  { name: "licao-01", file: "licao-01.html" },
  { name: "licao-01-erro-diagrama", file: "licao-01.html?estado=erro-diagrama" },
];
// Opções de estilo (A/B/C) para revisão: capturas extra da lição e do índice
for (const look of ["a", "b", "c"]) {
  pages.push({ name: `estilo-${look}-licao-01`, file: `licao-01.html?estilo=${look}`, look });
  pages.push({ name: `estilo-${look}-index`, file: `index.html?estilo=${look}`, look });
}
pages.push({ name: "estilos", file: "estilos.html" });
const widths = [1440, 390];

const browser = await pw.chromium.launch();
let failures = 0;
const setRange = (page, sel, v) => page.locator(sel).evaluate((el, v) => { el.value = String(v); el.dispatchEvent(new Event("input", { bubbles: true })); }, v);
const fail = (m) => { failures++; console.log("  ✗ " + m); };
const ok = (m) => console.log("  ✓ " + m);

for (const w of widths) {
  for (const p of pages) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w > 600 ? 900 : 844 }, deviceScaleFactor: w > 600 ? 1 : 2 });
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(mock(p.file), { waitUntil: "load" });
    await page.waitForTimeout(300);
    console.log(`${p.name} @ ${w}px`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const fontOk = await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check(`16px "IBM Plex Sans"`) && [...document.fonts].some((f) => f.family.includes("Plex") && f.status === "loaded"); });
    fontOk ? ok("IBM Plex carregada localmente") : fail("IBM Plex não carregou");
    if (p.look) { const l = await page.evaluate(() => document.documentElement.dataset.look); l === p.look ? ok(`estilo ${l.toUpperCase()} aplicado`) : fail(`estilo ${l} ≠ ${p.look}`); }
    overflow > 0 ? fail(`scroll horizontal de ${overflow}px`) : ok("sem scroll horizontal");

    if (p.name === "licao-01") {
      // Interação real com o diagrama: V e R → I = V/R
      const read = () => page.locator("[data-i]").textContent();
      (await read()) === "19,1 mA" ? ok("estado inicial 9 V / 470 Ω = 19,1 mA") : fail("estado inicial: " + (await read()));
      await setRange(page, "[data-v]", 12);
      const iAt12 = await read();
      iAt12 === "25,5 mA" ? ok("V=12 V → " + iAt12) : fail("V=12 V → " + iAt12);
      await setRange(page, "[data-r]", 1000);
      const iMaxR = await read();
      iMaxR === "1,20 mA" ? ok("R=10 kΩ → " + iMaxR) : fail("R=10 kΩ → " + iMaxR);
      await page.locator("[data-switch]").click();
      const iOpen = await read();
      iOpen === "0,00 mA" ? ok("interruptor aberto → " + iOpen) : fail("interruptor aberto → " + iOpen);
      await page.locator("[data-reset]").click();
      (await read()) === "19,1 mA" ? ok("Repor volta a 19,1 mA") : fail("Repor: " + (await read()));
      const sound = await page.locator("[data-sound]").getAttribute("aria-pressed");
      sound === "false" ? ok("som desligado por omissão") : fail("som ligado por omissão");
      const a = await page.evaluate(() => [...document.querySelectorAll(".ol-dots circle")].map((c) => c.getAttribute("cx") + "," + c.getAttribute("cy")).join("|"));
      await page.waitForTimeout(400);
      const b = await page.evaluate(() => [...document.querySelectorAll(".ol-dots circle")].map((c) => c.getAttribute("cx") + "," + c.getAttribute("cy")).join("|"));
      a !== b ? ok("pontos de carga animados") : fail("pontos de carga parados");
      // glossário
      await page.locator('.term[data-term="voltage"]').first().click();
      await page.waitForTimeout(350);
      (await page.evaluate(() => document.body.classList.contains("glossary-open"))) ? ok("termo abre o glossário") : fail("glossário não abriu");
      await page.locator("#gl-q").fill("tensao");
      const n = await page.locator(".gl-item").count();
      n >= 1 ? ok(`pesquisa "tensao" (sem acento) → ${n} termos`) : fail("pesquisa PT sem resultados");
      await page.locator("#gl-q").fill("capacitor");
      (await page.locator("#gl-capacitor").count()) === 1 ? ok('pesquisa EN "capacitor" encontra Condensador') : fail("pesquisa EN falhou");
      if (w === 390) await page.screenshot({ path: path.join(shots, `glossario-${w}.png`) });
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
      // progresso
      await page.locator("#done-btn").click();
      await page.goto(mock("index.html"));
      await page.waitForTimeout(200);
      const done = await page.locator("#pg-done").textContent();
      done === "1" ? ok("progresso persistido em localStorage (1/10)") : fail("progresso: " + done);
      await page.evaluate(() => localStorage.clear());
      await page.goto(mock(p.file));
      await page.waitForTimeout(300);
    }
    if (p.name === "licao-01-erro-diagrama") {
      (await page.locator(".diagram-fallback").isVisible()) ? ok("fallback de erro visível") : fail("fallback não visível");
    }
    if (p.name === "index") {
      const rows = await page.locator(".lesson-row").count();
      rows === 10 ? ok("10 lições na Fase 1") : fail(`${rows} lições`);
      const soon = await page.locator(".soon-list li").count();
      soon === 30 ? ok("30 lições 'Em breve'") : fail(`${soon} em breve`);
    }
    errors.length ? fail("erros de consola: " + errors.join(" | ")) : ok("0 erros de consola");
    await page.screenshot({ path: path.join(shots, `${p.name}-${w}.png`), fullPage: true });
    await ctx.close();
  }
}
await browser.close();
console.log(failures ? `\nFALHOU: ${failures} verificação(ões)` : "\nOK: todas as verificações passaram");
process.exit(failures ? 1 : 0);
