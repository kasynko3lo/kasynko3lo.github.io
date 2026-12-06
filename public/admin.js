// ASTRA — Panel admina (kompletny). UWAGA: ten plik tylko wyświetla dane.
// O dostępie decyduje baza (RLS + funkcje admin_* / admin_plus_*), więc zwykły użytkownik,
// nawet z DevTools, nie pobierze cudzych danych ani niczego nie zmieni.
// Wymaga globalnych helperów strony: $, sb, rpc, esc, toast, fdate, errMsg, need, AstraAuth.
(() => {
let me = null, tab = 'center';
let roomTimer = null, centerTimer = null, centerAuto = false;
const app = $('#app');
const STL = { new: 'NOWE', in_progress: 'W TRAKCIE', resolved: 'ROZWIĄZANE', rejected: 'ODRZUCONE' };

// ---------- helpery ----------
const fmtN = n => Number(n || 0).toLocaleString('pl-PL');
const sgn = n => (Number(n) > 0 ? '+' : '') + fmtN(n);
const WREASON = { signup_bonus: 'Bonus startowy', stake: 'Stawka', win: 'Wygrana', refund: 'Zwrot', bonus: 'Kasyno / bonus', admin_adjustment: 'Korekta admina' };
const MIGR = 'Brak nowych funkcji w bazie. Uruchom w Supabase pliki migracji (012_admin_users.sql, admin_plus.sql, admin_notes.sql).';
const dbErr = x => (x && (x.code === 'PGRST202' || /could not find the function/i.test(x.message || ''))) ? MIGR : errMsg(x);
const parseInt0 = v => { const s = String(v ?? '').replace(/\s/g, '').replace(',', '.'); if (!/^[+-]?\d+$/.test(s)) return NaN; return parseInt(s, 10); };
const csvCell = v => { let s = String(v ?? ''); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
function dlCsv(name, head, rows) {
  const lines = [head.join(',')].concat(rows.map(r => r.map(csvCell).join(',')));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

// ---------- style dodatkowe (wstrzykiwane) ----------
const CSS = `
.ap-grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));margin-bottom:16px}
.ap-grid.two{grid-template-columns:repeat(auto-fit,minmax(340px,1fr))}
.ap-kpi{display:flex;flex-direction:column;gap:4px;padding:16px;border-radius:14px;text-align:left;cursor:default;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:inherit;font:inherit}
.ap-kpi[data-jump]{cursor:pointer;transition:transform .15s,border-color .15s}
.ap-kpi[data-jump]:hover{transform:translateY(-2px);border-color:var(--accent,#7c5cff)}
.ap-kpi span{opacity:.7;font-size:.8rem;letter-spacing:.04em;text-transform:uppercase}
.ap-kpi strong{font-size:1.7rem;line-height:1.1}.ap-kpi small{opacity:.6}
.ap-kpi.warn{border-color:#e0a030}.ap-kpi.danger{border-color:#e05050}.ap-kpi.good{border-color:#3fb97a}
.ap-alerts{display:flex;flex-direction:column;gap:8px;margin-bottom:16px}
.ap-alert{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 14px;border-radius:10px;background:rgba(224,160,48,.12);border:1px solid rgba(224,160,48,.5)}
.ap-alert.danger{background:rgba(224,80,80,.12);border-color:rgba(224,80,80,.5)}
.ap-alert.ok{background:rgba(63,185,122,.1);border-color:rgba(63,185,122,.4)}
.ap-sec{padding:16px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);margin-bottom:14px}
.ap-sec h3{margin:0 0 4px}.ap-sec .mut{margin:0 0 12px}
.ap-bars{display:flex;align-items:flex-end;gap:6px;height:170px;overflow-x:auto;padding-top:6px}
.ap-col{flex:1;min-width:26px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:3px}
.ap-col b{font-size:.75rem}.ap-col small{font-size:.65rem;opacity:.6}
.ap-col i{display:block;width:100%;border-radius:5px 5px 0 0;background:var(--accent,#7c5cff);min-height:2px}
.ap-hbar{display:grid;grid-template-columns:120px 1fr 80px;align-items:center;gap:10px;margin:6px 0;font-size:.9rem}
.ap-hbar div{height:10px;border-radius:6px;background:rgba(255,255,255,.08);overflow:hidden}
.ap-hbar i{display:block;height:100%;background:var(--accent,#7c5cff)}.ap-hbar b{text-align:right}
.ap-rank{margin:0;padding:0;list-style:none}
.ap-rank li{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.06)}
.ap-rank li:last-child{border:0}.ap-rank .n{opacity:.5;width:22px}
.ap-toolbar{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;margin-bottom:14px}
.ap-toolbar label{display:flex;flex-direction:column;gap:4px;font-size:.8rem}
.ap-st{padding:2px 8px;border-radius:8px;font-size:.7rem;font-weight:700;background:rgba(255,255,255,.1)}
.ap-st.waiting{background:rgba(224,160,48,.25)}.ap-st.active{background:rgba(63,185,122,.25)}
.ap-st.cancelled{background:rgba(224,80,80,.25)}.ap-st.stuck{background:#e05050;color:#fff}
.ap-left{text-decoration:line-through;opacity:.5}
.ap-banner{padding:12px 16px;border-radius:10px;border:1px solid;margin:10px 0}
.ap-banner.info{background:rgba(70,140,255,.12);border-color:rgba(70,140,255,.5)}
.ap-banner.warn{background:rgba(224,160,48,.12);border-color:rgba(224,160,48,.5)}
.ap-banner.danger{background:rgba(224,80,80,.12);border-color:rgba(224,80,80,.5)}
.ap-form{display:flex;flex-direction:column;gap:12px;max-width:640px}
.ap-form label{display:flex;flex-direction:column;gap:4px}.ap-form textarea{min-height:90px}
.ap-check{flex-direction:row!important;align-items:center;gap:8px!important}
.ap-bulk{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 14px;margin-bottom:12px;border-radius:12px;background:rgba(124,92,255,.14);border:1px solid rgba(124,92,255,.5)}
.ap-cmd input{width:100%;font-size:1.05rem;padding:10px;margin-bottom:10px}
.ap-cmd-list{display:flex;flex-direction:column;gap:4px;max-height:50vh;overflow:auto}
.ap-cmd-item{display:flex;justify-content:space-between;gap:10px;padding:9px 12px;border-radius:9px;background:rgba(255,255,255,.04);cursor:pointer;border:1px solid transparent;text-align:left;color:inherit;font:inherit}
.ap-cmd-item:hover,.ap-cmd-item.on{border-color:var(--accent,#7c5cff);background:rgba(124,92,255,.14)}
.ap-note{padding:8px 10px;margin:6px 0;border-radius:9px;background:rgba(255,255,255,.05);display:flex;justify-content:space-between;gap:8px}
.ap-note small{opacity:.6;display:block}
.ap-code{font-family:monospace;font-size:.75rem;opacity:.8;word-break:break-all}
`;
function injectCss() {
  if (document.getElementById('apCss')) return;
  const s = document.createElement('style'); s.id = 'apCss'; s.textContent = CSS; document.head.appendChild(s);
}

// ---------- modale ----------
function openModal(html) {
  closeModal();
  const bg = document.createElement('div');
  bg.className = 'adm-modal-bg'; bg.id = 'admModal';
  bg.innerHTML = '<div class="adm-modal" role="dialog" aria-modal="true">' + html + '</div>';
  bg.addEventListener('mousedown', e => { if (e.target === bg) closeModal(); });
  document.body.appendChild(bg);
  document.body.classList.add('adm-modal-open');
  return bg.firstElementChild;
}
function closeModal() {
  const m = document.getElementById('admModal'); if (m) m.remove();
  document.body.classList.remove('adm-modal-open');
}
// Proste okno z polami tekstowymi (zamiast prompt()). Zwraca obiekt wartości albo null.
function ask(title, desc, fields, okLabel) {
  return new Promise(res => {
    const box = openModal('<div class="adm-m-head"><h3>' + title + '</h3><button class="adm-x" id="aqX" aria-label="Zamknij">✕</button></div>' +
      (desc ? '<p class="mut">' + desc + '</p>' : '') + '<div id="aqErr" class="adm-err" hidden></div>' +
      fields.map(f => '<label>' + f.label + '<input id="aq_' + f.id + '" value="' + esc(f.value || '') + '" placeholder="' + esc(f.ph || '') + '" maxlength="300"></label>').join('') +
      '<div class="adm-btns"><button class="btn" id="aqOk">' + okLabel + '</button><button class="btn ghost" id="aqNo">Anuluj</button></div>');
    const done = v => { closeModal(); res(v); };
    $('#aqX').onclick = $('#aqNo').onclick = () => done(null);
    $('#aqOk').onclick = () => {
      const o = {}; fields.forEach(f => o[f.id] = $('#aq_' + f.id).value.trim());
      for (const f of fields) if (f.check) { const m = f.check(o[f.id]); if (m) { const e = $('#aqErr'); e.textContent = m; e.hidden = false; return; } }
      done(o);
    };
    const first = box.querySelector('input'); if (first) first.focus();
  });
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

// ---------- BOOT ----------
const TABDEF = [
  ['center', '▦', 'Centrum'], ['stats', '◈', 'Przegląd'], ['visits', '⌁', 'Ruch strony'], ['users', '♙', 'Użytkownicy'],
  ['games', '⚔', 'Gry'], ['rooms', '▣', 'Pokoje'], ['economy', '💰', 'Ekonomia'], ['suspects', '🕵', 'Podejrzane'],
  ['reports', '✉', 'Zgłoszenia'], ['news', '✨', 'Nowości'], ['announcement', '📣', 'Ogłoszenie'], ['maintenance', '⚙', 'Przerwa'], ['logs', '📜', 'Dziennik']
];
const views = () => Object.assign({ center, stats, visits, users, games, rooms, economy, suspects, reports, news, announcement, maintenance, logs }, (window.AstraPro && window.AstraPro.tabs) || {});

async function boot() {
  if (!need()) return;
  injectCss();
  if (window.AstraPro && !TABDEF.some(t => t[0] === 'tools')) TABDEF.push(...window.AstraPro.nav);
  const { data } = await sb.auth.getSession();
  me = data.session && data.session.user;
  sb.auth.onAuthStateChange((ev, s) => { if (ev === 'SIGNED_IN' && !me) location.reload(); if (ev === 'SIGNED_OUT') { me = null; AstraAuth.unwatch(); app.innerHTML = ''; AstraAuth.show('login'); } });
  if (!me) { app.innerHTML = ''; AstraAuth.show('login'); return; }
  const { data: p } = await sb.from('profiles').select('role,banned,username').eq('id', me.id).single();
  if (p && p.banned) { AstraAuth.ban(); return; }
  AstraAuth.watch(me.id);
  if (!p || p.role !== 'admin' || p.banned) { app.innerHTML = '<div class="card narrow center"><h2>Brak dostępu</h2><p class="mut">To konto nie ma uprawnień administratora.</p></div>'; return; }
  app.innerHTML = '<section class="admin-hero"><div class="admin-hero-copy"><span class="admin-kicker">ASTRA CONTROL CENTER</span><h1>Panel administratora</h1><p>Centrum zarządzania społecznością, grami i bezpieczeństwem. Zalogowany: <b>' + esc(p.username) + '</b></p></div><div class="admin-hero-actions"><span class="admin-live"><i></i> SYSTEM ONLINE</span><button class="btn ghost sm" id="adminCmd">⌘ Szukaj (Ctrl+K)</button><button class="btn ghost sm" id="adminRefresh">↻ Odśwież widok</button></div></section><nav class="tabs admin-tabs" id="tb" aria-label="Nawigacja administratora"></nav><div id="view" class="admin-view"></div>';
  $('#tb').innerHTML = TABDEF.map(t => '<button data-t="' + t[0] + '"><span class="admin-tab-icon">' + t[1] + '</span><span>' + t[2] + '</span></button>').join('');
  $('#tb').querySelectorAll('button').forEach(b => b.onclick = () => go(b.dataset.t));
  $('#adminRefresh').onclick = () => go(tab);
  $('#adminCmd').onclick = palette;
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palette(); }
    if (e.altKey && /^[1-9]$/.test(e.key)) { const t = TABDEF[Number(e.key) - 1]; if (t) { e.preventDefault(); go(t[0]); } }
  });
  if (window.AstraPro) window.AstraPro.init({ go: t => go(t), tab: () => tab, me });
  const h = location.hash.slice(1);
  if (h && views()[h]) tab = h;
  go(tab);
}
function go(t) {
  tab = t;
  clearInterval(roomTimer); clearInterval(centerTimer);
  if (window.AstraPro) window.AstraPro.stop();
  try { history.replaceState(null, '', '#' + t); } catch (_) {}
  $('#tb').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t == t));
  const view = $('#view');
  view.classList.remove('admin-view-enter'); void view.offsetWidth; view.classList.add('admin-view-enter');
  const refresh = $('#adminRefresh');
  if (refresh) { refresh.disabled = true; refresh.textContent = '↻ Odświeżanie…'; }
  Promise.resolve(views()[t]())
    .catch(x => toast(dbErr(x), 1))
    .finally(() => { if (refresh) { refresh.disabled = false; refresh.textContent = '↻ Odśwież widok'; } });
}
// wyszukiwarka globalna: zakładki + gracze
function palette() {
  const box = openModal('<div class="ap-cmd"><input id="cmdQ" placeholder="Szukaj zakładki lub gracza (nick / e-mail / ID)…" autocomplete="off"><div class="ap-cmd-list" id="cmdList"></div></div>');
  const list = $('#cmdList'); let items = [], idx = 0;
  const draw = () => {
    list.innerHTML = items.map((it, i) => '<button class="ap-cmd-item ' + (i === idx ? 'on' : '') + '" data-i="' + i + '"><span>' + it.label + '</span><small class="mut">' + it.hint + '</small></button>').join('') || '<p class="mut">Brak wyników.</p>';
    list.querySelectorAll('[data-i]').forEach(b => b.onclick = () => run(items[+b.dataset.i]));
  };
  const run = it => { if (!it) return; closeModal(); it.run(); };
  const tabsFor = q => TABDEF.filter(t => !q || t[2].toLowerCase().includes(q.toLowerCase())).map(t => ({ label: t[1] + ' ' + t[2], hint: 'Zakładka', run: () => go(t[0]) }));
  const search = debounce(async q => {
    items = tabsFor(q); idx = 0; draw();
    if (q.length < 2) return;
    try {
      const rows = await rpc('admin_find_users', { p_query: q, p_limit: 8 }) || [];
      items = items.concat(rows.map(u => ({ label: '♙ ' + esc(u.username), hint: esc(u.email || u.id.slice(0, 8)), run: () => { go('users'); const i = $('#q'); if (i) { i.value = u.username; i.dispatchEvent(new Event('input')); } } })));
      draw();
    } catch (_) {}
  }, 250);
  $('#cmdQ').oninput = e => search(e.target.value.trim());
  $('#cmdQ').onkeydown = e => {
    if (e.key === 'ArrowDown') { idx = Math.min(items.length - 1, idx + 1); draw(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { idx = Math.max(0, idx - 1); draw(); e.preventDefault(); }
    else if (e.key === 'Enter') run(items[idx]);
  };
  items = tabsFor(''); draw(); $('#cmdQ').focus();
}
function wireJumps(root) {
  root.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => go(b.dataset.jump));
  root.querySelectorAll('[data-find]').forEach(b => b.onclick = () => {
    go('users'); const q = $('#q');
    if (q) { q.value = b.dataset.find; q.dispatchEvent(new Event('input')); }
  });
}
const kpi = (icon, label, value, sub, jump, tone) =>
  '<' + (jump ? 'button' : 'div') + ' class="ap-kpi ' + (tone || '') + '"' + (jump ? ' data-jump="' + jump + '"' : '') + '><span>' + icon + ' ' + esc(label) + '</span><strong>' + value + '</strong><small>' + sub + '</small></' + (jump ? 'button' : 'div') + '>';
const bars = (rows, getV, getL) => {
  const max = Math.max(1, ...rows.map(r => Number(getV(r)) || 0));
  return '<div class="ap-bars">' + rows.map(r => { const v = Number(getV(r)) || 0;
    return '<div class="ap-col" title="' + esc(getL(r)) + ': ' + v + '"><b>' + v + '</b><i style="height:' + Math.max(v ? 3 : 1, v / max * 100) + '%"></i><small>' + esc(getL(r)) + '</small></div>'; }).join('') + '</div>';
};
const hbars = (rows, getL, getV) => {
  const max = Math.max(1, ...rows.map(r => Math.abs(Number(getV(r)) || 0)));
  return rows.map(r => '<div class="ap-hbar"><span>' + esc(getL(r)) + '</span><div><i style="width:' + Math.max(2, Math.abs(Number(getV(r))) / max * 100) + '%"></i></div><b>' + fmtN(getV(r)) + '</b></div>').join('');
};
const rank = (rows, unit, withFind) => rows.length
  ? '<ul class="ap-rank">' + rows.map((r, i) => '<li><span class="n">' + (i + 1) + '.</span><b style="flex:1">' + esc(r.u) + '</b><span>' + unit(r) + '</span>' + (withFind ? '<button class="btn sm ghost" data-find="' + esc(r.u) + '">Znajdź</button>' : '') + '</li>').join('') + '</ul>'
  : '<p class="mut">Brak danych.</p>';

// ---------- CENTRUM ----------
async function center() {
  const o = await rpc('admin_plus_overview');
  const c = o.casino_24h || {};
  const alerts = [];
  if (o.rooms_stuck > 0) alerts.push('<div class="ap-alert danger"><span>⚠ Zawieszone pokoje: <b>' + o.rooms_stuck + '</b></span><button class="btn sm" data-jump="rooms">Zobacz pokoje</button></div>');
  if (o.reports_new > 0) alerts.push('<div class="ap-alert"><span>✉ Nowe zgłoszenia bez odpowiedzi: <b>' + o.reports_new + '</b></span><button class="btn sm" data-jump="reports">Obsłuż</button></div>');
  if (!alerts.length) alerts.push('<div class="ap-alert ok">✔ Wszystko w porządku — brak zawieszonych pokoi i nowych zgłoszeń.</div>');
  $('#view').innerHTML =
    '<div class="ap-toolbar"><label class="ap-check"><input type="checkbox" id="cAuto"' + (centerAuto ? ' checked' : '') + '> Auto-odświeżanie (30 s)</label></div>' +
    '<div class="ap-alerts">' + alerts.join('') + '</div><div class="ap-grid">' +
      kpi('♙', 'Użytkownicy', fmtN(o.users), '+' + fmtN(o.new_24h) + ' / 24 h · +' + fmtN(o.new_7d) + ' / 7 dni', 'users') +
      kpi('💰', 'Suma sald', fmtN(o.balance_sum), 'Średnio ' + fmtN(o.balance_avg) + ' na konto', 'economy') +
      kpi('⚔', 'Gry zakończone', fmtN(o.games_total), fmtN(o.games_24h) + ' w ostatnich 24 h', 'games') +
      kpi('▣', 'Pokoje', fmtN(o.rooms_active) + ' / ' + fmtN(o.rooms_waiting), 'W grze / oczekujące', 'rooms', o.rooms_stuck > 0 ? 'danger' : '') +
      kpi('🎰', 'Kasyno 24 h', fmtN(c.rounds), 'Wynik graczy: ' + sgn(c.profit), 'economy', Number(c.profit) > 0 ? 'warn' : 'good') +
      kpi('✉', 'Otwarte zgłoszenia', fmtN(o.reports_open), fmtN(o.reports_new) + ' nowych', 'reports', o.reports_new > 0 ? 'warn' : '') +
      kpi('✦', 'VIP', fmtN(o.vip), fmtN(o.admins) + ' adminów', 'users') +
      kpi('⛔', 'Zablokowani', fmtN(o.banned), 'Konta z blokadą', 'users') +
    '</div><div class="ap-grid two">' +
      '<section class="ap-sec"><h3>Rejestracje</h3><p class="mut">Ostatnie 14 dni</p>' + bars(o.signups || [], r => r.n, r => r.d.slice(5)) + '</section>' +
      '<section class="ap-sec"><h3>Gry dziennie</h3><p class="mut">Utworzone pokoje (bez anulowanych)</p>' + bars(o.daily || [], r => r.games, r => r.d.slice(5)) + '</section>' +
      '<section class="ap-sec"><h3>Aktywni gracze dziennie</h3><p class="mut">Unikalni gracze w grach</p>' + bars(o.daily || [], r => r.players, r => r.d.slice(5)) + '</section>' +
    '</div>';
  wireJumps($('#view'));
  // Odświeżaj tylko, gdy Centrum jest faktycznie na ekranie (admin-content.js może podmienić widok bez wywołania go()).
  const startAuto = () => {
    clearInterval(centerTimer);
    if (!centerAuto) return;
    centerTimer = setInterval(() => {
      if (tab !== 'center' || !document.getElementById('cAuto')) return clearInterval(centerTimer);
      center().catch(() => {});
    }, 30000);
  };
  $('#cAuto').onchange = e => { centerAuto = e.target.checked; startAuto(); };
  startAuto();
}

// ---------- PRZEGLĄD ----------
async function stats() {
  const s = await rpc('admin_stats');
  const metrics = [
    ['♙', 'Użytkownicy', s.users, 'Konta w systemie', 'users'],
    ['⚔', 'Rozegrane gry', s.games, 'Łączna liczba pojedynków', 'games'],
    ['◉', 'Aktywni 24 h', s.active_users_24h, 'Aktywność społeczności', 'users'],
    ['✉', 'Otwarte zgłoszenia', s.open_reports, 'Wymagają uwagi', 'reports']
  ];
  const types = Object.entries(s.by_type || {}).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...types.map(x => Number(x[1]) || 0));
  $('#view').innerHTML = '<div class="admin-metrics">' + metrics.map((m, i) =>
    '<button class="metric-card metric-' + i + '" data-jump="' + m[4] + '"><span class="metric-icon">' + m[0] + '</span><span class="metric-label">' + m[1] + '</span><strong>' + Number(m[2] || 0).toLocaleString('pl-PL') + '</strong><small>' + m[3] + '</small><span class="metric-arrow">Otwórz →</span></button>'
  ).join('') + '</div><div class="admin-dashboard-grid"><section class="card admin-panel-card"><div class="panel-heading"><div><span class="admin-kicker">ANALITYKA</span><h3>Gry według typu</h3></div><span class="panel-icon">▥</span></div>' +
  (types.length ? '<div class="type-bars">' + types.map(([k, n]) => '<div class="type-bar-row"><div><span>' + esc(k) + '</span><b>' + Number(n).toLocaleString('pl-PL') + '</b></div><div class="type-track"><i style="width:' + Math.max(3, Number(n) / max * 100) + '%"></i></div></div>').join('') + '</div>' : '<p class="mut">Brak danych do wyświetlenia.</p>') +
  '</section><section class="card admin-panel-card admin-shortcuts"><div class="panel-heading"><div><span class="admin-kicker">SZYBKIE AKCJE</span><h3>Centrum operacyjne</h3></div><span class="panel-icon">✦</span></div><button data-jump="reports">✉ <span><b>Obsłuż zgłoszenia</b><small>Odpowiedz graczom i zmień statusy</small></span><i>→</i></button><button data-jump="users">♙ <span><b>Zarządzaj użytkownikami</b><small>Saldo, VIP, blokady, nicki i role</small></span><i>→</i></button><button data-jump="rooms">▣ <span><b>Pokoje</b><small>Zawieszone pokoje i zwroty stawek</small></span><i>→</i></button><button data-jump="logs">📜 <span><b>Sprawdź dziennik</b><small>Historia działań administratorów</small></span><i>→</i></button></section></div>';
  wireJumps($('#view'));
}

// ---------- ANALITYKA RUCHU STRONY ----------
async function visits() {
  const view = $('#view');
  view.innerHTML = `
    <div class="visit-dashboard">
      <div class="visit-top">
        <div><span class="admin-kicker">ASTRA ANALYTICS</span><h2>Ruch strony</h2><p class="mut">Odwiedziny i aktywność na stronie ASTRA.</p></div>
        <span class="admin-live"><i></i> DANE Z BAZY</span>
      </div>
      <div class="visit-filters">
        <button data-period="1">24 godz.</button><button data-period="7" class="active">7 dni</button><button data-period="30">30 dni</button><button data-period="90">90 dni</button>
      </div>
      <div class="visit-metrics">
        <div class="card visit-metric"><span>Wizyty / sesje</span><strong id="visitTotal">—</strong><small>W wybranym okresie</small></div>
        <div class="card visit-metric"><span>Unikalni odwiedzający</span><strong id="visitorTotal">—</strong><small>Rozpoznane przeglądarki</small></div>
        <div class="card visit-metric"><span>Najaktywniejszy okres</span><strong id="visitPeak">—</strong><small>Najwięcej odwiedzających</small></div>
        <div class="card visit-metric"><span>Średnio na okres</span><strong id="visitAverage">—</strong><small>Unikalni odwiedzający</small></div>
      </div>
      <section class="card visit-chart-card">
        <div class="visit-chart-head"><div><span class="admin-kicker">STATYSTYKI</span><h3>Ruch w czasie</h3><p class="mut" id="visitSubtitle">Ostatnie 7 dni</p></div><span class="visit-chart-icon">⌁</span></div>
        <div class="visit-legend"><span><i class="legend-unique"></i> Odwiedzający</span><span><i class="legend-visits"></i> Wizyty / sesje</span></div>
        <div class="visit-chart" id="visitChart"><p class="mut">Ładowanie danych...</p></div>
      </section>
      <section class="card visit-details"><div class="panel-heading"><div><span class="admin-kicker">SZCZEGÓŁY</span><h3>Aktywność w poszczególnych okresach</h3></div><button class="btn sm ghost" id="visitCsv">⬇ CSV</button></div><div id="visitTable" class="tw"><p class="mut">Ładowanie...</p></div></section>
      <p class="mut visit-note">Wizyta jest liczona maksymalnie raz na 30 minut na tej samej przeglądarce. Unikalny odwiedzający jest rozpoznawany za pomocą losowego identyfikatora zapisanego lokalnie w przeglądarce.</p>
    </div>`;

  let period = 7, lastRows = [];
  const buttons = view.querySelectorAll('[data-period]');
  buttons.forEach(b => b.onclick = () => {
    if (b.disabled || period === Number(b.dataset.period)) return;
    period = Number(b.dataset.period); loadVisits();
  });
  $('#visitCsv').onclick = () => dlCsv('astra-ruch-' + period + 'd.csv', ['okres', 'odwiedzajacy', 'wizyty'], lastRows.map(r => [r.bucket, Number(r.visitors), Number(r.visits)]));

  async function loadVisits() {
    buttons.forEach(b => { b.disabled = true; b.classList.toggle('active', Number(b.dataset.period) === period); });
    $('#visitChart').innerHTML = '<p class="mut">Pobieranie statystyk...</p>';
    try {
      const [seriesRes, summaryRes] = await Promise.all([
        sb.rpc('admin_visit_stats', { p_days: period }),
        sb.rpc('admin_visit_summary', { p_days: period })
      ]);
      if (seriesRes.error) throw seriesRes.error;
      if (summaryRes.error) throw summaryRes.error;
      const rows = seriesRes.data || []; lastRows = rows;
      const summary = (summaryRes.data || [])[0] || { total_visits: 0, unique_visitors: 0 };
      const total = Number(summary.total_visits || 0);
      const unique = Number(summary.unique_visitors || 0);
      const peak = rows.reduce((a, b) => Number(b.visitors) > Number(a.visitors) ? b : a, { visitors: 0, bucket: null });
      $('#visitTotal').textContent = fmtN(total);
      $('#visitorTotal').textContent = fmtN(unique);
      $('#visitAverage').textContent = rows.length ? (unique / rows.length).toLocaleString('pl-PL', { maximumFractionDigits: 1 }) : '0';
      $('#visitPeak').textContent = peak.bucket ? new Date(peak.bucket).toLocaleString('pl-PL', { timeZone: 'Europe/Warsaw', ...(period === 1 ? { hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: '2-digit' }) }) : '—';
      $('#visitSubtitle').textContent = period === 1 ? 'Ostatnie 24 godziny' : 'Ostatnie ' + period + ' dni';
      const max = Math.max(1, ...rows.map(r => Math.max(Number(r.visits), Number(r.visitors))));
      $('#visitChart').innerHTML = rows.length ? '<div class="visit-bars">' + rows.map(r => {
        const v = Number(r.visitors), n = Number(r.visits);
        const label = new Date(r.bucket).toLocaleString('pl-PL', { timeZone: 'Europe/Warsaw', ...(period === 1 ? { hour: '2-digit' } : { day: '2-digit', month: '2-digit' }) });
        return `<div class="visit-bar-column" title="${label}: ${v} odwiedzających, ${n} wizyt"><div class="visit-bar-values"><b>${v}</b><small>${n}</small></div><div class="visit-bar-track"><i class="visit-bar-unique" style="height:${Math.max(v ? 2 : 0, v / max * 100)}%"></i><i class="visit-bar-visits" style="height:${Math.max(n ? 2 : 0, n / max * 100)}%"></i></div><small class="visit-bar-label">${label}</small></div>`;
      }).join('') + '</div>' : '<p class="mut">Brak danych w tym okresie.</p>';
      $('#visitTable').innerHTML = '<table><tr><th>Okres</th><th>Odwiedzający</th><th>Wizyty / sesje</th></tr>' + [...rows].reverse().map(r => `<tr><td>${new Date(r.bucket).toLocaleString('pl-PL', { timeZone: 'Europe/Warsaw', ...(period === 1 ? { hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: 'long' }) })}</td><td><b>${fmtN(r.visitors)}</b></td><td>${fmtN(r.visits)}</td></tr>`).join('') + '</table>';
    } catch (e) {
      $('#visitChart').innerHTML = '<p class="lose">Nie udało się pobrać statystyk: ' + esc(errMsg(e)) + '</p>';
      $('#visitTable').innerHTML = '';
      toast(errMsg(e), 1);
    } finally { buttons.forEach(b => b.disabled = false); }
  }
  await loadVisits();
}

// ---------- UŻYTKOWNICY ----------
async function users() {
  $('#view').innerHTML =
    '<div class="admin-list-toolbar users-toolbar">' +
      '<label>⌕ Szukaj (nick, e-mail, ID)<input id="q" placeholder="np. anna, @gmail.com…" autocomplete="off"></label>' +
      '<label>Filtr<select id="userFilter"><option value="all">Wszyscy</option><option value="vip">Tylko VIP</option><option value="banned">Zablokowani</option><option value="admin">Administratorzy</option><option value="unverified">Niezweryfikowani</option><option value="normal">Zwykli, aktywni</option><option value="inactive">Nieaktywni 30+ dni</option><option value="rich">Saldo ≥ 100 000</option><option value="broke">Saldo &lt; 100</option></select></label>' +
      '<label>Sortuj<select id="userSort"><option value="new">Najnowsi</option><option value="balance">Saldo ↓</option><option value="games">Liczba gier ↓</option><option value="login">Ostatnie logowanie</option><option value="name">Nick A–Z</option></select></label>' +
      '<div class="users-tools"><span class="admin-result-count" id="userCount"></span><button class="btn sm ghost" id="bonusAll">🎁 Bonus dla wszystkich</button><button class="btn sm ghost" id="csvBtn">⬇ CSV</button></div>' +
    '</div><div id="userSummary" class="user-summary"></div><div id="userWarn"></div><div id="bulkBar"></div><div class="card tw" id="ul"><p class="mut">Ładowanie…</p></div>';

  let rows = [], legacy = false;
  const sel = new Set();

  const load = async () => {
    const q = $('#q').value.trim();
    try {
      rows = await rpc('admin_find_users', { p_query: q, p_limit: 300 }) || [];
      legacy = false;
    } catch (x) {
      const clean = q.replace(/[%_,()]/g, '');
      let r = sb.from('profiles').select('*').order('created_at', { ascending: false }).limit(200);
      if (clean) r = r.ilike('username', '%' + clean + '%');
      const { data, error } = await r;
      if (error) { toast(errMsg(error), 1); return; }
      rows = data || []; legacy = true;
    }
    const ids = new Set(rows.map(u => u.id)); [...sel].forEach(id => { if (!ids.has(id)) sel.delete(id); });
    $('#userWarn').innerHTML = legacy ? '<div class="adm-warn">⚠ ' + esc(MIGR) + ' Do tego czasu działa tylko część akcji (VIP, blokada, korekta salda).</div>' : '';
    draw();
  };

  const visible = () => {
    const mode = $('#userFilter').value, sort = $('#userSort').value;
    const old = Date.now() - 30 * 864e5;
    const out = rows.filter(u => mode === 'all' || (mode === 'vip' && u.vip) || (mode === 'banned' && u.banned) ||
      (mode === 'admin' && u.role === 'admin') || (mode === 'unverified' && u.email_confirmed === false) ||
      (mode === 'normal' && !u.vip && !u.banned && u.role !== 'admin') ||
      (mode === 'inactive' && (!u.last_sign_in_at || new Date(u.last_sign_in_at) < old)) ||
      (mode === 'rich' && Number(u.balance) >= 100000) || (mode === 'broke' && Number(u.balance) < 100));
    const by = {
      balance: (a, b) => Number(b.balance) - Number(a.balance),
      games: (a, b) => Number(b.games_played) - Number(a.games_played),
      login: (a, b) => new Date(b.last_sign_in_at || 0) - new Date(a.last_sign_in_at || 0),
      name: (a, b) => String(a.username).localeCompare(String(b.username), 'pl'),
      new: (a, b) => new Date(b.created_at) - new Date(a.created_at)
    };
    return out.sort(by[sort] || by.new);
  };

  const bulk = async (label, fn, ids) => {
    ids = ids || [...sel]; if (!ids.length) return toast('Brak kont do operacji.', 1);
    if (!confirm(label + ' — liczba kont: ' + ids.length + '. Kontynuować?')) return;
    let ok = 0, bad = 0;
    for (const id of ids) { try { await fn(id); ok++; } catch (_) { bad++; } }
    toast(label + ': OK ' + ok + (bad ? ', błędy ' + bad : ''), bad ? 1 : 0);
    sel.clear(); await load();
  };
  const renderBulk = () => {
    const bar = $('#bulkBar');
    if (!sel.size) { bar.innerHTML = ''; return; }
    bar.innerHTML = '<div class="ap-bulk"><b>Zaznaczono: ' + sel.size + '</b>' +
      '<button class="btn sm" data-b="vip1">✦ Nadaj VIP</button><button class="btn sm ghost" data-b="vip0">Odbierz VIP</button>' +
      '<button class="btn sm ghost" data-b="bonus">🎁 Bonus</button><button class="btn sm danger" data-b="ban">⛔ Zablokuj</button><button class="btn sm ghost" data-b="unban">Odblokuj</button>' +
      '<button class="btn sm ghost" data-b="csv">⬇ CSV zaznaczonych</button><button class="btn sm ghost" data-b="clear">Wyczyść</button></div>';
    const chosen = () => rows.filter(u => sel.has(u.id));
    bar.querySelectorAll('[data-b]').forEach(b => b.onclick = async () => {
      const k = b.dataset.b;
      if (k === 'clear') { sel.clear(); draw(); }
      else if (k === 'vip1') bulk('Nadanie VIP', id => rpc('admin_set_vip', { p_user: id, p_vip: true }));
      else if (k === 'vip0') bulk('Odebranie VIP', id => rpc('admin_set_vip', { p_user: id, p_vip: false }));
      else if (k === 'unban') bulk('Odblokowanie', id => rpc('admin_ban_user', { p_user: id, p_banned: false, p_reason: null }), chosen().filter(u => u.banned).map(u => u.id));
      else if (k === 'ban') {
        const v = await ask('⛔ Blokada zaznaczonych', 'Admini i Twoje konto zostaną pominięte.', [{ id: 'why', label: 'Powód (opcjonalnie)', ph: 'np. oszustwo' }], 'Zablokuj');
        if (v) bulk('Blokada', id => rpc('admin_ban_user', { p_user: id, p_banned: true, p_reason: v.why || null }), chosen().filter(u => !u.banned && u.role !== 'admin' && (!me || u.id !== me.id)).map(u => u.id));
      } else if (k === 'bonus') {
        const v = await ask('🎁 Bonus dla zaznaczonych', 'Dodaje kwotę do salda każdego zaznaczonego gracza.', [
          { id: 'amt', label: 'Kwota (np. 500 lub -200)', ph: '500', check: s => (Number.isFinite(parseInt0(s)) && parseInt0(s) !== 0) ? '' : 'Wpisz liczbę całkowitą różną od zera.' },
          { id: 'why', label: 'Powód', value: 'Bonus administratora', check: s => s.length >= 3 ? '' : 'Podaj powód (min. 3 znaki).' }], 'Zastosuj');
        if (v) bulk('Zmiana salda ' + sgn(parseInt0(v.amt)), id => rpc('admin_adjust_balance', { p_user: id, p_amount: parseInt0(v.amt), p_reason: v.why }));
      } else if (k === 'csv') exportCsv(chosen(), 'astra-zaznaczeni.csv');
    });
  };

  const draw = () => {
    const list = visible();
    $('#userCount').textContent = list.length + ' / ' + rows.length + ' kont';
    $('#userSummary').innerHTML = [
      ['Konta', rows.length], ['VIP', rows.filter(u => u.vip).length], ['Zablokowane', rows.filter(u => u.banned).length],
      ['Suma sald', fmtN(rows.reduce((s, u) => s + Number(u.balance || 0), 0)) + ' PLN']
    ].map(c => '<span class="chip">' + c[0] + ': <b>' + (typeof c[1] === 'number' ? fmtN(c[1]) : c[1]) + '</b></span>').join('');
    $('#ul').innerHTML = list.length
      ? '<table class="users-table"><tr><th><input type="checkbox" id="selAll" aria-label="Zaznacz wszystkich"></th><th>Gracz</th><th>Rola</th><th>Saldo</th><th>Gry</th><th>W/P</th><th>Ostatnie logowanie</th><th>Status</th><th>Akcje</th></tr>' + list.map(u =>
        '<tr data-user-row="' + esc(u.id) + '"><td><input type="checkbox" data-sel="' + esc(u.id) + '"' + (sel.has(u.id) ? ' checked' : '') + '></td><td><div class="u-cell"><span class="u-av">' + esc(u.avatar || '🦊') + '</span><div><b>' + esc(u.username) + '</b>' +
          (u.email ? '<small>' + esc(u.email) + (u.email_confirmed === false ? ' · niepotwierdzony' : '') + '</small>' : '') + '</div></div></td>' +
        '<td>' + (u.role === 'admin' ? '<span class="badge adm-b">ADMIN</span>' : 'user') + '</td>' +
        '<td><b>' + fmtN(u.balance) + '</b></td><td>' + fmtN(u.games_played) + '</td><td>' + fmtN(u.wins) + '/' + fmtN(u.losses) + '</td>' +
        '<td>' + (legacy ? '—' : fdate(u.last_sign_in_at)) + '</td>' +
        '<td>' + (u.vip ? '<span class="badge vip-b">✦ VIP</span> ' : '') + (u.banned ? '<span class="badge ban-b">zablokowany</span>' : '<span class="mut">aktywny</span>') + '</td>' +
        '<td class="u-actions"><button class="btn sm" data-manage="' + esc(u.id) + '">Zarządzaj</button> <button class="btn sm ghost" data-quick-bal="' + esc(u.id) + '">± Saldo</button> <button class="btn sm ghost" data-vip="' + esc(u.id) + '" data-v="' + !u.vip + '">' + (u.vip ? 'Odbierz VIP' : 'Nadaj VIP') + '</button></td></tr>'
      ).join('') + '</table>'
      : '<p class="mut">Brak użytkowników spełniających kryteria.</p>';
    const find = id => rows.find(x => x.id === id);
    $('#ul').querySelectorAll('[data-manage]').forEach(b => b.onclick = () => manage(find(b.dataset.manage)));
    $('#ul').querySelectorAll('[data-quick-bal]').forEach(b => b.onclick = () => manage(find(b.dataset.quickBal), true));
    $('#ul').querySelectorAll('[data-vip]').forEach(b => b.onclick = async () => {
      b.disabled = true;
      try { await rpc('admin_set_vip', { p_user: b.dataset.vip, p_vip: b.dataset.v == 'true' }); toast('Zmieniono rangę VIP.'); await load(); }
      catch (x) { b.disabled = false; toast(dbErr(x), 1); }
    });
    $('#ul').querySelectorAll('[data-sel]').forEach(c => c.onchange = () => { c.checked ? sel.add(c.dataset.sel) : sel.delete(c.dataset.sel); renderBulk(); });
    const all = $('#selAll');
    if (all) { all.checked = list.length > 0 && list.every(u => sel.has(u.id)); all.onchange = () => { list.forEach(u => all.checked ? sel.add(u.id) : sel.delete(u.id)); draw(); }; }
    renderBulk();
  };

  // ---------- okno zarządzania jednym użytkownikiem ----------
  async function manage(u0, focusBalance) {
    if (!u0) return;
    let u = u0;
    const box = openModal('<p class="mut">Ładowanie…</p>');
    const fetchDetails = async () => {
      try { u = await rpc('admin_user_details', { p_user: u0.id }); }
      catch (x) { if (legacy || /PGRST202|could not find/i.test((x && (x.code + x.message)) || '')) { const { data } = await sb.from('profiles').select('*').eq('id', u0.id).single(); u = data || u; } else throw x; }
    };
    const loadNotes = async () => {
      const el = $('#mNotes'); if (!el) return;
      try {
        const notes = await rpc('admin_note_list', { p_user: u.id }) || [];
        el.innerHTML = notes.length ? notes.map(n => '<div class="ap-note"><div>' + esc(n.body) + '<small>' + esc(n.author || 'admin') + ' · ' + fdate(n.created_at) + '</small></div><button class="btn sm ghost" data-ndel="' + n.id + '">✕</button></div>').join('') : '<p class="mut">Brak notatek.</p>';
        el.querySelectorAll('[data-ndel]').forEach(b => b.onclick = async () => {
          if (!confirm('Usunąć notatkę?')) return; b.disabled = true;
          try { await rpc('admin_note_delete', { p_id: +b.dataset.ndel }); loadNotes(); } catch (x) { b.disabled = false; toast(dbErr(x), 1); }
        });
      } catch (x) { el.innerHTML = '<p class="mut">Notatki niedostępne: ' + esc(dbErr(x)) + '</p>'; const a = $('#mNoteAdd'); if (a) a.disabled = true; }
    };
    const render = () => {
      const self = me && u.id === me.id, isAdm = u.role === 'admin';
      box.innerHTML =
        '<div class="adm-m-head"><div class="u-cell"><span class="u-av big">' + esc(u.avatar || '🦊') + '</span><div><h3>' + esc(u.username) + (isAdm ? ' <span class="badge adm-b">ADMIN</span>' : '') + (u.vip ? ' <span class="badge vip-b">✦ VIP</span>' : '') + (u.banned ? ' <span class="badge ban-b">zablokowany</span>' : '') + '</h3>' +
          '<small class="mut">' + (u.email ? esc(u.email) + (u.email_confirmed === false ? ' (niepotwierdzony)' : '') : 'e-mail niedostępny (brak migracji 012)') + '</small></div></div><button class="adm-x" id="mClose" aria-label="Zamknij">✕</button></div>' +
        '<div id="mErr" class="adm-err" hidden></div>' +
        '<div class="adm-m-grid">' +
          '<div class="adm-stat"><span>Saldo</span><b>' + fmtN(u.balance) + ' PLN</b></div>' +
          '<div class="adm-stat"><span>Gry (W/P)</span><b>' + fmtN(u.games_played) + ' (' + fmtN(u.wins) + '/' + fmtN(u.losses) + ')</b></div>' +
          '<div class="adm-stat"><span>Win-rate</span><b>' + (Number(u.games_played) ? (Number(u.wins) / Number(u.games_played) * 100).toFixed(1) + '%' : '—') + '</b></div>' +
          '<div class="adm-stat"><span>Zysk w kasynie</span><b>' + fmtN(u.casino_profit) + '</b></div>' +
          '<div class="adm-stat"><span>Konto od</span><b>' + fdate(u.created_at) + '</b></div>' +
          '<div class="adm-stat"><span>Ostatnie logowanie</span><b>' + fdate(u.last_sign_in_at) + '</b></div>' +
          '<div class="adm-stat"><span>ID</span><b class="idv" title="Kliknij, aby skopiować" id="copyId">' + esc(u.id.slice(0, 8)) + '…</b></div>' +
        '</div>' +
        (u.banned && u.ban_reason ? '<div class="adm-warn">Powód blokady: ' + esc(u.ban_reason) + '</div>' : '') +

        '<section class="adm-sec"><h4>💰 Saldo</h4>' +
          '<label>Powód (zapisywany w dzienniku)<input id="mReason" value="Korekta administratora" maxlength="200"></label>' +
          '<div class="adm-row"><label>Dodaj / odejmij (np. 500 lub -200)<input id="mDelta" inputmode="numeric" placeholder="500"></label><button class="btn" id="mApply">Zastosuj</button></div>' +
          '<div class="adm-chips">' + [100, 500, 1000, 5000, 10000, -100, -500, -1000].map(n => '<button type="button" class="chip-btn" data-d="' + n + '">' + (n > 0 ? '+' : '') + n + '</button>').join('') + '</div>' +
          '<div class="adm-row"><label>Ustaw dokładne saldo<input id="mSet" inputmode="numeric" placeholder="1000"></label><button class="btn ghost" id="mSetBtn">Ustaw</button></div>' +
          '<div class="adm-chips"><button type="button" class="chip-btn" data-s="0">Wyzeruj</button><button type="button" class="chip-btn" data-s="1000">Ustaw 1000</button></div>' +
        '</section>' +

        '<section class="adm-sec"><h4>⚙ Konto</h4><div class="adm-btns">' +
          '<button class="btn ghost" id="mVip">' + (u.vip ? 'Odbierz VIP' : '✦ Nadaj VIP') + '</button>' +
          '<button class="btn ghost" id="mRole"' + (self ? ' disabled title="Nie możesz zmienić własnej roli"' : '') + '>' + (isAdm ? 'Odbierz admina' : 'Nadaj admina') + '</button>' +
          '<button class="btn ghost" id="mStats">Resetuj statystyki</button></div>' +
          '<div class="adm-row"><label>Zmień nick (3–16: litery, cyfry, _)<input id="mName" value="' + esc(u.username) + '" maxlength="16"></label><button class="btn ghost" id="mNameBtn">Zmień</button></div>' +
        '</section>' +

        '<section class="adm-sec"><h4>⛔ Blokada</h4>' +
          (u.banned
            ? '<button class="btn" id="mBan" data-v="false">Odblokuj konto</button>'
            : '<div class="adm-row"><label>Powód blokady (opcjonalnie)<input id="mBanWhy" maxlength="300" placeholder="np. oszustwo, wulgaryzmy"></label><button class="btn danger" id="mBan" data-v="true"' + (isAdm ? ' disabled title="Nie można zablokować administratora"' : '') + '>Zablokuj</button></div>') +
        '</section>' +

        '<section class="adm-sec"><h4>📝 Notatki admina</h4><div id="mNotes"><p class="mut">Ładowanie…</p></div>' +
          '<div class="adm-row"><label>Nowa notatka (widoczna tylko dla adminów)<input id="mNote" maxlength="1000" placeholder="np. ostrzeżony za wulgaryzmy 12.03"></label><button class="btn ghost" id="mNoteAdd">Dodaj</button></div></section>' +

        (u.wallet ? '<section class="adm-sec"><h4>🧾 Ostatnie zmiany salda</h4>' + (u.wallet.length ? '<div class="tw"><table><tr><th>Data</th><th>Typ</th><th>Zmiana</th><th>Saldo po</th></tr>' + u.wallet.map(t =>
          '<tr><td>' + fdate(t.created_at) + '</td><td>' + esc(WREASON[t.reason] || t.reason) + '</td><td class="' + (t.amount >= 0 ? 'win' : 'lose') + '">' + (t.amount >= 0 ? '+' : '') + fmtN(t.amount) + '</td><td>' + fmtN(t.balance_after) + '</td></tr>').join('') + '</table></div>' : '<p class="mut">Brak wpisów.</p>') + '</section>' : '') +
        (u.rounds && u.rounds.length ? '<section class="adm-sec"><h4>🎰 Ostatnie rundy w kasynie</h4><div class="tw"><table><tr><th>Data</th><th>Gra</th><th>Wynik</th><th>Zysk</th></tr>' + u.rounds.map(r =>
          '<tr><td>' + fdate(r.created_at) + '</td><td>' + esc(r.game_type) + '</td><td>' + (r.won ? '<span class="win">wygrana</span>' : '<span class="lose">przegrana</span>') + '</td><td class="' + (r.profit >= 0 ? 'win' : 'lose') + '">' + (r.profit >= 0 ? '+' : '') + fmtN(r.profit) + '</td></tr>').join('') + '</table></div></section>' : '');
      wire(); loadNotes();
      if (focusBalance) { focusBalance = false; const d = $('#mDelta'); if (d) d.focus(); }
    };
    const showErr = m => { const e = $('#mErr'); if (e) { e.textContent = m; e.hidden = !m; } };
    const act = async (btn, fn, okMsg) => {
      showErr(''); btn.disabled = true;
      try { await fn(); toast(okMsg); await fetchDetails(); render(); load(); }
      catch (x) { btn.disabled = false; const m = dbErr(x); showErr(m); toast(m, 1); }
    };
    const wire = () => {
      $('#mClose').onclick = closeModal;
      $('#copyId').onclick = () => { try { navigator.clipboard.writeText(u.id); toast('ID skopiowane.'); } catch (_) { toast(u.id); } };
      const reason = () => ($('#mReason').value || '').trim();
      document.querySelectorAll('#admModal [data-d]').forEach(c => c.onclick = () => { $('#mDelta').value = c.dataset.d; $('#mDelta').focus(); });
      document.querySelectorAll('#admModal [data-s]').forEach(c => c.onclick = () => { $('#mSet').value = c.dataset.s; $('#mSet').focus(); });
      $('#mApply').onclick = e => {
        const n = parseInt0($('#mDelta').value);
        if (!Number.isFinite(n) || n === 0) return showErr('Wpisz kwotę jako liczbę całkowitą (np. 500 lub -200).');
        if (reason().length < 3) return showErr('Podaj powód (min. 3 znaki).');
        act(e.currentTarget, () => rpc('admin_adjust_balance', { p_user: u.id, p_amount: n, p_reason: reason() }), 'Saldo zmienione o ' + sgn(n) + '.');
      };
      $('#mSetBtn').onclick = e => {
        const n = parseInt0($('#mSet').value);
        if (!Number.isFinite(n) || n < 0) return showErr('Wpisz docelowe saldo (liczba całkowita, min. 0).');
        if (reason().length < 3) return showErr('Podaj powód (min. 3 znaki).');
        if (!confirm('Ustawić saldo gracza ' + u.username + ' na ' + fmtN(n) + ' PLN?')) return;
        act(e.currentTarget, () => rpc('admin_set_balance', { p_user: u.id, p_balance: n, p_reason: reason() }), 'Saldo ustawione na ' + fmtN(n) + '.');
      };
      $('#mVip').onclick = e => act(e.currentTarget, () => rpc('admin_set_vip', { p_user: u.id, p_vip: !u.vip }), 'Zmieniono rangę VIP.');
      $('#mRole').onclick = e => {
        const to = u.role === 'admin' ? 'user' : 'admin';
        if (!confirm((to === 'admin' ? 'Nadać uprawnienia administratora graczowi ' : 'Odebrać uprawnienia administratora graczowi ') + u.username + '?')) return;
        act(e.currentTarget, () => rpc('admin_set_role', { p_user: u.id, p_role: to }), 'Zmieniono rolę.');
      };
      $('#mStats').onclick = e => {
        if (!confirm('Wyzerować statystyki (gry, wygrane, przegrane, zysk) gracza ' + u.username + '? Saldo zostanie bez zmian.')) return;
        act(e.currentTarget, () => rpc('admin_reset_stats', { p_user: u.id }), 'Statystyki wyzerowane.');
      };
      $('#mNameBtn').onclick = e => {
        const nm = $('#mName').value.trim();
        if (!/^[A-Za-z0-9_]{3,16}$/.test(nm)) return showErr('Nick: 3–16 znaków (litery, cyfry, _).');
        if (nm === u.username) return showErr('To już jest obecny nick.');
        act(e.currentTarget, () => rpc('admin_set_username', { p_user: u.id, p_name: nm }), 'Nick zmieniony.');
      };
      $('#mBan').onclick = e => {
        const ban = e.currentTarget.dataset.v == 'true';
        if (!confirm('Czy na pewno chcesz ' + (ban ? 'zablokować' : 'odblokować') + ' gracza ' + u.username + '?')) return;
        const why = ban ? ($('#mBanWhy').value || '').trim() : null;
        act(e.currentTarget, () => rpc('admin_ban_user', { p_user: u.id, p_banned: ban, p_reason: why }).catch(x => {
          if (dbErr(x) === MIGR) return rpc('admin_set_banned', { p_user: u.id, p_banned: ban });
          throw x;
        }), ban ? 'Konto zablokowane.' : 'Konto odblokowane.');
      };
      $('#mNoteAdd').onclick = async e => {
        const body = $('#mNote').value.trim();
        if (!body) return showErr('Wpisz treść notatki.');
        const b = e.currentTarget; b.disabled = true; showErr('');
        try { await rpc('admin_note_add', { p_user: u.id, p_body: body }); $('#mNote').value = ''; toast('Notatka dodana.'); loadNotes(); }
        catch (x) { showErr(dbErr(x)); }
        b.disabled = false;
      };
    };
    try { await fetchDetails(); render(); } catch (x) { box.innerHTML = '<p class="lose">' + esc(dbErr(x)) + '</p><button class="btn ghost" id="mClose">Zamknij</button>'; $('#mClose').onclick = closeModal; }
  }

  // ---------- bonus dla wszystkich ----------
  $('#bonusAll').onclick = () => {
    openModal('<div class="adm-m-head"><h3>🎁 Bonus dla wszystkich</h3><button class="adm-x" id="mClose" aria-label="Zamknij">✕</button></div>' +
      '<p class="mut">Dodaje podaną kwotę każdemu niezablokowanemu graczowi (max 100 000 na osobę). Operacja trafia do dziennika.</p><div id="mErr" class="adm-err" hidden></div>' +
      '<label>Kwota na gracza<input id="bAmt" inputmode="numeric" placeholder="np. 500"></label><label>Powód<input id="bWhy" value="Bonus dla wszystkich" maxlength="200"></label>' +
      '<div class="adm-btns"><button class="btn" id="bGo">Wyślij bonus</button><button class="btn ghost" id="bCancel">Anuluj</button></div>');
    $('#mClose').onclick = $('#bCancel').onclick = closeModal;
    $('#bGo').onclick = async e => {
      const n = parseInt0($('#bAmt').value), why = $('#bWhy').value.trim(), err = $('#mErr'), b = e.currentTarget;
      const bad = m => { err.textContent = m; err.hidden = false; };
      if (!Number.isFinite(n) || n < 1 || n > 100000) return bad('Kwota musi być liczbą od 1 do 100 000.');
      if (why.length < 3) return bad('Podaj powód (min. 3 znaki).');
      if (!confirm('Dodać ' + fmtN(n) + ' PLN każdemu niezablokowanemu graczowi?')) return;
      b.disabled = true;
      try { const cnt = await rpc('admin_bonus_all', { p_amount: n, p_reason: why }); toast('Bonus ' + fmtN(n) + ' PLN dodany ' + fmtN(cnt) + ' graczom.'); closeModal(); load(); }
      catch (x) { b.disabled = false; bad(dbErr(x)); }
    };
  };

  // ---------- eksport CSV ----------
  const exportCsv = (list, name) => dlCsv(name, ['nick', 'email', 'rola', 'vip', 'saldo', 'gry', 'wygrane', 'przegrane', 'zablokowany', 'konto_od', 'ostatnie_logowanie'],
    list.map(u => [u.username, u.email || '', u.role, u.vip ? 'tak' : 'nie', Number(u.balance), Number(u.games_played), Number(u.wins), Number(u.losses), u.banned ? 'tak' : 'nie', u.created_at, u.last_sign_in_at || '']));
  $('#csvBtn').onclick = () => exportCsv(visible(), 'astra-uzytkownicy.csv');

  const reload = debounce(load, 300);
  $('#q').oninput = reload;
  $('#userFilter').onchange = $('#userSort').onchange = draw;
  await load();
}

// ---------- GRY ----------
async function games() {
  const { data, error } = await sb.from('games').select('*').order('created_at', { ascending: false }).limit(300);
  if (error) throw error;
  const ids = [...new Set(data.flatMap(g => [g.creator_id, g.winner_id, g.loser_id].filter(Boolean)))];
  const { data: ps } = ids.length ? await sb.from('profiles').select('id,username').in('id', ids) : { data: [] };
  const nm = Object.fromEntries((ps || []).map(p => [p.id, p.username]));
  const types = [...new Set(data.map(g => g.game_type))].sort();
  $('#view').innerHTML =
    '<div class="ap-toolbar"><label>Status<select id="gStatus"><option value="all">Wszystkie</option><option value="waiting">Oczekujące</option><option value="active">W grze</option><option value="finished">Zakończone</option><option value="cancelled">Anulowane</option></select></label>' +
    '<label>Typ<select id="gType"><option value="all">Wszystkie</option>' + types.map(t => '<option value="' + esc(t) + '">' + esc(t) + '</option>').join('') + '</select></label>' +
    '<label>Szukaj (kod / nick)<input id="gQ" placeholder="np. AB12 lub anna" autocomplete="off"></label>' +
    '<button class="btn sm ghost" id="gCsv">⬇ CSV</button><span class="admin-result-count" id="gCount"></span></div><div class="card tw" id="gTable"></div>';
  const shown = () => {
    const st = $('#gStatus').value, ty = $('#gType').value, q = $('#gQ').value.trim().toLowerCase();
    return data.filter(g => (st === 'all' || g.status === st) && (ty === 'all' || g.game_type === ty) &&
      (!q || [g.room_code, nm[g.creator_id], nm[g.winner_id], nm[g.loser_id]].join(' ').toLowerCase().includes(q)));
  };
  const draw = () => {
    const list = shown();
    $('#gCount').textContent = list.length + ' / ' + data.length + ' gier';
    $('#gTable').innerHTML = list.length ? '<table><tr><th>Kod</th><th>Typ</th><th>Status</th><th>Stawka</th><th>Twórca</th><th>Zwycięzca</th><th>Przegrany</th><th>Start</th><th>Koniec</th></tr>' + list.map(g =>
      '<tr><td>' + esc(g.room_code) + '</td><td>' + esc(g.game_type) + '</td><td>' + esc(g.status) + '</td><td>' + fmtN(g.stake) + '</td><td>' + esc(nm[g.creator_id] || '—') + '</td><td>' + esc(nm[g.winner_id] || '—') + '</td><td>' + esc(nm[g.loser_id] || '—') + '</td><td>' + fdate(g.started_at) + '</td><td>' + fdate(g.finished_at) + '</td></tr>').join('') + '</table>' : '<p class="mut">Brak gier.</p>';
  };
  $('#gStatus').onchange = $('#gType').onchange = draw; $('#gQ').oninput = debounce(draw, 200);
  $('#gCsv').onclick = () => dlCsv('astra-gry.csv', ['kod', 'typ', 'status', 'stawka', 'tworca', 'zwyciezca', 'przegrany', 'start', 'koniec'],
    shown().map(g => [g.room_code, g.game_type, g.status, Number(g.stake), nm[g.creator_id] || '', nm[g.winner_id] || '', nm[g.loser_id] || '', g.started_at || '', g.finished_at || '']));
  draw();
}

// ---------- POKOJE ----------
const RST = { waiting: 'OCZEKUJE', active: 'W GRZE', finished: 'ZAKOŃCZONY', cancelled: 'ANULOWANY' };
async function rooms() {
  clearInterval(roomTimer);
  const types = new Set();
  $('#view').innerHTML =
    '<div class="ap-toolbar">' +
      '<label>Status<select id="rmStatus"><option value="all">Wszystkie</option><option value="stuck">⚠ Zawieszone</option><option value="waiting">Oczekujące</option><option value="active">W grze</option><option value="finished">Zakończone</option><option value="cancelled">Anulowane</option></select></label>' +
      '<label>Typ gry<select id="rmType"><option value="all">Wszystkie</option></select></label>' +
      '<label>Szukaj (kod / nick)<input id="rmQ" placeholder="np. AB12 lub anna" autocomplete="off"></label>' +
      '<label class="ap-check"><input type="checkbox" id="rmAuto" checked> Auto-odświeżanie (15 s)</label>' +
      '<button class="btn sm ghost" id="rmRefresh">↻ Odśwież</button>' +
      '<button class="btn sm danger" id="rmCloseStuck">Zamknij wszystkie zawieszone</button>' +
      '<span class="admin-result-count" id="rmCount"></span>' +
    '</div><div class="card tw" id="apRooms"><p class="mut">Ładowanie…</p></div>';
  const load = async quiet => {
    const typeSel = $('#rmType'); if (!typeSel) return;
    try {
      const data = await rpc('admin_plus_rooms', { p_status: $('#rmStatus').value, p_type: typeSel.value, p_q: $('#rmQ').value.trim() }) || [];
      data.forEach(r => types.add(r.type));
      const cur = typeSel.value;
      typeSel.innerHTML = '<option value="all">Wszystkie</option>' + [...types].sort().map(t => '<option value="' + esc(t) + '"' + (t === cur ? ' selected' : '') + '>' + esc(t) + '</option>').join('');
      $('#rmCount').textContent = data.length + ' pokoi' + (data.length >= 150 ? ' (limit 150)' : '');
      $('#apRooms').innerHTML = data.length
        ? '<table><tr><th>Kod</th><th>Typ</th><th>Status</th><th>Stawka</th><th>Gracze</th><th>Twórca</th><th>Utworzono</th><th>Aktywność</th><th></th></tr>' + data.map(r =>
          '<tr><td><b>' + esc(r.code) + '</b></td><td>' + esc(r.type) + (r.series > 1 ? ' <small class="mut">' + r.game_no + '/' + r.series + '</small>' : '') + '</td>' +
          '<td><span class="ap-st ' + esc(r.status) + '">' + (RST[r.status] || esc(r.status)) + '</span>' + (r.stuck ? ' <span class="ap-st stuck">ZAWIESZONY</span>' : '') + '</td>' +
          '<td>' + fmtN(r.stake) + '</td>' +
          '<td>' + ((r.players || []).map(p => '<span class="' + (p.left ? 'ap-left' : '') + '">' + esc(p.u) + '</span>').join(', ') || '—') + ' <small class="mut">(' + (r.players || []).length + '/' + r.max + ')</small></td>' +
          '<td>' + esc(r.creator || '—') + '</td><td>' + fdate(r.created_at) + '</td><td>' + fdate(r.touched_at) + '</td>' +
          '<td>' + (r.status === 'waiting' || r.status === 'active' ? '<button class="btn sm danger" data-close="' + esc(r.id) + '" data-code="' + esc(r.code) + '" data-stake="' + Number(r.stake) + '">Zamknij</button>' : '') + '</td></tr>').join('') + '</table>'
        : '<p class="mut">Brak pokoi spełniających kryteria.</p>';
      $('#apRooms').querySelectorAll('[data-close]').forEach(b => b.onclick = async () => {
        if (!confirm('Zamknąć pokój ' + b.dataset.code + '?' + (Number(b.dataset.stake) > 0 ? ' Stawki zostaną zwrócone graczom.' : ''))) return;
        b.disabled = true;
        try { await rpc('admin_plus_close_game', { p_game: b.dataset.close, p_reason: 'Zamknięte przez admina' }); toast('Pokój zamknięty.'); load(); }
        catch (x) { b.disabled = false; toast(dbErr(x), 1); }
      });
    } catch (x) { if (!quiet) toast(dbErr(x), 1); }
  };
  $('#rmStatus').onchange = $('#rmType').onchange = () => load();
  $('#rmRefresh').onclick = () => load();
  $('#rmQ').oninput = debounce(load, 300);
  $('#rmCloseStuck').onclick = async e => {
    if (!confirm('Zamknąć WSZYSTKIE zawieszone pokoje i zwrócić stawki?')) return;
    const b = e.currentTarget; b.disabled = true;
    try { const n = await rpc('admin_plus_close_stuck'); toast('Zamknięto pokoi: ' + fmtN(n) + '.'); await load(); }
    catch (x) { toast(dbErr(x), 1); }
    b.disabled = false;
  };
  roomTimer = setInterval(() => {
    if (!document.getElementById('apRooms')) return clearInterval(roomTimer);
    if ($('#rmAuto') && $('#rmAuto').checked) load(true);
  }, 15000);
  await load();
}

// ---------- EKONOMIA ----------
async function economy() {
  const e = await rpc('admin_plus_economy');
  const per = e.per_game || [];
  const total = per.reduce((s, r) => s + Number(r.profit), 0);
  const floe = e.floe || {};
  $('#view').innerHTML =
    '<div class="ap-grid">' +
      kpi('🎰', 'Rundy w kasynie', fmtN(per.reduce((s, r) => s + Number(r.rounds), 0)), 'Wszystkie gry', null) +
      kpi('Σ', 'Wynik graczy', sgn(total), total > 0 ? 'Gracze są do przodu (koszt dla kasyna)' : 'Kasyno jest do przodu', null, total > 0 ? 'warn' : 'good') +
      kpi('✈', 'Floe — obrót', fmtN(floe.wagered), 'Wypłacono ' + fmtN(floe.paid) + ' · rund ' + fmtN(floe.rounds), null) +
    '</div>' +
    '<section class="ap-sec"><h3>Wyniki według gry</h3><p class="mut">Zysk graczy; wartość ujemna = zysk kasyna.</p><div class="tw"><table><tr><th>Gra</th><th>Rundy</th><th>Wygrane</th><th>% wygranych</th><th>Wynik graczy</th><th>Na rundę</th></tr>' +
      per.map(r => '<tr><td>' + esc(r.game_type) + '</td><td>' + fmtN(r.rounds) + '</td><td>' + fmtN(r.wins) + '</td><td>' + (r.rounds ? (r.wins / r.rounds * 100).toFixed(1) : '0') + '%</td><td class="' + (r.profit >= 0 ? 'win' : 'lose') + '">' + sgn(r.profit) + '</td><td>' + (r.rounds ? (r.profit / r.rounds).toFixed(2) : '0') + '</td></tr>').join('') +
    '</table></div></section>' +
    '<div class="ap-grid two">' +
      '<section class="ap-sec"><h3>Rozkład sald</h3><p class="mut">Liczba kont w przedziałach</p>' + hbars(e.buckets || [], r => r.l, r => r.n) + '</section>' +
      '<section class="ap-sec"><h3>Najbogatsi</h3><p class="mut">Top 10 sald</p>' + rank(e.top_balance || [], r => fmtN(r.v) + ' PLN', true) + '</section>' +
      '<section class="ap-sec"><h3>Najwięksi wygrani</h3><p class="mut">Łączny zysk w kasynie</p>' + rank(e.top_profit || [], r => '<span class="win">' + sgn(r.v) + '</span>', true) + '</section>' +
      '<section class="ap-sec"><h3>Najwięksi przegrani</h3><p class="mut">Łączna strata w kasynie</p>' + rank(e.top_loss || [], r => '<span class="lose">' + sgn(r.v) + '</span>', true) + '</section>' +
    '</div>';
  wireJumps($('#view'));
}

// ---------- PODEJRZANE ----------
async function suspects() {
  const s = await rpc('admin_plus_suspects');
  $('#view').innerHTML =
    '<p class="mut">To tylko sygnały do ręcznej weryfikacji — wysoki wynik nie oznacza oszustwa.</p><div class="ap-grid two">' +
      '<section class="ap-sec"><h3>Podejrzanie wysoki win-rate</h3><p class="mut">Min. 15 gier i ≥ 80% wygranych</p>' + rank(s.winrate || [], r => fmtN(r.w) + '/' + fmtN(r.g) + ' (' + (r.w / r.g * 100).toFixed(0) + '%)', true) + '</section>' +
      '<section class="ap-sec"><h3>Perfekcyjne wyniki</h3><p class="mut">Max punktów w grach umiejętnościowych (min. 3 razy)</p>' + rank(s.perfect || [], r => fmtN(r.n) + '× max', true) + '</section>' +
    '</div><section class="ap-sec"><h3>Największe wygrane (7 dni)</h3><div class="tw"><table><tr><th>Gracz</th><th>Gra</th><th>Zysk</th><th>Kiedy</th><th></th></tr>' +
      ((s.bigwins || []).map(r => '<tr><td><b>' + esc(r.u) + '</b></td><td>' + esc(r.game_type) + '</td><td class="win">' + sgn(r.profit) + '</td><td>' + fdate(r.created_at) + '</td><td><button class="btn sm ghost" data-find="' + esc(r.u) + '">Znajdź</button></td></tr>').join('') || '<tr><td colspan="5" class="mut">Brak danych.</td></tr>') +
    '</table></div></section>';
  wireJumps($('#view'));
}

// ---------- ZGŁOSZENIA ----------
const TPL = [
  ['Przyjęto zgłoszenie', 'Dziękujemy za zgłoszenie — zajmujemy się sprawą i wrócimy z odpowiedzią.'],
  ['Potrzebne szczegóły', 'Czy możesz podać więcej szczegółów (kod pokoju, godzina, co dokładnie się stało)?'],
  ['Rozwiązano', 'Problem został rozwiązany. Dziękujemy za cierpliwość!'],
  ['Odrzucono', 'Po weryfikacji nie stwierdziliśmy błędu ani naruszenia, dlatego zgłoszenie zamykamy.']
];
async function reports() {
  const { data, error } = await sb.from('reports').select('*,profiles(username),report_messages(*)').order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  const cnt = k => data.filter(r => r.status === k).length;
  $('#view').innerHTML =
    '<div class="user-summary">' + Object.entries(STL).map(([k, l]) => '<span class="chip">' + l + ': <b>' + cnt(k) + '</b></span>').join('') + '</div>' +
    '<div class="admin-list-toolbar"><label>⌕ Szukaj zgłoszenia<input id="reportSearch" placeholder="Numer, nick lub tytuł…"></label><label>Filtr statusu<select id="reportFilter"><option value="all">Wszystkie statusy</option><option value="new">Nowe</option><option value="in_progress">W trakcie</option><option value="resolved">Rozwiązane</option><option value="rejected">Odrzucone</option></select></label><label>Sortuj<select id="reportSort"><option value="new">Najnowsze</option><option value="old">Najstarsze</option></select></label><span class="admin-result-count" id="reportCount"></span></div><div id="reportList">' + (data.length ? data.map(r => {
    const msgs = (r.report_messages || []).sort((a, b) => a.id - b.id)
      .map(m => '<div class="msg ' + (m.is_admin ? 'adm' : '') + '">' + (m.is_admin ? '<b>Admin:</b> ' : '<b>Gracz:</b> ') + esc(m.body) + '</div>').join('');
    const claim = r.status === 'new' ? '<button class="btn sm" data-claim="' + r.id + '">Przejmij · ustaw W TRAKCIE</button>' : '';
    return '<article class="card admin-ticket" data-ticket="' + r.id + '"><div class="ticket-head"><div><span class="badge ' + r.status + '">' + STL[r.status] + '</span> <b>#' + r.id + ' ' + esc(r.title) + '</b><div class="mut">' + esc(r.profiles && r.profiles.username) + ' · ' + esc(r.category) + ' · ' + esc(r.priority) + ' · ' + fdate(r.created_at) + '</div></div>' + claim + '</div><div class="msg">' + esc(r.description) + '</div><div class="ticket-thread">' + msgs + '</div><div class="ticket-reply"><label>Odpowiedź do gracza<select data-tpl="' + r.id + '"><option value="">— szablon odpowiedzi —</option>' + TPL.map((t, i) => '<option value="' + i + '">' + esc(t[0]) + '</option>').join('') + '</select><textarea data-reply="' + r.id + '" placeholder="Napisz odpowiedź… (nie musisz zmieniać statusu osobno)" maxlength="2000"></textarea></label><button class="btn sm" data-send="' + r.id + '">Wyślij odpowiedź</button> <button class="btn sm ghost" data-find="' + esc(r.profiles && r.profiles.username) + '">Profil gracza</button></div><div class="ticket-actions"><span class="mut">Zmień status:</span>' + Object.entries(STL).map(([k, l]) => '<button class="btn sm ghost" data-status="' + r.id + '|' + k + '">' + l + '</button>').join('') + '<button class="btn sm danger" data-delete="' + r.id + '">Usuń zgłoszenie</button></div></article>';
  }).join('') : '<div class="card"><p class="mut">Brak zgłoszeń.</p></div>') + '</div>';
  const applyReportFilters = () => {
    const q = ($('#reportSearch')?.value || '').trim().toLowerCase();
    const st = $('#reportFilter')?.value || 'all';
    const list = $('#reportList'), cards = [...list.querySelectorAll('[data-ticket]')];
    if ($('#reportSort').value === 'old') cards.reverse();
    cards.forEach(c => list.appendChild(c));
    let shown = 0;
    cards.forEach(card => {
      const row = data.find(r => String(r.id) === card.dataset.ticket);
      const hay = [row && row.id, row && row.title, row && row.description, row && row.profiles && row.profiles.username].join(' ').toLowerCase();
      const ok = (st === 'all' || (row && row.status === st)) && (!q || hay.includes(q));
      card.hidden = !ok; if (ok) shown++;
    });
    $('#reportCount').textContent = shown + ' / ' + data.length + ' zgłoszeń';
  };
  $('#reportSearch').oninput = applyReportFilters;
  $('#reportFilter').onchange = $('#reportSort').onchange = applyReportFilters;
  applyReportFilters();
  wireJumps($('#view'));

  const reload = async () => { await reports(); };
  $('#view').querySelectorAll('[data-tpl]').forEach(s => s.onchange = () => {
    if (s.value === '') return;
    const area = $('#view').querySelector('[data-reply="' + s.dataset.tpl + '"]');
    area.value = TPL[+s.value][1]; area.focus();
  });
  $('#view').querySelectorAll('[data-claim]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    try { await rpc('admin_set_report', { p_id: +b.dataset.claim, p_status: 'in_progress', p_reply: null }); toast('Zgłoszenie przejęte. Status: W TRAKCIE.'); await reload(); }
    catch (x) { b.disabled = false; toast(errMsg(x), 1); }
  });
  $('#view').querySelectorAll('[data-send]').forEach(b => b.onclick = async () => {
    const id = +b.dataset.send, area = $('#view').querySelector('[data-reply="' + id + '"]');
    const reply = area.value.trim();
    if (!reply) return toast('Wpisz treść odpowiedzi.', 1);
    b.disabled = true;
    try {
      const ticket = data.find(x => x.id === id);
      const nextStatus = ticket && ticket.status === 'new' ? 'in_progress' : ticket.status;
      await rpc('admin_set_report', { p_id: id, p_status: nextStatus, p_reply: reply });
      toast('Odpowiedź wysłana.'); await reload();
    } catch (x) { b.disabled = false; toast(errMsg(x), 1); }
  });
  $('#view').querySelectorAll('[data-status]').forEach(b => b.onclick = async () => {
    const [id, st] = b.dataset.status.split('|');
    b.disabled = true;
    try { await rpc('admin_set_report', { p_id: +id, p_status: st, p_reply: null }); toast('Status zgłoszenia zmieniony.'); await reload(); }
    catch (x) { b.disabled = false; toast(errMsg(x), 1); }
  });
  $('#view').querySelectorAll('[data-delete]').forEach(b => b.onclick = async () => {
    const id = +b.dataset.delete;
    if (!confirm('Usunąć zgłoszenie #' + id + ' wraz z całą rozmową?')) return;
    b.disabled = true;
    try { await rpc('admin_delete_report', { p_id: id }); toast('Zgłoszenie usunięte.'); await reload(); }
    catch (x) { b.disabled = false; toast(errMsg(x), 1); }
  });
}

// ---------- NOWOŚCI ----------
async function news() {
  const { data, error } = await sb.from('news').select('*').order('id', { ascending: false }).limit(50);
  if (error) throw error;
  $('#view').innerHTML =
    '<section class="card admin-panel-card narrow"><div class="panel-heading"><div><span class="admin-kicker">AKTUALIZACJE</span><h3>Dodaj nowość</h3></div><span class="panel-icon">✨</span></div>' +
    '<p class="mut">Gracze zobaczą ją raz w oknie „Co nowego” po wejściu na stronę.</p>' +
    '<label>Emoji<input id="nEmoji" value="✨" maxlength="4"></label>' +
    '<label>Tytuł<input id="nTitle" maxlength="80" placeholder="np. Nowa gra: Plinko"></label>' +
    '<label>Opis<textarea id="nBody" maxlength="400" placeholder="Co się zmieniło?"></textarea></label>' +
    '<div id="nPrev" class="ap-banner info" hidden></div>' +
    '<button class="btn" id="nAdd">Opublikuj</button></section>' +
    '<div class="card tw"><table><tr><th>Data</th><th>Wpis</th><th></th></tr>' + data.map(n =>
      '<tr><td>' + fdate(n.created_at) + '</td><td>' + esc(n.emoji) + ' <b>' + esc(n.title) + '</b><br><small class="mut">' + esc(n.body) + '</small></td><td><button class="btn sm danger" data-del="' + n.id + '">Usuń</button></td></tr>'
    ).join('') + '</table></div>';
  const prev = () => { const p = $('#nPrev'), t = $('#nTitle').value.trim(); p.hidden = !t; p.innerHTML = esc($('#nEmoji').value) + ' <b>' + esc(t) + '</b><br>' + esc($('#nBody').value); };
  $('#nEmoji').oninput = $('#nTitle').oninput = $('#nBody').oninput = prev;
  $('#nAdd').onclick = async e => {
    const b = e.currentTarget, title = $('#nTitle').value.trim();
    if (title.length < 2) return toast('Podaj tytuł.', 1);
    b.disabled = true;
    try {
      await rpc('admin_news_add', { p_emoji: $('#nEmoji').value.trim(), p_title: title, p_body: $('#nBody').value.trim() });
      toast('Nowość opublikowana.'); await news();
    } catch (x) { b.disabled = false; toast(errMsg(x), 1); }
  };
  $('#view').querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    if (!confirm('Usunąć ten wpis?')) return;
    b.disabled = true;
    try { await rpc('admin_news_delete', { p_id: +b.dataset.del }); toast('Usunięto.'); await news(); }
    catch (x) { b.disabled = false; toast(errMsg(x), 1); }
  });
}

// ---------- OGŁOSZENIE ----------
async function announcement() {
  const a = (await rpc('get_announcement')) || { text: '', level: 'info', active: false };
  $('#view').innerHTML =
    '<section class="ap-sec"><h3>Ogłoszenie na stronie</h3><p class="mut">Pasek widoczny dla wszystkich graczy (wymaga podłączenia w głównej aplikacji — patrz instrukcja).</p>' +
    '<div class="ap-form">' +
      '<label>Treść (max 300 znaków)<textarea id="anText" maxlength="300"></textarea><small class="mut" id="anCount"></small></label>' +
      '<label>Poziom<select id="anLevel"><option value="info">Informacja</option><option value="warn">Ostrzeżenie</option><option value="danger">Pilne</option></select></label>' +
      '<label class="ap-check"><input type="checkbox" id="anActive"> Ogłoszenie aktywne</label>' +
      '<div><span class="mut">Podgląd:</span><div id="anPreview"></div></div>' +
      '<div class="adm-btns"><button class="btn" id="anSave">Zapisz</button><button class="btn ghost" id="anOff">Wyłącz ogłoszenie</button></div>' +
    '</div></section>';
  $('#anText').value = a.text || ''; $('#anLevel').value = a.level || 'info'; $('#anActive').checked = !!a.active;
  const prev = () => {
    const t = $('#anText').value.trim();
    $('#anCount').textContent = $('#anText').value.length + ' / 300';
    $('#anPreview').innerHTML = t ? '<div class="ap-banner ' + esc($('#anLevel').value) + '">' + esc(t) + '</div>' : '<p class="mut">Pusto.</p>';
  };
  $('#anText').oninput = $('#anLevel').onchange = prev; prev();
  const save = async (btn, active) => {
    btn.disabled = true;
    try {
      await rpc('admin_plus_set_announcement', { p_text: $('#anText').value, p_level: $('#anLevel').value, p_active: active });
      $('#anActive').checked = active;
      toast(active ? 'Ogłoszenie zapisane i aktywne.' : 'Ogłoszenie zapisane (wyłączone).');
    } catch (x) { toast(dbErr(x), 1); }
    btn.disabled = false;
  };
  $('#anSave').onclick = e => {
    if ($('#anActive').checked && !$('#anText').value.trim()) return toast('Wpisz treść ogłoszenia.', 1);
    save(e.currentTarget, $('#anActive').checked);
  };
  $('#anOff').onclick = e => save(e.currentTarget, false);
}

// ---------- PRZERWA TECHNICZNA ----------
async function maintenance() {
  const { data, error } = await sb.from('app_settings').select('value').eq('key', 'maintenance').single();
  if (error) throw error;
  let on = !!data.value;
  const view = $('#view');
  const draw = () => {
    view.innerHTML =
      '<section class="card admin-panel-card narrow">' +
        '<div class="panel-heading"><div><span class="admin-kicker">SYSTEM</span><h3>Przerwa techniczna</h3></div><span class="panel-icon">⚙</span></div>' +
        '<p>Status: <span class="badge ' + (on ? 'ban-b' : 'vip-b') + '">' + (on ? 'WŁĄCZONA' : 'WYŁĄCZONA') + '</span></p>' +
        '<p class="mut">Po włączeniu wszyscy gracze od razu zobaczą ekran ładowania z napisem „Przerwa techniczna" i nie wejdą do gry. Administratorzy nie są blokowani.</p>' +
        '<button class="btn ' + (on ? '' : 'danger') + '" id="maintBtn">' + (on ? 'Wyłącz przerwę techniczną' : 'Włącz przerwę techniczną') + '</button>' +
      '</section>';
    $('#maintBtn').onclick = async e => {
      const next = !on;
      if (next && !confirm('Włączyć przerwę techniczną? Wszyscy gracze zostaną wyrzuceni na ekran ładowania.')) return;
      const b = e.currentTarget; b.disabled = true;
      try { await rpc('admin_set_maintenance', { p_on: next }); on = next; toast(on ? 'Przerwa techniczna WŁĄCZONA.' : 'Przerwa techniczna wyłączona.'); }
      catch (x) { toast(errMsg(x), 1); }
      draw();
    };
  };
  draw();
}

// ---------- DZIENNIK ----------
async function logs() {
  const { data, error } = await sb.from('admin_logs').select('*').order('created_at', { ascending: false }).limit(500);
  if (error) throw error;
  const actions = [...new Set(data.map(l => l.action))].sort();
  $('#view').innerHTML =
    '<div class="ap-toolbar"><label>Akcja<select id="lAct"><option value="all">Wszystkie</option>' + actions.map(a => '<option value="' + esc(a) + '">' + esc(a) + '</option>').join('') + '</select></label>' +
    '<label>Szukaj w dzienniku<input id="lQ" placeholder="ID, nick, fragment szczegółów…" autocomplete="off"></label>' +
    '<button class="btn sm ghost" id="lCsv">⬇ CSV</button><span class="admin-result-count" id="lCount"></span></div><div class="card tw" id="lTable"></div>';
  const shown = () => {
    const a = $('#lAct').value, q = $('#lQ').value.trim().toLowerCase();
    return data.filter(l => (a === 'all' || l.action === a) && (!q || [l.action, l.target_type, l.target_id, JSON.stringify(l.details)].join(' ').toLowerCase().includes(q)));
  };
  const draw = () => {
    const list = shown();
    $('#lCount').textContent = list.length + ' / ' + data.length + ' wpisów';
    $('#lTable').innerHTML = list.length ? '<table><tr><th>Data</th><th>Akcja</th><th>Cel</th><th>Szczegóły</th></tr>' + list.map(l =>
      '<tr><td>' + fdate(l.created_at) + '</td><td><b>' + esc(l.action) + '</b></td><td>' + esc(l.target_type) + ' <span class="ap-code">' + esc(l.target_id) + '</span></td><td class="ap-code">' + esc(JSON.stringify(l.details)) + '</td></tr>').join('') + '</table>' : '<p class="mut">Brak wpisów.</p>';
  };
  $('#lAct').onchange = draw; $('#lQ').oninput = debounce(draw, 200);
  $('#lCsv').onclick = () => dlCsv('astra-dziennik.csv', ['data', 'akcja', 'typ_celu', 'id_celu', 'szczegoly'], shown().map(l => [l.created_at, l.action, l.target_type, l.target_id, JSON.stringify(l.details)]));
  draw();
}

boot();
})();
