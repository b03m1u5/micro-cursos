/* Mockup: dados do curso como seriam lidos de courses/eletronica-sintetizadores/.
   Script clássico (não módulo) para abrir via file://. */
window.MC_COURSE = {
  slug: "eletronica-sintetizadores",
  title: "Eletrónica & Sintetizadores",
  subtitle: "Eletrónica a partir do zero, sempre ligada ao áudio e aos sintetizadores.",
  phases: [
    {
      id: 1,
      title: "Fundamentos",
      titleEn: "Foundations",
      status: "available",
      lessons: [
        { n: 1, title: "Tensão, Corrente e Resistência", en: "Voltage, Current & Resistance", min: 12, href: "licao-01.html" },
        { n: 2, title: "Lei de Ohm e LEDs", en: "Ohm's Law & LED Voltage Budget", min: 14 },
        { n: 3, title: "Série vs. Paralelo", en: "Series vs. Parallel", min: 12 },
        { n: 4, title: "Massa, Polaridade e Esquemas", en: "Ground, Polarity & Reading Schematics", min: 15 },
        { n: 5, title: "Dimmer de LED 9 V e Raio-X da Breadboard", en: "9 V LED Dimmer & Breadboard X-Ray", min: 15, synth: 1 },
        { n: 6, title: "Potenciómetros e Divisores de Tensão", en: "Linear vs. Audio Taper & Voltage Dividers", min: 14 },
        { n: 7, title: "Condensadores e curvas RC", en: "Capacitors & RC Curves", min: 14 },
        { n: 8, title: "Interruptores, Botões e Switching Jacks", en: "Switches, Buttons & Switching Jacks", min: 12 },
        { n: 9, title: "Fontes de Alimentação, Polaridade e Reguladores", en: "Power Supplies Without Magic Smoke", min: 15 },
        { n: 10, title: "Etapa de Alimentação + Controlo para um mini-módulo de som", en: "Power + Control Stage for a Mini Sound Module", min: 15, synth: 2 }
      ]
    },
    {
      id: 2, title: "Som Analógico & Sintetizadores", titleEn: "Analog Sound & Synths", status: "soon",
      lessons: [
        "Sinais de áudio: Amplitude, Frequência e Forma de onda", "Díodos e Clipping",
        "Transístores: interruptor e amplificador", "Op-Amps: o bloco universal",
        "Síntese 3: Pedal de Overdrive simples", "Osciladores: o coração do VCO",
        "Filtros RC passivos: Low-Pass e High-Pass", "Ressonância e filtros ativos (VCF)",
        "VCA e envelopes ADSR", "Síntese 4: Mini-voz analógica (VCO → VCF → VCA)"
      ]
    },
    {
      id: 3, title: "Sensores & Tensão de Controlo", titleEn: "Sensors & Control Voltage", status: "soon",
      lessons: [
        "Control Voltage e Gate: a linguagem dos modulares", "1V/Oct e escalas de tensão",
        "Sensores de luz: LDR e fototransístores", "Toque, pressão e Piezo",
        "Síntese 5: Theremin de luz (LDR → VCO)", "LFO: modulação lenta",
        "Sample & Hold e ruído (Noise)", "Comparadores, Schmitt Triggers e Clocks",
        "Sequenciadores analógicos simples", "Síntese 6: Mini-sequenciador de 4 passos com CV/Gate"
      ]
    },
    {
      id: 4, title: "Microcontroladores & Caixas", titleEn: "Microcontrollers & Enclosures", status: "soon",
      lessons: [
        "Microcontroladores: Arduino e Raspberry Pi Pico", "Entradas digitais, ADC e leitura de potenciómetros",
        "PWM e DAC: do digital para CV", "MIDI: protocolo, DIN e USB-MIDI",
        "Síntese 7: Conversor MIDI → CV", "Da breadboard à Stripboard: soldadura",
        "PCB: ler, encomendar e montar", "Caixas (Enclosures): furação, Eurorack HP e pedais",
        "Grounding, ruído e blindagem (Shielding)", "Síntese 8: Módulo final montado em caixa"
      ]
    }
  ]
};

/* Glossário bilingue PT/EN. id = chave usada em data-term. */
window.MC_GLOSSARY = [
  { id: "voltage", en: "Voltage", pt: "Tensão", unit: "V (volt)", lesson: 1, def: "A \u201cpressão\u201d elétrica entre dois pontos. É o que empurra a carga pelo circuito. Uma pilha de pedal fornece 9 V." },
  { id: "current", en: "Current", pt: "Corrente", unit: "A (ampere), mA", lesson: 1, def: "A quantidade de carga que passa por segundo num ponto do circuito. Os pedais consomem tipicamente entre 5 e 100 mA." },
  { id: "resistance", en: "Resistance", pt: "Resistência", unit: "Ω (ohm)", lesson: 1, def: "A oposição à passagem da corrente. Quanto maior a Resistance, menor a Current para a mesma Voltage." },
  { id: "ohms-law", en: "Ohm's Law", pt: "Lei de Ohm", unit: "V = I × R", lesson: 2, def: "Relação entre Voltage, Current e Resistance: I = V / R. É a ferramenta mais usada em todo o curso." },
  { id: "circuit", en: "Circuit", pt: "Circuito", lesson: 1, def: "Um caminho fechado por onde a corrente sai da fonte, passa pela carga e regressa à fonte." },
  { id: "load", en: "Load", pt: "Carga", lesson: 1, def: "O componente que \u201cusa\u201d a energia: um LED, uma lâmpada, um pedal inteiro ou um módulo Eurorack." },
  { id: "open-circuit", en: "Open Circuit", pt: "Circuito aberto", lesson: 1, def: "Quando o caminho está interrompido (interruptor desligado, fio solto). Não passa corrente." },
  { id: "short-circuit", en: "Short Circuit", pt: "Curto-circuito", lesson: 3, def: "Um caminho com Resistance quase nula entre os polos da fonte. A corrente dispara e liberta-se o famoso \u201cfumo mágico\u201d." },
  { id: "power-supply", en: "Power Supply", pt: "Fonte de alimentação", lesson: 9, def: "O que fornece a Voltage ao circuito: uma pilha, um adaptador de 9 V para pedais ou o barramento ±12 V de um rack Eurorack." },
  { id: "led", en: "LED", pt: "Díodo emissor de luz", lesson: 2, def: "Um díodo que acende quando atravessado por corrente no sentido certo. Precisa de uma resistência em série para limitar a corrente." },
  { id: "series", en: "Series", pt: "Série", lesson: 3, def: "Componentes ligados um a seguir ao outro: a mesma Current passa por todos." },
  { id: "parallel", en: "Parallel", pt: "Paralelo", lesson: 3, def: "Componentes ligados lado a lado: todos recebem a mesma Voltage." },
  { id: "ground", en: "Ground", pt: "Massa", lesson: 4, def: "O ponto de referência de 0 V do circuito. Nos pedais é normalmente o polo negativo da alimentação." },
  { id: "polarity", en: "Polarity", pt: "Polaridade", lesson: 4, def: "O sentido + / \u2212 de uma ligação. Inverter a polaridade pode danificar componentes." },
  { id: "schematic", en: "Schematic", pt: "Esquema", lesson: 4, def: "O desenho simbólico de um circuito: mostra as ligações, não a posição física." },
  { id: "breadboard", en: "Breadboard", pt: "Placa de ensaio", lesson: 5, def: "A placa com furos para montar circuitos sem soldar. As filas internas estão ligadas por tiras metálicas." },
  { id: "potentiometer", en: "Potentiometer", pt: "Potenciómetro", lesson: 6, def: "Uma resistência variável com três terminais: é o \u201cknob\u201d do volume, do cutoff e do drive." },
  { id: "linear-taper", en: "Linear Taper", pt: "Curva linear", lesson: 6, def: "O potenciómetro em que a resistência varia de forma proporcional à rotação (marcação \u201cB\u201d)." },
  { id: "audio-taper", en: "Audio Taper", pt: "Curva logarítmica", lesson: 6, def: "O potenciómetro com uma curva que acompanha a perceção do ouvido. É o ideal para volume (marcação \u201cA\u201d)." },
  { id: "voltage-divider", en: "Voltage Divider", pt: "Divisor de tensão", lesson: 6, def: "Duas resistências em série que entregam uma fração da Voltage de entrada no ponto do meio." },
  { id: "capacitor", en: "Capacitor", pt: "Condensador", unit: "F (farad), µF, nF", lesson: 7, def: "Um componente que armazena carga. Carrega e descarrega com uma curva definida por R e C." },
  { id: "rc-time-constant", en: "RC Time Constant", pt: "Constante de tempo RC", unit: "τ = R × C", lesson: 7, def: "O tempo que um condensador leva a carregar até cerca de 63%. Define os ataques, os filtros e os LFOs." },
  { id: "switching-jack", en: "Switching Jack", pt: "Jack com comutação", lesson: 8, def: "Um jack com contactos extra que mudam de estado quando a ficha entra. É usado para ligar a pilha só com o cabo ligado." },
  { id: "voltage-regulator", en: "Voltage Regulator", pt: "Regulador de tensão", lesson: 9, def: "Um componente que entrega uma Voltage estável (por exemplo 5 V) a partir de uma fonte maior e instável." },
  { id: "multimeter", en: "Multimeter", pt: "Multímetro", lesson: 1, def: "O instrumento que mede Voltage, Current e Resistance. É a primeira ferramenta da bancada." },
  { id: "op-amp", en: "Op-Amp", pt: "Amplificador operacional", lesson: 14, def: "Um circuito integrado amplificador muito versátil: buffers, filtros, misturadores e osciladores." },
  { id: "vco", en: "VCO", pt: "Oscilador controlado por tensão", lesson: 16, def: "Voltage-Controlled Oscillator: gera a nota, e a sua frequência segue uma tensão de controlo." },
  { id: "vcf", en: "VCF", pt: "Filtro controlado por tensão", lesson: 18, def: "Voltage-Controlled Filter: molda o timbre, e o cutoff segue uma tensão de controlo." },
  { id: "eurorack", en: "Eurorack", pt: "Eurorack", lesson: 1, def: "O formato modular de sintetizadores com alimentação de ±12 V, em que cada módulo indica o seu consumo em mA." }
];
