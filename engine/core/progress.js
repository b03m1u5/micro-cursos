/* Progresso local por curso: { completed: number[], lastVisited: number|null, updatedAt: ISODate|null }.
   Se o localStorage não existir, estiver bloqueado ou cheio, o progresso vive em memória
   durante a sessão. As funções de escrita dizem sempre se ficou mesmo guardado. */

export const progressKey = (slug) => `micro-cursos:${slug}:progress`;

const isLessonNumber = (n) => Number.isInteger(n) && n > 0;

function sanitize(value) {
  return {
    completed: Array.isArray(value?.completed) ? [...new Set(value.completed.filter(isLessonNumber))].sort((a, b) => a - b) : [],
    lastVisited: isLessonNumber(value?.lastVisited) ? value.lastVisited : null,
    updatedAt: typeof value?.updatedAt === "string" ? value.updatedAt : null,
  };
}

function createStore(slug) {
  const key = progressKey(slug);
  let memory = null; // só tem valor enquanto a última escrita não chegou ao localStorage

  function read() {
    if (memory) return sanitize(memory);
    try {
      return sanitize(JSON.parse(localStorage.getItem(key)));
    } catch {
      return sanitize(null);
    }
  }

  function write(progress) {
    const next = { ...progress, updatedAt: new Date().toISOString() };
    try {
      localStorage.setItem(key, JSON.stringify(next));
      memory = null;
      return true;
    } catch {
      memory = next;
      return false;
    }
  }

  return {
    read,
    visit(number) {
      return write({ ...read(), lastVisited: number });
    },
    setCompleted(number, done) {
      const progress = read();
      const others = progress.completed.filter((n) => n !== number);
      return write({ ...progress, completed: done ? [...others, number].sort((a, b) => a - b) : others });
    },
    canPersist() {
      if (memory) return false;
      try {
        localStorage.setItem(`${key}:probe`, "1");
        localStorage.removeItem(`${key}:probe`);
        return true;
      } catch {
        return false;
      }
    },
  };
}

const stores = new Map();

export function progressFor(slug) {
  if (!stores.has(slug)) stores.set(slug, createStore(slug));
  return stores.get(slug);
}
