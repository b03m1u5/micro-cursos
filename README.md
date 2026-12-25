<img src="assets/icon.svg" width="64" height="64" alt="">

# micro-cursos

Micro-cursos interativos num site estático: um motor reutilizável (`engine/`) e
cursos em ficheiros de dados (`courses/<slug>/`). A página inicial é o catálogo de
todos os cursos, cada um com o seu progresso e o seu tema.

```sh
node scripts/static-server.mjs   # abre http://127.0.0.1:4173/engine/
```

Para criar um curso novo, usa a skill `micro-curso` (`skills/micro-curso/SKILL.md`).

Ver o `SPEC.md` e o `docs/SPEC-MICRO-CURSO.md` (especificações) e o `AGENTS.md` (estrutura, dados e verificação).

Created in [T3 Code](https://t3.codes).
