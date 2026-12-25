/* Router por hash: #/ (catálogo), #/<slug> (índice do curso) e #/<slug>/licao/<n> (lição). */

export const CATALOG_HREF = "#/";
export const courseHref = (slug) => `#/${encodeURIComponent(slug)}`;
export const lessonHref = (slug, number) => `${courseHref(slug)}/licao/${number}`;

export function parseHash(hash) {
  let parts;
  try {
    parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    return { view: "not-found" };
  }
  const [slug, section, number, ...rest] = parts;
  if (!slug) return { view: "home" };
  if (!section) return { view: "course", slug };
  if (section === "licao" && /^[1-9]\d*$/.test(number ?? "") && !rest.length) return { view: "lesson", slug, number: Number(number) };
  return { view: "not-found", slug };
}

export function startRouter(onRoute) {
  window.addEventListener("hashchange", () => onRoute(parseHash(location.hash), { initial: false }));
  onRoute(parseHash(location.hash), { initial: true });
}
