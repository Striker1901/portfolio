/* preloader.js — contagem até 100 no canto, e a página sobe devagar (24-12-2026)
   Simples de propósito: ecrã preto, um número em baixo à direita. Aos 100 a cortina sobe e puxa a página atrás dela.
   Só na home e só uma vez por visita. Este ficheiro cria tudo: sem JavaScript não há preloader e a página
   abre normalmente. TERM `WAAPI` (`el.animate`) — animação nativa do browser, por isso não espera pelo GSAP.
   A versão anterior (lua-circuito) está em Portfolio_Content/Tema_Cavaleiro/preloader-lua/. */
(() => {
  'use strict';                                                         // apanha erros de escrita cedo; não mexer

  /* ── AJUSTES ── */
  const EVERY_TIME = ['127.0.0.1', 'localhost'].includes(location.hostname); // no teu computador aparece sempre, para afinares; no site publicado, uma vez por visita
  const STEPS = [[0, 38], [420, 74], [850, 92]];  // [ao fim de quantos ms, para onde corre o número]. O salto para 100 só acontece com a página pronta
  const FINISH = 1150;                            // o mais cedo que pode saltar para 100, em ms
  const CHASE = 90, BRAKE = 20;                   // a mola do número: CHASE puxa, BRAKE trava. Baixa BRAKE para mais nervoso
  const HOLD = 220;                               // tempo parado nos 100 antes de subir, em ms
  const LIFT = 28;                                // de quão baixo vem a página, em % do ecrã. Mais alto = a página corre mais
  const SLIDE = { duration: 1250, easing: 'cubic-bezier(0.72, 0, 0.18, 1)' }; // a subida: arranca devagar, desliza e pousa sem balançar. Sobe 1250 para a abrandar
  const SOFT = { duration: 900, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };   // a entrada do número e da nav: rápida no início, pousa com calma
  const MAX_WAIT = 3500;                          // com internet lenta abre na mesma, ao fim destes ms

  const KEY = 'portfolio:moon';                   // nome da marca "já viu" no browser
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; // a pessoa pediu menos movimento?
  let seen = false;
  try { seen = !!sessionStorage.getItem(KEY); sessionStorage.setItem(KEY, '1'); } catch (e) { /* modo privado: mostra sempre */ }
  if (reduced || location.hash || (seen && !EVERY_TIME)) return;        // com #works no endereço, a pessoa quer ir direta ao sítio

  const box = document.createElement('div');
  box.className = 'load';
  box.setAttribute('aria-hidden', 'true');                              // decoração: os leitores de ecrã seguem logo para a página
  box.innerHTML = '<p class="load__count"><span>0</span>%</p>';
  document.body.prepend(box);
  const count = box.firstElementChild, number = count.firstElementChild;
  count.animate([{ transform: 'translateY(110%)' }, { transform: 'none' }], SOFT); // o número sobe de baixo

  const block = (e) => e.preventDefault();                              // a página não anda por trás enquanto está fechada
  addEventListener('wheel', block, { passive: false });
  addEventListener('touchmove', block, { passive: false });

  /* ABRIR — a cortina sobe e a página sobe com ela, no mesmo movimento. */
  let opening = false;
  function open() {
    if (opening) return; opening = true;
    removeEventListener('wheel', block); removeEventListener('touchmove', block);
    removeEventListener('keydown', open);
    box.classList.add('is-open');
    dispatchEvent(new Event('preloader:open'));                         // avisa a galeria: é agora que as linhas rodam (works-wall.js)
    const page = document.getElementById('smooth-wrapper'), nav = document.querySelector('.site-header');
    if (page) page.animate([{ transform: `translateY(${LIFT}vh)` }, { transform: 'none' }], SLIDE); // no fim larga o elemento, sem deixar rasto no scroll
    if (nav) nav.animate([{ transform: 'translateY(-140%)' }, { transform: 'none' }], { ...SOFT, delay: SLIDE.duration * 0.55, fill: 'backwards' }); // a nav desce quando a cortina já passou
    box.animate([{ transform: 'none' }, { transform: 'translateY(-102%)' }], { ...SLIDE, fill: 'forwards' })
      .finished.then(() => box.remove(), () => box.remove());
  }
  box.addEventListener('pointerdown', open);                            // um clique ou uma tecla abre logo
  addEventListener('keydown', open);

  /* CONTAR — o número persegue cada paragem como se estivesse preso por uma mola. */
  let ready = false;
  Promise.all([document.fonts ? document.fonts.ready : 0, new Promise((ok) => (document.readyState === 'complete' ? ok() : addEventListener('load', ok, { once: true })))]).then(() => { ready = true; });
  const start = performance.now();
  let last = start, p = 0, v = 0, top = 0;
  function frame(now) {
    if (opening) return;
    const t = now - start;
    let goal = STEPS.reduce((g, [at, to]) => (t >= at ? to : g), 0);
    if (t > FINISH && (ready || t > MAX_WAIT)) goal = 100;
    for (let left = Math.min(0.1, (now - last) / 1000); left > 0; left -= 0.008) { const dt = Math.min(0.008, left); v += (CHASE * (goal - p) - BRAKE * v) * dt; p += v * dt; }
    last = now;
    top = Math.max(top, Math.min(100, Math.round(p)));                  // nunca anda para trás
    if (number.textContent !== String(top)) number.textContent = top;
    if (top < 100) { requestAnimationFrame(frame); return; }
    setTimeout(open, HOLD);
  }
  requestAnimationFrame(frame);
  setTimeout(open, MAX_WAIT + 2500);                                    // rede de segurança: nunca fica preso
})();
