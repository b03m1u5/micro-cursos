# AGENTS.md — guia para agentes

Lê primeiro o `SPEC.md`. Este ficheiro é a versão curta e prática.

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
SPEC.md            especificação aprovada
AGENTS.md          este guia
engine/            motor reutilizável, sem conteúdo de curso
  index.html       shell da app
  core/            app (arranque), router, data, progress, terms (nome dos termos), html (render seguro)
  components/      índice, lição, contentor de diagrama, glossário, avisos
  diagrams/registry.js   carrega o módulo do diagrama indicado pelo curso
  styles/          tokens (Opção A · Manual), base e componentes
  assets/fonts/    IBM Plex Sans/Mono locais
  screenshots/     capturas 1440px e 390px geradas por verify-engine.mjs
courses/index.json manifesto: slug, title, summary, default
courses/<slug>/    course.json, glossary.json, lessons/, diagrams/, icons/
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
scripts/fixtures/            curso mínimo usado só pelo verify-engine.mjs
package.json                 sem dependências; "type": "module" faz o
                             `node --check` validar mesmo os módulos ES
```

- Nunca ponhas texto, títulos, termos nem ids de curso dentro de `engine/`.
- Um curso novo é uma pasta `courses/<slug>/` mais uma entrada em
  `courses/index.json`. Não se altera o `engine/`.
- A app precisa de um servidor estático (usa módulos ES):
  `node scripts/static-server.mjs` → http://127.0.0.1:4173/engine/
- Os mockups têm de continuar a abrir via `file://`. Por isso não uses ES
  modules nem `fetch()` de ficheiros locais, e não uses CDNs.

## Dados de um curso

- `course.json`: `title`, `lang`, `intro`, `welcome`, `phases[]`
  (`number`, `title`) e `lessons[]` com `number`, `slug`, `title`,
  `phase`, `minutes`, `synthesis` (número da Síntese, se for o
  caso), `status`, `file`, `diagramId` e `diagramModule`. O `slug` do curso só
  pode ter `a-z`, `0-9` e `-`. Os caminhos são relativos à pasta do curso, só com
  letras sem acentos, algarismos, `.`, `_`, `-` e `/`: o motor recusa `..`, `%`,
  `?`, `#`, `\`, barras iniciais e URLs absolutos.
- `status`: `"published"` (precisa de `file`) ou `"coming-soon"` (aparece como
  "Em breve" e não é navegável). Uma fase sem lições publicadas vai para
  "Próximas fases".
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
find engine courses scripts mockups -name '*.js' -o -name '*.mjs' | while read -r f; do node --check "$f" || exit 1; done
node scripts/verify-engine.mjs      # motor, Lições 1–10 e fixture; atualiza as capturas
node scripts/verify-mockups.mjs     # mockups da Fase 0
```

Os dois verificadores usam `playwright-core`. Se o Node não o encontrar, indica
o caminho:

```sh
PLAYWRIGHT_CORE=/caminho/para/node_modules/playwright-core node scripts/verify-engine.mjs
```

O `verify-mockups.mjs` reescreve `mockups/screenshots/`. Se não mexeste nos
mockups, repõe as capturas com `git restore mockups/screenshots`.

- Zero erros de consola e zero `pageerror` em todas as páginas e estados.
- Sem scroll horizontal a 390px.
- Faz commit das capturas em `engine/screenshots/` e `courses/<slug>/screenshots/`
  quando a UI mudar.
- Reporta com honestidade o que correu e o que não correu.

## Limites

- **Nunca** faças commit nem push para o `main`. Trabalha na branch da tarefa.
- **Não** faças push, deploy nem publiques nada sem a aprovação explícita do
  Nuno.
- Não avances para a fase seguinte do §10 do `SPEC.md` sem a aprovação da
  anterior.
