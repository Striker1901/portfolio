/* works-wall.js — a parede curva de projetos da home (23-12-2026)
   Pega nos 7 projetos do HTML, faz cópias com outras imagens até encher uma parede de 7×4 e coloca cada
   ecrã por dentro de uma esfera. TERM `módulo` — a conta que faz um ecrã que sai por um lado voltar pelo
   outro, para a parede nunca acabar. Sem este ficheiro fica a grelha simples do style.css. */
(() => {
  'use strict';                                                         // apanha erros de escrita cedo; não mexer

  const wall = document.querySelector('.wall');                         // a secção inteira
  if (!wall || matchMedia('(prefers-reduced-motion: reduce)').matches) return; // outra página, ou menos movimento pedido: fica a grelha simples

  const stage = wall.querySelector('.wall__stage');                     // a janela por onde se vê a parede
  const list = wall.querySelector('.wall__list');                       // a parede
  const originals = [...list.children];                                 // os 7 projetos escritos no HTML

  /* ── AJUSTES ── */
  const PHONE = matchMedia('(max-width: 700px)').matches; // telemóvel: ecrãs mais pequenos, para caberem mais projetos
  const IMAGES = 4;         // imagens por projeto (-1 a -4)
  const ROWS = PHONE ? 6 : 4; // linhas da parede, sempre em número par. No telemóvel são mais porque são mais baixas; as imagens repetem-se
  const PHONE_TILE = 116;   // lado do ecrã no telemóvel, em px. Baixa para caberem ainda mais
  const SHIFT = 3;          // quanto cada linha avança, para um projeto nunca ficar ao lado de si próprio
  const GAP = 0.3;          // espaço entre ecrãs, em fração do ecrã. 0 encosta-os
  const LABEL = PHONE ? 26 : 50; // altura reservada para nome e disciplina, em px (no telemóvel só o nome)
  const CURVE = 0.72;       // raio da curva em larguras de janela. Mais baixo = mais curva (0.6 já é extremo)
  const EYE = 0.95;         // distância do olho, em raios da curva. Mais baixo = 3D mais dramático; abaixo de 0.8 os cantos rebentam
  const DRIFT = 16;         // deriva sozinha, em px por segundo. 0 = parada
  const DIR = [1, -1, 1, -1, 1, -1]; // sentido de cada linha, de cima para baixo: 1 = esquerda para a direita, -1 = direita para a esquerda
  const FRICTION = 3.2;     // travagem depois de largar. Mais baixo = desliza mais tempo
  const LEAN = 26;          // quanto a parede se desvia com o rato, em px. 0 desliga
  const CLICK = 6;          // px de movimento até contar como arrasto e não como clique

  /* ── AJUSTES da entrada: as linhas rodam como uma slot machine enquanto o preloader sobe ── */
  const SPIN = 5;           // quantos ecrãs cada linha corre até ao seu lugar. 0 desliga a entrada
  const SPIN_WAIT = 350;    // ms depois de a cortina começar a subir
  const SPIN_TIME = 1800;   // ms até a primeira linha parar
  const SPIN_STEP = 260;    // cada linha a seguir pára estes ms mais tarde, de cima para baixo

  /* CÓPIAS — só os 7 originais recebem teclado e leitor de ecrã; as cópias ficam fora com `aria-hidden`. */
  const COLS = originals.length;                                        // uma coluna por projeto
  const tiles = [];                                                     // todos os ecrãs com a sua posição na parede
  for (let row = 0; row < ROWS; row++) {
    originals.forEach((original, i) => {
      const el = row ? original.cloneNode(true) : original;             // a 1.ª linha usa os originais, as outras copiam
      if (row) {
        el.setAttribute('aria-hidden', 'true');                         // evita que o leitor de ecrã repita 4 vezes
        el.querySelector('a').tabIndex = -1;                            // tira a cópia da tecla Tab
        const img = el.querySelector('img');
        img.src = `assets/images/wall/${el.dataset.set}-${row % IMAGES + 1}.webp`; // a imagem seguinte do mesmo projeto
        img.alt = '';                                                   // o original já tem a descrição
        list.append(el);                                                // junta a cópia à parede
      } else if (el.dataset.video) {
        const v = document.createElement('video');                      // o filme fica por cima da imagem
        v.muted = v.loop = v.playsInline = true;                        // sem som e em ciclo; sem `muted` o browser não o deixa arrancar
        v.preload = 'none';                                             // só descarrega quando aparecer
        v.src = el.dataset.video;                                       // o caminho vem do HTML
        v.setAttribute('aria-hidden', 'true');                          // a imagem por baixo já descreve o projeto
        el.querySelector('.tile__screen').append(v);
      }
      tiles.push({ el, col: (i + row * SHIFT) % COLS, row, video: el.querySelector('video'), on: false });
    });
  }
  wall.classList.add('is-3d');                                          // liga o CSS do modo 3D

  /* MEDIDAS — recalculadas quando a janela muda de tamanho. */
  let tile, stepX, stepY, spanX, spanY, radius, viewW, viewH;
  function measure() {
    viewW = stage.clientWidth;                                          // largura da janela da parede
    viewH = stage.clientHeight;                                         // altura
    tile = PHONE && viewW <= 700 ? PHONE_TILE : Math.max(170, viewW * 0.15, viewH * 0.22); // lado do ecrã. Sobe 0.15 para ecrãs maiores
    stepX = tile * (1 + GAP);                                           // distância entre colunas
    stepY = stepX + LABEL;                                              // distância entre linhas
    spanX = stepX * COLS;                                               // largura total antes de repetir
    spanY = stepY * ROWS;                                               // altura total antes de repetir
    radius = Math.max(viewW * CURVE, spanX / 2.2, spanY / 2.2);         // ver CURVE; os outros dois impedem a parede de dar a volta por trás em telemóvel
    stage.style.perspective = `${radius * EYE}px`;                      // ver EYE
    list.style.setProperty('--tile', `${tile}px`);                      // entrega o tamanho ao CSS
  }

  /* DESENHAR — TERM `translate3d`/`rotate`: põem o ecrã na esfera e viram-no para quem olha. */
  const wrap = (v, span) => ((v % span) + span * 1.5) % span - span / 2; // mantém a posição entre -metade e +metade
  let x = 0, y = 0, leanX = 0, leanY = 0;                               // posição da parede e desvio do rato
  let flow = 0;                                                         // quanto as linhas já derivaram; cada uma soma-o no seu sentido (DIR)
  /* SLOT — o que falta a cada linha para chegar ao seu lugar. Soma-se ao movimento normal, por isso quando
     chega a zero a parede já está a mover-se como sempre, sem salto. */
  let spin = 0;                                                         // hora a que a entrada começou; 0 = não há entrada
  addEventListener('preloader:open', () => { if (SPIN) spin = performance.now() + SPIN_WAIT; }, { once: true }); // sem preloader, a parede abre já parada
  function spinOf(row, now) {
    const order = (row + 1) % ROWS;                                     // a linha 4 aparece por cima da 1: conta de cima para baixo
    const t = Math.min(1, Math.max(0, (now - spin) / (SPIN_TIME + order * SPIN_STEP))); // 0 no arranque, 1 quando encaixa
    return -DIR[row] * SPIN * stepX * (1 - t) ** 3;                     // roda no mesmo sentido em que a linha vai continuar, a travar com calma
  }
  function draw() {
    const now = performance.now();
    if (spin && now - spin > SPIN_TIME + ROWS * SPIN_STEP) spin = 0;     // todas encaixadas: acabou a entrada
    const off = Array.from({ length: ROWS }, (_, row) => DIR[row] * flow + (spin ? spinOf(row, now) : 0)); // o desvio de cada linha neste instante
    for (const t of tiles) {
      const px = wrap((t.col - 3) * stepX + x + leanX + off[t.row], spanX);          // distância ao centro, na horizontal
      const py = wrap((t.row - 1) * stepY + y + leanY, spanY);        // e na vertical
      const a = px / radius, b = py / radius;                           // a mesma distância, em ângulo
      const z = radius * (1 - Math.cos(a) * Math.cos(b));               // quanto mais longe do centro, mais perto de quem olha
      t.el.style.transform =
        `translate(-50%, -50%) translate3d(${radius * Math.sin(a)}px, ${radius * Math.sin(b)}px, ${z}px) rotateY(${-a}rad) rotateX(${b}rad)`;
      if (t.video) {
        const on = visible && !spin && Math.abs(px) < viewW * 0.6 && Math.abs(py) < viewH * 0.65; // está à vista?
        if (on !== t.on) { t.on = on; on ? t.video.play().catch(() => {}) : t.video.pause(); } // toca ou pára só quando muda
      }
    }
  }

  /* CICLO — corre só com a parede no ecrã. */
  let visible = false, raf = 0, last = 0;
  let vx = 0, vy = 0, aimX = 0, aimY = 0, hover = false, drag = null, glide = null;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);                     // segundos desde o último desenho, com teto para não saltar
    last = now;
    if (glide) {                                                        // a caminho do projeto escolhido pelo teclado
      const k = 1 - Math.exp(-8 * dt);                                  // 8 = rapidez da viagem
      x += glide.x * k; y += glide.y * k;
      glide.x -= glide.x * k; glide.y -= glide.y * k;
      if (Math.hypot(glide.x, glide.y) < 0.5) glide = null;             // chegou
    } else if (!drag) {
      const slow = Math.exp(-FRICTION * dt);                            // perde velocidade aos poucos
      x += vx * dt; y += vy * dt;
      vx *= slow; vy *= slow;
      if (!hover && !stage.contains(document.activeElement)) flow += DRIFT * dt; // deriva só quando ninguém está a escolher
    }
    const k = 1 - Math.exp(-4 * dt);                                    // 4 = rapidez com que segue o rato
    leanX += (aimX - leanX) * k; leanY += (aimY - leanY) * k;
    draw();
    raf = requestAnimationFrame(frame);
  }
  function toggle(on) {
    visible = on && !document.hidden;                                   // no ecrã e com a aba aberta
    cancelAnimationFrame(raf);
    if (visible) { last = performance.now(); raf = requestAnimationFrame(frame); }
    else draw();                                                        // um último desenho, que pára os vídeos
  }

  /* ARRASTAR — TERM `setPointerCapture`: a parede continua a receber o movimento mesmo fora dela.
     Só é pedido depois dos 6px; pedido logo ao carregar, os links deixavam de abrir. */
  let dragged = false;
  stage.addEventListener('pointerdown', (e) => {
    if (e.button || !e.isPrimary) return;                               // só o botão esquerdo ou o primeiro dedo
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, t: e.timeStamp };
    dragged = false; vx = vy = 0; glide = null;                         // agarrar trava a parede
  });
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {                                    // o desvio só existe com rato
      const r = stage.getBoundingClientRect();
      aimX = -((e.clientX - r.left) / r.width - 0.5) * LEAN * 2;        // sentido contrário ao rato. Tira o "-" para inverter
      aimY = -((e.clientY - r.top) / r.height - 0.5) * LEAN * 2;
      hover = !!e.target.closest('.tile');                              // rato num projeto: pára a deriva
    }
    if (!drag || e.pointerId !== drag.id) return;
    if (!dragged) {
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < CLICK) return; // ainda pode ser um clique
      if (e.pointerType === 'touch' && Math.abs(e.clientY - drag.sy) > Math.abs(e.clientX - drag.sx)) return; // dedo na vertical: é scroll da página, não arrasto
      dragged = true;
      stage.setPointerCapture(e.pointerId);
      stage.classList.add('is-dragging');
      wall.classList.add('was-dragged');                                // esconde a dica
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    const dt = Math.max(8, e.timeStamp - drag.t) / 1000;                // tempo entre movimentos, nunca zero
    x += dx; y += dy;                                                   // a parede segue a mão
    vx = vx * 0.6 + (dx / dt) * 0.4; vy = vy * 0.6 + (dy / dt) * 0.4;   // velocidade média, para o deslize ao largar
    drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp;
  });
  function release(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (e.timeStamp - drag.t > 80) vx = vy = 0;                         // parou antes de largar: não desliza
    drag = null;
    stage.classList.remove('is-dragging');
  }
  window.addEventListener('pointerup', release);                        // na janela, para apanhar quem larga fora da parede
  window.addEventListener('pointercancel', release);                    // o telemóvel decidiu fazer scroll
  stage.addEventListener('pointerleave', () => { hover = false; aimX = aimY = 0; }); // o rato saiu: volta ao centro
  stage.addEventListener('dragstart', (e) => e.preventDefault());       // impede o browser de arrastar a imagem
  stage.addEventListener('click', (e) => {
    if (dragged) { e.preventDefault(); e.stopPropagation(); }           // foi arrasto: não abre o projeto
    dragged = false;
  }, true);

  /* TECLADO — Tab leva o projeto ao centro. */
  stage.addEventListener('focusin', (e) => {
    const t = tiles.find((item) => item.el.contains(e.target));
    if (!t || !e.target.matches(':focus-visible')) return;              // só teclado; um clique não mexe na parede
    if (window.scrollToSection) requestAnimationFrame(() => window.scrollToSection(stage, false)); // desce até à parede (função do main.js), depois de o browser fazer o seu próprio ajuste
    else stage.scrollIntoView({ block: 'center' });
    vx = vy = 0;
    glide = { x: -wrap((t.col - 3) * stepX + x + DIR[t.row] * flow, spanX), y: -wrap((t.row - 1) * stepY + y, spanY) }; // o caminho mais curto até ao centro
  });

  /* ARRANQUE */
  measure();
  draw();
  new IntersectionObserver(([e]) => toggle(e.isIntersecting)).observe(stage); // liga e desliga o ciclo
  document.addEventListener('visibilitychange', () => {
    const r = stage.getBoundingClientRect();
    toggle(r.bottom > 0 && r.top < innerHeight);                        // ao voltar à aba, só arranca se estiver à vista
  });
  addEventListener('resize', () => { measure(); draw(); });             // nova janela, novas medidas
})();
