/* ============================================================================
   NAV ISLAND — componente reutilizável — nav.js
   Original em ~/Desktop/Agency/AA-SOLITSU/Components/Nav-Island/ (extraída do
   site da SOLITSU, 02-09-2026). Copiado sem alterações para o Portfolio,
   03-09-2026 — o alternador de língua abaixo nunca activa aqui porque o
   Portfolio não tem `.lang-toggle` no HTML (sai em silêncio, por desenho).

   Sai em silêncio sempre que um elemento opcional não existir (o alternador
   de língua, o CTA, o hambúrguer) — remover um bloco do HTML nunca deve fazer
   o resto partir. Zero dependências externas.
   ============================================================================ */
(() => {
  'use strict';

  const header = document.querySelector('.site-header');
  const nav = header ? header.querySelector('.nav') : null;
  if (!header || !nav) return; // sem os dois, não há nav nenhuma a controlar

  /* ── LINKS — efeito "roll" gerado a partir do texto do <a> ────
     WHAT  Constrói a estrutura de 2 spans empilhados (uma cópia visível, uma
           `aria-hidden`) que `nav.css` anima ao passar o rato — a partir do
           texto simples que já está no <a>.
     TERM  Usa `textContent`, nunca `innerHTML` com o texto do link — o texto
           de um link nunca deve poder injectar HTML, mesmo sendo conteúdo do
           próprio dono do site, não de um visitante.
     WHY   Acrescentar um link novo é só `<li><a href="#x">Rótulo</a></li>` no
           HTML, sem escrever a estrutura de 3 spans à mão. Um link já com
           `.nav__roll-clip` dentro (por já ter sido processado) não é tocado
           outra vez. */
  function buildRollLinks() {
    nav.querySelectorAll('.nav__links a').forEach((a) => {
      if (a.querySelector('.nav__roll-clip')) return;
      const label = a.textContent.trim();
      a.textContent = '';
      const clip = document.createElement('span'); clip.className = 'nav__roll-clip';
      const roll = document.createElement('span'); roll.className = 'nav__roll';
      const visible = document.createElement('span'); visible.textContent = label;
      const hidden = document.createElement('span'); hidden.textContent = label; hidden.setAttribute('aria-hidden', 'true');
      roll.append(visible, hidden);
      clip.append(roll);
      a.append(clip);
    });
  }
  buildRollLinks();

  /* ── LARGURA DA PÍLULA ENCOLHIDA — medida, não adivinhada ─────
     WHAT  Mede a largura real que o conteúdo da nav (logo+links+CTA, sejam
           quais forem) precisa, e escreve-a em `--nav-tight-w` (um NÚMERO em
           px) — é essa variável que `.site-header[data-scrolled="true"]` usa
           como `max-width` (ver nav.css).
     TERM  A medição clona `.site-header` inteiro para fora do ecrã
           (`visibility:hidden`, `position:absolute`, `left:-9999px`) com
           `width: max-content` — isto força qualquer `margin-left:auto` lá
           dentro (ver `.nav__drawer`) a resolver para 0, porque não sobra
           espaço nenhum para distribuir numa caixa do tamanho exacto do seu
           conteúdo.
     WHY   Medir ao vivo elimina qualquer valor calibrado à mão que partiria
           assim que um link/CTA/logótipo mudasse. Corre no arranque, ao
           redimensionar a janela (debounced), e sempre que o CONTEÚDO da nav
           mudar (`MutationObserver`) — acrescentar um link ou trocar o texto
           do CTA actualiza a largura sozinho, sem chamar nada à mão. */
  function measureTightWidth() {
    const clone = header.cloneNode(true);
    clone.dataset.scrolled = 'true'; // a medição é sempre para a pílula ENCOLHIDA — força este estado no clone, independentemente do estado ao vivo do header no momento em que a função corre (evita medir com o padding do estado em repouso, que é diferente)
    clone.style.position = 'absolute';
    clone.style.visibility = 'hidden';
    clone.style.pointerEvents = 'none';
    clone.style.left = '-9999px';
    clone.style.top = '0';
    clone.style.width = 'max-content';
    clone.style.maxWidth = 'none';
    document.body.appendChild(clone);
    const width = clone.getBoundingClientRect().width;
    document.body.removeChild(clone);
    return width;
  }

  let widthRaf = null;
  function scheduleWidthUpdate() {
    if (widthRaf) cancelAnimationFrame(widthRaf);
    widthRaf = requestAnimationFrame(() => {
      buildRollLinks(); // apanha também um link acrescentado depois do arranque
      const w = measureTightWidth();
      if (w > 0) header.style.setProperty('--nav-tight-w', `${Math.ceil(w) + 2}px`); // +2px de folga
    });
  }
  scheduleWidthUpdate();

  /* WHAT  Remede a pílula assim que TODAS as webfonts da página acabarem de
           carregar (08-09-2026).
     TERM  `document.fonts.ready` só resolve quando o browser já trocou
           qualquer texto que estivesse na fonte de fallback pela fonte real.
     WHY   Bug real: as fontes do site usam `font-display: swap` (mostram já
           a fonte de fallback, trocam mais tarde) — a medição de cima corre
           ao arranque, antes dessa troca terminar em ligações mais lentas ou
           com mais fontes a carregar ao mesmo tempo. Sem isto, `--nav-tight-w`
           fica calibrado à largura do texto na fonte ERRADA, e os links da
           nav (ex: "Index") ficam desalinhados dentro da pílula depois da
           fonte real entrar. */
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleWidthUpdate);
  }

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(scheduleWidthUpdate, 120);
  });

  new MutationObserver(scheduleWidthUpdate).observe(nav, {
    childList: true, subtree: true, characterData: true,
  });

  /* ── ESTADO DA NAV AO SCROLL — pílula flutuante ────────────────
     WHAT  Liga `data-scrolled="true"` no `.site-header` assim que a página
           deixa de estar no topo — o CSS trata da transição sozinho.
     TERM  Precisa de um elemento `#nav-scroll-sentinel` de 1px logo no topo do
           `<body>` — quando ele sai do ecrã, a página já não está no topo. Um
           `IntersectionObserver` só corre quando o sentinela de facto
           entra/sai, ao contrário de um listener de `scroll` (dispara
           centenas de vezes por segundo).
     WHY   Mecanismo idêntico ao da SOLITSU (`scroll-sentinel` + `nav-scroll.js`
           lá, `#nav-scroll-sentinel` aqui) — copiado tal e qual a pedido do
           Francisco (03-09-2026), incluindo o comportamento de só voltar ao
           repouso no topo absoluto do documento (não ao entrar de novo na
           hero a meio do scroll). Uma versão anterior desta sessão observava
           `.hero` directamente com `rootMargin`, dando repouso enquanto
           qualquer parte da hero estivesse visível — revertido: o Francisco
           confirmou que quer o comportamento literal da SOLITSU, não este. */
  /* WHAT  Nas 6 páginas de case study (`data-split`), a pílula deixa de encolher
           ao fazer scroll no DESKTOP — fica sempre no estado largo/transparente.
     TERM  `data-split` já existe no `<body>` destas 6 páginas (é o mesmo atributo
           que liga o layout de coluna fixa em style.css) — é ele, não `data-page`,
           que distingue estas páginas da home E da photography.html (que nunca
           teve o layout de coluna fixa, continua a ter scroll normal da página
           inteira, por isso deve comportar-se como a home). `staticNavQuery` usa o
           mesmo corte de 810px do resto do site (`main.js` → `SPLIT_BREAKPOINT`),
           só invertido (811px = "já é desktop").
     WHY   Pedido do Francisco, 14-09-2026: nestas páginas, no desktop, a nav, a rail
           e a coluna de conteúdo já estão todas `position: fixed` — a pílula encolher
           não sinaliza nada de novo, é só mais uma coisa que pode desalinhar (era o
           mesmo mecanismo da correcção anterior ao "right"). No telemóvel estas
           páginas voltam a ter scroll real da página inteira, por isso aí a nav
           continua a encolher como em qualquer outra página. Correcção no mesmo dia:
           a 1ª versão excluía só "home" por `data-page`, o que apanhava também a
           photography.html por engano — trocado para `data-split`, que já é a marca
           certa (photography.html nunca teve este atributo). */
  const isProjectPage = document.body.hasAttribute('data-split'); // verdadeiro só nas 6 páginas de case study — já exclui a home E a photography.html
  const staticNavQuery = matchMedia('(min-width: 811px)');      // já é desktop — o mesmo corte de 810px, invertido

  const sentinel = document.getElementById('nav-scroll-sentinel');
  if (sentinel) {
    new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (isProjectPage && staticNavQuery.matches) return; // página de projecto + desktop: não toca no atributo, a nav fica no estado largo do HTML
        header.dataset.scrolled = String(!entry.isIntersecting);
      });
    }).observe(sentinel);
  }

  // Ao entrar no desktop numa página de projecto, desfaz uma pílula que tivesse ficado
  // encolhida de uma posição de scroll herdada do modo telemóvel.
  if (isProjectPage) {
    staticNavQuery.addEventListener('change', (e) => {
      if (e.matches) header.dataset.scrolled = 'false'; // cruzou para desktop: volta ao estado largo e fica lá
    });
  }

  /* ── MENU MÓVEL — abre/fecha, Escape, clique fora ──────────────
     WHAT  Liga/desliga `data-open` no header quando se clica no hambúrguer;
           o CSS decide o que esse atributo faz visualmente.
     TERM  `NAV_BREAKPOINT` (820px) tem de bater certo com o `@media` do
           nav.css — os dois têm de mudar juntos se este número mudar. */
  const NAV_BREAKPOINT = 820;
  const compactQuery = matchMedia(`(max-width: ${NAV_BREAKPOINT}px)`);
  const toggle = header.querySelector('.nav__toggle');
  if (toggle) {
    const drawerId = toggle.getAttribute('aria-controls');
    const labelOpen = toggle.dataset.labelOpen || 'Abrir menu';
    const labelClose = toggle.dataset.labelClose || 'Fechar menu';
    const setOpen = (open) => {
      header.dataset.open = String(open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? labelClose : labelOpen);
    };
    toggle.addEventListener('click', () => setOpen(header.dataset.open !== 'true'));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
    document.addEventListener('click', (e) => {
      if (compactQuery.matches && header.dataset.open === 'true' && !header.contains(e.target)) setOpen(false);
    });
    header.querySelectorAll('.nav__drawer a').forEach((link) => link.addEventListener('click', () => setOpen(false))); // escolher um link fecha o menu; sem isto ficava aberto por cima da secção
    compactQuery.addEventListener('change', (e) => { if (!e.matches) setOpen(false); });
    void drawerId; // documenta a ligação; o valor real vem do próprio atributo HTML (ver nav.html)
  }

  /* ── ALTERNADOR DE LÍNGUA (opcional, não usado neste site) ──────
     WHAT  Desliza o chip até ao botão activo e troca `aria-pressed`. Não
           traduz nada sozinho: dispara um evento `nav:langchange` para o
           script de i18n de um site reagir — o Portfolio não tem nenhum, por
           isso este bloco inteiro nunca corre (guarda `if (langToggle)`
           abaixo falha em silêncio, sem `.lang-toggle` no HTML). Deixado no
           ficheiro para a componente continuar idêntica ao original — apagar
           só faria sentido se este ficheiro deixasse de ser a mesma
           componente reutilizável. */
  const langToggle = header.querySelector('.lang-toggle');
  if (langToggle) {
    const track = langToggle.querySelector('.lang-toggle__track');
    const options = Array.from(langToggle.querySelectorAll('.lang-toggle__option'));
    const updateIndicator = () => {
      const active = track.querySelector('.lang-toggle__option[aria-pressed="true"]') || options[0];
      if (!active) return;
      const trackRect = track.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      track.style.setProperty('--lang-indicator-x', `${activeRect.left - trackRect.left}px`);
      track.style.setProperty('--lang-indicator-w', `${activeRect.width}px`);
    };
    options.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.getAttribute('aria-pressed') === 'true') return;
        options.forEach((o) => o.setAttribute('aria-pressed', String(o === btn)));
        updateIndicator();
        header.dispatchEvent(new CustomEvent('nav:langchange', { bubbles: true, detail: { lang: btn.dataset.langOption } }));
      });
    });
    updateIndicator();
    window.addEventListener('resize', updateIndicator);
  }

  document.addEventListener('touchstart', () => {}, { passive: true });     // sem isto o Safari do iPhone ignora o `:active` do CSS

  /* BOTÃO DE CONTACTO — no telemóvel não há rato: quando o botão entra no ecrã, mostra a animação uma vez. */
  const contact = document.querySelector('.pf-contact');
  if (contact && matchMedia('(max-width: 820px)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let on, off;
    new IntersectionObserver(([e]) => {
      clearTimeout(on); clearTimeout(off); contact.classList.remove('is-on');
      if (!e.isIntersecting) return;
      on = setTimeout(() => contact.classList.add('is-on'), 500);          // espera meio segundo, para o texto se ler primeiro
      off = setTimeout(() => contact.classList.remove('is-on'), 2600);     // 2.1s de setas e volta ao texto
    }, { threshold: 1 }).observe(contact);
  }

  /* HORA DE LISBOA — na nav e no cartão do rodapé (`<time data-lisbon>`). */
  const clocks = document.querySelectorAll('[data-lisbon]');
  if (clocks.length) {
    const fmt = new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Lisbon' }); // certa em qualquer país
    const tick = () => {
      const now = new Date(), text = fmt.format(now);
      clocks.forEach((clock) => { if (clock.textContent !== text) clock.textContent = text; });
      setTimeout(tick, 60050 - (now % 60000));                            // volta a acertar no minuto seguinte
    };
    tick();
  }
})();
