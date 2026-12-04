/* ASTRA · motyw zimowy: padający śnieg + przełącznik "❄️ Śnieg" w menu profilu.
   Ładuj na końcu strony: <script src="winter.js" defer></script> */
(function () {
  'use strict';
  var KEY = 'astra_snow', rm = false;
  try { rm = matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) {}
  function rd() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function wr(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  var pref = rd();
  var on = pref === null ? !rm : pref === '1';   // przy "ogranicz ruch" śnieg jest domyślnie wyłączony
  var cv, cx, W = 0, H = 0, dpr = 1, flakes = [], raf = 0, last = 0, startT = 0;

  document.documentElement.classList.add('winter');
  try {
    var tc = document.querySelector('meta[name=theme-color]');
    if (tc) tc.setAttribute('content', '#0e2236');
  } catch (e) {}

  function count() { return Math.max(18, Math.min(40, Math.round(W / 20))); }
  function mk(init) {
    var r = Math.random() * 2.4 + 0.8;
    return { x: Math.random() * W, y: init ? Math.random() * H : -8, r: r,
             vy: 0.35 + r * 0.32 + Math.random() * 0.4, ph: Math.random() * 6.28,
             sw: 0.3 + Math.random() * 0.8, a: 0.45 + Math.random() * 0.45 };
  }
  function size() {
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 1);
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = count();
    while (flakes.length < n) flakes.push(mk(true));
    flakes.length = n;
  }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (t - last < 33) return;                       // ~30 FPS
    var dt = Math.min(60, (t - last) || 33); last = t;
    var k = dt / 16;
    cx.clearRect(0, 0, W, H);
    cx.fillStyle = '#fff';
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.ph += 0.012 * k; f.y += f.vy * k; f.x += Math.sin(f.ph) * f.sw * k;
      if (f.y > H + 8 || f.x < -10 || f.x > W + 10) { flakes[i] = mk(false); continue; }
      cx.globalAlpha = f.a;
      cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 6.2832); cx.fill();
    }
    cx.globalAlpha = 1;
  }
  function start() {
    if (!cv) {
      cv = document.createElement('canvas');
      cv.id = 'winterSnow';
      cv.setAttribute('aria-hidden', 'true');
      cv.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:1001;'
        + 'background:transparent!important;border:0!important;border-radius:0!important;'
        + 'box-shadow:none!important;margin:0!important;padding:0!important;'
        + 'filter:none!important;opacity:1!important;outline:0!important';
      document.body.appendChild(cv);
      cx = cv.getContext('2d');
      addEventListener('resize', size);
    }
    size();
    cv.style.display = 'block';
    if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
  }
  function stop() {
    if (startT) { clearTimeout(startT); startT = 0; }
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (cv) { cx.clearRect(0, 0, W, H); cv.style.display = 'none'; }
  }
  function set(v) { on = !!v; wr(on ? '1' : '0'); on ? start() : stop(); }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    else if (on && cv && !raf) { last = 0; raf = requestAnimationFrame(frame); }
  });

  /* przełącznik w menu profilu / ustawień */
  function label(b) { b.textContent = '❄️ Śnieg: ' + (on ? 'wł.' : 'wył.'); }
  function addBtn() {
    if (document.getElementById('snowItem')) return;
    var m = document.querySelector('.ai-menu') || document.getElementById('settingsMenu');
    if (!m) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'snowItem'; b.className = 'ai-item settings-item';
    label(b);
    b.onclick = function (e) { e.stopPropagation(); set(!on); label(b); };
    var lo = m.querySelector('.danger,.logout');
    lo ? lo.parentNode.insertBefore(b, lo) : m.appendChild(b);
  }

  function init() {
    addBtn();
    setInterval(addBtn, 2000);
    if (on) {
      // start dopiero po załadowaniu strony, żeby śnieg nie walczył z ładowaniem
      var go = function () { startT = setTimeout(function () { startT = 0; if (on) start(); }, 1200); };
      if (document.readyState === 'complete') go();
      else addEventListener('load', go);
    }
  }
  if (document.body) init(); else document.addEventListener('DOMContentLoaded', init);

  window.AstraWinter = { toggle: function () { set(!on); var b = document.getElementById('snowItem'); if (b) label(b); }, isOn: function () { return on; } };
})();