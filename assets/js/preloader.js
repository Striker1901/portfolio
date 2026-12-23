/* preloader.js — a lua-circuito que se monta como um puzzle e abre ao meio (23-12-2026)
   Cada anel tem 4 fichas por fora e 4 encaixes por dentro, todos de larguras diferentes: só há uma posição
   em que servem. A moldura tem corrente. Cada anel começa recolhido e desligado, roda aos soluços até as
   fichas ficarem em frente aos encaixes, empurra e entra: nesse instante recebe a corrente do anel de fora,
   acende e leva-a até aos seus próprios encaixes. Quando chega ao núcleo, a lua parte-se ao meio.
   Só na home e só uma vez por visita. Este ficheiro cria tudo: sem JavaScript não há preloader e a página
   abre normalmente. TERM `WAAPI` (`el.animate`) — animação nativa do browser, por isso não espera pelo GSAP. */
(() => {
  'use strict';                                                         // apanha erros de escrita cedo; não mexer

  /* ── AJUSTES ── */
  const EVERY_TIME = ['127.0.0.1', 'localhost'].includes(location.hostname); // no teu computador aparece sempre, para afinares; no site publicado, uma vez por visita
  const TURN = [0, 115, -140, 95, -165, 130];     // quanto cada peça começa rodada, em graus, de fora para dentro. A 1.ª é a moldura e não roda
  const SHRINK = [1, 0.94, 0.88, 0.81, 0.71, 0.56]; // quanto cada peça começa recolhida. Tem de deixar folga para as fichas rodarem sem tocar na peça de fora
  const CLICKS = 3;                               // soluços até ficar alinhada. Mais = mais mecânico e mais lento
  const TICK = 210;                               // duração de cada soluço, em ms
  const HOLD = 120;                                // pausa já alinhada, antes de entrar: é o que faz perceber o encaixe
  const PUSH = 180;                               // tempo a empurrar para dentro do encaixe, em ms
  const OVERLAP = 240;                            // a peça seguinte começa a rodar antes de a anterior entrar, em ms
  const LAST = 620;                               // com a lua toda ligada, quanto espera até abrir, em ms
  const OPEN = 1050;                               // a abertura, em ms
  const MAX_WAIT = 3000;                          // o máximo que o último anel espera pela página, em ms

  const KEY = 'portfolio:moon';                   // nome da marca "já viu" no browser
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; // a pessoa pediu menos movimento?
  let seen = false;
  try { seen = !!sessionStorage.getItem(KEY); sessionStorage.setItem(KEY, '1'); } catch (e) { /* modo privado: mostra sempre */ }
  if (reduced || location.hash || (seen && !EVERY_TIME)) return;        // com #works no endereço, a pessoa quer ir direta ao sítio

  /* ── DESENHO ── medidas num quadrado de 600×600 com o centro em 0,0 */
  const R = [286, 236, 187, 139, 93, 48];         // fronteiras dos anéis, de fora para dentro; o último é o núcleo
  const SEAM = 3;                                 // folga entre anéis
  /* Os 4 circuitos que atravessam a lua. Cada linha dá o ângulo em que o circuito cruza cada fronteira.
     Como o fim de um anel é o início do seguinte, as linhas só ligam quando todos estão na posição certa. */
  const WIRES = [
    [-74, -52, -84, -60, -92, -90],
    [18, 44, 12, 38, 6, 0],
    [112, 84, 118, 92, 104, 90],
    [204, 232, 196, 224, 186, 180],
  ];
  const pt = (r, a) => [r * Math.cos(a * Math.PI / 180), r * Math.sin(a * Math.PI / 180)].map((n) => n.toFixed(1)).join(' '); // ângulo + raio → x y
  const arc = (r, a, b) => `A ${r} ${r} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b > a ? 1 : 0} ${pt(r, b)}`; // arco até ao ângulo b
  let seed = 7;                                   // TERM `seed` — o mesmo número dá sempre o mesmo labirinto. Troca-o para outro desenho
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const gapTo = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);  // distância entre dois ângulos

  const TAB = 12;                                 // altura das fichas
  const WIDE = [9, 16, 12, 20];                   // meia largura de cada ficha: todas diferentes, para cada uma só servir no seu encaixe
  const half = (n, i) => WIDE[n] * (0.55 + 0.45 * R[i] / R[1]); // fichas mais estreitas nos anéis pequenos
  const deg = (len, r) => len / r * 180 / Math.PI; // comprimento → ângulo, naquele raio
  /* CONTORNO — uma volta completa que sobe em cada ficha (ou encaixe) e volta a descer. */
  function edge(r, i, tall, extra) {
    const s = WIRES.map((k, n) => [(k[i] + 720) % 360, half(n, i) + extra]).sort((p, q) => p[0] - q[0]);
    let d = '';
    s.forEach(([a, h], n) => {
      const foot = deg(h, r), head = deg(h * 0.82, r + tall);           // topo um pouco mais estreito: guia a entrada
      const next = s[(n + 1) % s.length], to = next[0] - deg(next[1], r) + (n === s.length - 1 ? 360 : 0);
      d += `${n ? 'L' : 'M'} ${pt(r, a - foot)} L ${pt(r + tall, a - head)} ${arc(r + tall, a - head, a + head)} L ${pt(r, a + foot)} ${arc(r, a + foot, to)} `;
    });
    return d + 'Z';
  }
  /* FICHAS soltas, por cima do anel: são elas que piscam no momento do encaixe. */
  const tabs = (i) => WIRES.map((k, n) => { const a = k[i], f = deg(half(n, i), R[i]), h = deg(half(n, i) * 0.82, R[i] + TAB); return `M ${pt(R[i] - 2, a - f)} L ${pt(R[i] + TAB, a - h)} ${arc(R[i] + TAB, a - h, a + h)} L ${pt(R[i] - 2, a + f)} Z`; }).join(' ');
  const round = (r) => `M ${r} 0 A ${r} ${r} 0 1 1 ${-r} 0 A ${r} ${r} 0 1 1 ${r} 0 Z`;

  function ring(i) {
    const out = R[i], inn = R[i + 1] + SEAM, w = out - inn, mid = inn + w * 0.55;
    const tip = i ? out + TAB : out, sock = R[i + 1] + TAB + SEAM;      // o circuito vai da ponta da ficha ao fundo do encaixe
    let wires = '', live = '', maze = '', dots = '';
    WIRES.forEach((k) => { const d = `M ${pt(tip, k[i])} L ${pt(mid, k[i])} ${arc(mid, k[i], k[i + 1])} L ${pt(sock, k[i + 1])} `; wires += d; live += `<path d="${d}" pathLength="1"/>`; });
    const inWire = (a) => WIRES.some((k) => { const c = (k[i] + k[i + 1]) / 2; return gapTo(a, c) < Math.abs(k[i] - k[i + 1]) / 2 + 5; });
    /* LABIRINTO — duas pistas por anel, com becos e bolinhas, que nunca tocam nos 4 circuitos. */
    [[inn + w * 0.76, i], [inn + w * 0.27, i + 1]].forEach(([r, col], lane) => {
      const step = 700 / r;                       // pedaços do mesmo tamanho em todos os anéis
      for (let a = rnd() * 20; a < 352;) {
        const len = step * (2 + rnd() * 5), b = Math.min(a + len, 356);
        const m = lane ? deg(26, r) : 5;                                 // a pista de dentro contorna os encaixes
        const hit = WIRES.map((k) => k[col]).find((x) => { const n = (x + 360) % 360; return n > a - m && n < b + m; });
        const end = hit === undefined ? b : (hit + 360) % 360 - m;
        if (end - a > step) {
          maze += `M ${pt(r, a)} ${arc(r, a, end)} `;
          if (rnd() > 0.45) dots += `<circle cx="${pt(r, end).split(' ')[0]}" cy="${pt(r, end).split(' ')[1]}" r="3"/>`;
          const j = a;
          if (!lane && !inWire(j) && rnd() > 0.3) maze += `M ${pt(r, j)} L ${pt(inn + w * 0.27, j)} `; // liga as duas pistas
        }
        a = hit === undefined ? b + step * 0.9 : (hit + 360) % 360 + m;
      }
    });
    const disc = (i ? edge(out, i, TAB, 0) : round(out)) + ' ' + edge(inn, i + 1, TAB, SEAM); // fichas por fora, encaixes por dentro
    const teeth = i ? tabs(i) : '';
    return `<g class="moon__ring"><path class="moon__plate" d="${disc}"/><path class="moon__maze" d="${maze}"/><g class="moon__dots">${dots}</g><path class="moon__wire" d="${wires}"/><path class="moon__teeth" d="${teeth}"/><g class="moon__live">${live}</g></g>`;
  }
  const box = document.createElement('div');
  box.className = 'moon-load';
  box.setAttribute('aria-hidden', 'true');                              // decoração: os leitores de ecrã seguem logo para a página
  box.innerHTML = `<div class="moon-load__half"><svg class="moon" viewBox="-300 -300 600 600">${[0, 1, 2, 3, 4].map(ring).join('')}
    <g class="moon__ring moon__core"><path class="moon__plate" d="${edge(R[5], 5, TAB, 0)}"/><path class="moon__wire" d="${WIRES.map((k) => `M ${pt(R[5] + TAB, k[5])} L ${pt(20, k[5])}`).join(' ')}"/><path class="moon__teeth" d="${tabs(5)}"/><g class="moon__live">${WIRES.map((k) => `<path d="M ${pt(R[5] + TAB, k[5])} L ${pt(18, k[5])}" pathLength="1"/>`).join('')}</g><circle class="moon__eye" r="20"/></g></svg></div>`;
  document.body.prepend(box);

  const first = box.firstElementChild;
  const rings = [...first.querySelectorAll('.moon__ring')];
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const block = (e) => e.preventDefault();                              // a página não anda por trás enquanto a lua está fechada
  addEventListener('wheel', block, { passive: false });
  addEventListener('touchmove', block, { passive: false });
  let done = false;
  const finish = () => {                                                // limpa tudo; pode ser chamada duas vezes sem problema
    if (done) return; done = true;
    removeEventListener('wheel', block); removeEventListener('touchmove', block);
    removeEventListener('keydown', skip);
    box.remove();
  };

  /* ABRIR — duplica a lua resolvida: uma metade sobe, a outra desce. */
  let opening = false;
  async function open() {
    if (opening) return; opening = true;
    first.querySelectorAll('.moon__ring').forEach((r) => { r.getAnimations().forEach((a) => a.cancel()); r.classList.add('is-locked'); });
    const second = first.cloneNode(true);
    first.classList.add('is-top'); second.classList.add('is-bottom');
    box.append(second); box.classList.add('is-open');                   // tira o fundo inteiro; ficam só as duas metades
    const go = { duration: OPEN, easing: 'cubic-bezier(0.76, 0, 0.18, 1)', fill: 'forwards' }; // arranca pesada, acelera e assenta
    first.animate([{ transform: 'none' }, { transform: 'translateY(-101%)' }], go);
    await second.animate([{ transform: 'none' }, { transform: 'translateY(101%)' }], go).finished;
    finish();
  }
  function skip() { open(); }                                           // um clique ou uma tecla abre logo
  box.addEventListener('pointerdown', skip);
  addEventListener('keydown', skip);

  /* MONTAR — roda recolhida aos soluços, pára alinhada, e empurra para fora até as fichas entrarem. */
  const FULL = TICK * CLICKS + HOLD + PUSH;                             // duração total de uma peça
  function fit(i, delay) {
    const from = TURN[i], s = SHRINK[i], at = (ms) => ms / FULL, pose = (a, k) => `rotate(${a}deg) scale(${k})`;
    const snap = 'cubic-bezier(0.5, 0, 0.1, 1)';                        // arranca e trava de repente, como uma catraca
    const f = [{ transform: pose(from, s), easing: snap }];
    for (let n = 1; n <= CLICKS; n++) {
      const a = from * (1 - n / CLICKS);
      f.push({ transform: pose(a, s), offset: at(TICK * (n - 0.3)) }, { transform: pose(a, s), offset: at(TICK * n), easing: n < CLICKS ? snap : 'linear' }); // anda e pára
    }
    f.push({ transform: pose(0, s), offset: at(TICK * CLICKS + HOLD), easing: 'cubic-bezier(0.6, 0, 1, 0.6)' }, { transform: pose(0, 1) }); // acelera até bater
    return rings[i].animate(f, { duration: FULL, delay, fill: 'both' });
  }
  /* PANCADA — ao entrar, a peça liga-se (a corrente entra pelas fichas, ver `.moon__live` no style.css) e o que já está montado leva o encontrão. */
  function lock(i) {
    rings[i].classList.add('is-locked');
    for (let n = 0; n <= i; n++) rings[n].animate([{ transform: 'scale(1)' }, { transform: 'scale(1.022)' }, { transform: 'scale(1)' }], { duration: 200, easing: 'ease-out' });
  }
  const ready = Promise.race([
    Promise.all([document.fonts ? document.fonts.ready : 0, new Promise((ok) => (document.readyState === 'complete' ? ok() : addEventListener('load', ok, { once: true })))]),
    wait(MAX_WAIT),                                                     // com internet lenta, abre na mesma
  ]);

  (async () => {
    const pieces = [1, 2, 3, 4, 5].map((i) => fit(i, 260 + (i - 1) * (FULL - OVERLAP)));
    const core = pieces[4]; core.pause();                               // o núcleo é a peça que espera pela página
    setTimeout(() => rings[0].classList.add('is-locked'), 120);         // a moldura liga primeiro: é dela que vem a corrente
    for (let i = 1; i <= 4; i++) { await pieces[i - 1].finished; if (opening) return; lock(i); }
    await ready;
    core.effect.updateTiming({ delay: 0 }); core.play(); core.currentTime = OVERLAP * 0.6; // já vinha a rodar
    await core.finished; if (opening) return;
    lock(5);
    await wait(LAST);
    open();
  })().catch(() => { if (!opening) finish(); });                        // se algo falhar, a página aparece na mesma
  setTimeout(finish, MAX_WAIT + 6000);                                  // rede de segurança: nunca fica preso
})();
