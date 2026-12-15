/* ASTRA · lobby: pasek "Gorące teraz", przycisk GRAJ TERAZ / Losuj grę, animowane kafelki. Działa razem z astra-skin.css. */
(() => {
  const $ = s => document.querySelector(s);
  let done = 0;
  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>';
  function init() {
    if (done) return;
    const cat = $('#cat'), hero = $('.hero');
    if (!cat || !cat.querySelector('.tile')) return;
    done = 1;
    const tiles = [...cat.querySelectorAll('.tile')];
    tiles.forEach((t, i) => { t.style.setProperty('--n', i); if (!t.querySelector('.sk-play')) t.insertAdjacentHTML('beforeend', '<i class="sk-play">'+PLAY+'</i>'); });
    cat.addEventListener('pointermove', e => {
      const t = e.target.closest && e.target.closest('.tile'); if (!t) return;
      const r = t.getBoundingClientRect(); t.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%'); t.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%');
    }, { passive: true });
    const info = t => {
      const b = t.querySelector('b'); const name = b ? [...b.childNodes].filter(n => n.nodeType == 3).map(n => n.textContent).join('').trim() : '';
      const cs = getComputedStyle(t), nu = getComputedStyle(t, '::before').content;
      return { id: t.dataset.g, e: (t.querySelector('span') || {}).textContent || '', name, sub: (t.querySelector('small') || {}).textContent || '', g1: cs.getPropertyValue('--g1').trim(), g2: cs.getPropertyValue('--g2').trim(), isNew: /NOW/i.test(nu) };
    };
    const byId = id => tiles.find(t => t.dataset.g === id);
    const HOT = ['plinko', 'crash', 'mines', 'roulette', 'slots', 'blackjack', 'tower', 'wheel', 'cups', 'dice', 'limbo', 'coin'].filter(byId);
    const play = id => { const t = byId(id); if (t) t.click(); };
    // pasek gorących gier (zapętlony)
    const h2 = [...document.querySelectorAll('main h2')].find(x => /Orygina/i.test(x.textContent)) || cat.previousElementSibling;
    if (HOT.length >= 4 && h2) {
      const card = (id, i) => { const d = info(byId(id)); return '<button type="button" class="sk-card" data-go="' + id + '" style="--g1:' + d.g1 + ';--g2:' + d.g2 + ';--d:' + (i * -.45) + 's"><span class="t' + (d.isNew ? '' : ' g') + '">' + (d.isNew ? 'NOWE' : 'HOT') + '</span><span class="e">' + d.e + '</span><span class="n">' + d.name + '<small>' + d.sub + '</small></span></button>'; };
      const set = HOT.map(card).join('');
      h2.insertAdjacentHTML('beforebegin', '<section class="sk-hot"><h2>🔥 Gorące teraz <small>GRAJ</small></h2><div class="sk-hot-wrap"><div class="sk-hot-track">' + set + set + '</div></div></section>');
      const hot = $('.sk-hot'), wrap = hot.querySelector('.sk-hot-wrap'); let moved = 0, sx = 0;
      hot.addEventListener('pointerdown', e => { sx = e.clientX; moved = 0; });
      hot.addEventListener('pointermove', e => { if (Math.abs(e.clientX - sx) > 8) moved = 1; });
      hot.addEventListener('click', e => { if (moved) { moved = 0; return; } const c = e.target.closest('[data-go]'); if (c) play(c.dataset.go); });
      // automatyczne przesuwanie, które pauzuje, gdy dotykasz / przewijasz paska
      const still = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
      let paused = false, pos = 0, idle = 0;
      const half = () => wrap.scrollWidth / 2;
      const hold = () => { paused = true; clearTimeout(idle); };
      const rel = () => { clearTimeout(idle); idle = setTimeout(() => { pos = wrap.scrollLeft; paused = false; }, 2600); };
      ['touchstart', 'mouseenter', 'wheel', 'pointerdown'].forEach(n => wrap.addEventListener(n, hold, { passive: true }));
      ['touchend', 'touchcancel', 'mouseleave', 'wheel', 'pointerup'].forEach(n => wrap.addEventListener(n, rel, { passive: true }));
      wrap.addEventListener('scroll', () => { const h = half(); if (!h) return; if (wrap.scrollLeft >= h) wrap.scrollLeft -= h; else if (wrap.scrollLeft <= 0) wrap.scrollLeft += h; }, { passive: true });
      if (!still) { const tick = () => { if (!paused && !document.hidden) { const h = half(); if (h) { pos += 0.6; if (pos >= h) pos -= h; wrap.scrollLeft = pos; } } else pos = wrap.scrollLeft; requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
    }
    // przyciski w banerze
    if (hero && !hero.querySelector('.sk-cta')) {
      const row = hero.querySelector('.row'), pool = HOT.length ? HOT : tiles.map(t => t.dataset.g);
      const pick = () => pool[Math.floor(Math.random() * pool.length)];
      const box = document.createElement('div'); box.className = 'sk-hero-cta';
      box.innerHTML = '<button type="button" class="sk-cta" id="skPlay">'+PLAY+'GRAJ TERAZ</button><button type="button" class="sk-rand" id="skRand">🎲 Losuj grę</button>';
      (row || hero.firstElementChild).insertAdjacentElement(row ? 'beforebegin' : 'beforeend', box);
      $('#skPlay').onclick = () => play(HOT[0] || pick());
      $('#skRand').onclick = () => { const id = pick(); const t = byId(id); const b = $('#skRand'); b.textContent = '🎲 ' + info(t).name + '!'; setTimeout(() => { b.textContent = '🎲 Losuj grę'; }, 1600); play(id); };
      const st = document.createElement('div'); st.className = 'sk-stats';
      st.innerHTML = [['🎮', tiles.length + ' gier'], ['⚡', 'start w 1 klik'], ['🎁', 'codzienny bonus']].map((x, i) => '<span class="sk-stat" style="animation-delay:' + (.3 + i * .12) + 's">' + x[0] + ' <b>' + x[1] + '</b></span>').join('');
      box.insertAdjacentElement('afterend', st);
    }
  }
  const go = () => { init(); if (!done) { const mo = new MutationObserver(() => { init(); if (done) mo.disconnect(); }); mo.observe(document.body, { childList: true, subtree: true }); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
