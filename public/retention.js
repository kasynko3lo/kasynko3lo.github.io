/* ASTRA · seria logowań + misje + "co nowego"  (wersja z animacjami)
   Ładuj PO common.js:  <script src="retention.js" defer></script>
   Wymaga SQL 014_retention.sql. API do gier: AstraRetention.event('play'|'win'|'battle_win') */
(() => {
'use strict';
const SELF = (document.currentScript && document.currentScript.src) || '';
const KEY = 'astra_news_seen';          // id ostatniej obejrzanej nowości
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => Number(n || 0).toLocaleString('pl-PL');
const db = () => { try { if (typeof sb !== 'undefined' && sb && sb.auth) return sb; } catch (_) {} return window.sb; };
async function rpc(n, a){ const { data, error } = await db().rpc(n, a || {}); if (error) throw error; return data; }
const errMsg = e => (e && (e.message || e.error_description)) || 'Coś poszło nie tak.';
const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };

const CSS = `
#rtBtn{position:fixed;left:12px;bottom:84px;z-index:60;width:48px;height:48px;border-radius:50%;border:1px solid #2d4d6b;background:#142b40;font-size:22px;cursor:pointer;color:#fff;box-shadow:0 6px 18px #0006}
#rtBtn.dot:after{content:"";position:absolute;top:2px;right:2px;width:12px;height:12px;border-radius:50%;background:#ff5a72;border:2px solid #142b40}

/* ---- okno ---- */
#rtModal{position:fixed;inset:0;z-index:900;display:none;place-items:center;padding:14px;background:radial-gradient(circle at 50% 25%,#0f3050cc,#030a12ee 70%);-webkit-backdrop-filter:blur(7px);backdrop-filter:blur(7px)}
#rtModal.show{display:grid;animation:rtFade .28s ease both}
#rtBox{position:relative;width:min(100%,440px);max-height:92vh;overflow:auto;overflow-x:hidden;
  background:linear-gradient(90deg,#ff5a72,#ffd76a,#8fe8ff) top/100% 3px no-repeat,linear-gradient(145deg,#142d45,#0a1522);
  border:1px solid #2d4d6b;border-radius:22px;padding:20px;color:#f4fbff;font:15px/1.45 Figtree,Manrope,system-ui,sans-serif;
  box-shadow:0 30px 80px #000a,0 0 0 1px #8fe8ff12 inset}
#rtBox.rt-first{animation:rtPop .5s cubic-bezier(.18,1.25,.3,1) both}
#rtBox h3{margin:0 0 4px;font-size:21px}#rtBox p{margin:0 0 12px;color:#a3b9cf;font-size:13px}

/* ---- zakładki ---- */
.rt-tabs{display:flex;gap:6px;margin-bottom:16px}
.rt-tabs button{flex:1;padding:10px;border:1px solid #27435d;border-radius:12px;background:#0f2234;color:#c9dcee;font-weight:800;cursor:pointer;transition:transform .15s,border-color .2s,background .2s,color .2s}
.rt-tabs button:active{transform:scale(.96)}
.rt-tabs button.on{border-color:#8fe8ff;color:#8fe8ff;background:linear-gradient(180deg,#10304a,#0c2236);box-shadow:0 0 16px #8fe8ff22}

/* ---- seria ---- */
.rt-hero{display:flex;align-items:center;gap:14px;margin-bottom:6px}
.rt-flame{font-size:58px;line-height:1;display:inline-block;transform-origin:50% 90%;filter:drop-shadow(0 0 16px #ff8a3d);animation:rtFlame 1.5s ease-in-out infinite}
.rt-hero.cold .rt-flame{filter:grayscale(1);opacity:.45;animation:none}
.rt-big{font-size:46px;font-weight:900;line-height:1;background:linear-gradient(180deg,#fff,#ffd76a);-webkit-background-clip:text;background-clip:text;color:transparent}
.rt-sub{color:#a3b9cf;font-size:13px;margin-top:2px}
.rt-days{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin:14px 0}
.rt-day{position:relative;padding:9px 2px;border-radius:14px;border:1px solid #27435d;background:#0f2234;text-align:center;font-size:12px;transition:transform .2s}
.rt-day b{display:block;font-size:11px;color:#a3b9cf}
.rt-day .ic{display:block;font-size:20px;margin:2px 0}
.rt-day span.v{display:block;font-weight:800;color:#ffd76a}
.rt-day.done{border-color:#3fd283;background:linear-gradient(180deg,#0f3a2a,#0b2a1f)}
.rt-day.done .ic{color:#5dffa0;font-weight:900}
.rt-day.cur{border-color:#8fe8ff;background:linear-gradient(180deg,#123450,#0c2236);animation:rtGlow 1.8s ease-in-out infinite}
.rt-day.rt-b7{grid-column:span 2;border-color:#ffd76a66;background:linear-gradient(135deg,#2c2410,#16202c)}
.rt-day.rt-b7 .ic{font-size:26px}
.rt-day.rt-b7.cur{border-color:#ffd76a}
.rt-first .rt-day{animation:rtUp .45s cubic-bezier(.2,.9,.3,1) both;animation-delay:calc(var(--i) * 70ms + 150ms)}
.rt-first .rt-day.cur{animation:rtUp .45s cubic-bezier(.2,.9,.3,1) both,rtGlow 1.8s ease-in-out 1s infinite;animation-delay:calc(var(--i) * 70ms + 150ms),1s}
.rt-first .rt-day.done .ic{animation:rtCheck .5s cubic-bezier(.2,1.6,.4,1) both;animation-delay:calc(var(--i) * 70ms + 450ms)}

/* ---- przyciski ---- */
.rt-go{position:relative;overflow:hidden;width:100%;padding:13px;border:0;border-radius:13px;background:linear-gradient(135deg,#ff5a72,#c9223c);color:#fff;font-weight:800;font-size:15px;cursor:pointer;margin-top:6px;transition:transform .15s,filter .2s}
.rt-go:active:not(:disabled){transform:scale(.97)}
.rt-go:not(:disabled):not(.alt):after{content:"";position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(100deg,transparent,#ffffff55,transparent);transform:skewX(-20deg);animation:rtShine 2.6s ease-in-out infinite}
.rt-go:disabled{background:#27435d;color:#7d93a8;cursor:default}
.rt-go.alt{background:#142b40;border:1px solid #2d4d6b}
.rt-go.rt-claim{background:linear-gradient(135deg,#ffd76a,#ff9d2e);color:#3a2300;animation:rtPulse 1.6s ease-in-out infinite}

/* ---- misje ---- */
.rt-sec{display:flex;align-items:center;gap:8px;margin:16px 0 8px;color:#8fe8ff;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.5px}
.rt-sec:after{content:"";flex:1;height:1px;background:linear-gradient(90deg,#27435d,transparent)}
.rt-m{position:relative;padding:13px;border:1px solid #27435d;border-radius:16px;background:linear-gradient(180deg,#10253a,#0d1d2e);margin-bottom:9px;transition:border-color .3s,box-shadow .3s}
.rt-first .rt-m{animation:rtUp .45s cubic-bezier(.2,.9,.3,1) both;animation-delay:calc(var(--i) * 90ms + 120ms)}
.rt-m .t{display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:700}
.rt-m .t span{display:flex;align-items:center;gap:8px}
.rt-m .t .mi{display:grid;place-items:center;width:30px;height:30px;border-radius:9px;background:#0a1927;font-size:16px}
.rt-m .t em{font-style:normal;color:#ffd76a;white-space:nowrap;font-weight:800}
.rt-bar{position:relative;height:10px;border-radius:9px;background:#08141f;margin:10px 0 6px;overflow:hidden;box-shadow:inset 0 1px 3px #0008}
.rt-bar i{position:relative;display:block;height:100%;width:0;border-radius:9px;background:linear-gradient(90deg,#3aa8d8,#8fe8ff);transition:width 1.1s cubic-bezier(.2,.8,.2,1) .2s;overflow:hidden}
.rt-bar i:after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 30%,#ffffff66 50%,transparent 70%);transform:translateX(-100%);animation:rtBar 2.2s ease-in-out 1.2s infinite}
.rt-m.ready{border-color:#ffd76a99;box-shadow:0 0 0 1px #ffd76a33,0 0 22px #ffd76a22;animation:rtReady 2s ease-in-out infinite}
.rt-m.ready .rt-bar i{background:linear-gradient(90deg,#ffb42e,#ffd76a)}
.rt-m.got{opacity:.65}
.rt-m.got .rt-bar i{background:linear-gradient(90deg,#2fbf73,#5dffa0)}
.rt-m small{color:#a3b9cf}
.rt-m .rt-go{padding:9px;font-size:13px;margin-top:6px}
.rt-sparkle{display:inline-block;animation:rtWob 1.4s ease-in-out infinite}

/* ---- co nowego ---- */
.rt-newshead{display:flex;align-items:center;gap:10px;margin-bottom:4px}
.rt-newshead .sp{font-size:30px;filter:drop-shadow(0 0 12px #ffd76a);animation:rtSpin 3.2s ease-in-out infinite}
.rt-news{display:flex;gap:13px;align-items:flex-start;padding:12px;margin-bottom:10px;border:1px solid #27435d;border-radius:16px;background:linear-gradient(135deg,#112a41,#0c1b2b);position:relative;overflow:hidden}
.rt-first .rt-news{animation:rtSlide .5s cubic-bezier(.2,.9,.3,1) both;animation-delay:calc(var(--i) * 120ms + 200ms)}
.rt-news:before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:linear-gradient(180deg,#ffd76a,#ff5a72)}
.rt-news .e{display:grid;place-items:center;flex:none;width:48px;height:48px;border-radius:14px;background:#0a1927;font-size:26px;box-shadow:inset 0 0 0 1px #27435d;animation:rtFloat 3s ease-in-out infinite;animation-delay:calc(var(--i) * -.6s)}
.rt-news b{display:block;font-size:15px;margin-bottom:2px}.rt-news span{color:#a3b9cf;font-size:13px}

.rt-new{font-style:normal;font-size:10px;font-weight:900;padding:2px 6px;border-radius:6px;background:linear-gradient(135deg,#ff5a72,#ff9d2e);color:#fff;margin-left:6px;vertical-align:middle;animation:rtPulse 1.6s ease-in-out infinite}
.rt-lv{display:flex;align-items:center;gap:14px;margin-bottom:6px}
.rt-lvb{display:grid;place-items:center;flex:none;width:76px;height:76px;border-radius:22px;font-size:36px;font-weight:900;color:#fff;
  background:linear-gradient(145deg,#8b5cf6,#2f6bff);box-shadow:0 8px 24px #5b4bd666,inset 0 1px 0 #ffffff55;text-shadow:0 2px 6px #0006}
.rt-lvt{font-weight:800;font-size:18px}.rt-lvs{color:#a3b9cf;font-size:12px;margin-top:2px}
.rt-xp{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}.rt-xp span{padding:4px 9px;border-radius:99px;background:#0a1927;border:1px solid #27435d;color:#c9dcee;font-size:11px;font-weight:700}
/* ---- toast + cząsteczki ---- */
#rtToast{position:fixed;left:50%;bottom:90px;top:auto;right:auto;width:auto;height:auto;min-height:0;font-size:14px;line-height:1.35;text-align:center;transform:translateX(-50%);z-index:950;background:#12301f;color:#c9ffe0;border:1px solid #2c7a4a;padding:11px 18px;border-radius:12px;display:none;max-width:90vw;font-weight:700;box-shadow:0 10px 30px #0008}
#rtToast.bad{background:#2a1620;color:#ffd0da;border-color:#7a2a40}
#rtToast.rt-tin{animation:rtToast .45s cubic-bezier(.2,1.4,.4,1) both}
.rt-p{position:fixed;z-index:960;pointer-events:none;font-size:20px;will-change:transform,opacity}

@keyframes rtFade{from{opacity:0}to{opacity:1}}
@keyframes rtPop{0%{opacity:0;transform:translateY(30px) scale(.88)}100%{opacity:1;transform:none}}
@keyframes rtUp{from{opacity:0;transform:translateY(16px) scale(.94)}to{opacity:1;transform:none}}
@keyframes rtSlide{from{opacity:0;transform:translateX(-24px)}to{opacity:1;transform:none}}
@keyframes rtFlame{0%,100%{transform:scale(1) rotate(-3deg)}25%{transform:scale(1.08,1.12) rotate(2deg)}50%{transform:scale(.97,1.05) rotate(-2deg)}75%{transform:scale(1.06,1.1) rotate(3deg)}}
@keyframes rtGlow{0%,100%{box-shadow:0 0 0 0 #8fe8ff55}50%{box-shadow:0 0 0 6px #8fe8ff00,0 0 18px #8fe8ff66}}
@keyframes rtCheck{from{transform:scale(0) rotate(-40deg)}to{transform:none}}
@keyframes rtShine{0%,60%{left:-60%}100%{left:130%}}
@keyframes rtPulse{0%,100%{transform:scale(1);box-shadow:0 0 0 0 #ffd76a66}50%{transform:scale(1.025);box-shadow:0 0 22px 2px #ffd76a77}}
@keyframes rtBar{0%{transform:translateX(-100%)}60%,100%{transform:translateX(100%)}}
@keyframes rtReady{0%,100%{box-shadow:0 0 0 1px #ffd76a33,0 0 10px #ffd76a11}50%{box-shadow:0 0 0 1px #ffd76a66,0 0 24px #ffd76a44}}
@keyframes rtWob{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(12deg) scale(1.15)}}
@keyframes rtSpin{0%,100%{transform:rotate(-10deg) scale(1)}50%{transform:rotate(14deg) scale(1.2)}}
@keyframes rtFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes rtToast{from{opacity:0;transform:translate(-50%,24px) scale(.85)}to{opacity:1;transform:translate(-50%,0)}}
@media (prefers-reduced-motion:reduce){
  #rtModal *,#rtBox,#rtToast{animation:none!important;transition:none!important}
  .rt-bar i{width:var(--w)!important}
}`;

let st = null, ms = [], view = 'streak', booted = false, onClose = null, busy = false, previewing = false, saved = null, newsList = [], lv = null;

function toast(m, bad){
  const t = $('#rtToast'); if (!t) return;
  t.textContent = m; t.className = (bad ? 'bad ' : '') + 'rt-tin'; t.style.display = 'block';
  clearTimeout(toast.t); toast.t = setTimeout(() => t.style.display = 'none', 3200);
}
function burst(x, y, n){
  if (calm()) return;
  const em = ['🪙', '✨', '💰', '⭐'], cnt = n || 20;
  for (let i = 0; i < cnt; i++){
    const p = document.createElement('span'); p.className = 'rt-p'; p.textContent = em[i % em.length];
    p.style.left = x + 'px'; p.style.top = y + 'px'; document.body.appendChild(p);
    const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 130;
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d - 90, rot = Math.round(Math.random() * 540 - 270);
    const an = p.animate([
      {transform: 'translate(-50%,-50%) scale(.3)', opacity: 1},
      {transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(1.25) rotate(${rot / 2}deg)`, opacity: 1, offset: .55},
      {transform: `translate(calc(-50% + ${dx * 1.15}px),calc(-50% + ${dy + 190}px)) scale(.8) rotate(${rot}deg)`, opacity: 0}
    ], {duration: 1100 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)'});
    an.onfinish = () => p.remove();
  }
}
function countUp(root){
  root.querySelectorAll('[data-count]').forEach(el => {
    const to = Number(el.dataset.count) || 0;
    if (calm() || to < 2){ el.textContent = to; return; }
    const t0 = performance.now(), dur = 700;
    const step = now => { const k = Math.min(1, (now - t0) / dur); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
    el.textContent = '0'; requestAnimationFrame(step);
  });
}
function ensureUi(){
  if ($('#rtModal')) return;
  const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
  const m = document.createElement('div'); m.id = 'rtModal'; m.innerHTML = '<div id="rtBox"></div>'; document.body.appendChild(m);
  const t = document.createElement('div'); t.id = 'rtToast'; document.body.appendChild(t);
  m.addEventListener('click', e => { if (e.target.id === 'rtModal') close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
}
function close(){ const m = $('#rtModal'); if (!m || !m.classList.contains('show')) return; m.classList.remove('show'); const f = onClose; onClose = null; if (f) f(); }
function openBox(html){
  ensureUi();
  const m = $('#rtModal'), box = $('#rtBox'), first = !m.classList.contains('show');
  box.className = first ? 'rt-first' : '';
  box.innerHTML = html;
  m.classList.add('show');
  if (first) box.scrollTop = 0;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    box.querySelectorAll('.rt-bar i').forEach(i => { i.style.width = i.dataset.w + '%'; });
    countUp(box);
  }));
}
function fab(on){
  const n = !!(on && ((st && st.can_claim) || ms.some(m => m.progress >= m.target && !m.claimed) || (lv && lv.pending_pln > 0)));
  document.querySelectorAll('[data-rt] .ai-badge').forEach(b => { b.hidden = !n; b.textContent = n ? '!' : ''; });
  const bt = document.getElementById('rtBtnMenu'); if (bt) bt.textContent = n ? '🎯 Seria i misje •' : '🎯 Seria i misje';
}
let lastErr = '';
async function refresh(){
  lastErr = '';
  try { st = await rpc('streak_status'); } catch (e) { lastErr = errMsg(e); }
  try { ms = await rpc('mission_list'); } catch (e) { lastErr = lastErr || errMsg(e); ms = []; }
  try { lv = await rpc('level_status'); } catch (_) { lv = null; }
  fab(true);
}
function gainBalance(b){
  try { if (window.AstraNav && AstraNav.update) AstraNav.update({balance: Number(b) || 0}); } catch (_) {}
  try { dispatchEvent(new CustomEvent('astra:balance', {detail: Number(b) || 0})); } catch (_) {}
}

function streakHtml(){
  if (!st) return '<h3>🔥 Seria</h3><p>Nie udało się wczytać serii.</p><p style="color:#ff8795">' + esc(lastErr || 'Brak odpowiedzi serwera.') + '</p>';
  const rw = st.rewards || [], cur = st.streak;
  const nextDay = cur % 7, got = st.can_claim ? nextDay : (cur > 0 ? ((cur - 1) % 7) + 1 : 0);
  const days = rw.map((p, i) => {
    const done = i < got, isCur = st.can_claim && i === nextDay, last = i === 6;
    return `<div class="rt-day ${done ? 'done' : ''} ${isCur ? 'cur' : ''} ${last ? 'rt-b7' : ''}" style="--i:${i}"><b>${last ? 'Dzień 7 · super' : 'Dzień ' + (i + 1)}</b><span class="ic">${done ? '✓' : last ? '🎁' : '💰'}</span><span class="v">${fmt(p)}</span></div>`;
  }).join('');
  return `<div class="rt-hero ${cur > 0 ? '' : 'cold'}"><div class="rt-flame">🔥</div><div><div class="rt-big" data-count="${cur}">${cur}</div><div class="rt-sub">${cur === 1 ? 'dzień' : 'dni'} z rzędu · rekord ${st.best}</div></div></div>
    <p>Opuszczony dzień zeruje serię. Dzień 7 daje największą nagrodę.</p>
    <div class="rt-days">${days}</div>
    <button class="rt-go ${st.can_claim ? 'rt-claim' : ''}" data-act="streak" ${st.can_claim ? '' : 'disabled'}>${st.can_claim ? '🎁 Odbierz nagrodę dnia ' + (nextDay + 1) : 'Odebrano. Wróć jutro!'}</button>`;
}
function missionsHtml(){
  let idx = 0;
  const one = (m, icon) => {
    const p = Math.min(m.progress, m.target), ok = p >= m.target, pct = Math.round(p / m.target * 100), i = idx++;
    return `<div class="rt-m ${m.claimed ? 'got' : ok ? 'ready' : ''}" style="--i:${i}"><div class="t"><span><i class="mi">${m.claimed ? '✅' : ok ? '🏆' : icon}</i>${esc(m.title)}</span><em>+${fmt(m.reward)} PLN*</em></div>
      <div class="rt-bar" style="--w:${pct}%"><i data-w="${pct}"></i></div><small>${p} / ${m.target}${ok && !m.claimed ? ' · gotowe!' : ''}</small>
      ${m.claimed ? '<button class="rt-go alt" disabled>Odebrano ✓</button>' : ok ? `<button class="rt-go rt-claim" data-act="mission" data-id="${esc(m.id)}">🎁 Odbierz nagrodę</button>` : ''}</div>`;
  };
  const d = ms.filter(m => m.kind === 'daily'), w = ms.filter(m => m.kind === 'weekly');
  return `<h3>🎯 Misje</h3><p>Dzienne resetują się o północy, tygodniowe w poniedziałek.</p>
    <div class="rt-sec">☀️ Dzienne</div>${d.map(m => one(m, '🎲')).join('') || '<p>Brak misji.</p>'}<div class="rt-sec">📅 Tygodniowe</div>${w.map(m => one(m, '⭐')).join('') || '<p>Brak misji.</p>'}`;
}
function levelHtml(){
  if (!lv) return '<h3>⭐ Poziom</h3><p>Poziomy będą dostępne po uruchomieniu pliku 017_levels.sql w Supabase.</p>';
  const span = Math.max(1, lv.next_at - lv.cur_from), got = Math.max(0, lv.xp - lv.cur_from), pct = Math.min(100, Math.round(got / span * 100));
  const rows = (lv.rewards || []).map((r, i) => `<div class="rt-m ${r.ready ? 'ready' : ''}" style="--i:${i}"><div class="t"><span><i class="mi">${r.ready ? '🎁' : '🔒'}</i>Poziom ${r.level}</span><em>+${fmt(r.pln)} PLN*</em></div></div>`).join('');
  return `<div class="rt-lv"><div class="rt-lvb" data-count="${lv.level}">${lv.level}</div><div><div class="rt-lvt">Poziom ${lv.level}</div><div class="rt-lvs">${fmt(got)} / ${fmt(span)} XP do poziomu ${lv.level + 1}</div></div></div>
    <div class="rt-bar" style="--w:${pct}%"><i data-w="${pct}"></i></div>
    <div class="rt-xp"><span>+5 XP za rundę</span><span>+3 XP za wygraną</span><span>+20 XP za wygraną w Bitwie</span></div>
    ${lv.pending_pln > 0 ? `<button class="rt-go rt-claim" data-act="level">🎁 Odbierz nagrody (+${fmt(lv.pending_pln)} PLN*)</button>` : ''}
    <div class="rt-sec">⭐ Następne nagrody</div>${rows || '<p>Wszystkie nagrody odebrane.</p>'}`;
}
function openPanel(v){
  if (v) view = v === 'missions' || v === 'level' ? v : 'streak';
  const tab = (k, l) => `<button data-view="${k}" class="${view === k ? 'on' : ''}">${l}</button>`;
  openBox(`<div class="rt-tabs">${tab('streak', '🔥 Seria')}${tab('missions', '🎯 Misje')}${tab('level', '⭐ Poziom')}</div>`
    + (view === 'streak' ? streakHtml() : view === 'level' ? levelHtml() : missionsHtml()) + '<button class="rt-go alt" data-act="close">Zamknij</button>');
}
async function loadNews(){
  try { const { data } = await db().from('news').select('id,emoji,title,body').order('id', {ascending: false}).limit(20); return data || []; }
  catch (_) { return []; }
}
function markSeen(list){ try { localStorage.setItem(KEY, String(Math.max(...list.map(n => n.id)))); } catch (_) {} }
function newsCards(list, seen){
  return list.map((n, i) => `<div class="rt-news" style="--i:${Math.min(i, 6)}"><div class="e">${esc(n.emoji || '✨')}</div><div><b>${esc(n.title)}${seen != null && n.id > seen ? ' <em class="rt-new">NOWE</em>' : ''}</b><span>${esc(n.body)}</span></div></div>`).join('');
}
function showNews(list, then, preview, seen){
  if (!list || !list.length){ if (then) then(); return; }
  onClose = then || null;
  openBox('<div class="rt-newshead"><span class="sp">✨</span><h3 style="margin:0">Co nowego</h3></div><p>Wszystkie aktualne nowości</p>'
    + newsCards(list, seen) + '<button class="rt-go" data-act="close">Super, zamknij</button>');
  if (!preview) markSeen(list);
}
/* ---- zdarzenia z gier: misje i XP ---- */
async function sendEvents(ev){
  try {
    const done0 = new Set(ms.filter(m => m.progress >= m.target && !m.claimed).map(m => m.id)), l0 = lv ? lv.level : 0;
    await rpc('mission_events', {p_events: ev});
    if (!booted || previewing) return;
    await refresh();
    const fin = ms.find(m => m.progress >= m.target && !m.claimed && !done0.has(m.id));
    if (fin) toast('🎯 Misja ukończona: ' + fin.title);
    else if (lv && l0 && lv.level > l0) toast('⭐ Poziom ' + lv.level + '! Odbierz nagrodę w 🎯 Seria i misje');
  } catch (_) {}
}
// każda zapisana runda (casino_record_round) sama zalicza misje i XP, bez zmian w kodzie gier
function hookRounds(c){
  if (!c || c.__rtHook || typeof c.rpc !== 'function') return; c.__rtHook = true;
  const orig = c.rpc.bind(c);
  c.rpc = function(name, args){
    const p = orig.apply(null, arguments);
    if (name !== 'casino_record_round') return p;
    return Promise.resolve(p).then(r => {
      if (r && !r.error){
        const a = args || {}, g = String(a.p_game_type || '').toLowerCase().replace(/[^a-z_]/g, '').slice(0, 20), ev = ['play'];
        if (g) ev.push('play_' + g);
        if (a.p_won){ ev.push('win'); if (g) ev.push('win_' + g); }
        if (Number(a.p_profit) >= 1000) ev.push('big_win');
        sendEvents(ev);
      }
      return r;
    });
  };
}

/* ---- podgląd dla panelu admina (nic nie zapisuje, nagród nie odbiera) ---- */
function previewNews(list){
  previewing = true; showNews(list, null, true);
  onClose = () => { previewing = false; if (saved){ st = saved.st; ms = saved.ms; saved = null; } };
}
function previewMissions(list){
  if (!previewing || !saved) saved = {st, ms};
  previewing = true;
  st = {streak: 3, best: 5, can_claim: true, rewards: [100, 150, 250, 400, 600, 800, 2000]};
  ms = list.map((m, i) => { const tg = Math.max(1, Number(m.target) || 1); return {id: m.id || 'p' + i, kind: m.kind, title: m.title || 'Nazwa misji', target: tg, reward: Number(m.reward) || 0, progress: i % 4 === 1 ? Math.floor(tg / 2) : i % 4 === 2 ? 0 : tg, claimed: i % 4 === 3}; });
  onClose = () => { previewing = false; if (saved){ st = saved.st; ms = saved.ms; saved = null; } fab(true); };
  openPanel('missions');
}

document.addEventListener('click', async e => {
  const t = e.target.closest('#rtBox button'); if (!t) return;
  if (t.dataset.view){ openPanel(t.dataset.view); return; }
  if (t.dataset.act === 'close'){ close(); return; }
  if (previewing && (t.dataset.act === 'streak' || t.dataset.act === 'mission' || t.dataset.act === 'level')){ toast('To tylko podgląd, nagroda nie zostanie odebrana.'); return; }
  if (busy) return; busy = true; t.disabled = true;
  const rc = t.getBoundingClientRect(), cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
  try {
    if (t.dataset.act === 'streak'){ const r = await rpc('streak_claim'); gainBalance(r.balance); burst(cx, cy, 26); toast(`+${fmt(r.pln)} PLN*  ·  seria ${r.streak} 🔥`); }
    else if (t.dataset.act === 'mission'){ const r = await rpc('mission_claim', {p_id: t.dataset.id}); gainBalance(r.balance); burst(cx, cy, 20); toast(`+${fmt(r.pln)} PLN* 🎉`); }
    else if (t.dataset.act === 'level'){ const r = await rpc('level_claim'); gainBalance(r.balance); burst(cx, cy, 34); toast(`+${fmt(r.pln)} PLN* · poziom ${r.level} ⭐`); }
    await refresh(); openPanel();
  } catch (x) { toast(errMsg(x), true); t.disabled = false; }
  busy = false;
});

async function boot(){
  if (booted) return; booted = true;
  ensureUi(); await refresh();
  const all = await loadNews();
  let seen = null; try { seen = localStorage.getItem(KEY); } catch (_) {}
  const seenN = seen === null ? null : Number(seen);
  newsList = all;
  const fresh = all.length && (seenN === null || all.some(n => n.id > seenN)) ? all.slice(0, 10) : [];
  const streakPopup = () => { if (st && st.can_claim && !sessionStorage.getItem('astra_rt_shown')) { try { sessionStorage.setItem('astra_rt_shown', '1'); } catch (_) {} openPanel('streak'); } };
  setTimeout(() => showNews(fresh, streakPopup, false, seenN), 1500);
}
function teardown(){ booted = false; st = null; ms = []; fab(false); close(); }

window.AstraRetention = {
  event: n => sendEvents([n]),
  open: openPanel, news: async () => { newsList = await loadNews(); if (!newsList.length) return toast('Na razie brak nowości.'); showNews(newsList, null, false, null); }, refresh,
  preview: {news: previewNews, missions: previewMissions}
};

function start(){
  const c = db(); if (!c || !c.auth) return;
  hookRounds(c);
  c.auth.getUser().then(({data}) => { if (data && data.user) boot(); }).catch(() => {});
  c.auth.onAuthStateChange((ev, s) => { if (s && s.user) boot(); else if (ev === 'SIGNED_OUT') teardown(); });
}
if (/admin/i.test(location.pathname) && !window.__astraAC && !document.querySelector('script[src*="admin-content"]')){
  window.ASTRA_RT_PREVIEW_ONLY = true;                       // na stronie admina: tylko podgląd
  const sc = document.createElement('script'); sc.src = SELF.replace(/[^\/]*$/, '') + 'admin-content.js'; sc.defer = true;
  document.head.appendChild(sc);
}
if (!window.ASTRA_RT_PREVIEW_ONLY){ if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start(); }
})();
