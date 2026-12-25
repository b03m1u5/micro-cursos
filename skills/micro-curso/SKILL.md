---
name: micro-curso
description: "Cria um micro-curso interativo novo no projeto micro-cursos do Nuno, sobre qualquer tema, no mesmo formato do curso de Eletrónica & Sintetizadores: lições de 10–15 minutos, diagramas para mexer, “Ver resposta” e progresso guardado. Usar quando o Nuno pede um micro-curso («cria um micro-curso de X», «quero um curso novo sobre X», «faz um micro-curso», 'make a micro-course on X') ou quer continuar um que já existe («acrescenta lições ao micro-curso de X»). Não usar para guias com o método da árvore (skill arvore-aprendizagem), para treino por perguntas (skill socratic-tutor) nem para perguntas soltas («o que é X?»)."
---

# Micro-curso

Levas o Nuno de um tema a um curso pronto a abrir no browser. O motor já existe: tu escreves só a pasta `courses/<slug>/` e o registo no catálogo.

## Onde trabalhas

A raiz do projeto é a pasta que tem `engine/`, `courses/` e `scripts/validate-course.mjs`:

1. a pasta desta conversa, se for o projeto micro-cursos ou um worktree dele;
2. senão, `/Users/nunogomes/.t3/projects/micro-cursos`.

Se nenhuma tiver `scripts/validate-course.mjs`, diz isso ao Nuno e para. Todos os caminhos abaixo são relativos à raiz. Lê o `AGENTS.md` antes de escrever.

## Limites

- Cria e altera só `courses/<slug>/` e `courses/index.json` (este através do script). Não mexas em `engine/`, `scripts/`, `mockups/` nem noutros cursos.
- Nunca uses a porta 4173 nem pares processos nela: é o servidor do Nuno. Os verificadores já escolhem uma porta livre.
- Sem commit, push nem publicação, a não ser que o Nuno peça. Nunca faças commit no `main`.
- Nenhum pedido externo no curso: sem CDN, sem fontes online, sem imagens da web, sem URLs `http(s)`.
- Não inventes factos nem números. Se tiveres dúvidas, confirma na web antes de escrever ou deixa de fora.

## Fluxo

Segue estes passos por ordem. **Não cries nenhum ficheiro antes do “ok” do passo 3.**

### 1. Perguntas

Faz 3 perguntas, **uma por mensagem**, e espera pela resposta antes da seguinte. Cada uma leva 2–4 opções curtas e aceita resposta livre. Se o pedido já responder a uma, salta-a. Nunca respondas por ele.

1. **Nível:** o que já sabe do tema?
2. **Objetivo prático:** o que quer conseguir fazer no fim?
3. **Foco:** que parte do tema interessa mais, ou o que fica de fora?
4. (Opcional) Só se mudar o curso: material que tem em casa ou número de lições.

### 2. Índice proposto

Mostra na conversa, sem criar ficheiros:

- título, resumo de uma frase e slug;
- as fases e as lições numeradas: título “Português (English)”, uma linha com o que se aprende, os minutos e a ideia do diagrama;
- as Sínteses (lições 5, 10, …);
- o tema visual: fundo, cor de destaque e par de fontes.

Por omissão, propõe 5 a 8 lições. Lições para mais tarde podem ficar como “Em breve”.

### 3. Esperar pelo “ok”

Termina com «Posso gerar o curso?» e para. Se ele pedir mudanças, mostra o índice corrigido e volta a perguntar. Só avanças com um “ok” claro a este índice.

### 4. Gerar `courses/<slug>/`

Confirma primeiro que `courses/<slug>/` não existe. Se existir, pergunta se é para continuar esse curso; nunca escrevas por cima.

Escreve por esta ordem: `glossary.json`, `course.json`, tema, lições, diagramas, ícones. O esquema está mais abaixo. Copia a forma destes modelos:

| O quê | Modelo |
|---|---|
| Lição | `courses/eletronica-sintetizadores/lessons/01-tensao-corrente-resistencia.json` |
| Síntese com mini-exercício | `courses/eletronica-sintetizadores/lessons/05-sintese-1-dimmer-e-breadboard.json` |
| Curso pequeno completo, com tema próprio | `scripts/fixtures/courses/fotografia-analogica/` |
| Tema com fonte incluída | `scripts/fixtures/courses/massa-mae/theme.json` |

### 5. Registar no catálogo

```sh
node scripts/update-catalog.mjs
```

### 6. Validar

```sh
node scripts/validate-course.mjs <slug>
PLAYWRIGHT_CORE=<caminho>/playwright-core CHROMIUM_PATH=<caminho>/chrome-headless-shell node scripts/verify-catalog.mjs
```

O primeiro confirma os ficheiros. O segundo abre todas as lições no browser a 1440 px e 390 px. Para encontrar os caminhos:

```sh
ls -d ~/.npm/_npx/*/node_modules/playwright-core
ls ~/Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell
```

Corrige o curso, nunca os verificadores, até os dois saírem com código 0. Se algum não puder correr, diz qual e porquê; não digas que está validado.

Lê também cada lição como aluno: a analogia explica mesmo, as contas estão certas e a resposta responde ao cenário. Os scripts não veem isso.

### 7. Entregar

Diz em poucas linhas: título, número de lições, resultado das duas verificações e o link:

`http://127.0.0.1:4173/engine/#/<slug>`

- Se trabalhaste na pasta principal, junta: «Se o servidor não estiver ligado, corre `node scripts/static-server.mjs` em `<raiz>`.»
- Se trabalhaste num worktree, o servidor da porta 4173 não mostra este curso. Dá antes o comando `cd <raiz> && node scripts/static-server.mjs 4180` e o link com a porta 4180. Avisa que o progresso é guardado por endereço: o que fizer na 4180 não aparece na 4173.

## Como se escreve

- Português europeu, tratamento por *tu*, frases curtas. Nunca pt-BR: *ecrã*, *ficheiro*, *utilizador*, *registar*.
- **Cada termo técnico aparece sempre como “português (English)”.** Nos textos escreves `[[id]]` e o motor põe o nome do glossário: `[[voltage]]` → “tensão (Voltage)”. Noutra flexão, `[[voltage|tensões]]`, com o par em `forms`.
- Os campos sem marcação levam o nome por extenso, à mão: `title`, `shortTitle`, `materials`, `summary`, `area`. O `title` das ligações (`applications.items[]`) aceita marcação.
- Nunca uses um termo do glossário só em português ou só em inglês, nem dentro de outros parêntesis.
- Marcação permitida: `[[id]]`, `[[id|flexão]]` e `**negrito**`.
- Números em pt-PT: `19,1 mA`, `4,5 h`, `24 °C`.

Cada lição tem sempre 4 blocos, por esta ordem:

1. **Modelo mental:** uma analogia do dia a dia e 3 termos-chave.
2. **Ligações:** 2 situações concretas da vida real do tema.
3. **Diagrama interativo:** mexe-se num controlo e vê-se a causa e o efeito.
4. **Verificação prática:** um cenário realista com “Ver resposta”. Nunca escolha múltipla.

Cada 5.ª lição é uma Síntese: junta as anteriores e tem um mini-exercício opcional de 20 minutos.

## Esquema dos ficheiros

```
courses/<slug>/          slug só com a-z, 0-9 e -
  course.json
  glossary.json
  theme.json
  theme/                 textura (.svg ou .png)
  fonts/                 só se incluíres fontes: .woff2 e a licença .txt
  icons/                 capa.svg e ícones das ligações
  lessons/NN-<slug>.json
  diagrams/<id>.js
  diagrams/lib/          cópias de kit.js e terms.js
```

Tipos permitidos: `.json .js .svg .png .woff2 .txt`. Os caminhos são relativos à pasta do curso, sem acentos nem `..`.

### `course.json`

```json
{
  "title": "Fotografia Analógica",
  "lang": "pt-PT",
  "area": "Fotografia · película",
  "summary": "Uma frase para o cartão do catálogo.",
  "coverTerm": "aperture",
  "coverImage": "icons/capa.svg",
  "theme": "theme.json",
  "intro": "Parágrafo do índice do curso. Aceita [[id]].",
  "welcome": { "title": "…", "format": [{ "title": "Modelo mental", "text": "…" }], "note": "…" },
  "phases": [{ "number": 1, "title": "Expor bem" }],
  "lessons": [
    { "number": 1, "slug": "abertura", "title": "Abertura (Aperture)", "phase": 1, "status": "published", "minutes": 12,
      "file": "lessons/01-abertura.json", "diagramId": "exposure", "diagramModule": "diagrams/exposure.js" },
    { "number": 2, "slug": "negativo", "title": "O negativo (Negative)", "phase": 1, "status": "coming-soon",
      "file": null, "diagramId": null, "diagramModule": null }
  ]
}
```

- `coverTerm` é um id do glossário. `coverImage` é um desenho de linha de 84 × 56, com a cor `ink` do tema.
- `welcome` é opcional; se existir, `format` tem os 4 blocos.
- As lições são numeradas de seguida. As múltiplas de 5 levam `"synthesis": 1`, `2`, …
- `minutes`: de 5 a 20.

### `glossary.json`

```json
{
  "terms": [
    { "id": "aperture", "pt": "abertura", "en": "Aperture", "forms": { "aberturas": "Apertures" }, "unit": "f/", "lesson": 1, "definition": "…" }
  ],
  "names": [{ "pt": "tripé", "en": "Tripod" }]
}
```

- `pt` em minúsculas. `lesson` é a lição que ensina o termo. Opcionais: `forms`, `unit`, `enLong` (significado de uma sigla) e `avoid` (formas proibidas).
- `names` é opcional: pares sem definição própria. `"everyday": true` marca uma palavra que também é comum em português.
- Se a palavra é igual nas duas línguas, põe-na igual em `pt` e `en`: aparece só uma vez.

### `lessons/NN-<slug>.json`

```json
{
  "number": 1,
  "slug": "abertura",
  "materials": "Sem material: só o browser",
  "blocks": {
    "mentalModel": { "title": "Modelo mental", "analogy": "…", "terms": [{ "term": "aperture", "text": "…" }] },
    "applications": { "title": "Na câmara", "shortTitle": "Na câmara", "items": [{ "icon": "icons/retrato.svg", "title": "…", "text": "…" }] },
    "diagram": { "title": "…", "shortTitle": "Diagrama", "intro": "…", "caption": "…", "fallback": "…" },
    "check": { "title": "Verificação prática", "shortTitle": "Verificação", "scenario": "…", "answer": ["…"] }
  }
}
```

- `number` e `slug` iguais aos do `course.json`. `terms` tem 3 entradas e `items` tem 2; `icon` é opcional.
- `fallback` descreve o diagrama em texto, para quando ele não puder ser mostrado.
- Só as Sínteses têm `exercise`, ao lado de `blocks`: `title`, `minutes`, `materials[]`, `safety`, `steps[]` (`title`, `text`, `minutes`) e `answer`.

### `theme.json`

```json
{
  "colors": {
    "page": "#e9ecee", "paper": "#fbfcfc", "surface": "#eef1f2",
    "ink": "#17191b", "ink2": "#3a3f43", "ink3": "#5d646a", "rule": "#cbd1d5",
    "accent": "#c22a1c", "accentInk": "#a11d12", "accentSoft": "#fbeae7"
  },
  "texture": { "image": "theme/grao.svg", "size": 180 },
  "fonts": {
    "display": ["Futura", "Century Gothic", "sans-serif"],
    "text": ["Avenir Next", "Segoe UI", "sans-serif"],
    "label": ["Futura", "Century Gothic", "sans-serif"]
  },
  "faces": [],
  "headingWeight": 500, "titleWeight": 500, "labelScale": 1
}
```

- **Cores:** todas obrigatórias, em `#rrggbb`. `page` é o fundo, `paper` os cartões, `surface` as zonas de destaque, `accentInk` os links. O validador exige contraste legível.
- **Textura:** opcional, um padrão repetível e discreto. `size` é o lado em px.
- **Fontes:** `display` nos títulos, `text` no texto, `label` nas etiquetas. Pelo menos duas famílias diferentes; a lista acaba em `serif`, `sans-serif` ou `monospace`.
- A primeira fonte de cada lista tem de funcionar offline. Ou vem com o macOS e o iOS: American Typewriter, Avenir, Avenir Next, Baskerville, Charter, Cochin, Didot, Futura, Georgia, Gill Sans, Helvetica Neue, Hoefler Text, Iowan Old Style, Menlo, Optima, Palatino, Rockwell, Trebuchet MS, Verdana. Ou está incluída no curso, em `faces`: `{ "family": "Nome", "file": "fonts/nome.woff2", "weight": "400" }`, com a licença `.txt` ao lado.
- **Opcionais:** pesos de 300 a 800; `labelScale`, de 1 a 1,25, para etiquetas que desenham pequeno (Optima: 1,15).
- O fundo e as fontes têm de ser diferentes dos de todos os outros cursos. `"theme": "default"` é só do curso de eletrónica.
- O tema muda só cores e fontes. Tira-o do assunto do curso e mantém-no subtil.

### `diagrams/<id>.js`

Copia `courses/eletronica-sintetizadores/diagrams/lib/kit.js` e `terms.js` para `diagrams/lib/`. Não importes nada de outro curso. Um diagrama completo e curto: `scripts/fixtures/courses/fotografia-analogica/diagrams/exposure.js`.

- Exporta `mount`, com `defineDiagram("<id>", (element, scope) => { … })`. Regista tudo por `scope` (`on`, `flow`, `announce`), para `destroy()` limpar.
- Termos com `[[id]]`, através de `labels()` (template), `rich()` (notas) e `plain()` (texto simples).
- Usa as cores e fontes do tema: `var(--ink)`, `var(--accent)`, `var(--paper)`, `var(--mono)`… Nunca cores nem fontes fixas.
- Peças prontas do motor: `.diagram-grid`, `.diagram-stage`, `.diagram-controls`, `.readout`, `.control`, `.toggle`, `.diag-note`.
- Controlos nativos com `<label>`, resultado em `[data-live]` com `aria-live`, texto legível a 390 px. O som, se houver, começa desligado.
