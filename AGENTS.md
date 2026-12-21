# AGENTS.md — guia para agentes

Lê primeiro o `SPEC.md`. Este ficheiro é a versão curta e prática.

## Língua (regra crítica)

- Todo o texto para o aluno é em **português europeu (pt-PT)**, nunca pt-BR.
  Escreve *ecrã*, *ficheiro*, *utilizador*, *condensador*, *potenciómetro* e
  *tu estás*. Não escrevas *tela*, *arquivo*, *usuário*, *capacitor* (em texto
  corrido) nem *você está*. Segue a grafia do AO90 (*elétrico*, *ativo*).
- A **nomenclatura técnica fica em inglês** e aparece destacada:
  `<span class="term" data-term="voltage">Voltage</span>`.
- Cada termo destacado tem de existir no glossário PT/EN.
- Números em pt-PT: `19,1 mA`, `4,7 kΩ`.
- O código, os commits e os nomes de ficheiros podem ser em inglês.

## Estrutura

```
SPEC.md            especificação aprovada
AGENTS.md          este guia
engine/            motor reutilizável, sem conteúdo de curso (Fase 1+)
courses/<slug>/    dados do curso: course.json, glossary.json, lessons/, diagrams/
mockups/           Fase 0: referência visual/UX que abre via file://
  index.html       índice do curso (estados: real, primeira visita, demo, erro)
  licao-01.html    Lição 1 completa com o diagrama ohm-loop
  estilos.html     comparador das 3 opções de estilo (A/B/C), em revisão
  assets/fonts/    IBM Plex em woff2 (SIL OFL), sem CDN
  assets/          CSS/JS partilhados dos mockups (scripts clássicos, sem módulos)
  screenshots/     capturas 1440px e 390px
scripts/verify-mockups.mjs   verificação headless (consola + screenshots)
```

- Nunca ponhas texto de curso dentro de `engine/`.
- Um diagrama é um componente registado por id, com
  `mount(el, opts) -> { destroy }`. Tem de ter um fallback se faltar.
- Os mockups têm de continuar a abrir via `file://`. Por isso não uses ES
  modules nem `fetch()` de ficheiros locais, e não uses CDNs.

## Formato de cada lição

Modelo mental (analogia + 3 termos) → Nos sintetizadores e no áudio (2
ligações) → Diagrama interativo (SVG ao vivo, som desligado por omissão) →
Verificação prática (cenário + "Ver resposta"). Cada 5.ª lição é uma Síntese
com um mini-exercício opcional de 20 min.

## Verificação (obrigatória antes de dizer "feito")

```sh
for f in mockups/assets/*.js scripts/*.mjs; do node --check "$f" || exit 1; done
node scripts/verify-mockups.mjs     # usa playwright-core; ver o cabeçalho do script
```

- Zero erros de consola e zero `pageerror` em todas as páginas e estados.
- Sem scroll horizontal a 390px.
- Atualiza as capturas em `mockups/screenshots/` quando a UI mudar.
- Reporta com honestidade o que correu e o que não correu.

## Limites

- **Nunca** faças commit nem push para o `main`. Trabalha na branch da tarefa.
- **Não** faças push, deploy nem publiques nada sem a aprovação explícita do
  Nuno.
- Não avances para a fase seguinte sem a aprovação da anterior (a Fase 0
  termina nos mockups).
