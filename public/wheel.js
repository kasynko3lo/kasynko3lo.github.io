/* ASTRA · Koło fortuny 2.0
   Dokłada do istniejącej gry wygląd 3D, żarówki, kołki, wahadełko ze wskaźnikiem,
   dźwięk tykania i podświetlenie wygranego pola. Logika gry (stawka, losowanie, wypłata) zostaje bez zmian.
   Ładuj w index.html:  <script src="wheel.js" defer></script> */
(() => {
'use strict';
if (window.__astraWheel) return; window.__astraWheel = true;

const CSS = `
#st[data-g=wheel]{background:radial-gradient(ellipse at 50% 35%,#5a1f6e 0,#2a0c3d 45%,#0d0416 85%)!important}
#st[data-g=wheel] .wofw{position:relative;width:310px;height:310px;margin:auto}
#st[data-g=wheel] .wofw:before{content:"";position:absolute;left:12%;right:12%;bottom:-16px;height:24px;border-radius:50%;background:radial-gradient(#000b,transparent 70%);filter:blur(5px)}
#st[data-g=wheel] .wofp{display:none}
#st[data-g=wheel] .wof{position:absolute;left:25px;top:25px;z-index:2;border:6px solid #e6b43c;
  box-shadow:0 0 0 3px #5a3a08,0 0 0 5px #ffe08a,0 14px 34px #000c,inset 0 0 34px #000a;
  transition:transform 5.2s cubic-bezier(.1,.62,.1,1.004)!important}
#st[data-g=wheel] .wof:before{content:"";position:absolute;inset:0;border-radius:50%;pointer-events:none;
  background:repeating-conic-gradient(from 0deg,#000a 0 .9deg,transparent .9deg 36deg),radial-gradient(circle at 50% 50%,#0000 34%,#0006 100%)}
#st[data-g=wheel] .wof:after{width:60px;height:60px;margin:-30px;border:3px solid #5a3a08;
  background:radial-gradient(circle at 35% 30%,#fff3b8,#e0a82e 55%,#7a4c0a);box-shadow:0 3px 8px #000c,inset 0 -3px 6px #0006}
#st[data-g=wheel] .wof i{font-size:15px;font-weight:900;text-shadow:0 2px 3px #000,0 0 7px #0009}
#st[data-g=wheel] .wof i.wfwin{color:#fff;scale:1.35;text-shadow:0 0 14px #ffd04a,0 0 4px #000;animation:wfLabel .45s ease-in-out infinite alternate}
.wf-peg{position:absolute;left:50%;top:50%;width:9px;height:9px;margin:-4.5px;border-radius:50%;z-index:1;
  background:radial-gradient(circle at 35% 30%,#fff,#ffd04a 55%,#8a5a12);box-shadow:0 1px 3px #000c}
.wf-wedge{position:absolute;inset:0;border-radius:50%;pointer-events:none;mix-blend-mode:screen;animation:wfWedge .6s ease-in-out infinite alternate}
.wf-rim{position:absolute;inset:0;z-index:1;border-radius:50%;
  background:conic-gradient(from 0deg,#7a4c0a,#ffe08a,#b8791c,#fff0b0,#8a5a12,#ffe08a,#b8791c,#fff0b0,#7a4c0a);
  -webkit-mask:radial-gradient(circle at 50% 50%,transparent 0 128px,#000 129px);mask:radial-gradient(circle at 50% 50%,transparent 0 128px,#000 129px);
  box-shadow:0 10px 26px #000a}
.wf-rim u{position:absolute;left:50%;top:50%;width:10px;height:10px;margin:-5px;border-radius:50%;
  background:#fff4c2;box-shadow:0 0 9px 2px #ffd04a;animation:wfBulb 1.2s steps(1) infinite}
.wf-rim u:nth-child(even){animation-delay:-.6s}
.wofw.spinning .wf-rim u{animation-duration:.26s}
.wofw.spinning .wf-rim u:nth-child(even){animation-delay:-.13s}
.wofw.flash .wf-rim u{animation:wfFlash .22s steps(1) 10}
.wofw.flash .wof{animation:wfGlow .7s ease-in-out 3}
.wf-gloss{position:absolute;left:25px;top:25px;width:260px;height:260px;border-radius:50%;z-index:4;pointer-events:none;
  background:radial-gradient(circle at 32% 22%,#ffffff55,transparent 40%)}
.wf-ptr{position:absolute;left:50%;top:-6px;width:36px;height:50px;margin-left:-18px;z-index:5;transform-origin:50% 12px;
  filter:drop-shadow(0 4px 4px #000b);pointer-events:none}
.wf-ptr svg{display:block;width:100%;height:100%}
@media(max-width:380px){#st[data-g=wheel] .wofw{zoom:.88}}
@keyframes wfBulb{0%{background:#fff4c2;box-shadow:0 0 9px 2px #ffd04a}50%{background:#6b4a14;box-shadow:none}}
@keyframes wfFlash{0%{background:#fff;box-shadow:0 0 14px 4px #fff}50%{background:#ff9a2e;box-shadow:0 0 8px 2px #ff9a2e}}
@keyframes wfGlow{50%{box-shadow:0 0 0 3px #5a3a08,0 0 0 5px #ffe08a,0 0 44px 8px #ffd04a,inset 0 0 34px #000a}}
@keyframes wfLabel{to{text-shadow:0 0 22px #ffd04a,0 0 4px #000}}
@keyframes wfWedge{from{opacity:.35}to{opacity:.85}}`;
const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);

const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };

// krótki dźwięk tyknięcia (tylko gdy gracz włączył dźwięk w grze)
let AC = null, lastTick = 0;
function tick(){
  try {
    if (localStorage.getItem('astra_snd') !== '1') return;
    const n = performance.now(); if (n - lastTick < 38) return; lastTick = n;
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(1500 + Math.random() * 250, t);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.04, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + .04);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + .05);
  } catch (_) {}
}

const PTR = '<svg viewBox="0 0 36 50" aria-hidden="true"><path d="M18 48 L5 17 A14 14 0 1 1 31 17 Z" fill="#ffd04a" stroke="#6b4310" stroke-width="2.2" stroke-linejoin="round"/><path d="M18 40 L9 18 A10 10 0 0 1 14 7" fill="none" stroke="#fff6c8" stroke-width="2" stroke-linecap="round" opacity=".7"/><circle cx="18" cy="15" r="5.5" fill="#ff3b5c" stroke="#6b0f22" stroke-width="1.5"/><circle cx="16.5" cy="13.5" r="1.6" fill="#fff" opacity=".8"/></svg>';

const parseRot = t => { const m = /rotate\((-?[\d.]+)deg\)/.exec(t || ''); return m ? parseFloat(m[1]) : 0; };
const angleOf = el => {
  const m = getComputedStyle(el).transform; if (!m || m === 'none') return 0;
  const v = /matrix\(([^)]+)\)/.exec(m); if (!v) return 0;
  const p = v[1].split(',').map(Number); return Math.atan2(p[1], p[0]) * 180 / Math.PI;
};

function decorate(wf){
  if (wf.dataset.deco) return;
  const box = wf.parentNode;
  if (!box || !box.classList || !box.classList.contains('wofw')) return;
  wf.dataset.deco = '1';

  for (let i = 0; i < 10; i++){ const b = document.createElement('b'); b.className = 'wf-peg'; b.style.transform = 'rotate(' + i * 36 + 'deg) translateY(-119px)'; wf.appendChild(b); }
  const rim = document.createElement('div'); rim.className = 'wf-rim';
  for (let i = 0; i < 20; i++){ const u = document.createElement('u'); u.style.transform = 'rotate(' + i * 18 + 'deg) translateY(-142px)'; rim.appendChild(u); }
  box.prepend(rim);
  const gl = document.createElement('div'); gl.className = 'wf-gloss'; box.appendChild(gl);
  const ptr = document.createElement('div'); ptr.className = 'wf-ptr'; ptr.innerHTML = PTR; box.appendChild(ptr);

  const kick = a => {
    if (calm() || !ptr.animate) return;
    ptr.animate([{transform: 'rotate(' + (-(a || 26)) + 'deg)'}, {transform: 'rotate(0deg)'}], {duration: 130, easing: 'ease-out'});
  };

  const S = {on: false, timer: 0};
  const clearWin = () => {
    wf.querySelectorAll('.wf-wedge').forEach(x => x.remove());
    wf.querySelectorAll('i.wfwin').forEach(x => x.classList.remove('wfwin'));
    box.classList.remove('flash');
  };
  const finish = () => {
    if (!S.on) return; S.on = false; clearTimeout(S.timer);
    box.classList.remove('spinning');
    const rot = parseRot(wf.style.transform);
    const idx = Math.floor((((-rot) % 360) + 360) % 360 / 36) % 10;
    const w = document.createElement('s'); w.className = 'wf-wedge';
    w.style.background = 'conic-gradient(from ' + idx * 36 + 'deg,#ffffff80 0 36deg,transparent 36deg)';
    wf.prepend(w);
    const labels = wf.querySelectorAll('i'); if (labels[idx]) labels[idx].classList.add('wfwin');
    box.classList.add('flash'); setTimeout(() => box.classList.remove('flash'), 2400);
    kick(18);
  };
  const start = () => {
    clearWin(); S.on = true; box.classList.add('spinning');
    clearTimeout(S.timer); S.timer = setTimeout(finish, 5600);
    let u = angleOf(wf), last = u, lastK = Math.floor(-u / 36);
    const loop = () => {
      if (!S.on || !wf.isConnected) return;
      const a = angleOf(wf);
      // odwijanie kąta: różnica w zakresie (-180, 180]
      const diff = a - (last - 360 * Math.round((last - a) / 360));
      u += diff; last = a;
      const k = Math.floor(-u / 36), n = Math.abs(k - lastK);
      if (n > 0){ lastK = k; kick(Math.min(32, 14 + n * 6)); tick(); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  };

  wf.dataset.t = wf.style.transform;
  new MutationObserver(() => {
    const t = wf.style.transform; if (t === wf.dataset.t) return;
    wf.dataset.t = t;
    if (/transform/.test(wf.style.transition || '')) start();
  }).observe(wf, {attributes: true, attributeFilter: ['style']});
  wf.addEventListener('transitionend', e => { if (e.target === wf && e.propertyName === 'transform') finish(); });
}

function scan(){ const wf = document.getElementById('wf'); if (wf) decorate(wf); }
const host = document.getElementById('st');
if (host){ new MutationObserver(scan).observe(host, {childList: true, subtree: true}); scan(); }
})();
