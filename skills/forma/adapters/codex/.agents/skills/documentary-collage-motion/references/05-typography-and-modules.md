# 05 — Typography, 14 Signature Visual Modules & Foley Sound Design

> Especificações tipográficas, medidas proporcionais para `720×1280` (ou `1080×1920`, multiplicar px por `1.5`), os 14 módulos gráficos recorrentes e o mapa de sincronia de áudio.

---

## 1. Sistema Tipográfico (Usando Fontes Bundled do HyperFrames)

Todas as fontes abaixo resolvem nativamente no HyperFrames (zero erros de `@font-face`):

| Função Editorial | Fonte Bundled | Estilo / Peso | Tamanho (`720×1280`) | Uso nos Vídeos |
|---|---|---|---|---|
| **Editorial Serif Italic** | `Playfair Display` (ou `EB Garamond`) | `italic`, `400–600` | `36–46px` (flash cards / callouts); `96–116px` (datas/anos) | `her beauty`, `wasn't / Just / Making / Films`, `almost / no one / realize`, `history remembers her for her brain.`, `1940–1990` |
| **Tech / Headline Sans** | `Inter` | `700` uppercase, `letter-spacing: 0.04em` | `26–44px` | `EVERYONE`, `SHE HELPED CREATE THE TECHNOLOGY`, `BEHIND YOUR WI-FI.`, `HOW COULD YOU PAY`, pílulas `Wi-Fi / Bluetooth / GPS` |
| **Impact Condensed All-Caps** | `Oswald` (ou `League Gothic`) | `700` uppercase, `letter-spacing: 0.04em` | `120–160px` (Text-Behind-Subject); `68–84px` (carimbos) | `THE MILITARY`, `NEEDED`, `FASTER GEAR`, `HISTORY`, `READY` |
| **Typewriter / Archival Mono** | `Space Mono` (ou `IBM Plex Mono`) | `400–700` | `22–34px` | Narração digitada em pergaminho/jornal, etiquetas de arquivo (`146017`), legendas técnicas |

---

## 2. Os 14 Módulos Visuais Assinatura (Receitas Prontas)

1. **Minimalist Editorial Word-by-Word Flash Card (`V1 S09/S17`, `V2 S05/S07/S10`)**:
   - Fundo: papel cinza `#bfc0bf`.
   - **1 única palavra centralizada** em `Playfair Display Italic`, `#1a1a1a`, `40–46px`.
   - Troca seca sincronizada exatamente na palavra falada; inserir **3 frames em branco (`0.10s`)** antes da palavra de clímax, que entra com micro-pop `scale: 0.84 → 1.00` em `0.15s` (`back.out(1.4)`).
2. **Typewriter + Punch-In iOS Text Selection Box (`V1 S05`)**:
   - Fundo: patente real (`edison_patent.jpg` / patente `archive.org`) em opacidade `0.34–0.42` sobre `#c2bbb0`.
   - Fase 1: digitação `steps(N)` com cursor vertical `|` colado no texto (`max-width: 0 → W`).
   - Fase 2 (**Punch-In 2.2x–2.6x** com `power4.out`): caixa azul `rgba(56, 134, 184, 0.34)` com 2 barras laterais `#2485b6` (`3px` de largura) + bolinhas `12×12px` (handle esquerdo no topo, handle direito embaixo) **expandindo a largura junto com cada caractere digitado**!
3. **Hand-Drawn Callout + Curved Arrow (`Trim Paths`) (`V1 S02`, `V3 S09`)**:
   - Seta curva SVG apontando para detalhe do sujeito (`her beauty`) ou círculo oval vermelho `#8c241b` circulando uma data (`1923`).
   - Animar `stroke-dasharray: L`, `attr: { "stroke-dashoffset": L → 0 }` em `0.32–0.42s` (`power3.out`).
4. **2.5D Multi-Layer Parallax Diorama (`V1 S02`, `V2 S01/S02`, `V3 S04`)**:
   - 4 planos (`Z0` fundo P&B, `Z1` texto/carros, `Z2` herói em Color Pop, `Z3` silhueta desfocada `blur(18px)` cruzando a lente).
5. **Text-Behind-Subject com Rotoscopia (`V3 S06` + `s3_video_roto`)**:
   - `Oswald Bold 150px+` atrás da cabeça/capacete de um personagem recortado ou vídeo rotoscopiado `fg_alpha.webm`.
6. **3D Cylindrical Ribbon (`CC Cylinder`) (`V3 S03`)**:
   - Faixa de pergaminho curva envolvendo o tronco do inventor (arco traseiro `z=3`, inventor `z=5`, arco frontal curvado `z=8` com texto deslizando).
7. **Vertical Odometer / Slot-Machine Timeline (`V1 S15`)**:
   - Lista de datas/anos (`height: 140px` cada) em container com `mask-image: linear-gradient(transparent 0%, black 22%, black 78%, transparent 100%)`, deslizando verticalmente com `expo.out` (`0.65–0.90s`).
8. **3D Book Page Flip & Leather Cover (`V3 S02/S13`)**:
   - Flat-lay top-down sobre feltro verde `#1a1b11` ou madeira; páginas virando em `rotateY(0 → -175deg)` a cada 3–4f avançando anos de 5 em 5, finalizando com capa de couro fechando/abrindo.
9. **Radar Concentric Rings + Cascading UI Pills (`V1 S06/S18`)**:
   - Fundo `#080808`, anéis concêntricos finos `1px` pulsando de dentro para fora; 3 pílulas `#2485b6` com borda luminosa entrando em escada diagonal com `stagger: 0.25s` e `power4.out`.
10. **Comic Speech Bubble / Stamp Pop (`V2 S06/S09`, `V3 S11`)**:
    - Balão creme com borda preta `3px` ou carimbo vermelho (`🚫`, `ZIP`, `READY`) entrando em `back.out(1.7)` (`scale: 1.5 → 1.0` para carimbo batendo de cima, `scale: 0.2 → 1.0` para balão brotando do ombro).
11. **Ink-Bleed / Organic Paper Text Reveal (`V3 S04 — Still nobody cared.`)**:
    - Filtro SVG `<feTurbulence>` + `<feDisplacementMap>` (scale animando `45 → 0`) + opacidade/blur (`blur(6px) → 0`), dando aspecto de tinta sendo absorvida pelo pergaminho.
12. **Conspiracy Pinboard (`V3 S11`)**:
    - Fundo de madeira escura + 3 recortes de jornais/anúncios rotacionados (`-5°`, `+4°`, `-2°`) com alfinetes vermelhos no topo + linhas SVG vermelhas conectando os alfinetes + *Rack Focus Out* no fundo quando o cartão principal entra em foco.
13. **Graphic Metaphor / Diagram Scene (`V1 S11 — Torpedo`, `V2 S10 — Coin to ?`)**:
    - Cenário gráfico minimalista colorido (oceano azul + linhas guia + torpedo virando vermelho e desviando `-50°`; ou 2 mãos P&B convergindo diagonalmente enquanto moeda dourada dissolve em `?`).
14. **Framed Museum / Polaroid Reveal (`V1 S21`, `V3 S04`)**:
    - Foto ou clipe histórico emoldurado com passe-partout e sombra direcional sobre papel claro ou mesa, com legenda estilo placa de museu em `Playfair Display Italic` aparecendo palavra por palavra abaixo.

---

## 3. Engenharia de Áudio, Música & Foley Sync

**Regra absoluta**: O ritmo tátil desse estilo depende 50% do áudio sincronizado **ao frame exato** das ações visuais.

### 3.1 Trilha Sonora por Look
- **Look A**: Piano staccato/cinematográfico inquisitivo ou synth minimalista pulsante (`110–118 BPM`, estilo *Vox / Veritasium*).
- **Look B**: Jazz documental vintage — pizzicato de violino/contrabaixo + clarinete/acordeão nostálgico (`105–112 BPM`).

### 3.2 Mapa Obrigatório de Foley SFX (Sincronizado ao Frame)
| Evento Visual | SFX Obrigatório | Offset de Sincronia |
|---|---|---|
| Zoom-in / Zoom-out / Whip-pan / Entrada `EXPO_OUT_SNAP` | **Soft Cinematic Whoosh / Paper Swoosh** | Início `-2f` antes do pico de velocidade |
| Digitação / Typewriter / Odometer / iOS Highlight | **Mechanical Typewriter Clicks / Keyboard Taps** | 1 clique por passo/caractere |
| Escrita à mão / Seta curva `Trim Paths` / Círculo vermelho | **Fountain Pen / Pencil Scratch on Paper** | Exatamente durante `stroke-dashoffset` |
| Queda de objeto pesado (bota, rifle, livro fechando, carimbo) | **Low Impact Thud / Desk Slam (`140Hz → 38Hz`)** | Frame exato do contato (`0f`) |
| Papel amassando / rasgando / queimando | **Paper Crinkle / Tear / Burn Crackles** | Sincronizado aos passos 10/12fps |
| Folhear páginas 3D | **Page Flip Flurry** | 1 *flick* agudo a cada virada de página |
| Balão de fala / Pílula UI / Badge pop | **Clean Soft Pop / UI Blip** | Frame exato de aparição |
| Moeda / Zíper / Sonar / Câmera | **Foley Literal** (*coin clink*, *zipper pull*, *sonar ping*, *camera shutter*) | Frame exato da ação narrativa |

Use `scripts/synth_foley.py` para gerar Foley procedural imediato de prototipagem ou combine com bibliotecas reais (`npx hyperframes media-use resolve --type sfx` / Openverse / Freesound).
