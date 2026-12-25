# AGENTS.md — guia para agentes

Lê primeiro o `SPEC.md` e, para o catálogo, os temas e a skill, o
`docs/SPEC-MICRO-CURSO.md`. Este ficheiro é a versão curta e prática.

## Língua (regra crítica)

- Todo o texto para o aluno é em **português europeu (pt-PT)**, nunca pt-BR.
  Escreve *ecrã*, *ficheiro*, *utilizador*, *condensador*, *potenciómetro* e
  *tu estás*. Não escrevas *tela*, *arquivo*, *usuário*, *capacitor* (em texto
  corrido) nem *você está*. Segue a grafia do AO90 (*elétrico*, *ativo*).
- Cada termo técnico aparece **sempre** como "português (English)", em todas as
  ocorrências: lições, títulos, diagramas, botões e textos para leitores de ecrã.
  A tabela canónica é o `glossary.json` do curso; acrescenta lá o termo antes de o
  usares e nunca escrevas uma segunda tradução.
  - Escreve `[[voltage]]` → "tensão (Voltage)". Para plurais e outras flexões,
    `[[voltage|tensões]]` → "tensões (Voltages)". A maiúscula no início da frase é
    automática. Escreve à volta o artigo certo: "a `[[voltage]]`".
  - Os campos sem marcação (`title` de `course.json`, `title` e `shortTitle` dos
    blocos, `materials` da lição, `title` do exercício e dos passos) levam o nome
    por extenso, à mão: "Tensão (Voltage)".
  - Palavra igual nas duas línguas (LED, jack, gate): só a palavra. Sigla: português
    por extenso e sigla entre parêntesis, "oscilador controlado por tensão (VCO)".
  - Unidades, símbolos, fórmulas e palavras comuns (pilha, fio, cabo) não mudam.
- Números em pt-PT: `19,1 mA`, `4,7 kΩ`.
- O código, os commits e os nomes de ficheiros podem ser em inglês.

## Estrutura

```
SPEC.md            especificação aprovada (motor e curso de eletrónica)
docs/SPEC-MICRO-CURSO.md   especificação da skill, do catálogo e dos temas
AGENTS.md          este guia
engine/            motor reutilizável, sem conteúdo de curso
  index.html       shell da app
  core/            app (arranque), router, data, theme (tema por curso), progress, terms (nome dos termos), html (render seguro)
  components/      catálogo, índice, lição, contentor de diagrama, glossário, avisos
  diagrams/registry.js   carrega o módulo do diagrama indicado pelo curso
  styles/          tokens (Opção A · Manual), base e componentes
  assets/fonts/    IBM Plex Sans/Mono locais
  screenshots/     capturas 1440px e 390px geradas por verify-engine.mjs; catalogo-*.png por verify-catalog.mjs com SHOTS_DIR
courses/index.json catálogo gerado por update-catalog.mjs; não o edites à mão
courses/<slug>/    course.json, glossary.json, theme.json, lessons/, diagrams/, icons/
  diagrams/lib/    peças partilhadas pelos diagramas do curso (não exportam mount)
  screenshots/     capturas das Lições 2–10 geradas por verify-engine.mjs
mockups/           Fase 0: referência visual/UX que abre via file://
  index.html       índice do curso (estados: real, primeira visita, demo, erro)
  licao-01.html    Lição 1 completa com o diagrama ohm-loop
  assets/fonts/    IBM Plex Sans/Mono em woff2 (SIL OFL), sem CDN
  assets/          CSS/JS partilhados dos mockups (scripts clássicos, sem módulos)
  screenshots/     capturas 1440px e 390px
scripts/static-server.mjs    servidor estático local (127.0.0.1)
scripts/verify-engine.mjs    verificação headless do motor e das Lições 1–10
scripts/nomenclature.mjs     regra "português (English)" usada pelo verify-engine.mjs
scripts/verify-mockups.mjs   verificação headless dos mockups
scripts/update-catalog.mjs   gera courses/index.json a partir das pastas (--check só confirma)
scripts/validate-course.mjs  valida ficheiros, lições, termos, tema e ausência de pedidos externos
scripts/verify-catalog.mjs   verificação headless do catálogo, dos temas e de todos os cursos
scripts/test-course-tools.mjs  testes do validador, do catálogo e do instalador (sem browser)
scripts/run-in-copy.sh       corre um comando numa cópia temporária do projeto
scripts/install-skill-micro-curso.sh  copia a skill para uma pasta de skills
scripts/fixtures/            cursos usados só pelos verificadores; nunca entram no catálogo
skills/micro-curso/          a skill que gera cursos novos
package.json                 sem dependências; "type": "module" faz o
                             `node --check` validar mesmo os módulos ES
```

- Nunca ponhas texto, títulos, termos nem ids de curso dentro de `engine/`.
- Um curso novo é uma pasta `courses/<slug>/`, registada com
  `node scripts/update-catalog.mjs`. Não se altera o `engine/`. O guia passo a passo é
  o `skills/micro-curso/SKILL.md`.
- Endereços: `#/` é o catálogo, `#/<slug>` o índice do curso e `#/<slug>/licao/<n>` a lição.
- A app precisa de um servidor estático (usa módulos ES):
  `node scripts/static-server.mjs` → http://127.0.0.1:4173/engine/
- Os mockups têm de continuar a abrir via `file://`. Por isso não uses ES
  modules nem `fetch()` de ficheiros locais, e não uses CDNs.

## Dados de um curso

- `course.json`: `title`, `lang`, `area`, `summary`, `coverTerm` e `coverImage` (cartão do
  catálogo), `theme` (`"theme.json"`; `"default"` só na eletrónica), `intro`, `welcome`, `phases[]`
  (`number`, `title`) e `lessons[]` com `number`, `slug`, `title`,
  `phase`, `minutes`, `synthesis` (número da Síntese, se for o
  caso), `status`, `file`, `diagramId` e `diagramModule`. O `slug` do curso só
  pode ter `a-z`, `0-9` e `-`. Os caminhos são relativos à pasta do curso, só com
  letras sem acentos, algarismos, `.`, `_`, `-` e `/`: o motor recusa `..`, `%`,
  `?`, `#`, `\`, barras iniciais e URLs absolutos.
- `status`: `"published"` (precisa de `file`) ou `"coming-soon"` (aparece como
  "Em breve" e não é navegável). Uma fase sem lições publicadas vai para
  "Próximas fases".
- `theme.json`: `colors`, `texture`, `fonts` e `faces`, sem CSS livre. As fontes são do
  macOS/iOS ou vêm em `.woff2` na pasta do curso, com a licença. O fundo e as fontes
  têm de ser diferentes dos de outros cursos. Esquema completo na skill.
- `glossary.json`: `terms[]` com `id`, `pt` (em minúsculas), `en`, `lesson` e
  `definition`. Opcionais: `unit`, `forms` (`{ "tensões": "Voltages" }`), `enLong`
  (significado da sigla) e `avoid` (formas proibidas, como "regulador"). `names[]`
  tem os pares sem entrada própria; `everyday: true` marca uma palavra que também é
  comum em português (caixa).
- `lessons/*.json`: `blocks` com `mentalModel`, `applications`, `diagram` e
  `check`. Usa a Lição 1 como modelo. Marcação permitida nos textos:
  `[[id]]`, `[[id|texto]]` e `**negrito**`. Tudo o resto é escapado.
- `diagrams/*.js`: módulo ES que exporta
  `mount(element, { lang, reducedMotion, audio }) -> { destroy() }`.
  `audio: true` quer dizer que o diagrama pode oferecer som, que começa sempre
  desligado. `mount()` e `destroy()` são idempotentes e `destroy()` liberta
  listeners, temporizadores, rAF e áudio. Se o id faltar ou `mount()` falhar,
  o motor mostra o texto `blocks.diagram.fallback`.
- `exercise` (opcional, ao lado de `blocks`): o mini-exercício. O motor desenha-o
  depois dos 4 blocos, com um atalho "+" no topo da lição. São obrigatórios `title`
  e `steps[]`, com pelo menos um passo. Cada passo tem `title`, `text` ou ambos, e
  pode ter `minutes` e `show`. O exercício pode ter `shortTitle`, `minutes`,
  `intro`, `materials[]`, `safety` e `answer` ("Ver resultados esperados"). Sem
  `exercise`, a lição não muda. Um `exercise` inválido é omitido e deixa um aviso
  na consola com o ficheiro e o motivo (`engine/core/exercise.js`).
- `show` num passo cria o botão "Ver no diagrama". O motor leva o aluno ao
  diagrama e envia o valor ao elemento do `mount()` no evento `diagram:show`
  (`event.detail`). Ouvi-lo é opcional; `destroy()` tem de o largar. Exemplo:
  `breadboard-xray.js`.
- `diagrams/lib/`: há duas bibliotecas de base, ambas com ciclo de vida e números em
  pt-PT. `kit.js` (`defineDiagram()`, Lições 2–5) tem pontos de corrente e
  símbolos de componentes. `diagram-kit.js` (`createMount()`, Lições 6–10) tem
  som, ciclo de animação e controlos prontos. Usa a que servir melhor o novo
  diagrama e não mistures as duas no mesmo.
- `diagrams/lib/terms.js` serve as duas e lê o glossário: `labels()` para o template,
  `plain()` para texto simples, `rich()` para notas com termos clicáveis e `svgText()`
  para rótulos em várias linhas. Nos diagramas usa `[[id]]`, nunca o nome à mão.

## Formato de cada lição

Modelo mental (analogia + 3 termos) → Nos sintetizadores e no áudio (2
ligações) → Diagrama interativo (SVG ao vivo, som desligado por omissão) →
Verificação prática (cenário + "Ver resposta"). Cada 5.ª lição é uma Síntese
com um mini-exercício opcional de 20 min (`exercise`), a seguir aos 4 blocos.

## Verificação (obrigatória antes de dizer "feito")

```sh
export PLAYWRIGHT_CORE=/caminho/para/node_modules/playwright-core
export CHROMIUM_PATH=/caminho/para/chrome-headless-shell   # só se o Playwright não encontrar o seu Chromium

find engine courses scripts mockups \( -name '*.js' -o -name '*.mjs' \) -print0 | xargs -0 -n1 node --check
node scripts/validate-course.mjs                              # todos os cursos e o catálogo; ou <slug>
node scripts/test-course-tools.mjs                            # validador, catálogo e instalador
node scripts/verify-catalog.mjs                               # catálogo, temas, progresso e todos os cursos
scripts/run-in-copy.sh node scripts/verify-engine.mjs         # motor, Lições 1–10 e fixture
scripts/run-in-copy.sh node scripts/verify-mockups.mjs        # mockups da Fase 0
```

- **A porta 4173 é do Nuno.** Nunca a uses, nunca a pares nem mates processos nela. Os
  verificadores escolhem uma porta livre; para veres a app, usa outra porta:
  `node scripts/static-server.mjs 4180`.
- **O `verify-engine.mjs` e o `verify-mockups.mjs` reescrevem capturas versionadas.**
  Corre-os sempre com `scripts/run-in-copy.sh`. Se a UI mudou, usa `KEEP=1` e copia da
  cópia só as capturas novas.
- Zero erros de consola e zero `pageerror` em todas as páginas e estados.
- Sem scroll horizontal a 390px.
- Não uses o nome de um curso real nas fixtures nem registes uma fixture em `courses/`.
- Faz commit das capturas em `engine/screenshots/` e `courses/<slug>/screenshots/`
  quando a UI mudar.
- Reporta com honestidade o que correu e o que não correu.

## Limites

- **Nunca** faças commit nem push para o `main`. Trabalha na branch da tarefa.
- **Não** faças push, deploy nem publiques nada sem a aprovação explícita do
  Nuno.
- **Nunca** escrevas em `~/.claude-pessoal/skills/` nem noutra pasta de skills real sem a
  aprovação do Nuno. Testa o instalador com uma pasta em `/tmp`.
- Não avances para a fase seguinte do §10 do `SPEC.md` sem a aprovação da
  anterior.
