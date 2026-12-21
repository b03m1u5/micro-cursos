/* Registo de diagramas: carrega o módulo ES indicado pelo curso (diagramModule)
   e devolve o componente registado para o id da lição.

   Um componente exporta mount(element, { lang, reducedMotion, audio }) -> { destroy() }.
     lang           etiqueta de língua para formatar números (ex.: "pt-PT")
     reducedMotion  true quando o utilizador pede menos movimento
     audio          true quando o componente pode oferecer som. O som começa sempre desligado. */
import { courseFile } from "../core/data.js";

const components = new Map(); // "<slug>/<id>" -> Promise<componente>
const failedAttempts = new Map();

export function loadDiagram(course, lesson) {
  const { diagramId, diagramModule } = lesson;
  if (!diagramId || !diagramModule) return Promise.reject(new Error(`Diagrama não registado: ${diagramId || "(sem id)"}`));

  const key = `${course.slug}/${diagramId}`;
  if (!components.has(key)) {
    const attempt = failedAttempts.get(key) ?? 0;
    const component = importComponent(course.slug, diagramModule, attempt);
    component.catch(() => {
      components.delete(key);
      failedAttempts.set(key, attempt + 1);
    });
    components.set(key, component);
  }
  return components.get(key);
}

async function importComponent(slug, path, attempt) {
  const url = courseFile(slug, path);
  // Alguns browsers memorizam um import() falhado; o sufixo obriga a um novo pedido.
  const module = await import(attempt ? `${url}?tentativa=${attempt}` : url);
  if (typeof module.mount !== "function") throw new Error(`O módulo ${path} não exporta mount()`);
  return module;
}
