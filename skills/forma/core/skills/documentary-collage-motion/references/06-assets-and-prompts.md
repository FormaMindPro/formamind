# 06 — Asset Acquisition (`archive.org` + Nano Banana) & QA Checklist

> Prompts testados e aprovados + queries de domínio público no `archive.org` para manter consistência visual 100% fiel ao estilo em qualquer projeto futuro.

---

## 1. Prompts Aprovados para Nano Banana (`image-generator`)

> **Regra de ouro para assets recortáveis**: Sempre pedir fundo **cinza neutro sólido `#808080`**, zero sombra no fundo (`no cast shadow on background`), iluminação difusa de estúdio e margens generosas — isso garante recorte perfeito no `BiRefNet` com 0 halo!

### 1.1 Personagem Histórico em Corpo Inteiro (Cutout-Ready)
```text
Full-body archival 19th-century studio portrait of [PERSONAGEM, ex: a distinguished Victorian inventor in a dark brown wool overcoat, waistcoat, black silk top hat, holding a rolled blueprint under one arm and a wooden walking cane], subtle hand-tinted warm documentary colorization over authentic 1890s photography texture, crisp studio rim lighting, isolated centered with generous margins on a completely flat uniform solid neutral gray #808080 studio background with zero shadows on the background, no frame, no border, no text.
```
- **Aspect ratio**: `3:4 portrait`

### 1.2 Objeto / Prop Vintage Isolado (Cutout-Ready)
```text
Single isolated [OBJETO, ex: antique 1920s dark brown weathered leather lace-up work boot featuring a gleaming metallic brass side zipper], slight three-quarter side profile, authentic worn material texture and fine details, soft directional studio lighting, centered with generous clean margins on a completely flat uniform solid neutral gray #808080 background, no cast shadow on background, no floor, no text, crisp silhouette ready for alpha cutout.
```
- **Aspect ratio**: `3:4 portrait` ou `1:1`

### 1.3 Mão Humana Recortável em Ação (Escrevendo / Segurando / Puxando)
```text
Top-down editorial photograph of a single realistic human hand wearing a weathered vintage sleeve [AÇÃO, ex: holding an antique brass fountain pen in writing pose], natural skin texture, soft warm documentary lighting, isolated centered with generous margins on a completely flat uniform solid neutral gray #808080 background, zero shadows on backdrop, no text.
```

### 1.4 Galeria / Cenário Arquitetônico P&B para Diorama 2.5D (Look A)
```text
Archival 1900s black-and-white photograph of [LOCAL, ex: a grand Victorian covered market arcade with soaring glass-and-iron arches and soft distant silhouettes of shoppers along the sides], dramatic symmetric one-point perspective leading down the center aisle, atmospheric vintage haze and natural lens softness, 35mm documentary film grain, vertical 9:16 framing, completely clear open center foreground ready for compositing a foreground hero cutout character, no text, no watermark.
```
- **Aspect ratio**: `9:16 vertical`

### 1.5 Papel Editorial Cinza Minimalista (Look A)
```text
Minimalist vertical 9:16 fine archival off-white light gray matte paper background texture, neutral #bfc0bf paper tone, ultra-subtle fine horizontal paper fiber weave and microscopic specks, completely clean empty uniform surface across the entire frame, soft flat even lighting, no border, no fold, no text.
```

### 1.6 Mesa de Trabalho Flat-Lay com Luz Diagonal de Janela (Look B)
```text
Top-down overhead flat-lay photograph of a weathered antique dark oak wooden workbench surface, vertical 9:16 composition, warm golden diagonal window sunlight beams casting soft angled window-pane shadows across the wood planks, [PROPS TEMÁTICOS, ex: antique brass tailor scissors, wooden thread spools, brass gears, pocket watch] arranged strictly along the very outer edges only, leaving the entire central 65% completely open clean wood planks for collage compositing, rich warm sepia-amber documentary color grading, 35mm film grain, no text.
```

### 1.7 Pergaminho Envelhecido com Mancha de Café (Look B)
```text
High-resolution overhead scan of an authentic aged 19th-century cream parchment paper sheet, vertical 9:16 format, warm vintage cream #e4cda4 tone with subtle antique tea stains, organic deckled fiber texture, one faint dried coffee cup ring stain in the bottom right corner, soft warm darker vignette around the outer margins, completely blank empty center with zero text, zero writing, zero illustrations, flat even documentary lighting.
```

### 1.8 Bola / Folha de Papel Amassado (Transição Look A)
```text
Top-down studio photograph of a tightly crumpled white paper ball with sharp tactile creases and deep micro-shadows, isolated centered on a completely flat uniform solid neutral gray #808080 background, no shadow on background, crisp silhouette for alpha cutout, no text.
```

---

## 2. Busca & Download no `archive.org` (`scripts/archive_fetcher.py`)

O `archive.org` fornece patentes reais, fotografias históricas, jornais antigos e filmes do *Prelinger Archives* em domínio público!

```bash
# 1. Patentes e diagramas técnicos originais (ex: Edison, Tesla, máquinas)
.venv/bin/python scripts/archive_fetcher.py search "patent illustration OR patent drawing" --type image --rows 10

# 2. Retratos e fotografias históricas restauradas (1860–1940)
.venv/bin/python scripts/archive_fetcher.py search "(portrait OR street OR factory OR war) AND photograph AND (1900 OR 1910 OR 1920 OR 1930)" --type image --rows 10

# 3. Clipes históricos de vídeo (Prelinger Archives) para Rotoscopia
.venv/bin/python scripts/archive_fetcher.py search "collection:prelinger AND (industry OR science OR telephone OR city OR factory)" --type movies --rows 10

# 4. Baixar um ativo por identifier
.venv/bin/python scripts/archive_fetcher.py download "<IDENTIFIER>" "assets/archive/item.jpg" --kind image

# 5. Extrair apenas 3–6 segundos de um filme Prelinger diretamente via HTTP seek (sem baixar o filme inteiro!)
ffmpeg -y -ss 00:03:33 -t 3.5 -i "https://archive.org/download/<IDENTIFIER>/<FILE>.mp4" -c:v libx264 -crf 18 -an assets/archive/clip.mp4
```

---

## 3. Checklist Obrigatório de Auditoria Visual (Antes de Entregar)

Sempre extrair uma folha de contato (`12–16` frames cobrindo todas as cenas e emendas) do MP4 **já finalizado pelo `style_grade.py`** e verificar visualmente com `read_file`:

1. **Zero Lint Errors no HyperFrames**: `npx hyperframes lint` deve reportar `0 error(s)`. Todos os `<video>` devem ter `class="clip"`, `data-start`, `data-duration`, `muted playsinline` e encoding all-intra `-g 1`.
2. **Recortes & Rotoscopia**: Nenhum halo cinza/branco nos contornos; cabelos e detalhes finos intactos; no *Text-Behind-Subject*, o sujeito deve ocluir limpo o texto sem flicker.
3. **Legibilidade & Hierarquia**: Nenhum texto central encoberto sem querer por chapéu/rosto; cursor `|` sempre colado à última letra digitada; caixa de seleção iOS expandindo dinamicamente junto com a palavra.
4. **Fidelidade do Look Escolhido**:
   - **Look A**: `10fps`, scanlines sinusoidais sutis `H/238`, leve RGB split nas bordas, sem vinheta escura artificial em papel claro.
   - **Look B**: `12fps`, **zero scanlines**, **zero RGB split**, vinheta pesada nos 4 cantos (`ratio ~0.35`), sombras físicas direcionais em todos os recortes.
5. **Motion & Áudio**: Curvas *Speed-Graph* sem movimento linear robótico; *Rack Focus* nas emendas principais; Foley SFX sincronizados com cada entrada/impacto/digitação.
