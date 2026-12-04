/* ASTRA · seria logowań + misje + "co nowego"
   Ładuj PO common.js:  <script src="retention.js" defer></script>
   Wymaga SQL 014_retention.sql. API do gier: AstraRetention.event('play'|'win'|'battle_win') */
(() => {
'use strict';
const KEY = 'astra_news_seen';          // id ostatniej obejrzanej nowości
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => Number(n || 0).toLocaleString('pl-PL');
const db = () => { try { if (typeof sb !== 'undefined' && sb && sb.auth) return sb; } catch (_) {} return window.sb; };
async function rpc(n, a){ const { data, error } = await db().rpc(n, a || {}); if (error) throw error; return data; }
const errMsg = e => (e && (e.message || e.error_description)) || 'Coś poszło nie tak.';

const CSS = `
#rtBtn{position:fixed;left:12px;bottom:84px;z-index:60;width:48px;height:48px;border-radius:50%;border:1px solid #2d4d6b;background:#142b40;font-size:22px;cursor:pointer;color:#fff;box-shadow:0 6px 18px #0006}
#rtBtn.dot:after{content:"";position:absolute;top:2px;right:2px;width:12px;height:12px;border-radius:50%;background:#ff5a72;border:2px solid #142b40}
#rtModal{position:fixed;inset:0;z-index:900;display:none;place-items:center;padding:14px;background:#030a12dd}
#rtModal.show{display:grid}
#rtBox{width:min(100%,440px);max-height:92vh;overflow:auto;background:linear-gradient(145deg,#12283d,#0a1522);border:1px solid #2d4d6b;border-radius:20px;padding:20px;color:#f4fbff;font:15px/1.45 Figtree,Manrope,system-ui,sans-serif}
#rtBox h3{margin:0 0 4px;font-size:20px}#rtBox p{margin:0 0 12px;color:#a3b9cf;font-size:13px}
.rt-tabs{display:flex;gap:6px;margin-bottom:14px}.rt-tabs button{flex:1;padding:9px;border:1px solid #27435d;border-radius:10px;background:#0f2234;color:#c9dcee;font-weight:800;cursor:pointer}
.rt-tabs button.on{border-color:#8fe8ff;color:#8fe8ff;background:#0c2236}
.rt-days{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:14px}
.rt-day{padding:8px 2px;border-radius:12px;border:1px solid #27435d;background:#0f2234;text-align:center;font-size:12px}
.rt-day b{display:block;font-size:11px;color:#a3b9cf}.rt-day span{display:block;font-weight:800;color:#ffd76a;margin-top:2px}
.rt-day.done{border-color:#5dffa0;background:#0d2a1f}.rt-day.cur{border-color:#8fe8ff;box-shadow:0 0 0 2px #8fe8ff44}
.rt-day:last-child{grid-column:span 1}
.rt-go{width:100%;padding:12px;border:0;border-radius:12px;background:linear-gradient(135deg,#ff5a72,#c9223c);color:#fff;font-weight:800;font-size:15px;cursor:pointer;margin-top:6px}
.rt-go:disabled{background:#27435d;color:#7d93a8;cursor:default}.rt-go.alt{background:#142b40;border:1px solid #2d4d6b}
.rt-m{padding:12px;border:1px solid #27435d;border-radius:14px;background:#0f2234;margin-bottom:8px}
.rt-m .t{display:flex;justify-content:space-between;gap:8px;font-weight:700}.rt-m .t em{font-style:normal;color:#ffd76a;white-space:nowrap}
.rt-bar{height:7px;border-radius:9px;background:#08141f;margin:8px 0;overflow:hidden}.rt-bar i{display:block;height:100%;background:linear-gradient(90deg,#5fc8ee,#8fe8ff)}
.rt-m small{color:#a3b9cf}.rt-m .rt-go{padding:8px;font-size:13px;margin-top:4px}
.rt-sec{margin:12px 0 6px;color:#8fe8ff;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.5px}
.rt-news{display:flex;gap:12px;margin-bottom:12px}.rt-news .e{font-size:28px}.rt-news b{display:block}.rt-news span{color:#a3b9cf;font-size:13px}
#rtToast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:950;background:#12301f;color:#c9ffe0;border:1px solid #2c7a4a;padding:10px 16px;border-radius:10px;display:none;max-width:90vw}
#rtToast.bad{background:#2a1620;color:#ffd0da;border-color:#7a2a40}`;

let st = null, ms = [], view = 'streak', booted = false, onClose = null, busy = false;

function toast(m, bad){ const t = $('#rtToast'); if (!t) return; t.textContent = m; t.className = bad ? 'bad' : ''; t.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => t.style.display = 'none', 3200); }
function ensureUi(){
  if ($('#rtModal')) return;
  const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
  const m = document.createElement('div'); m.id = 'rtModal'; m.innerHTML = '<div id="rtBox"></div>'; document.body.appendChild(m);
  const t = document.createElement('div'); t.id = 'rtToast'; document.body.appendChild(t);
  m.addEventListener('click', e => { if (e.target.id === 'rtModal') close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
}
function close(){ const m = $('#rtModal'); if (!m || !m.classList.contains('show')) return; m.classList.remove('show'); const f = onClose; onClose = null; if (f) f(); }
function openBox(html){ ensureUi(); $('#rtBox').innerHTML = html; $('#rtModal').classList.add('show'); }
function fab(on){
  const n = !!(on && ((st && st.can_claim) || ms.some(m => m.progress >= m.target && !m.claimed)));
  document.querySelectorAll('[data-rt] .ai-badge').forEach(b => { b.hidden = !n; b.textContent = n ? '!' : ''; });
  const bt = document.getElementById('rtBtnMenu'); if (bt) bt.textContent = n ? '🎯 Seria i misje •' : '🎯 Seria i misje';
}
let lastErr = '';
async function refresh(){
  lastErr = '';
  try { st = await rpc('streak_status'); } catch (e) { lastErr = errMsg(e); }
  try { ms = await rpc('mission_list'); } catch (e) { lastErr = lastErr || errMsg(e); ms = []; }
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
    const done = i < got;
    const isCur = st.can_claim && i === nextDay;
    return `<div class="rt-day ${done ? 'done' : ''} ${isCur ? 'cur' : ''}"><b>Dzień ${i + 1}</b>${done ? '✓' : '💰'}<span>${fmt(p)}</span></div>`;
  }).join('');
  return `<h3>🔥 Seria: ${cur} ${cur === 1 ? 'dzień' : 'dni'}</h3><p>Rekord: ${st.best}. Opuszczony dzień zeruje serię. Dzień 7 daje największą nagrodę.</p>
    <div class="rt-days">${days}</div>
    <button class="rt-go" data-act="streak" ${st.can_claim ? '' : 'disabled'}>${st.can_claim ? 'Odbierz nagrodę dnia ' + (nextDay + 1) : 'Odebrano. Wróć jutro!'}</button>`;
}
function missionsHtml(){
  const one = m => { const p = Math.min(m.progress, m.target), ok = p >= m.target;
    return `<div class="rt-m"><div class="t"><span>${esc(m.title)}</span><em>+${fmt(m.reward)} PLN*</em></div>
      <div class="rt-bar"><i style="width:${p / m.target * 100}%"></i></div><small>${p} / ${m.target}</small>
      ${m.claimed ? '<button class="rt-go alt" disabled>Odebrano ✓</button>' : ok ? `<button class="rt-go" data-act="mission" data-id="${esc(m.id)}">Odbierz</button>` : ''}</div>`; };
  const d = ms.filter(m => m.kind === 'daily'), w = ms.filter(m => m.kind === 'weekly');
  return `<h3>🎯 Misje</h3><p>Dzienne resetują się o północy, tygodniowe w poniedziałek.</p>
    <div class="rt-sec">Dzienne</div>${d.map(one).join('') || '<p>Brak misji.</p>'}<div class="rt-sec">Tygodniowe</div>${w.map(one).join('') || '<p>Brak misji.</p>'}`;
}
function openPanel(v){
  if (v) view = v;
  openBox(`<div class="rt-tabs"><button data-view="streak" class="${view === 'streak' ? 'on' : ''}">🔥 Seria</button><button data-view="missions" class="${view === 'missions' ? 'on' : ''}">🎯 Misje</button></div>`
    + (view === 'streak' ? streakHtml() : missionsHtml()) + '<button class="rt-go alt" data-act="close">Zamknij</button>');
}
async function loadNews(){
  try { const { data } = await db().from('news').select('id,emoji,title,body').order('id', {ascending: false}).limit(5); return data || []; }
  catch (_) { return []; }
}
function showNews(list, then){
  if (!list || !list.length){ if (then) then(); return; }
  onClose = then || null;
  openBox('<h3>✨ Co nowego</h3><p>Najnowsze zmiany na stronie</p>' + list.map(n => `<div class="rt-news"><div class="e">${esc(n.emoji || '✨')}</div><div><b>${esc(n.title)}</b><span>${esc(n.body)}</span></div></div>`).join('')
    + '<button class="rt-go" data-act="close">Super, zamknij</button>');
  try { localStorage.setItem(KEY, String(Math.max(...list.map(n => n.id)))); } catch (_) {}
}

document.addEventListener('click', async e => {
  const t = e.target.closest('#rtBox button'); if (!t) return;
  if (t.dataset.view){ openPanel(t.dataset.view); return; }
  if (t.dataset.act === 'close'){ close(); return; }
  if (busy) return; busy = true; t.disabled = true;
  try {
    if (t.dataset.act === 'streak'){ const r = await rpc('streak_claim'); gainBalance(r.balance); toast(`+${fmt(r.pln)} PLN*  ·  seria ${r.streak}`); }
    else if (t.dataset.act === 'mission'){ const r = await rpc('mission_claim', {p_id: t.dataset.id}); gainBalance(r.balance); toast(`+${fmt(r.pln)} PLN*`); }
    await refresh(); openPanel();
  } catch (x) { toast(errMsg(x), true); t.disabled = false; }
  busy = false;
});

async function boot(){
  if (booted) return; booted = true;
  ensureUi(); await refresh();
  const all = await loadNews();
  let seen = null; try { seen = localStorage.getItem(KEY); } catch (_) {}
  const fresh = seen === null ? all.slice(0, 3) : all.filter(n => n.id > Number(seen));
  const streakPopup = () => { if (st && st.can_claim && !sessionStorage.getItem('astra_rt_shown')) { try { sessionStorage.setItem('astra_rt_shown', '1'); } catch (_) {} openPanel('streak'); } };
  setTimeout(() => showNews(fresh, streakPopup), 1500);
}
function teardown(){ booted = false; st = null; ms = []; fab(false); close(); }

window.AstraRetention = {
  event: async n => { try { await rpc('mission_event', {p_event: n}); if (booted) refresh(); } catch (_) {} },
  open: openPanel, news: async () => showNews(await loadNews()), refresh
};

function start(){
  const c = db(); if (!c || !c.auth) return;
  c.auth.getUser().then(({data}) => { if (data && data.user) boot(); }).catch(() => {});
  c.auth.onAuthStateChange((ev, s) => { if (s && s.user) boot(); else if (ev === 'SIGNED_OUT') teardown(); });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
