# 04 — Cutouts, Torn-Paper Edges, Shadows, 2.5D Splitting & Video Rotoscoping

> Toda a engenharia de recorte e rotoscopia validada no Apple M5 Pro com **`rembg 2.0.88` + `BiRefNet-general` (ONNX Runtime / CoreML)** + OpenCV + FFmpeg.

---

## 1. Modelo SOTA de Recorte & Regras de Limpeza de Borda

- **Modelo padrão obrigatório**: **`birefnet-general`** (via `rembg.new_session("birefnet-general")`).
  - Mantém fidelidade cirúrgica em **cabelos grisalhos/soltos, vãos entre cadarços de botas, bengalas finas, dedos e bordas vintage granuladas**.
- **Anti-Halo & Suavização de Borda (`extract_alpha_mask`)**:
  - `post_process_mask=True`
  - Para objetos sobre fundo muito claro/escuro que deixem franja: `--erode 1` (erosão elíptica 1px).
  - Suavização controlada: `GaussianBlur(sigma=0.8)` seguida de remap linear `(a - 10) * (255 / 235)` — preserva 100% de opacidade sólida no núcleo do objeto enquanto deixa transição anti-aliased de ~1px na silhueta.
- **Dica de Ouro para Assets Gerados (Nano Banana)**:
  - Sempre gerar objetos e personagens recortáveis sobre **fundo sólido cinza neutro `#808080` sem sombra no chão** (`no cast shadow on background`). O cinza médio `#808080` evita spill de cor verde/azul/branco nas bordas finas!

---

## 2. Os 5 Modos de Recorte do Estilo

### Modo 1 — `clean` (Silhueta Limpa com Sombra no Comp)
- **Uso**: Dioramas 2.5D (*Mercado Vitoriano V2*, *Tapete Vermelho V1*, *Elias Howe V3*, mãos segurando objetos).
- **Sombra obrigatória no compositor**:
  - Personagens de pé no chão: **sombra de contato elíptica suave nos pés** (`radial-gradient(rgba(12,8,4,0.65), transparent 70%)`, altura `14–22px`) + `drop-shadow(0 18px 28px rgba(0,0,0,0.55))`.
  - Recortes sobre mesa/parede no Look B: **sombra direcional física** `drop-shadow(12px 18px 22px rgba(15,10,5,0.72))`.
- **Comando**:
  ```bash
  .venv/bin/python scripts/roto_studio.py cutout input.jpg output.png --mode clean --crop
  ```

### Modo 2 — `torn-paper` (Colagem com Borda de Papel Rasgado + Sombra Física)
- **Uso**: Botas, props sobre mesa de madeira, etiquetas, recortes de jornal/scrapbook (Look B — Vídeo 3).
- **Algoritmo Multi-Oitava (`generate_torn_paper_rgba`)**:
  1. Calcula `distanceTransform` externa a partir da máscara alfa do sujeito.
  2. Soma **3 oitavas de ruído espacial** (baixa frequência `H/32` peso `0.35`, média `H/10` peso `0.22`, fibra fina `H/4` peso `0.12`) ao redor de `border_px` (`14–18px`).
  3. Preenche a margem rasgada com **papel creme quente `(238, 229, 212)`** + grão de fibra (`σ=7`) + leve escurecimento de rasgo na borda externa (`-18` níveis nos 4px da extremidade).
  4. Aplica **sombra projetada direcional em Porter-Duff**: deslocamento `(+12px, +16px)`, `GaussianBlur(σ=12)`, opacidade `0.58`, cor marrom-escuro quente `(18, 14, 10)`.
- **Comando**:
  ```bash
  .venv/bin/python scripts/roto_studio.py cutout input.jpg output_torn.png --mode torn-paper --border 16 --shadow --crop
  ```

### Modo 3 — `selective-color` (Color Pop Seletivo)
- **Uso**: Destacar sujeito/objeto colorido (mercador, mulher rosa na multidão, moedas douradas, lixeira verde, zíper vermelho) sobre foto original convertida em P&B arquival (`lum × 0.92`).
- **Comando**:
  ```bash
  .venv/bin/python scripts/roto_studio.py cutout input.jpg output_pop.png --mode selective-color
  ```

### Modo 4 — `split25d` (Separação Automática de Foto Única em Camadas 2.5D + Inpainting)
- **Uso**: Transformar **qualquer foto histórica real do `archive.org`** em um diorama 2.5D com paralaxe de câmera sem criar "eco/borda duplicada" quando o sujeito se move!
- **O que gera**:
  1. `hero_cutout.png`: sujeito em RGBA na coordenada 1:1 original (alinhamento pixel-perfeito).
  2. `hero_torn.png`: versão com borda rasgada + sombra.
  3. `bg_clean_inpainted.jpg`: fundo com o sujeito removido via dilatação `19×19` + **`cv2.inpaint(..., INPAINT_TELEA, radius=12)`** + suavização sutil na área preenchida (simula natural background DOF!).
  4. `bg_bw_inpainted.jpg`: versão P&B do fundo limpo pronta para *Selective Color Pop 2.5D*!
- **Comando**:
  ```bash
  .venv/bin/python scripts/roto_studio.py split25d photo.jpg out_dir/
  ```

### Modo 5 — `paper-puppetry` (Recorte Articulado por Partes)
- **Uso**: Personagens colagem estilo *Soldado WWI* (`V3 F0526–F0592`) e mãos animadas (`V2 F0129–F0173`).
- **Receita**:
  1. Gerar ou recortar separadamente: **corpo/jaqueta**, **cabeça/chapéu/capacete**, **braço/mão segurando prop**.
  2. Posicionar o `transform-origin` exatamente na articulação anatômica (pescoço, ombro, pulso).
  3. Animar com micro-rotações suaves (`±4°–8°`) ou trocas de pose em 2 passos discretos (12fps).

---

## 3. Rotoscopia de Vídeo Frame a Frame (`roto-video`)

Usada para **Text-Behind-Subject** sobre footage real em movimento (ex.: clipes *Prelinger Archives* do `archive.org`) e **oclusão de objetos 3D** passando atrás/na frente de atores em movimento.

### Pipeline Técnico (`scripts/roto_studio.py roto-video`)
1. **Extração na cadência alvo** (`12 fps` para Look B ou `10–12 fps` para Look A; ou `30 fps` para movimentos muito rápidos).
2. **Segmentação por frame** com `BiRefNet-general` (`only_mask=True, post_process_mask=True`).
3. **Estabilização Temporal Guiada por Optical Flow (Farneback)** — **CRÍTICO para eliminar flicker de borda**:
   - Calcula o fluxo óptico denso entre `frame[t-1]` e `frame[t]`.
   - Faz `cv2.remap` da máscara anterior `alpha[t-1]` para a posição do `frame[t]`.
   - Mistura adaptativamente: onde `|cur - warped_prev| < 75`, aplica **EMA temporal (`0.65 * cur + 0.35 * warped_prev`)**; em desoclusões rápidas (`diff >= 75`), confia na máscara nova (`0.92 * cur + 0.08 * warped_prev`).
4. **Exportação com All-Intra Keyframes (`-g 1`) para Seek Determinístico no HyperFrames**:
   - **Foreground Alpha WebM (VP9 `yuva420p`)**:
     ```bash
     ffmpeg -y -framerate 12 -i frames_rgba/f_%04d.png \
       -c:v libvpx-vp9 -g 1 -pix_fmt yuva420p -auto-alt-ref 0 -b:v 2.5M fg_alpha.webm
     ```
   - **Background Source MP4 (H.264 All-Intra)**:
     ```bash
     ffmpeg -y -framerate 12 -i frames_in/f_%04d.png \
       -c:v libx264 -g 1 -pix_fmt yuv420p -crf 17 bg_source.mp4
     ```
   - **POR QUE `-g 1` É OBRIGATÓRIO?** O HyperFrames faz seek frame a frame em múltiplos workers paralelos; vídeos com GOP longo causam travamento ou dessincronia entre a camada de fundo e a camada alpha! Com `-g 1`, cada frame é um keyframe independente e a sincronia `bg + text + fg_alpha` é **100% exata em todos os frames**.

### Padrão HTML/HyperFrames para *Text-Behind-Subject* (Zero Erros de Lint)
```html
<!-- Camada 1 (z-index: 1): Vídeo original completo -->
<video id="s3-bg" class="clip s3-vid" src="assets/bg_source.mp4"
       data-start="0" data-duration="2.8" data-track-index="1" muted playsinline data-layout-ignore></video>

<!-- Camada 2 (z-index: 2): Texto gigante passando ATRÁS dos sujeitos -->
<div id="s3-behind-text" style="z-index: 2" data-layout-allow-overlap>HISTORY</div>

<!-- Camada 3 (z-index: 4): Vídeo rotoscopiado com canal Alpha transparente -->
<video id="s3-fg" class="clip s3-vid" src="assets/fg_alpha.webm"
       data-start="0" data-duration="2.8" data-track-index="2" muted playsinline data-layout-ignore></video>
```

### Padrão de Oclusão para *CC Cylinder* (Faixa 3D Envolvendo Personagem)
- `z-index: 3` → **Arco traseiro escuro** da faixa (passa atrás das costas/cintura do recorte).
- `z-index: 5` → **Personagem recortado** (`inventor_clean.png` ou vídeo alpha `fg_alpha.webm`).
- `z-index: 8` → **Arco frontal iluminado** da faixa com gradiente cilíndrico horizontal (`#8a7859 → #efe1bf → #7f6d4f`), `border-radius: 50% / 32px` e texto deslizando horizontalmente dentro da máscara.
