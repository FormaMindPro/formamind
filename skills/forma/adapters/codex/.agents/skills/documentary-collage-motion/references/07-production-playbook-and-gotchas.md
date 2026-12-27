# 07 — Battle-Tested Production Playbook & Engineering Gotchas (v1 → v4 Proven Loop)

> Este documento registra **cada passo prático, descoberta forense e armadilha técnica** validados durante a reconstrução de alta fidelidade (v1 → v4) com HyperFrames + GSAP + BiRefNet + `archive.org` + `style_grade.py`. Use este playbook tanto para **criar vídeos 100% originais do zero** quanto para **replicar/estudar referências**.

---

## 1. O Loop de Produção em 6 Fases (Qualquer Ideia Nova ou Referência)

### Fase 1 — Blueprint Narrativo & Beat Sheet (Antes de Abrir Código)
1. Divida o roteiro em **beats de 0,7s a 3,5s** (média `1,2s` para Look A; `2,4s` para Look B).
2. Defina para **cada beat**:
   - **Arquétipo de cenário** (Diorama 2.5D, Mesa Flat-Lay, Flash Card, Footage Real + Halftone, Diagrama Vetorial/Patente, Tela UI/HUD, Moldura/Galeria).
   - **Direção exata de câmera** (Push-In, Zoom-Out Contínuo, Pan Lateral Espacial, Punch-In + Rack Focus, Match Zoom-Out). **Nunca deixe dois shots seguidos com o mesmo movimento de câmera.**
   - **Ação principal + Easing** (`expo.out`, `power3.out`, `power2.in`, `back.out`, `steps(1)`).
   - **Transição de saída/entrada** (Corte Seco no Pico de Velocidade, Rack Focus Seam, Wipe de Pedestre/Papel, Crumple Stop-Motion, Match-Cut, Slide de Página).
   - **Regra anti-repetição**: alterne cenas ricas em camadas com respiros minimalistas (flash cards de 1 palavra, pausas de 3 frames de papel limpo).

### Fase 2 — Aquisição Multi-Fonte & Síntese Procedural de Assets
Combine 4 fontes de ativos conforme a necessidade criativa da cena:
1. **Vídeos reais em movimento (`archive.org` — domínio público)**:
   - Nunca baixe filmes inteiros de 1–2 GB! Use `archive_fetcher.py probe` para extrair uma prancha de thumbnails remotos via `ffmpeg -ss <t> -frames:v 1 -i <resolved_url>`.
   - Escolha trechos **sem cortes internos** verificando início, meio e fim (`0.05s`, `0.55s`, `1.05s`).
   - Recorte direto para `720×1280` (9:16), remova barras pretas (`crop`), faça pré-grade coerente (`eq=saturation=...:contrast=...`) e re-encode **OBRIGATORIAMENTE com keyframes all-intra (`-g 1`)** (`archive_fetcher.py clip`) para que os 8 workers paralelos do HyperFrames façam seek instantâneo com 0 drift.
2. **Documentos & Imagens Históricas Reais (USPTO/Google Patents, Wikimedia Commons, `archive.org`)**:
   - **Patentes técnicas**: recorte apenas os diagramas desejados (ex.: Fig. 4/5/6 + assinaturas) e gere 3 variantes instantâneas em Python:
     - *Parchment BG* (tinta a `28%` sobre papel pergaminho `#bab2a0` com ruído orgânico),
     - *White Chalk Transparent PNG* (inverso da tinta + `cv2.dilate(2×2)` em `#ecf0eb` para quadros-negros),
     - *Faint Ink Overlay PNG* (tinta escura `#232323` com alpha para compor com baixa opacidade `0.18–0.22` atrás de diagramas).
   - Ao consultar API do Wikimedia Commons, sempre envie `User-Agent` descritivo e aguarde `0.4–0.5s` entre requisições para evitar rate-limit silencioso.
3. **Props & Personagens sob Medida (`image-generator` / Nano Banana + `roto_studio.py` BiRefNet)**:
   - Gere sempre sobre fundo **cinza neutro `#808080` chapado, sem sombra no chão** para recorte BiRefNet sem halo.
   - Depois do recorte, **inspecione TODOS os PNGs em uma prancha sobre fundo xadrez** (`checkerboard`) antes de animar!
   - **Truque de Colorização Seletiva por Variância Local**: para criar aquele visual editorial clássico (ex.: roupa xadrez com tom quente dessaturado + pele/rosto em prata-ciano P&B), calcule a variância local da luminância (`GaussianBlur((lum - blur_l)**2)`) para separar tecido texturizado da pele lisa sem máscara manual.
4. **Síntese Procedural em Python/NumPy/PIL (Superpoder quando Stock/IA não entrega geometria exata)**:
   - **Molduras Clássicas de Museu (cantos retos 45° + paspatur mogno + filete creme + centro vazado)**: construa por mapa de distância às 4 bordas (`d_edge = min(d_l, d_r, d_t, d_b)`) com iluminação direcional por quadrante (`is_top/is_left/is_right/is_bottom`), textura escovada direcional e perfis senoidais de frisos — resultado 100% nítido e perfeitamente vazado.
   - **Fundos 3D Abstratos de Fitas/Ondas Escuras (estilo Cinema 4D/Apple)**: use *painter's algorithm* de trás para frente com 10–14 conchas elípticas/curvas sobrepostas, borda especular fina (`exp(-((depth - 0.007)/0.009)**2)`), corpo aveludado escuro e *ambient occlusion* projetado logo fora da borda (`dist > 1.0`).
   - **Oclusores Físicos com Janela Vazada (ex.: lixeira, caixa, envelope, bolso)**: empilhe `prop_back.png (z=1)` → `objeto_entrando (z=2)` → `prop_front_window.png (z=3)` onde apenas a abertura/boca teve o canal alpha zerado! Assim o objeto passa **fisicamente por dentro** da tampa/borda com oclusão perfeita.
   - **Texturas Orgânicas Sem Padrões Artificiais**:
     - Papel escuro fosco: ruído multi-escala (grosso + médio + fino) + estrias verticais sutis + micro poeira (**nunca** use polígonos Voronoi em fundos planos — reserve Voronoi exclusivamente para mapas de vinco em *paper crumple*!).
     - Poeira de giz em quadro-negro: nuvem `GaussianBlur(sigma=28)` mascarada apenas dentro da lousa.
     - Modificação geométrica limpa de props (ex.: abrir antenas em leque V `±24°`, remodelar tampa redonda em tampa retangular): recorte as peças em RGBA e recomponha com `PIL.rotate(..., BICUBIC)`.

### Fase 3 — Montagem Modular em HyperFrames (Contrato Zero-Lint)
Monte `index.html` (raiz 30fps, `data-motion-blur="on"`) apontando para sub-composições independentes em `compositions/*.html`. Siga rigorosamente todas as **12 Armadilhas Técnicas** da Seção 2 abaixo para obter `0 errors, 0 warnings`.

### Fase 4 — Pré-Auditoria Instantânea (`hyperframes snapshot`) ANTES do Render Completo
**Nunca renderize 960+ frames no escuro!** Antes do render completo:
```bash
# Para vídeos originais (valida enquadramento, fontes, assets, cortes e telefone)
npx hyperframes snapshot --review

# Para réplicas / comparação com vídeo-guia (gera pares render | reference em 5 segundos!)
npx hyperframes snapshot --at 0.5,1.3,4.3,10.97,15.97,26.57 --no-end --against ref.mp4 -o audit/pre_check
```
Inspecione as pranchas com `read_file`, corrija todos os erros de posição, escala, corte e `immediateRender` em segundos, e só então dispare o render 30fps.

### Fase 5 — Render 30fps + Acabamento Forense (`style_grade.py`)
```bash
npx hyperframes lint
npx hyperframes render -o out_smooth_30fps.mp4 --fps 30 --quality high

# Look A (10fps + micro-suavização óptica 0.38px + RGB split + scanlines 240p 13.8% p2p + halation + grain)
# Use --phase 1 quando precisar travar atualizações exatamente em idx % 3 == 2 (F0003, F0006, F0021...)
.venv/bin/python "${SKILL_DIR}/scripts/style_grade.py" out_smooth_30fps.mp4 out_master.mp4 --look A --phase 1

# Look B (12fps + sépia-âmbar + vinheta pesada 0.35 + papel Multiply, zero scanlines/RGB)
.venv/bin/python "${SKILL_DIR}/scripts/style_grade.py" out_smooth_30fps.mp4 out_master.mp4 --look B --paper assets/aged_parchment_9x16.jpg
```

### Fase 6 — Auditoria Multi-Frame de Movimento (`audit_motion.py`) & Refinamento Iterativo
**Regra de ouro aprendida na prática:** auditar apenas **1 frame por cena** engana! Um frame estático pode parecer 95% igual enquanto o movimento real está invertido (zoom-out no lugar de push-in), travando cedo demais ou deslocado 1–2 ticks de 10fps.
Sempre rode `scripts/audit_motion.py` sobre o **MP4 final já gradeado**:
- Verifica fase efetiva de FPS e profundidade real de scanlines por FFT.
- Gera **tiras multi-frame de progressão de movimento** (início → meio → fim de cada cena, ou `TOPO = ORIGINAL | BAIXO = RÉPLICA` a cada 3–6 frames).
- Gera MP4 comparativo sincronizado lado a lado quando houver referência.
- Aplique os micro-ajustes em ciclos curtos (`v1 → v2 → v3`) até que movimento, ritmo, textura e cortes fiquem indistinguíveis.

---

## 2. As 12 Armadilhas Técnicas Que Nunca Mais Devemos Repetir

| # | Armadilha / Bug Descoberto | Causa Raiz | Solução Definitiva |
|---|---|---|---|
| **1** | **Todos os cortes atrasados em 1–3 frames no Look A** | `style_grade.py` atualizava em `idx % 3 == 0` (`F0001, F0004...`) enquanto cortes caíam em `idx % 3 == 2` (`F0021, F0033...`). | Use `--phase 1` em `style_grade.py` (`(idx + 1) // 3`) e alinhe os cortes aos múltiplos exatos do step desejado. |
| **2** | **Corte atrasado por 33 microssegundos (`.xx67` vs `.xx66`)** | Em 30fps, `20/30 = 0.666666...s`. Escrever `data-start="0.6667"` ou `17.8667` fica `0.000033s` *depois* do frame exato, fazendo o Posterize 10fps pular um tick inteiro (`100ms`)! | Arredonde **para baixo** (`0.6666`, `17.8666`, `23.2666`) no `index.html` e use `-0.005s` (`1.595`, `1.995`, `0.695`) nos cortes internos de sub-composições compostas. |
| **3** | **Elementos "fantasmas" sobrepostos antes da hora (`immediateRender`)** | `tl.fromTo("#elem", { opacity: 1, ... }, ..., t)` aplica o estado `from` (`opacity: 1`) imediatamente no `t=0` (padrão do GSAP!). | Sempre pré-oculte no início: `tl.set("#elem", { opacity: 0 }, 0)` → no tempo `t`: `tl.set("#elem", { opacity: 1 }, t)` + `tl.to("#elem", { ... }, t)`. |
| **4** | **Cold-seek invisível em render multi-worker (`gsap_cold_seek_hidden_fromto_missing_reveal`)** | Elemento começa com CSS `opacity: 0`, e `fromTo` só declara `opacity: 1` no bloco `from` (omitindo no `to`). | Sempre inclua `opacity: 1` explicitamente **também no destino (`to`)** de qualquer elemento que comece oculto no CSS. |
| **5** | **Números de odômetro / roleta vertical borrados pelo motion blur** | `data-motion-blur="on"` aplica blur direcional pesado quando uma lista vertical desliza rápido entre ticks de 10fps. | Em odômetros/contadores rápidos, use saltos discretos `tl.set("#strip", { y: val }, tick_t)` alinhados aos ticks de 10fps/12fps → velocidade zero no instante da captura = dígitos **100% nítidos**. |
| **6** | **Erro de lint `gsap_non_transform_motion`** | Animar `top` ou `left` faz snapping de pixel inteiro no layout do navegador. | Anime **exclusivamente** transforms GPU (`x`, `y`, `scale`, `rotation`, `opacity`, `clipPath`, `filter`). |
| **7** | **Aviso `duplicate_media_discovery_risk`** | Várias tags `<img>` com o mesmo `src` dentro da mesma sub-composição (ex.: 8 postes dourados de tapete vermelho ou o mesmo prop duplicado). | Use `<div>` com CSS `background: url("assets/prop.png") center/contain no-repeat` para instâncias repetidas (deixando o lint com `0 warnings`). |
| **8** | **Aviso `nested_media_start_basis_ambiguous`** | `<video data-start="1.0">` dentro de uma sub-composição gera ambiguidade entre tempo local e global. | Sempre adicione `data-hf-media-start-basis="local"` em vídeos com `data-start > 0` dentro de sub-composições, e dê `+0.05s` de folga no `data-duration` para nunca piscar preto na troca de cena. |
| **9** | **Scanlines CRT fracas demais após compressão H.264** | `depth = 0.062` resultava em apenas `6,7%` de modulação pico-a-pico vs `13,8%` medidos no vídeo original. | Calibrado definitivamente em `depth = 0.132` no `style_grade.py` (gera `~14%` p2p e baixa o papel cinza exatamente para `mean ~193–195`). |
| **10** | **Bordas HTML/SVG parecendo "vetoriais digitais demais"** | Navegador renderiza texto e SVG com antialiasing hiper-duro que destoa de arquivo analógico CRT. | Aplicar `cv2.GaussianBlur(sigma=0.38)` **antes** da aberração RGB e das scanlines no Look A derrete o serrilhado digital em tinta analógica convincente. |
| **11** | **Footage e pílulas UI sem textura de impressão** | No Look A, vídeos de arquivo, retratos coloridos e pílulas UI possuem uma malha fina diagonal de meio-tom além das scanlines. | Adicione overlay CSS `.halftone`: `background-image: radial-gradient(circle, rgba(10,10,10,0.42) 1.2px, transparent 1.6px); background-size: 5px 5px; opacity: 0.20–0.24; mix-blend-mode: multiply;`. |
| **12** | **Movimento "morto" (objeto para seco e congela)** | Parar um elemento em `0.4s` numa cena de `2.7s` (como pílulas, roteador, ícone Ae ou quadro-negro) mata a sensação profissional do estilo. | Todo shot precisa de **continuidade viva**: saída de `expo.out` sempre emenda em drift contínuo (zoom-out `1.48→1.02`, deriva lateral das pílulas, zoom-out de câmera `1.38→0.83`, expansão radial contínua de sonar/anéis). |

---

## 3. Comandos Rápidos de Referência

```bash
# 1. Sondar thumbnails remotos de um filme no archive.org sem baixar o arquivo inteiro
.venv/bin/python "${SKILL_DIR}/scripts/archive_fetcher.py" probe SamsonDelilah5 "Samson & Delilah 5.mp4" \
  --stamps 00:01:00,00:04:00,00:07:00 -o raw_assets/probes/

# 2. Recortar clipe real 9:16 all-intra (-g 1) pronto para HyperFrames
.venv/bin/python "${SKILL_DIR}/scripts/archive_fetcher.py" clip SamsonDelilah5 "Samson & Delilah 5.mp4" \
  --start 00:06:58 --duration 1.5 --crop-x 0.42 -o assets/clip_hero.mp4

# 3. Auditoria de movimento multi-frame de qualquer vídeo original (sem referência)
.venv/bin/python "${SKILL_DIR}/scripts/audit_motion.py" out_master.mp4 -o audit/ --shots 8

# 4. Auditoria comparativa completa contra referência (fase 10fps + scanlines + strips multi-frame + MP4 lado a lado)
.venv/bin/python "${SKILL_DIR}/scripts/audit_motion.py" out_master.mp4 --against ref.mp4 -o audit/ --sbs-video out_sbs.mp4
```
