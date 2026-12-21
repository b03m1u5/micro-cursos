#!/usr/bin/env node
// Servidor HTTP estático local, sem dependências. Só escuta em 127.0.0.1.
// Uso:  node scripts/static-server.mjs [porta]     → http://127.0.0.1:4173/engine/
import http from "node:http";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8",
};

// `resolve(pathname)` permite aos testes servir outro ficheiro (caminho absoluto) ou conteúdo ({ json }).
export function startServer({ port = 0, resolve = () => null } = {}) {
  const server = http.createServer(async (request, response) => {
    try {
      // Um separador codificado só passaria a "/" depois de o URL estar normalizado, escapando ao tratamento de "..".
      if (/%2f|%5c/i.test(request.url.split("?")[0])) return response.writeHead(400, { "content-type": TYPES[".txt"] }).end("400");
      let pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
      if (pathname.endsWith("/")) pathname += "index.html";
      const override = resolve(pathname);
      if (override?.json) return response.writeHead(200, { "content-type": TYPES[".json"] }).end(JSON.stringify(override.json));
      const file = override ?? path.join(root, pathname);
      if (!file.startsWith(root + path.sep)) throw new Error("fora da raiz");
      const body = await readFile(file);
      response.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-cache" }).end(body);
    } catch {
      response.writeHead(404, { "content-type": TYPES[".txt"] }).end("404");
    }
  });
  return new Promise((done, fail) => {
    server.once("error", fail);
    server.listen(port, "127.0.0.1", () => done({ origin: `http://127.0.0.1:${server.address().port}`, close: () => server.close() }));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { origin } = await startServer({ port: Number(process.argv[2] ?? 4173) });
  console.log(`micro-cursos em ${origin}/engine/  (Ctrl+C para parar)`);
}
