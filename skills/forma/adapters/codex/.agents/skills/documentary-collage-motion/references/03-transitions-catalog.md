# 03 — Complete Transitions Catalog (All 18 Decoded Transitions)

> Todas as transições observadas quadro a quadro nos 2.951 frames dos 3 vídeos, agrupadas por categoria, com medições reais de duração (frames @ 30fps), perfil de nitidez (`sharpness`) e receita exata de implementação.

---

## Lei Universal das Emendas (*Speed-Blur Seam Law*)

Medição forense nos cortes de Vídeo 1, Vídeo 2 e Vídeo 3:
- **Saída (`-9f` a `-1f` antes do corte)**: acelera em `power3.in` (`flow: 0.3 → 2.8 → 5.2`) enquanto o foco cai (`sharpness: 300+ → 10–65`, equivalente a `blur(0px → 14px)`).
- **Entrada (`0f` a `+9f` após o corte)**: entra em velocidade máxima desacelerando com `power4.out` (`flow: 6.9 → 3.1 → 1.5`) enquanto puxa o foco (`blur(14px → 0px)`).
- **Exceção proposital**: cortes para/de **Minimalist Word Flash Cards** são **Hard Beat Cuts** secos (sem blur) exatamente na sílaba/batida musical.

---

## Catálogo Completo das 18 Transições

### Grupo A — Transições Ópticas & de Câmera (As Mais Frequentes)

#### 1. Rack-Focus Punch-In (Jump-In com Puxada de Foco)
- **Referência**: `V1 F0030–F0047` (tapete vermelho → close-up Hedy), `V3 F0295–F0306` (scrapbook 1893).
- **Anatomia**: Corte seco de escala (`1.0x → 1.8x–2.6x`) no mesmo cenário; os 3 frames anteriores começam a desfocar (`blur 0 → 8px`), o frame de corte entra em `blur(14px)` e puxa para `blur(0px)` em **9 frames (`0.30s`)** com `power4.out`.
- **GSAP**: `tl.fromTo(cam, { scale: 1.75, filter: "blur(14px)" }, { scale: 1.85, filter: "blur(0px)", duration: 0.30, ease: "power4.out" })`.

#### 2. Rack-Focus Blur Bridge (Saída Desfocada → Corte → Entrada Puxando Foco)
- **Referência**: `V1 F0045–F0051`, `V3 F0141–F0150`, `V3 F0466–F0478`, `V3 F0590–F0600`, `V3 F0938–F0950`.
- **Anatomia**: Transição padrão do Look B (e transições dramáticas do Look A). `6–9f` de blur-out (`0 → 14px`, `power3.in`) no shot A + corte seco no pico de blur + `6–9f` de blur-in (`14px → 0`, `power4.out`) no shot B.

#### 3. Whip-Pan Horizontal com Motion Blur
- **Referência**: `V3 F0552–F0576` (*The Military → Needed → Faster Gear*), `V3 F1116–F1124` (página direita → página esquerda do livro).
- **Anatomia**: Um único mural/canvas largo (`2×–3×` a largura da tela). Câmera acelera e desacelera em `WHIP_BELL_INOUT` (`cubic-bezier(0.76,0,0.24,1)`, `0.55–0.75s`). No pico central (`30%–70%`), `sharpness` cai `572 → 137` via **blur direcional horizontal** (`feGaussianBlur stdDeviation="18,0"` ou `data-motion-blur="on"`).

#### 4. Continuous Diagonal Desk Pan (Plano-Sequência de Mesa)
- **Referência**: `V3 F0036–F0074` (Bota → bilhete `1851`).
- **Anatomia**: Mesa contínua grande (`2.5×` área da tela). A câmera desliza suavemente na diagonal (`v_peak = 11.5 px/step`, `power2.inOut` / `power3.out` em `1.2s`) conectando dois pontos de ação sem nenhum corte, finalizando com micro-zoom de saída (`F0075`).

#### 5. Camera Z-Rotation Sweep (Giro de Lente para Cartão Inclinado)
- **Referência**: `V3 F0712–F0748` (jornal `Suddenly people noticed` → cartão inclinado `45°`).
- **Anatomia**: Câmera aplica simultaneamente `rotation: 0deg → -38deg`, `x`/`y` pan e `scale: 1.0 → 1.18` em `1.1s` (`power2.inOut`), enquadrando um cartão que estava entrando na diagonal da página!

#### 6. Match Zoom-Out para Moldura / Ambiente
- **Referência**: `V1 F0750–F0777` (footage Technicolor full-screen → encolhe para dentro de moldura dourada na parede de museu).
- **Anatomia**:
  - Últimos `9f` do Shot A: `scale: 1.0 → 0.85` acelerando (`power3.in`) + `blur(0 → 14px)`.
  - Primeiros `18f` do Shot B: a mesma imagem já dentro da moldura começa em `scale: 2.3` + `blur(14px)` e recua para `scale: 1.0` + `blur(0px)` em `expo.out`.

#### 7. Exponential Zoom-In Dive
- **Referência**: `V2 F0456–F0464` (matriz verde neon acelerando em `zoom=+2.01` direto para a moeda), `V3 F0073–F0076`.
- **Anatomia**: `6–9f` de `scale: 1.0 → 2.4` em `expo.in` (corte exatamente no frame mais rápido!).

---

### Grupo B — Transições Táteis de Papel & Colagem (O Diferencial Editorial)

#### 8. Crumpled Paper Transition & Toss (Folha Amassando → Bola → Lixeira)
- **Referência**: `V1 F0450–F0503` (torre de rádio amassada e jogada na lixeira verde).
- **Anatomia**:
  - **5 estados discretos em 10fps** (`15f = 0.50s`): quadro cheio → bordas enrugadas 85% → amassado 65% → amassado 45% → bola de papel 20% (revelando o fundo de escritório + lixeira verde atrás!).
  - **Trajetória parabólica (`24f = 0.80s`)**: bola sobe em arco (`y` quadrático + rotação `360°`, `scale 1.0 → 0.65`) e cai dentro da lixeira sendo **ocluída pela máscara frontal da tampa**!
  - **Implementação**: 4 máscaras PNG de papel amassado (ou 4 sprites gerados no Nano Banana/Blender) trocados com `steps(1)` + bola de papel com `z-index` entre o fundo da tampa e a frente da tampa da lixeira.

#### 9. Torn-Paper Wipe Expansivo (Rasgo de Madeira/Papel do Centro para Fora)
- **Referência**: `V3 F0474–F0485` (Chicago Fair → tábua de madeira `World War I`).
- **Anatomia**: Uma máscara irregular de borda rasgada (`SVG <clipPath>` ou PNG alpha matte) expande de `scaleY: 0.15 → 1.15` em `9–12f` (`0.30–0.40s`, `power4.out`) acompanhada de puxada de foco, revelando a nova superfície por cima da cena anterior desfocada.

#### 10. Burnt-Paper Edge Reveal (Papel Queimando e Abrindo)
- **Referência**: `V3 F0780–F0786` (faixa `"a rubber boot company called"`).
- **Anatomia**: 3 passos em 12fps (`0.20s`): (1) manchas de cinza/fuligem horizontal → (2) chama/borda carbonizada marrom-escura crescendo por `feTurbulence + threshold` → (3) faixa de pergaminho com borda queimada limpa pronta para digitação.

#### 11. Horizontal Brush / Paint-Stroke Reveal
- **Referência**: `V1 F0420–F0435` (pincelada branca revelando `"jamming torpedoes"` sobre o torpedo), `V3 F0824–F0835` (emblema *B.F. Goodrich* surgindo).
- **Anatomia**: Máscara com textura de pinceladas horizontais irregulares deslizando/abrindo de `0% → 100%` em `9–12f` (`0.30–0.40s`, `power3.out`).

#### 12. 3D Book Page Flip Transition
- **Referência**: `V3 F0077–F0124` (folhear anos + fechar capa `"70"`), `V3 F1050–F1070` (abrir capa de couro + virar 3 páginas).
- **Anatomia**: `perspective: 1100px`, `transform-origin: left center`, `rotateY(0deg → -175deg)` em `0.15s` (folhear rápido) ou `0.45s` (capa abrindo/fechando), sombra projetada sobre a página de baixo proporcional a `sin(|angle|)`.

#### 13. Stop-Motion Background Swap (Troca de Textura de Fundo sob Objetos Smooth)
- **Referência**: `V2 F0540–F0584` (jornais antigos atrás do iPhone e cartão azul trocam de página/rotação a cada ~15f enquanto os objetos na frente deslizam suave).
- **Anatomia**: 3–4 fundos de jornal com ângulos diferentes trocados com `steps(1)` a cada `0.4–0.6s`, gerando energia artesanal sem atrapalhar a leitura dos elementos principais.

---

### Grupo C — Transições de Match-Cut, Montagem & Ritmo

#### 14. Match-Position Cross-Dissolve (Foto Polaroid → Diorama Vivo)
- **Referência**: `V3 F0342–F0360` (retrato Polaroid de Whitcomb Judson dissolve diretamente para ele em pé no diorama da Feira de Chicago 1893).
- **Anatomia**: **Alinhamento exato dos olhos/cabeça** entre a Polaroid e o personagem no diorama (`±2px`!), seguido de cross-dissolve de **`18 frames` (`0.60s`)** enquanto o diorama já inicia um lento zoom-out.

#### 15. Anchor-Locked 6-Frame Background Montage
- **Referência**: `V2 F0465–F0488` (moeda de prata + setas azuis travadas no centro enquanto o fundo corta a cada 6 frames = `0.20s`).
- **Anatomia**: Herói central fixo em `(50%, 50%)` crescendo devagar (`scale 0.90 → 1.12`); atrás dele, 4 fundos de alta energia/motion blur cortam a cada **6 frames exatos** (`5 cortes/seg`).

#### 16. Match Object Transfer (Objeto de Cena Limpa → Integrado em Cena Real)
- **Referência**: `V2 F0612–F0668` (pilha de 3 cartões no fundo cinza → mesma pilha reaparece flutuando sobre a tela do celular segurado pela mão na cena seguinte).
- **Anatomia**: Mantém identidade visual 100% idêntica do objeto (cores, proporção, ordem) mudando apenas escala/rotação 3D para casar com o plano da tela/cenário do novo shot.

#### 17. Halftone Print-In Intro (Retícula de Jornal de 3 Frames)
- **Referência**: `V1 F0171–F0174` (entrada da foto de tropas da WW2).
- **Anatomia**: Nos primeiros **3 frames (`0.10s`)** do corte, aplica filtro halftone/retícula grossa (pontos de impressão CMYK/P&B) + leve desfoque; no frame 4, corta limpo para a imagem nítida em movimento.

#### 18. Hard Beat Cut + 3-Frame Blank Breath (Respiro Editorial)
- **Referência**: `V1 F0597–F0599` (entre `"For"` e `"Technologies"`), `V2 F0183–F0185` (entre `"he"` e `"wonders"`), `V2 F0285–F0287` (entre `"At first"` e `"it sounded"`).
- **Anatomia**: Em flash cards minimalistas sobre papel cinza `#bfc0bf`, deixar exatamente **3 frames (`0.10s`, 1 batida de 10fps) de papel 100% vazio** antes da palavra de maior peso dramático — faz o cérebro "reiniciar a atenção" e amplifica o impacto do pop-scale da palavra seguinte.
