/* ASTRA · panel admina: edycja + podgląd nowości i misji (zakładka "Treści")
   Ładuj w admin.html PO admin.js:  <script src="admin-content.js" defer></script>
   Wymaga SQL 016_admin_content.sql oraz nowej wersji retention.js (leży w tym samym folderze). */
(() => {
'use strict';
if (window.__astraAC) return; window.__astraAC = true;
const BASE = ((document.currentScript && document.currentScript.src) || '').replace(/[^\/]*$/, '');
const q = s => document.querySelector(s);
const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const say = (m, bad) => { try { toast(m, bad ? 1 : 0); } catch (_) { alert(m); } };
const C = () => { try { return sb; } catch (_) { return window.sb; } };
async function call(n, a){ const { data, error } = await C().rpc(n, a || {}); if (error) throw error; return data; }
const dbErr = e => {
  const m = (e && (e.message || e.error_description)) || 'Coś poszło nie tak.';
  return /could not find the function/i.test(m) ? 'Brak funkcji w bazie. Uruchom w Supabase plik 016_admin_content.sql.' : m;
};
const num = v => { const s = String(v ?? '').replace(/\s/g, ''); return /^-?\d+$/.test(s) ? parseInt(s, 10) : NaN; };

const EVENTS = [['play', 'Zagrane gry'], ['win', 'Wygrane gry'], ['battle_win', 'Wygrane w Bitwach']];
const KINDS = {daily: 'Dzienna', weekly: 'Tygodniowa'};
let sub = 'news', editNews = null, editMis = null;

const style = document.createElement('style');
style.textContent = `
.ac-sub{display:flex;gap:8px;margin-bottom:14px}.ac-sub button{flex:1}
.ac-grid{display:grid;gap:10px;grid-template-columns:1fr 1fr}.ac-grid .full{grid-column:1/-1}
.ac-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.ac-list{margin-top:14px}
.ac-item{display:flex;gap:10px;justify-content:space-between;align-items:flex-start;padding:12px 0;border-top:1px solid #ffffff14}
.ac-item:first-child{border-top:0}.ac-item small{display:block;margin-top:2px}
.ac-item .ac-btns{display:flex;gap:6px;flex:none}
.ac-off{opacity:.5}
.ac-chk{display:flex;align-items:center;gap:8px}.ac-chk input{width:auto}`;
document.head.appendChild(style);

function rt(){
  return new Promise(res => {
    if (window.AstraRetention) return res(window.AstraRetention.preview ? window.AstraRetention : null);
    window.ASTRA_RT_PREVIEW_ONLY = true;           // tylko podgląd, bez okien dla gracza
    const s = document.createElement('script'); s.src = BASE + 'retention.js';
    s.onload = () => res(window.AstraRetention && window.AstraRetention.preview ? window.AstraRetention : null);
    s.onerror = () => res(null);
    document.head.appendChild(s);
  });
}
const noPreview = () => say('Podgląd wymaga nowej wersji retention.js (wgraj ją i odśwież stronę).', 1);

async function render(){
  const v = q('#view'); if (!v) return;
  v.innerHTML = '<div class="ac-sub"><button class="btn sm ' + (sub === 'news' ? '' : 'ghost') + '" data-sub="news">📰 Nowości</button><button class="btn sm ' + (sub === 'missions' ? '' : 'ghost') + '" data-sub="missions">🎯 Misje</button></div><div id="acBody"><p class="mut">Ładowanie…</p></div>';
  v.querySelectorAll('[data-sub]').forEach(b => b.onclick = () => { sub = b.dataset.sub; editNews = editMis = null; render(); });
  try { if (sub === 'news') await drawNews(); else await drawMissions(); }
  catch (x) { const b = q('#acBody'); if (b) b.innerHTML = '<p class="lose">' + E(dbErr(x)) + '</p>'; }
}
const top = () => { try { window.scrollTo({top: 0, behavior: 'smooth'}); } catch (_) {} };

/* ---------------- NOWOŚCI ---------------- */
async function drawNews(){
  const { data, error } = await C().from('news').select('*').order('id', {ascending: false}).limit(50);
  if (error) throw error;
  const body = q('#acBody'); if (!body) return;
  const ed = editNews;
  body.innerHTML =
    '<section class="card admin-panel-card narrow"><div class="panel-heading"><div><span class="admin-kicker">' + (ed ? 'EDYCJA #' + ed.id : 'NOWY WPIS') + '</span><h3>' + (ed ? 'Edytuj nowość' : 'Dodaj nowość') + '</h3></div><span class="panel-icon">✨</span></div>' +
    '<label>Emoji<input id="cnEmoji" maxlength="4" value="' + E(ed ? ed.emoji : '✨') + '"></label>' +
    '<label>Tytuł<input id="cnTitle" maxlength="80" value="' + E(ed ? ed.title : '') + '" placeholder="np. Nowa gra: Plinko"></label>' +
    '<label>Opis<textarea id="cnBody" maxlength="400" placeholder="Co się zmieniło?">' + E(ed ? ed.body : '') + '</textarea></label>' +
    '<div class="ac-actions"><button class="btn ghost" id="cnPrev">👁 Podgląd</button><button class="btn" id="cnSave">' + (ed ? 'Zapisz zmiany' : 'Opublikuj') + '</button>' + (ed ? '<button class="btn ghost" id="cnCancel">Anuluj edycję</button>' : '') + '</div></section>' +
    '<div class="card ac-list" style="padding:6px 16px">' + (data.length ? data.map(n =>
      '<div class="ac-item"><div><b>' + E(n.emoji) + ' ' + E(n.title) + '</b><small class="mut">' + E(n.body) + '</small></div><div class="ac-btns"><button class="btn sm ghost" data-edit="' + n.id + '">Edytuj</button><button class="btn sm danger" data-del="' + n.id + '">Usuń</button></div></div>').join('') : '<p class="mut">Brak wpisów.</p>') + '</div>';

  const draft = () => ({id: -1, emoji: q('#cnEmoji').value.trim() || '✨', title: q('#cnTitle').value.trim(), body: q('#cnBody').value.trim()});
  q('#cnPrev').onclick = async () => {
    const r = await rt(); if (!r) return noPreview();
    const d = draft(); if (!d.title) d.title = 'Tytuł nowości';
    r.preview.news([d].concat(data.filter(n => !ed || n.id !== ed.id).slice(0, 2)));
  };
  q('#cnSave').onclick = async e => {
    const b = e.currentTarget, d = draft();
    if (d.title.length < 2) return say('Podaj tytuł.', 1);
    b.disabled = true;
    try {
      if (ed) await call('admin_news_update', {p_id: ed.id, p_emoji: d.emoji, p_title: d.title, p_body: d.body});
      else await call('admin_news_add', {p_emoji: d.emoji, p_title: d.title, p_body: d.body});
      say(ed ? 'Zapisano zmiany.' : 'Nowość opublikowana.'); editNews = null; render();
    } catch (x) { b.disabled = false; say(dbErr(x), 1); }
  };
  if (ed) q('#cnCancel').onclick = () => { editNews = null; render(); };
  body.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { editNews = data.find(n => String(n.id) === b.dataset.edit) || null; render(); top(); });
  body.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    if (!confirm('Usunąć ten wpis?')) return;
    b.disabled = true;
    try { await call('admin_news_delete', {p_id: +b.dataset.del}); say('Usunięto.'); if (editNews && String(editNews.id) === b.dataset.del) editNews = null; render(); }
    catch (x) { b.disabled = false; say(dbErr(x), 1); }
  });
}

/* ---------------- MISJE ---------------- */
async function drawMissions(){
  const { data, error } = await C().from('missions').select('*').order('kind').order('sort');
  if (error) throw error;
  const body = q('#acBody'); if (!body) return;
  const m = editMis;
  let form = '';
  if (m){
    const evs = EVENTS.slice(); if (m.event && !evs.some(x => x[0] === m.event)) evs.push([m.event, m.event]);
    form = '<section class="card admin-panel-card narrow"><div class="panel-heading"><div><span class="admin-kicker">' + (m.id ? 'EDYCJA MISJI' : 'NOWA MISJA') + '</span><h3>' + (m.id ? 'Edytuj misję' : 'Dodaj misję') + '</h3></div><span class="panel-icon">🎯</span></div>' +
      '<div class="ac-grid"><label class="full">Nazwa<input id="cmTitle" maxlength="80" value="' + E(m.title || '') + '" placeholder="np. Zagraj 5 gier"></label>' +
      '<label>Rodzaj<select id="cmKind">' + Object.entries(KINDS).map(([k, l]) => '<option value="' + k + '"' + ((m.kind || 'daily') === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
      '<label>Co się liczy<select id="cmEvent">' + evs.map(x => '<option value="' + E(x[0]) + '"' + ((m.event || 'play') === x[0] ? ' selected' : '') + '>' + E(x[1]) + '</option>').join('') + '</select></label>' +
      '<label>Cel (ile razy)<input id="cmTarget" inputmode="numeric" value="' + E(m.target ?? 5) + '"></label>' +
      '<label>Nagroda (PLN*)<input id="cmReward" inputmode="numeric" value="' + E(m.reward ?? 100) + '"></label>' +
      '<label>Kolejność<input id="cmSort" inputmode="numeric" value="' + E(m.sort ?? 0) + '"></label>' +
      '<label class="ac-chk"><input type="checkbox" id="cmActive"' + (m.active === false ? '' : ' checked') + '> Aktywna</label></div>' +
      '<div class="ac-actions"><button class="btn ghost" id="cmPrev">👁 Podgląd</button><button class="btn" id="cmSave">Zapisz</button>' + (m.id ? '<button class="btn danger" id="cmDel">Usuń</button>' : '') + '<button class="btn ghost" id="cmCancel">Anuluj</button></div></section>';
  }
  body.innerHTML = form +
    (m ? '' : '<div class="ac-actions" style="margin:0 0 12px"><button class="btn" id="cmNew">＋ Nowa misja</button><button class="btn ghost" id="cmPrevAll">👁 Podgląd wszystkich</button></div>') +
    '<div class="card ac-list" style="padding:6px 16px">' + (data.length ? data.map(x =>
      '<div class="ac-item ' + (x.active ? '' : 'ac-off') + '"><div><b>' + E(x.title) + '</b><small class="mut">' + (KINDS[x.kind] || x.kind) + ' · cel ' + x.target + ' · +' + Number(x.reward).toLocaleString('pl-PL') + ' PLN* · ' + E(x.event) + (x.active ? '' : ' · wyłączona') + '</small></div><div class="ac-btns"><button class="btn sm ghost" data-edit="' + E(x.id) + '">Edytuj</button></div></div>').join('') : '<p class="mut">Brak misji.</p>') + '</div>';

  body.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { editMis = Object.assign({}, data.find(x => x.id === b.dataset.edit)); render(); top(); });
  const nw = q('#cmNew'); if (nw) nw.onclick = () => { editMis = {}; render(); top(); };
  const pa = q('#cmPrevAll'); if (pa) pa.onclick = async () => { const r = await rt(); if (!r) return noPreview(); r.preview.missions(data.filter(x => x.active)); };
  if (!m) return;

  const read = () => ({id: m.id || null, kind: q('#cmKind').value, title: q('#cmTitle').value.trim(), event: q('#cmEvent').value,
    target: num(q('#cmTarget').value), reward: num(q('#cmReward').value), sort: num(q('#cmSort').value) || 0, active: q('#cmActive').checked});
  const bad = f => !f.title || f.title.length < 2 ? 'Podaj nazwę misji.' : !(f.target >= 1) ? 'Cel musi być liczbą od 1.' : !(f.reward >= 0) ? 'Nagroda musi być liczbą 0 lub większą.' : '';
  q('#cmPrev').onclick = async () => {
    const r = await rt(); if (!r) return noPreview();
    const f = read(); if (!f.title) f.title = 'Nazwa misji'; if (!(f.target >= 1)) f.target = 1;
    const list = data.map(x => x.id === f.id ? f : x); if (!f.id) list.push(f);
    r.preview.missions(list.filter(x => x.active !== false));
  };
  q('#cmSave').onclick = async e => {
    const f = read(), err = bad(f); if (err) return say(err, 1);
    const b = e.currentTarget; b.disabled = true;
    try {
      await call('admin_mission_save', {p_id: f.id, p_kind: f.kind, p_title: f.title, p_event: f.event, p_target: f.target, p_reward: f.reward, p_sort: f.sort, p_active: f.active});
      say('Misja zapisana.'); editMis = null; render();
    } catch (x) { b.disabled = false; say(dbErr(x), 1); }
  };
  q('#cmCancel').onclick = () => { editMis = null; render(); };
  const del = q('#cmDel');
  if (del) del.onclick = async () => {
    if (!confirm('Usunąć misję „' + m.title + '"? Postęp graczy w niej też zniknie.')) return;
    del.disabled = true;
    try { await call('admin_mission_delete', {p_id: m.id}); say('Misja usunięta.'); editMis = null; render(); }
    catch (x) { del.disabled = false; say(dbErr(x), 1); }
  };
}

/* ---------------- zakładki w menu panelu ---------------- */
function activate(tb, btn, which){
  sub = which; editNews = editMis = null;
  tb.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === btn));
  const v = q('#view'); if (v){ v.classList.remove('admin-view-enter'); void v.offsetWidth; v.classList.add('admin-view-enter'); }
  render();
}
function hook(){
  const tb = q('#tb'); if (!tb) return;
  if (!tb.dataset.acHooked){
    tb.dataset.acHooked = '1';
    // istniejąca zakładka "Nowości" przechodzi na nowy widok z edycją i podglądem
    tb.addEventListener('click', e => {
      const b = e.target.closest('button[data-t="news"]');
      if (b){ e.stopPropagation(); e.preventDefault(); activate(tb, b, 'news'); }
    }, true);
  }
  if (!tb.querySelector('[data-ac]')){
    const b = document.createElement('button'); b.dataset.ac = '1';
    b.innerHTML = '<span class="admin-tab-icon">🎯</span><span>Misje</span>';
    b.onclick = () => activate(tb, b, 'missions');
    tb.appendChild(b);
  }
}
setInterval(hook, 700); hook();
})();
