# 02 — Color Systems, Selective Color Pop & Forensic Finishing Looks

> Todos os valores abaixo foram medidos diretamente por K-Means, FFT vertical 1D, Phase Correlation entre canais RGB e perfil radial de luminância sobre os frames nativos (`720×1280`) dos 3 vídeos de referência.

---

## 1. Look A — Editorial Archival CRT (Vídeos 1 & 2)

Ideal para **biografias modernas, tecnologia, economia, finanças, ciência e histórias contemporâneas**.

### 1.1 Tokens de Cor (HEX)
| Papel | Cor HEX | RGB | Uso Exato |
|---|---|---|---|
| **Paper Ground (Base Clara)** | `#bfc0bf` / `#c2c3c2` | `(191, 192, 191)` | Flash cards minimalistas, fundo de recortes P&B, moldura de museu, cartões 3D |
| **Dark Studio Ground** | `#080808` / `#0b0b0b` | `(8, 8, 8)` | Abertura tipográfica (`EVERYONE`), cena Wi-Fi, radar de pílulas UI, tela final |
| **Patent Parchment (Suave)** | `#b9b2a2` / `#b2aca4` | `(185, 178, 162)` | Fundo de patente técnica (`SHE HELPED CREATE...`), folhas de jornal neutro |
| **Kraft / Aged Newspaper** | `#878075` / `#4b4844` | `(135, 128, 117)` | Fundo de problema/dilema (`but there's a problem.`), jornais girando |
| **Editorial Ink (Texto Claro)** | `#1a1a1a` / `#1c1c1e` | `(26, 26, 28)` | Texto serif itálico e sans-serif sobre papel cinza/patente |
| **Editorial White (Texto Escuro)** | `#e8e7e3` / `#f4f2ec` | `(232, 231, 227)` | Texto sobre fundos escuros ou P&B (nunca `#ffffff` puro estourado!) |
| **Pop Accent — UI / iOS Blue** | `#4182ab` / `#2485b6` | `(65, 130, 171)` | Caixa de seleção iOS (`rgba(56,134,184,0.34)`), pílulas `Wi-Fi / Bluetooth / GPS`, setas sync |
| **Pop Accent — Velvet / Alert Red** | `#7a1118` / `#d86c72` | `(122, 17, 24)` | Tapete vermelho, ondas de rádio coral `#d86c72`, torpedo em alerta, selo `🚫` `#b82020` |
| **Pop Accent — Action / Matrix Green** | `#0e5e27` / `#21af1c` | `(14, 94, 39)` | Lixeira verde em Color Pop (`#0e5e27`), matriz numérica neon (`#21af1c` sobre `#061205`), glow teal Wi-Fi (`#071616`) |
| **Pop Accent — Gold / Brass** | `#c9a24b` / `#e5c138` | `(201, 162, 75)` | Moedas de ouro, moldura de museu, postes de tapete vermelho |
| **Ocean Graphic Blue** | `#295a7d` → `#4887b1` | `(57, 112, 150)` | Cenas diagramáticas (ex.: torpedo no oceano) |

### 1.2 Camada de Acabamento Forense (Look A Adjustment Layer — Calibração Empírica v4)
Medido e validado diretamente sobre os frames nativos de Vídeo 1 & Vídeo 2:
1. **Posterize Time**: **`10.0 fps`** (em timeline 30fps). Use `--phase 1` em `style_grade.py` quando precisar alinhar as atualizações estritamente a `idx % 3 == 2` (`F0003, F0006, F0021...`).
2. **Micro-Suavização Óptica CRT (Pré-Scanline)**: `GaussianBlur(σ = 0.38px)` antes do RGB split e das scanlines — elimina a nitidez vetorial artificial de HTML/SVG e funde fontes/recortes no grão analógico.
3. **CRT 240p Micro-Scanlines (Medido por FFT = `5.38 px` em 1280px = `H / 238.0`)**:
   - **Fórmula exata calibrada**: onda sinusoidal suave `1.0 - depth * 0.5 * (1 + sin(2π * y / (H / 238.0)))`, com **`depth = 0.132`** (gera **`13,8%–14,5%`** de modulação pico-a-pico em papel cinza claro — idêntico aos `13,78%` medidos no original — e atenua naturalmente em cenas escuras por multiplicação). **Nunca usar linhas pretas duras.**
4. **Aberração Cromática RGB (Medido por Phase Correlation)**:
   - Canal **Vermelho (`R`)** deslocado para a **esquerda (`-0.55px` no centro até `-1.7px` nas bordas)**;
   - Canal **Azul (`B`)** deslocado para a **direita (`+0.55px` no centro até `+1.7px` nas bordas)**;
   - Canal **Verde (`G`)** ancorado em `0.0px`.
   - Em texto/bordas de alto contraste, gera a assinatura visual sutil Ciano/Âmbar-Vermelho idêntica aos Vídeos 1 & 2.
5. **Halation / Soft Highlight Bloom**:
   - Extrair highlights acima de luminância `185/255`, Gaussian Blur `σ = 7px`, somar em `Screen / Add` com peso `0.18–0.22`.
6. **Malha Halftone Fina (Opcional por Camada)**:
   - Sobre vídeos de arquivo, retratos coloridos e pílulas UI, aplicar overlay CSS `radial-gradient(circle, rgba(10,10,10,0.42) 1.2px, transparent 1.6px)` com `background-size: 5px 5px`, `opacity: 0.20–0.24`, `mix-blend-mode: multiply`.
7. **Vinheta**: **Muito leve ou nula** (`ratio cantos/centro = 0.94–1.00` em fundos claros; só escurece em cenas dramáticas internas).
8. **Film Grain 35mm**: ruído Gaussiano fino **`σ = 3.2–3.6`** (escala 0–255), recalculado a cada frame ativo (10fps).

---

## 2. Look B — Vintage Parchment Scrapbook (Vídeo 3)

Ideal para **história das invenções, século XIX / início do século XX, guerras, arquivos físicos, livros, patentes e jornalismo investigativo**.

### 2.1 Tokens de Cor (HEX)
| Papel | Cor HEX | RGB | Uso Exato |
|---|---|---|---|
| **Deep Shadow Brown** | `#17130c` / `#211b13` | `(23, 19, 12)` | Sombras profundas, vinheta dos cantos, couro escuro do livro |
| **Antique Oak Wood** | `#463725` / `#56442e` | `(70, 55, 37)` | Mesas de trabalho flat-lay, pinboard de madeira, tábua rasgada |
| **Warm Wood Highlight** | `#7f6647` / `#95784c` | `(127, 102, 71)` | Feixes diagonais de sol na mesa de madeira |
| **Vintage Felt Green** | `#1a1b11` / `#454127` | `(26, 27, 17)` | Mesa de feltro verde sob livro aberto e materiais de alfaiataria |
| **Parchment Cream (Claro)** | `#e6d0a9` / `#e4cda4` | `(230, 208, 169)` | Folhas de pergaminho, páginas do livro, jornal vintage, etiquetas rasgadas |
| **Parchment Mid / Kraft** | `#d3bb94` / `#bea580` | `(211, 187, 148)` | Cartões Polaroid, desenhos de patente, papel envelhecido |
| **Ink Black (Warm)** | `#1c140d` / `#261d14` | `(28, 20, 13)` | Tipografia principal (nunca `#000000` frio — sempre preto-café quente!) |
| **Stamp / Blood Red** | `#8c241b` / `#7d201a` | `(140, 36, 27)` | Carimbos (`1893`, `War I`, `improved`, `everything`), círculo à mão em `1923`, bilhete `ZIP`, alfinetes e linha vermelha |
| **Slate Blue Accent** | `#1d3840` | `(29, 56, 64)` | Contraste dramático pontual (`Still nobody` contra `cared.` vermelho) |
| **Military Olive / Brass** | `#4a4d28` / `#c7a25a` | `(74, 77, 40)` | Uniformes WWI, emblemas dourados, zíper de latão, gravação `"70"` no livro |
| **Oil Lantern Glow** | `#c5cf3b` / `#8b9226` | `(197, 207, 59)` | Glow radial quente de lanternas acendendo sobre cena escura |

### 2.2 Camada de Acabamento Forense (Look B Adjustment Layer)
Medido nos 6 frames de referência do Vídeo 3:
1. **Posterize Time**: **`12.0 fps`** (em timeline 30fps).
2. **ZERO Scanlines (`amp < 0.5`)** e **ZERO Chromatic Aberration (`dxR = 0.00px, dxB = 0.00px`)** — o acabamento é **100% físico/analógico, nunca eletrônico**.
3. **Color Grading Sépia-Âmbar (Lift-Gamma-Gain)**:
   - Dessaturação parcial `20–24%` (preserva vermelho carimbo e dourado, unifica fotos de fontes distintas).
   - Ganho por canal RGB: **`R × 1.07`**, **`G × 0.97`**, **`B × 0.83`** + Lift quente `(0.04, 0.03, 0.015)` (elimina pretos azulados/frios).
   - Curva S suave de contraste (`1.10–1.14`).
4. **Vinheta Radial Pesada (Assinatura Principal do Look B)**:
   - Medição real nos 4 cantos: **`ratio cantos/centro = 0.33 a 0.39`** (cantos **61%–67% mais escuros** que o centro!).
   - Fórmula: `vig(r) = clip(1.0 - 0.46 * (r^1.15), 0.32, 1.0)` onde `r = sqrt(nx² + ny²)` com `nx, ny ∈ [-1, 1]`.
5. **Textura de Papel em `Multiply`**: folha de papel pergaminho real misturada em `12%–18%` de opacidade sobre toda a tela para unificar texto, recortes e fundo.
6. **Grão Orgânico**: muito discreto (`σ = 1.5–2.5` ou `0.010` normalizado), deixando o protagonismo tátil para as fibras do papel e da madeira.

---

## 3. Regras de Ouro de Cor & Contraste

1. **Regra do Selective Color Pop**: Quando usar fotos históricas P&B ou fundos neutros, deixe **100% do fundo dessaturado (`saturate(0)`)** e mantenha cor plena em **apenas 1 elemento narrativo** (personagem principal em marrom/quente, pessoa de rosa na multidão, moedas de ouro, lixeira verde, zíper vermelho). Isso guia o olho em menos de 100ms.
2. **Regra da Temperatura Coerente**: No Look B, **todo asset externo** (inclusive fotos modernas ou do `archive.org`) deve receber `sepia(0.28) contrast(1.08)` antes do master grade para "morar no mesmo papel".
3. **Contraste de Leitura**: Sobre fundos claros (`#bfc0bf`, `#e6d0a9`), texto sempre em `#1a1a1a` / `#1c140d` ou vermelho carimbo `#8c241b`. Sobre fotos/vídeos escuros, usar `#f0e4c8` / `#f4f2ec` com `text-shadow: 0 4px 18px rgba(0,0,0,0.85)` ou colocá-lo atrás do sujeito rotoscopiado.
4. **Máximo de 2 Cores de Acento por Cena**: Nunca virar arco-íris; cada cena tem 1 cor neutra dominante (75–85% da área) + 1–2 acentos narrativos (15–25%).
