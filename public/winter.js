/* ASTRA · motyw zimowy v2
   Padający śnieg w 3 warstwach głębi, podmuchy wiatru, kryształki, delikatne
   odpychanie płatków kursorem + przełącznik "❄️ Śnieg" (wył. / lekki / mocny)
   w menu profilu.
   Ładuj na końcu strony: <script src="winter.js" defer></script> */
(function () {
  'use strict';
  var KEY = 'astra_snow';
  var LABELS = ['wył.', 'lekki', 'mocny'];
  var rm = false, fine = false;
  try { rm = matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) {}
  try { fine = matchMedia('(pointer:fine)').matches; } catch (e) {}

  function rd() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function wr(v) { try { localStorage.setItem(KEY, String(v)); } catch (e) {} }

  // 0 = wył., 1 = lekki, 2 = mocny. Zgodne wstecz: "1" = włączony, "0" = wyłączony.
  var pref = rd();
  var level = pref === null ? (rm ? 0 : 1) : (pref === '2' ? 2 : pref === '1' ? 1 : 0);

  var cv, cx, W = 0, H = 0, dpr = 1;
  var flakes = [], raf = 0, last = 0, startT = 0;
  var mx = -9999, my = -9999;
  var dot, crystal;

  document.documentElement.classList.add('winter');
  try {
    var tc = document.querySelector('meta[name=theme-color]');
    if (tc) tc.setAttribute('content', '#0e2236');
  } catch (e) {}

  /* ---------- gotowe sprite'y (szybsze niż rysowanie łuków co klatkę) ---------- */
  function makeDot() {
    var c = document.createElement('canvas'), s = 32, g;
    c.width = c.height = s;
    var x = c.getContext('2d');
    g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(240,250,255,.85)');
    g.addColorStop(1, 'rgba(220,244,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, s, s);
    return c;
  }
  function makeCrystal() {
    var c = document.createElement('canvas'), s = 48;
    c.width = c.height = s;
    var x = c.getContext('2d');
    x.translate(s / 2, s / 2);
    x.strokeStyle = 'rgba(235,250,255,.95)';
    x.lineWidth = 1.6; x.lineCap = 'round';
    for (var i = 0; i < 6; i++) {
      x.save(); x.rotate(i * Math.PI / 3);
      x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -19);
      x.moveTo(0, -11); x.lineTo(-5, -16);
      x.moveTo(0, -11); x.lineTo(5, -16);
      x.stroke(); x.restore();
    }
    return c;
  }

  /* ---------- płatki ---------- */
  function count() {
    var base = Math.max(24, Math.min(56, Math.round(W / 22)));
    return level === 2 ? Math.round(base * 1.9) : base;
  }
  // warstwy: 0 daleko (małe, wolne), 1 środek, 2 blisko (duże, szybkie, czasem kryształek)
  function mk(init) {
    var z = Math.random(), L = z < 0.5 ? 0 : z < 0.85 ? 1 : 2;
    var r = L === 0 ? 1.1 + Math.random() * 0.9
          : L === 1 ? 2 + Math.random() * 1.3
          :           3.4 + Math.random() * 2.2;
    return {
      L: L, x: Math.random() * W, y: init ? Math.random() * H : -12, r: r,
      vy: (L === 0 ? 0.28 : L === 1 ? 0.55 : 0.9) + Math.random() * 0.35,
      ph: Math.random() * 6.28, sw: 0.18 + Math.random() * 0.45,
      a: L === 0 ? 0.35 + Math.random() * 0.2 : L === 1 ? 0.55 + Math.random() * 0.25 : 0.75 + Math.random() * 0.2,
      cr: L === 2 && r > 4.4 && Math.random() < 0.45,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.02
    };
  }
  function size() {
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 1.5);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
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
    // wiatr: dwie nałożone fale = naturalne podmuchy
    var wind = Math.sin(t * 0.00021) * 0.32 + Math.sin(t * 0.00057 + 1.3) * 0.18;

    cx.clearRect(0, 0, W, H);
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i], depth = f.L === 0 ? 0.4 : f.L === 1 ? 0.8 : 1.4;
      f.ph += 0.012 * k;
      f.y += f.vy * k;
      f.x += (Math.sin(f.ph) * f.sw + wind * depth) * k;

      if (fine && f.L > 0) {                         // kursor delikatnie odpycha płatki
        var dx = f.x - mx, dy = f.y - my, d2 = dx * dx + dy * dy;
        if (d2 < 9000 && d2 > 1) {
          var d = Math.sqrt(d2), p = (1 - d / 95) * 2.2 * k;
          f.x += dx / d * p; f.y += dy / d * p * 0.6;
        }
      }
      if (f.x < -14) f.x = W + 14; else if (f.x > W + 14) f.x = -14;
      if (f.y > H + 12) { flakes[i] = mk(false); continue; }

      cx.globalAlpha = f.a;
      if (f.cr) {
        f.rot += f.vr * k;
        cx.save(); cx.translate(f.x, f.y); cx.rotate(f.rot);
        cx.drawImage(crystal, -f.r * 2, -f.r * 2, f.r * 4, f.r * 4);
        cx.restore();
      } else {
        var s = f.r * 2.6;                           // sprite ma miękką krawędź
        cx.drawImage(dot, f.x - s / 2, f.y - s / 2, s, s);
      }
    }
    cx.globalAlpha = 1;
  }

  function start() {
    if (!cv) {
      dot = makeDot(); crystal = makeCrystal();
      cv = document.createElement('canvas');
      cv.id = 'winterSnow';
      cv.setAttribute('aria-hidden', 'true');
      cv.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:1001;'
        + 'background:transparent!important;border:0!important;border-radius:0!important;'
        + 'box-shadow:none!important;margin:0!important;padding:0!important;'
        + 'filter:none!important;opacity:1!important;outline:0!important';
      document.body.appendChild(cv);
      cx = cv.getContext('2d');
      var rt = 0;
      addEventListener('resize', function () {
        clearTimeout(rt); rt = setTimeout(function () { if (level) size(); }, 120);
      });
      if (fine) {
        addEventListener('mousemove', function (e) { mx = e.clientX; my = e.clientY; }, { passive: true });
        document.addEventListener('mouseleave', function () { mx = my = -9999; });
      }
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
  function set(v) {
    level = v;
    wr(level);
    if (level) start(); else stop();
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    else if (level && cv && !raf) { last = 0; raf = requestAnimationFrame(frame); }
  });

  /* ---------- przełącznik w menu profilu / ustawień ---------- */
  function label(b) { b.textContent = '❄️ Śnieg: ' + LABELS[level]; }
  function addBtn() {
    if (document.getElementById('snowItem')) return;
    var m = document.querySelector('.ai-menu') || document.getElementById('settingsMenu');
    if (!m) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'snowItem'; b.className = 'ai-item settings-item';
    label(b);
    b.onclick = function (e) { e.stopPropagation(); set((level + 1) % 3); label(b); };
    var lo = m.querySelector('.danger,.logout');
    lo ? lo.parentNode.insertBefore(b, lo) : m.appendChild(b);
  }

  function init() {
    addBtn();
    // menu bywa dorysowywane później: obserwujemy zmiany zamiast odpytywać co 2 s
    var pending = 0;
    try {
      new MutationObserver(function () {
        if (pending) return;
        pending = requestAnimationFrame(function () { pending = 0; addBtn(); });
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) { setInterval(addBtn, 2000); }

    if (level) {
      // start dopiero po załadowaniu strony, żeby śnieg nie walczył z ładowaniem
      var go = function () { startT = setTimeout(function () { startT = 0; if (level) start(); }, 1000); };
      if (document.readyState === 'complete') go();
      else addEventListener('load', go);
    }
  }
  if (document.body) init(); else document.addEventListener('DOMContentLoaded', init);

  window.AstraWinter = {
    toggle: function () { set((level + 1) % 3); var b = document.getElementById('snowItem'); if (b) label(b); },
    setLevel: function (n) { set(Math.max(0, Math.min(2, n | 0))); var b = document.getElementById('snowItem'); if (b) label(b); },
    isOn: function () { return level > 0; }
  };
})();
