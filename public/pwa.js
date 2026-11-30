// ASTRA CASINO — blokada powiększania + automatyczna aktualizacja (też po dodaniu do ekranu głównego).
(function () {
  'use strict';
  var me = document.currentScript;
  var page = (me && me.getAttribute('data-page')) || 'index';
  var FILES = { index: 'index.html', duel: 'duel.html', admin: 'admin.html' };
  var m = me && /[?&]v=([^&]+)/.exec(me.src);
  var cur = m ? m[1] : null;            // wersja, z której wczytano tę stronę (wpisuje ją scripts/stamp.js)

  // ----- 1) brak powiększania (pinch, podwójne dotknięcie, autozoom pól tekstowych na iOS) -----
  var st = document.createElement('style');
  st.textContent = 'html,body{touch-action:manipulation;-webkit-text-size-adjust:100%}' +
    '@media(max-width:999px){input,select,textarea{font-size:16px!important}}';
  (document.head || document.documentElement).appendChild(st);
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (t) {
    document.addEventListener(t, function (e) { e.preventDefault(); }, { passive: false });
  });
  document.addEventListener('touchmove', function (e) {
    if (e.touches && e.touches.length > 1) e.preventDefault();
  }, { passive: false });

  // ----- 2) automatyczna aktualizacja -----
  var busy = false;
  function guardOk() {                  // zabezpieczenie przed pętlą odświeżeń
    try {
      var t = Number(sessionStorage.getItem('astra_rl') || 0);
      if (Date.now() - t < 60000) return false;
      sessionStorage.setItem('astra_rl', String(Date.now()));
    } catch (_) {}
    return true;
  }
  function reload() {
    if (!guardOk()) { busy = false; return; }
    // odśwież w pamięci podręcznej samą stronę, żeby po przeładowaniu przyszły nowe pliki
    var f = FILES[page] || 'index.html';
    var jobs = [fetch(f, { cache: 'reload' }), fetch('./', { cache: 'reload' })].map(function (p) { return p.catch(function () {}); });
    Promise.all(jobs).then(function () { location.reload(); });
  }
  function banner() {
    var n = 15, d = document.createElement('div');
    d.setAttribute('role', 'status');
    d.style.cssText = 'position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 68px);z-index:100000;display:flex;align-items:center;gap:10px;justify-content:space-between;padding:12px 14px;border-radius:12px;background:#1a2c38;border:1px solid #00e701;color:#fff;font:700 13px Figtree,system-ui,sans-serif;box-shadow:0 10px 30px #000b';
    var t = document.createElement('span'), b = document.createElement('button');
    b.textContent = 'Odśwież teraz';
    b.style.cssText = 'border:0;border-radius:8px;padding:9px 12px;background:#00e701;color:#04210a;font:900 12px Figtree,system-ui,sans-serif;cursor:pointer';
    d.appendChild(t); d.appendChild(b); document.body.appendChild(d);
    var tick = function () { t.textContent = 'Nowa wersja gry. Odświeżam za ' + n + ' s…'; if (n-- <= 0) { clearInterval(iv); reload(); } };
    var iv = setInterval(tick, 1000); tick();
    b.onclick = function () { clearInterval(iv); reload(); };
  }
  function check(auto) {
    if (busy || !window.fetch) return;
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || !j.v) return;
        if (cur === null) { cur = j.v; return; }   // strona bez wersji (np. test lokalny): tylko zapamiętaj
        if (j.v !== cur) { busy = true; if (auto) reload(); else banner(); }
      })
      .catch(function () {});
  }
  check(true);                                            // przy otwarciu aplikacji
  document.addEventListener('visibilitychange', function () { if (!document.hidden) check(true); });   // powrót do aplikacji
  window.addEventListener('pageshow', function (e) { if (e.persisted) check(true); });
  setInterval(function () { if (!document.hidden) check(false); }, 300000);                           // w trakcie używania: co 5 min
})();
