# micro-cursos — Especificação (v1)

> Estado: **aprovada** (Fase 0). Este documento descreve o produto final da v1.
> A Fase 0 entrega apenas este SPEC, o `AGENTS.md` e os mockups em `mockups/`.
> Nada é construído para produção antes de o Nuno aprovar os mockups.

## 1. Objetivo

Uma plataforma web **estática e reutilizável** para micro-cursos interativos.
O motor (*engine*) é separado do conteúdo, para que se possam acrescentar novos
temas mais tarde sem reescrever a aplicação.

O primeiro curso é **"Eletrónica & Sintetizadores"**: eletrónica a partir do
zero, sempre ligada a áudio, pedais e sintetizadores.

## 2. Regra de língua (crítica)

- Todo o texto explicativo é escrito em **português europeu (pt-PT)** claro e
  natural. Nunca pt-BR. Exemplos: *ecrã* (não "tela"), *condensador* (não
  "capacitor" em texto corrido), *potenciómetro*, *ficheiro*, *utilizador*,
  *carregar em*, *tu/estás* em vez de *você/está*. Usa a grafia do Acordo
  Ortográfico de 1990 (*elétrico*, *ativo*, *ótimo*).
- **Cada termo técnico aparece sempre como "Português (English)"**, em todas as
  ocorrências visíveis: *Tensão (Voltage)*, *placa de ensaio (Breadboard)*.
  A tabela canónica é o `glossary.json` do curso, com uma só tradução por termo.
  - Usa-se o termo consagrado em Portugal, em minúsculas a meio da frase.
  - Se a palavra é igual nas duas línguas (*LED*, *jack*, *gate*), aparece só ela.
  - Nas siglas, o português vai por extenso e a sigla entre parêntesis:
    *oscilador controlado por tensão (VCO)*.
  - Unidades, símbolos, fórmulas e palavras comuns (*pilha*, *fio*) não mudam.
- Os termos técnicos aparecem **destacados** no texto (estilo visual
  próprio). Ao tocar ou clicar num termo, abre-se a entrada correspondente
  do glossário.
- Os termos ficam reunidos num **glossário bilingue PT/EN pesquisável**: a
  pesquisa encontra a entrada tanto pelo termo em inglês como pelo termo em
  português.
- Números em formato pt-PT: vírgula decimal (`19,1 mA`) e espaço entre o valor
  e a unidade.

## 3. Formato pedagógico (inspirado no Patch)

Cada micro-lição (≈10–15 min) tem sempre estes 4 blocos, por esta ordem:

1. **Modelo mental**: um parágrafo curto com uma analogia, e depois 3
   termos-chave (português com o inglês entre parêntesis + explicação curta).
2. **Nos sintetizadores e no áudio**: 2 ligações concretas a pedais,
   sintetizadores ou hardware de música.
3. **Diagrama interativo**: 1 diagrama SVG próprio com controlos ao vivo
   (sliders, interruptores, botões que simulam avarias) que mostra a causa e
   o efeito em tempo real. Pode ter Web Audio opcional quando ajudar a
   perceber o conceito. O som está **sempre desligado por omissão** e só
   arranca com um gesto explícito do utilizador.
4. **Verificação prática**: 1 pergunta com um cenário realista. A resposta
   fica escondida atrás de "Ver resposta".

**Lições de síntese:** cada 5.ª lição (5, 10, 15, …) é uma lição de
**Síntese**. Junta o bloco anterior num pequeno circuito e inclui um
mini-exercício opcional de 20 minutos. Mantém os 4 blocos, e o diagrama é o
circuito combinado.

## 4. Arquitetura reutilizável

Fronteira obrigatória entre motor e conteúdo:

```
engine/                      # reutilizável, sem conhecimento de nenhum curso
  index.html                 # shell da app (router por hash, sem build obrigatório)
  core/                      # router, render das lições, progresso, glossário
  components/                # componentes de UI genéricos (blocos, drawer, quiz)
  diagrams/registry.js       # registo de diagramas: id -> componente
  styles/                    # tokens e estilos base
courses/
  eletronica-sintetizadores/
    course.json              # metadados, fases, ordem das lições, estado "em breve"
    glossary.json            # termos PT/EN
    lessons/
      01-tensao-corrente-resistencia.json   # (ou .md com front-matter)
      ...
    diagrams/
      ohm-loop.js            # componentes interativos registados por id
      ...
mockups/                     # Fase 0: referência visual/UX (não é código de produção)
```

Regras:

- O motor lê os **ficheiros de dados do curso** (`course.json`, lições,
  glossário) e monta as páginas. Nenhum texto de curso fica escrito no motor.
- Cada lição referencia o seu diagrama por **id** (por exemplo
  `"diagram": "ohm-loop"`). O curso regista os seus componentes no
  `diagrams/registry`. A interface do componente é
  `mount(element, { lang, reducedMotion, audio }) -> { destroy() }`.
- Se um id não estiver registado ou se o componente falhar ao montar, o motor
  mostra um **fallback de erro**: uma mensagem calma, uma descrição em texto do
  que o diagrama mostraria, e a lição continua utilizável.
- Para acrescentar um curso novo basta criar `courses/<slug>/`. Não se altera
  o `engine/`.
- A app é estática (HTML/CSS/JS). Abre-se a partir de qualquer servidor de
  ficheiros estáticos. Nenhuma framework é obrigatória. Se mais tarde houver
  um passo de build, o resultado continua a ser estático.

## 5. Funcionalidades da v1

- **Ritmo livre (self-paced):** todas as lições da Fase 1 ficam desbloqueadas
  desde o primeiro dia.
- **Progresso local** no browser (`localStorage`), com uma chave por curso, por
  exemplo `micro-cursos:eletronica-sintetizadores:progress`, e o valor
  `{ completed: number[], lastVisited: number, updatedAt: ISODate }`. Se o
  `localStorage` não estiver disponível, a app continua a funcionar sem
  guardar progresso.
- **Índice do curso:** barra de progresso (x/10), visto em cada lição
  concluída, botão "Continuar" para a última lição visitada, e as fases 2–4
  visíveis com o estado **"Em breve"**.
- **Estado de primeira visita:** boas-vindas, explicação do formato em 4
  blocos e um "Começar pela Lição 1".
- **Glossário bilingue PT/EN** num painel (drawer) pesquisável, acessível
  a partir de qualquer página e dos termos destacados.
- **Diagramas acessíveis:** controlos nativos com label, navegação por teclado,
  `aria-live` com o resultado numérico e respeito por `prefers-reduced-motion`.
- **Layout responsivo:** testado em desktop a 1440px e em telemóvel/iPad a
  390px.
- **Direção visual (escolhida: "A · Manual"):** livro técnico com o aspeto de
  documentação técnica moderna. Usa IBM Plex Sans no texto e Plex Mono nos
  números, nas etiquetas e nos termos em inglês. As fontes estão incluídas
  localmente sob a licença SIL OFL. O fundo é branco e o aspeto minimalista:
  réguas finas, sem sombras, cantos retos e um só azul de destaque (#0f62fe).
  Os mockups em `mockups/` são a referência.

## 6. Currículo

Os títulos desta secção são os da proposta aprovada. Os títulos em uso, com a
nomenclatura do §2, estão em `course.json`.

### Fase 1: Fundamentos (completa na v1: 10 lições + 10 diagramas)

| # | Lição | Diagrama interativo (id provisório) |
|---|-------|-------------------------------------|
| 1 | Tensão, Corrente e Resistência (*Voltage, Current & Resistance*) | `ohm-loop`: simulador de malha com sliders de V e R, I ao vivo, fluxo de carga e brilho |
| 2 | Lei de Ohm e LEDs (*Ohm's Law & LED Voltage Budget*) | `led-budget`: fonte, resistência e LED com queda de tensão e corrente máxima |
| 3 | Série vs. Paralelo (*Series vs. Parallel*) | `series-parallel`: alternar a topologia e ver as tensões e correntes em cada ramo |
| 4 | Massa, Polaridade e Esquemas (*Ground, Polarity & Reading Schematics*) | `schematic-xray`: esquema ↔ montagem física, inverter a polaridade (avaria) |
| 5 | **Síntese 1:** Dimmer de LED 9 V e Raio-X da Breadboard | `breadboard-xray`: breadboard com as ligações internas visíveis e um dimmer |
| 6 | Potenciómetros (*Linear vs. Audio Taper*) e Divisores de Tensão (*Voltage Divider*) | `pot-taper`: rodar o pot e comparar as curvas linear e log, com Vout ao vivo |
| 7 | Condensadores e curvas RC (*Capacitors & RC Curves*) | `rc-curve`: carga e descarga com R e C ajustáveis e τ = R·C |
| 8 | Interruptores, Botões e *Switching Jacks* | `switching-jack`: inserir/retirar a ficha e ver a comutação (bypass da bateria) |
| 9 | Fontes de Alimentação, Polaridade e Reguladores (*Power Supplies Without Magic Smoke*) | `power-stage`: fonte → díodo de proteção → regulador, com avarias de polaridade |
| 10 | **Síntese 2:** Etapa de Alimentação + Controlo para um mini-módulo de som | `mini-module-power`: alimentação + pot + jack combinados |

### Fases 2–4: visíveis no índice como "Em breve" (fora do âmbito da v1)

**Fase 2: Som Analógico & Sintetizadores (*Analog Sound & Synths*)**
11. Sinais de áudio: Amplitude, Frequência e Forma de onda (*Waveforms*)
12. Díodos e *Clipping*
13. Transístores: interruptor e amplificador (*Transistors*)
14. *Op-Amps*: o bloco universal
15. Síntese 3: Pedal de *Overdrive* simples
16. Osciladores: o coração do *VCO*
17. Filtros RC passivos: *Low-Pass* e *High-Pass*
18. Ressonância e filtros ativos (*VCF*)
19. *VCA* e envelopes *ADSR*
20. Síntese 4: Mini-voz analógica (*VCO → VCF → VCA*)

**Fase 3: Sensores & Tensão de Controlo (*Sensors & Control Voltage*)**
21. *Control Voltage* e *Gate*: a linguagem dos modulares
22. *1V/Oct* e escalas de tensão
23. Sensores de luz: *LDR* e fototransístores
24. Toque, pressão e *Piezo*
25. Síntese 5: *Theremin* de luz (*LDR → VCO*)
26. *LFO*: modulação lenta
27. *Sample & Hold* e ruído (*Noise*)
28. Comparadores, *Schmitt Triggers* e *Clocks*
29. Sequenciadores analógicos simples
30. Síntese 6: Mini-sequenciador de 4 passos com *CV/Gate*

**Fase 4: Microcontroladores & Caixas (*Microcontrollers & Enclosures*)**
31. Microcontroladores: Arduino e Raspberry Pi Pico
32. Entradas digitais, *ADC* e leitura de potenciómetros
33. *PWM* e *DAC*: do digital para *CV*
34. *MIDI*: protocolo, DIN e *USB-MIDI*
35. Síntese 7: Conversor *MIDI → CV*
36. Da *breadboard* à *Stripboard*: soldadura
37. *PCB*: ler, encomendar e montar
38. Caixas (*Enclosures*): furação, *Eurorack HP* e pedais
39. *Grounding*, ruído e blindagem (*Shielding*)
40. Síntese 8: Módulo final montado em caixa

## 7. Critérios de aceitação (v1)

1. As 10 lições da Fase 1 existem como ficheiros de dados em
   `courses/eletronica-sintetizadores/` e cada uma tem os 4 blocos completos.
2. Os 10 diagramas estão registados, montam sem erros na consola e reagem aos
   controlos em tempo real.
3. As lições 5 e 10 estão marcadas como Síntese e incluem o mini-exercício
   opcional de 20 min.
4. Todo o texto está em pt-PT e os termos técnicos aparecem como
   "Português (English)" e destacados. Cada termo destacado existe no glossário.
5. O glossário encontra os termos pela forma PT e pela forma EN (sem
   distinguir maiúsculas nem acentos).
6. O progresso persiste entre recargas (`localStorage`) e o índice mostra a
   barra e os vistos. Sem `localStorage`, nada parte.
7. As fases 2–4 aparecem como "Em breve" com os 30 títulos e não são
   navegáveis.
8. Um id de diagrama em falta mostra o fallback de erro e o resto da lição
   funciona.
9. O som (Web Audio) nunca arranca sozinho.
10. Não há scroll horizontal a 390px. O layout é legível a 1440px. Os
    controlos funcionam por teclado.
11. Funciona sem backend e sem rede depois de carregada (não usa CDNs
    obrigatórios).
12. Um curso novo pode ser acrescentado criando `courses/<slug>/` sem
    alterar o `engine/`.

## 8. Restrições

- Estático: nada de backend, contas nem base de dados.
- Nenhum deploy público sem aprovação explícita do Nuno.
- Trabalho em branches; nunca diretamente no `main`.
- Os mockups em `mockups/` são a referência visual e de UX para as fases
  seguintes.

## 9. Fora do âmbito da v1

- Backend, contas de utilizador e sincronização entre dispositivos.
- Lições desbloqueadas automaticamente por dia (*daily drip*).
- Deploy num domínio público.
- Conteúdo das lições 11–40 (só os títulos aparecem como "Em breve").

## 10. Plano de fases de desenvolvimento

- **Fase 0 (esta):** SPEC, AGENTS.md e mockups interativos. Para aqui
  e aguarda a revisão do Nuno.
- **Fase 1:** motor (`engine/`), modelo de dados e a Lição 1 com o `ohm-loop`
  em produção.
- **Fase 2:** Lições 2–10 e os respetivos diagramas.
- **Fase 3:** polimento, acessibilidade e verificação final.
