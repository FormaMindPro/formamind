# 01 — Motion, Speed-Graph Easing, Camera Physics & Cadence

> Parâmetros extraídos via Dense Optical Flow (Farneback) e análise de nitidez Laplaciana sobre **2.951 frames @ 30fps** (Vídeos 1, 2 e 3).

---

## 1. O Segredo da Cadência Híbrida (Smooth Keyframes + Posterize Time)

O estilo **NUNCA** usa animação linear nem stop-motion travado de keyframes manuais:
1. **Animação interna 100% smooth em 30fps** (com curvas *Speed-Graph* de alta influência + **Motion Blur de renderização** + **Camera Lens Blur / Rack Focus**).
2. **Camada de acabamento `Posterize Time`** aplicada **por último** sobre a composição já com motion blur:
   - **Look A (Editorial CRT — Tech / Biografia / Finanças)**: **`10.0 fps`** (segura cada quadro por **3 frames** em container 30fps → `60%` de frames repetidos).
   - **Look B (Vintage Parchment — História / Invenções / Scrapbook)**: **`12.0 fps`** (alterna **2 e 3 frames** em container 30fps → `55%` de frames repetidos).
3. **Por que o movimento continua fluido a 10–12fps?**
   - Os picos de velocidade carregam **motion blur real capturado em 30fps** antes da posterização.
   - A desaceleração de cauda longa (`75–85%` da duração) reduz o deslocamento entre passos até micro-incrementos suaves (`4.5 → 2.7 → 1.9 → 1.1 → 0.5 → 0.3 px/step`).

---

## 2. As 6 Curvas Mestras de Speed-Graph (Obrigatórias)

**PROIBIDO** usar `linear` (exceto rotação contínua/drift constante) ou `ease` / `power2.out` genérico em movimentos herói.

| ID da Curva | Assinatura Medida (Optical Flow) | CSS `cubic-bezier` | GSAP 3 | Duração Típica | Uso Exato |
|---|---|---|---|---|---|
| **`EXPO_OUT_SNAP`** | Pico em ~15–20% do tempo, cauda longa 80%: `4.1 → 6.4 → 8.9 → 3.9 → 2.2 → 1.2 → 0.7 → 0.4 → 0.3` | `cubic-bezier(0.12, 0.88, 0.16, 1.00)` | `power4.out` ou `expo.out` | `0.35s–0.75s` (10–22f) | Entradas de recortes, roteador/celular subindo, zoom-out revelador, pílulas UI, cartão 3D deslizando, *Match Zoom-Out* pós-corte |
| **`WHIP_BELL_INOUT`** | Sino simétrico com pico central forte + blur direcional: `3.5 → 4.7 → 6.3 → 8.4 → 10.8 → 10.4 → 8.7 → 6.6 → 4.4 → 3.3` | `cubic-bezier(0.76, 0.00, 0.24, 1.00)` | `expo.inOut` ou `power4.inOut` | `0.50s–0.90s` (15–27f) | Whip-pan lateral entre personagens/cenas (*Military → Faster Gear*, páginas do livro), pan diagonal sobre mesa de trabalho |
| **`ANTICIPATE_EXIT_IN`** | Aceleração exponencial nos últimos 6–9f antes de um corte: `1.4 → 2.4 → 4.7` (ou `3.2 → 8.2`) | `cubic-bezier(0.70, 0.00, 0.90, 0.20)` | `power3.in` ou `expo.in` | `0.20s–0.30s` (6–9f) | Preparação de corte de saída (zoom-in súbito ou zoom-out acelerado + *Rack Focus Out* `0 → 14px`) |
| **`BACK_OVERSHOOT_POP`** | Ultrapassa ~8–15% do alvo e assenta em 2–3 passos de 10/12fps | `cubic-bezier(0.18, 1.28, 0.32, 1.00)` | `back.out(1.6)` a `back.out(1.8)` | `0.24s–0.42s` (7–13f) | Balões de fala HQ (`HOW COULD YOU PAY`), carimbos (`🚫`, `READY`, `ZIP`), etiquetas de papel (`Elias`, `Howe`), pop de palavras-chave nos flash cards |
| **`SMOOTH_PAN_SINE`** | Aceleração e desaceleração orgânica sem pico agressivo (`flow 0.4 → 2.0 → 4.3 → 2.7 → 1.1 → 0.3`) | `cubic-bezier(0.42, 0.00, 0.18, 1.00)` | `power2.inOut` ou `sine.inOut` | `1.10s–1.80s` (33–54f) | Pan panorâmico sobre multidão revelando texto espacial (`almost / no one / realize`), rotação de câmera em Z acompanhando cartão inclinado |
| **`NEVER_DEAD_DRIFT`** | Velocidade residual constante de câmera viva (`flow 0.3–1.5`), nunca zera | `linear` | `none` | Toda a duração restante do shot | Push-in (`scale 1.00 → 1.06`), pull-out (`1.06 → 1.00`), drift lateral (`±16px`), micro-rotação (`±0.6°`) |

---

## 3. Anatomia dos 9 Tipos de Movimento por Elemento

### 3.1 Câmera 2.5D Multi-Camada (Parallax Diorama)
Usada em aberturas e cenas históricas ricas (*Mercado Vitoriano V2 S01*, *Tapete Vermelho V1 S02*, *Chicago World's Fair V3 S04*).
- **Container**: `perspective: 900px` a `1100px`.
- **Separação de velocidades por profundidade (regra de proporção)**:
  - **Camada Z0 — Fundo distante (arquitetura/céu)**: `scale 1.00 → 1.12` (velocidade `1.0x`), `translateY: +15px`.
  - **Camada Z1 — Meio-plano (multidão, carros, texto 3D no espaço)**: `scale 0.98 → 1.16` (velocidade `1.35x`), translação independente (ex.: carros clássicos atravessando X em `linear` a `140–220 px/s`).
  - **Camada Z2 — Herói recortado (personagem principal)**: `scale 0.88 → 1.24` (velocidade `1.8x`), `translateY: +50px → -30px`.
  - **Camada Z3 — Oclusor de Primeiro Plano (pedestre/silhueta borrada na frente da lente)**: `filter: blur(16px–20px)`, entra fora de quadro (`x: -340px → +620px`) em `1.2s–1.5s` com `power1.inOut` — velocidade `3.0x–4.0x`, criando ilusão imediata de câmera real passando por uma multidão.

### 3.2 Movimento de Recortes de Papel & Objetos (Cutout Choreography)
- **Entrada de baixo para cima (`Rise Snap`)**: `y: +480px → 0`, `scale: 1.08 → 1.00`, `duration: 0.45s`, `ease: "power4.out"` (ex.: roteador Wi-Fi, torpedo, mão com celular).
- **Queda pesada com impacto (`Heavy Drop`)**: `y: -520px → 0`, `rotation: -12° → -3°`, `duration: 0.24s`, `ease: "power3.in"` + micro-rebound (`y: 0 → -14px → 0` em `0.14s`) + micro camera-shake (`±4px` por 3 frames) (ex.: botas de borracha caindo na Cena 09 do V3, rifle batendo na mesa Cena 05 do V3).
- **Entrada lateral em cascata (`Stagger Slide`)**: múltiplos cards/pílulas entram da direita (`x: +420px → alvo`) com `stagger: 0.10s–0.28s` (3–8 frames) e `ease: "power4.out"`, criando escada diagonal (ex.: `Wi-Fi / Bluetooth / GPS` V1 S18; pilha de 3 cartões de carteira V2 S19).
- **Flutuação orgânica (*Idle Acting* para objetos/mãos)**: pivô posicionado na articulação real (`transform-origin: bottom right` para mãos entrando da borda; `bottom center` para personagem de pé), oscilação suave `rotation: -3° ↔ +3°` ou `y: ±6px` em `sine.inOut` (`1.2s–1.8s`). **Nunca aplicar flutuação em títulos principais.**

### 3.3 Paper Puppetry / Marionete Articulada em Partes
Observada no soldado da WWI (`V3 F0526–F0592`) e nas mãos contando moedas (`V2 F0129–F0173`):
- Separe cabeça/capacete, tronco, braço/mão e objeto em camadas independentes com `transform-origin` na junta (pulso, cotovelo, pescoço).
- Em trocas de pose rápidas (ex.: soldado virando de perfil para frente), faça **2 estados discretos** em `0.08s–0.16s` (1–2 steps em 12fps) ou micro-rotação contínua no pulso (`±8°`).

### 3.4 Mão Seguindo Traço de Escrita (`Hand-Follow-Path`)
Observada em `V3 F0036–F0074` (mão escrevendo `"1851"` com caneta-tinteiro):
- O texto/número é um `<path>` SVG animado por `stroke-dashoffset: L → 0`.
- A posição `(x, y)` da ponta da caneta (pivô da imagem recortada da mão) acompanha `path.getPointAtLength(progress * L)` em cada frame (com leve oscilação angular de pulso `±4°`) + projeção de sombra direcional no cartão!

### 3.5 Rotação 3D Real (`Perspective 3D`)
- **Cartão / Nota flutuando (`V2 F0489–F0539`)**: `rotateY: 68deg → -12deg`, `rotateX: 18deg → 6deg`, `rotateZ: -14deg → -3deg`, `x: +360 → 0`, `duration: 0.55s`, `ease: "power4.out"`.
- **Livro / Página virando (`V3 F0077–F0124, F1050–F1070`)**: `transform-origin: left center`, `rotateY: 0deg → -180deg` em `0.13s–0.44s` (`power3.inOut` para capa lenta, `power1.inOut` para folhear rápido a cada 3–4 frames), com escurecimento dinâmico na dobra central (`linear-gradient`) e motion blur no cruzamento dos `90deg`.
- **Faixa 3D Cilíndrica (`CC Cylinder` — `V3 F0207–F0245`)**: duas camadas sincronizadas (camada traseira escura em `z-index` **abaixo** do personagem recortado; camada frontal clara com gradiente cilíndrico lateral em `z-index` **acima** do personagem + `border-radius: 50% / 28px–34px`, texto deslizando horizontalmente dentro da máscara com `power2.out`).

### 3.6 Animação de Cursor & UI Motion
Observada nos finais e telas UI (`V1/V2`):
- Cursor mão/seta move-se em **arco curvo suave** (nunca linha reta robótica!) com `power3.inOut` (`0.45s–0.65s`), faz micro-compressão de clique (`scale: 1.0 → 0.86 → 1.0` em `0.12s`) sincronizada ao SFX de clique.

### 3.7 Ritmo & Duração de Planos (Pacing)
- **Look A**: mediana `1.10s–1.30s` por shot; montagens rápidas `0.20s` (6 frames); cenas explicativas `1.50s–2.70s`; flash cards de 1 palavra `0.20s–0.60s` cada palavra.
- **Look B**: mediana `2.23s` (média `3.09s`), usando **câmera contínua** que percorre múltiplos pontos de interesse no mesmo canvas (ex.: `7.60s` contínuos combinando digitação → punch-in → dissolve → zoom-out → pan para cima → ink-bleed).
- **Regra de Motion Blur**: habilitar sempre `data-motion-blur="on"` no `#root` do HyperFrames (ou blur direcional explícito no pico `30%–70%` de whip-pans).
