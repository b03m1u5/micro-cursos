# SPEC — skill micro-curso, catálogo de cursos e tema por curso

Especificação aprovada pelo Nuno. Complementa o [`SPEC.md`](../SPEC.md), que
continua a definir o motor e o curso de Eletrónica & Sintetizadores.
Referência visual: [`mockups/micro-curso-catalogo-mockup.html`](../mockups/micro-curso-catalogo-mockup.html).

## 1. Objetivo

Uma skill **micro-curso**, no perfil pessoal do T3, que gera cursos novos no
mesmo formato de ensino do curso de eletrónica, dentro do motor único do projeto
micro-cursos:

- micro-lições ao ritmo do Nuno;
- explicações curtas em português de Portugal, com o termo técnico em inglês
  entre parêntesis quando aplicável, por exemplo "Tensão (Voltage)";
- diagramas e experiências interativas;
- "Ver resposta" e progresso guardado.

## 2. Menu inicial (catálogo)

- Lista automaticamente todos os cursos em `courses/`, a começar por Eletrónica &
  Sintetizadores.
- Mostra uma barra de progresso separada por curso.
- Tem estado vazio e estado de erro.
- Clicar num curso abre o seu índice de lições, igual ao atual.

## 3. Tema por curso (fundo e fontes)

- Cada curso define na sua pasta um tema próprio: fundo ou textura subtil e par de
  fontes.
- As fontes são offline: locais ou incluídas no curso. 0 pedidos externos.
- O formato de ensino, a navegação e a verificação são exatamente os mesmos.
- A verificação é sempre "Ver resposta". O mockup tinha escolha múltipla como
  experiência; não é o formato principal e não entrou.

## 4. Fluxo da skill

1. Dado um tema, faz 3–4 perguntas rápidas: nível, objetivo prático, foco.
2. Propõe o índice das lições.
3. Só gera a pasta do curso depois do "ok" do Nuno.
4. No fim, valida tudo e dá o link local para abrir no browser.

## 5. Fora de âmbito

- Publicação online.
- Contas e login.
- Sincronização na nuvem.
- Alterar o conteúdo do curso de Eletrónica & Sintetizadores.
- Exportação para HTML autónomo.

## 6. Critérios de aceitação

| # | Critério | Como se verifica |
|---|---|---|
| 1 | O catálogo lista todos os cursos de `courses/`, com Eletrónica & Sintetizadores primeiro | `verify-catalog.mjs`; `update-catalog.mjs --check` |
| 2 | Cada curso tem a sua barra de progresso; mexer num não altera os outros | `verify-catalog.mjs` |
| 3 | O progresso guardado antes desta versão continua lá, sem migração | `verify-catalog.mjs` |
| 4 | Estado vazio, estado de erro com "Tentar outra vez" e um curso estragado que não esconde os outros | `verify-catalog.mjs` |
| 5 | Catálogo ↔ índice ↔ lição, incluindo o botão Retroceder e links diretos | `verify-catalog.mjs` |
| 6 | Cada curso mostra o seu fundo e as suas fontes; ao sair, o tema de base volta | `verify-catalog.mjs` |
| 7 | 1440 px e 390 px sem scroll horizontal, 0 erros de consola, 0 pedidos externos | `verify-catalog.mjs`, `verify-engine.mjs` |
| 8 | A verificação é "Ver resposta"; escolha múltipla é recusada | `validate-course.mjs`, `verify-catalog.mjs` |
| 9 | Um curso inválido falha com código ≠ 0 e diz o ficheiro e o motivo, incluindo pedidos externos e fontes online | `test-course-tools.mjs` |
| 10 | A skill pergunta, propõe o índice, espera pelo "ok" e só depois gera | Leitura de `skills/micro-curso/SKILL.md`; o teste confirma só a ordem dos passos no texto |
| 11 | O instalador funciona numa pasta temporária e não toca no perfil real | `test-course-tools.mjs` |
| 12 | As Lições 1–10 de eletrónica continuam a passar | `verify-engine.mjs` |

## 7. Decisões de implementação

- **Descoberta dos cursos.** Um site estático não consegue listar pastas. O
  `scripts/update-catalog.mjs` gera `courses/index.json` a partir das pastas que têm
  `course.json`. Mantém a ordem existente e junta os cursos novos no fim. O validador
  falha se o ficheiro estiver desatualizado.
- **Progresso.** A chave no `localStorage` continua a ser
  `micro-cursos:<slug>:progress`. O browser guarda-a por endereço: a porta 4173 e
  outra porta têm progressos separados.
- **Prova com vários cursos.** Usa duas fixtures, em `scripts/fixtures/courses/`, que
  só a suite carrega. Assim o catálogo do Nuno não ganha cursos de demonstração.
  Também servem de modelo à skill.
- **Tema.** É um `theme.json` com cores, textura e fontes, sem CSS livre: um curso
  não consegue alterar o formato. A app e o validador usam a mesma função
  (`engine/core/theme.js`). Um tema inválido dá o tema de base e um aviso na consola.
- **Abrir por `file://`.** O browser bloqueia módulos e `fetch()` nesse modo. A
  página mostra uma mensagem com o comando do servidor local.
- **Diferença face ao mockup.** O botão do cartão diz "Continuar o curso", sem o
  número da lição, porque o cartão abre o índice (§2) e não a lição.

## 8. Instalação da skill

`scripts/install-skill-micro-curso.sh [pasta]` copia `skills/micro-curso/` para a pasta
indicada; por omissão, `~/.claude-pessoal/skills`. **Só se instala no perfil real
depois da 2.ª aprovação do Nuno.** Os testes usam sempre uma pasta em `/tmp`.
