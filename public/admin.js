// Panel admina. UWAGA: ten plik tylko wyświetla dane. O dostępie decyduje baza (RLS + funkcje admin_*),
// więc zwykły użytkownik, nawet z DevTools, nie pobierze cudzych danych ani niczego nie zmieni.
(() => {
let me = null, tab = 'stats';
const app = $('#app');
const STL = { new: 'NOWE', in_progress: 'W TRAKCIE', resolved: 'ROZWIĄZANE', rejected: 'ODRZUCONE' };
async function boot() {
  if (!need()) return;
  const { data } = await sb.auth.getSession();
  me = data.session && data.session.user;
  sb.auth.onAuthStateChange((ev, s) => { if (ev === 'SIGNED_IN' && !me) location.reload(); if (ev === 'SIGNED_OUT') { me = null; AstraAuth.unwatch(); app.innerHTML = ''; AstraAuth.show('login'); } });
  if (!me) { app.innerHTML = ''; AstraAuth.show('login'); return; }
  const { data: p } = await sb.from('profiles').select('role,banned,username').eq('id', me.id).single();
  if (p && p.banned) { AstraAuth.ban(); return; }
  AstraAuth.watch(me.id);
  if (!p || p.role !== 'admin' || p.banned) { app.innerHTML = '<div class="card narrow center"><h2>Brak dostępu</h2><p class="mut">To konto nie ma uprawnień administratora.</p></div>'; return; }
  app.innerHTML = '<section class="admin-hero"><div class="admin-hero-copy"><span class="admin-kicker">ASTRA CONTROL CENTER</span><h1>Panel administratora</h1><p>Centrum zarządzania społecznością, grami i bezpieczeństwem.</p></div><div class="admin-hero-actions"><span class="admin-live"><i></i> SYSTEM ONLINE</span><button class="btn ghost sm" id="adminRefresh">↻ Odśwież widok</button></div></section><nav class="tabs admin-tabs" id="tb" aria-label="Nawigacja administratora"></nav><div id="view" class="admin-view"></div>';
  const T = [['stats', '◈', 'Przegląd'], ['visits', '⌁', 'Ruch strony'], ['users', '♙', 'Użytkownicy'], ['games', '⚔', 'Gry'], ['reports', '✉', 'Zgłoszenia'], ['logs', '⌁', 'Dziennik'],['news', '✨', 'Nowości'],['maintenance', '⚙', 'Przerwa']];
  $('#tb').innerHTML = T.map(t => '<button data-t="' + t[0] + '"><span class="admin-tab-icon">' + t[1] + '</span><span>' + t[2] + '</span></button>').join('');
  $('#tb').querySelectorAll('button').forEach(b => b.onclick = () => go(b.dataset.t));
  $('#adminRefresh').onclick = () => go(tab);
  go(tab);
}
function go(t) {
  tab = t;
  $('#tb').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t == t));
  const view = $('#view');
  view.classList.remove('admin-view-enter');
  void view.offsetWidth;
  view.classList.add('admin-view-enter');
  const refresh = $('#adminRefresh');
  if (refresh) { refresh.disabled = true; refresh.textContent = '↻ Odświeżanie…'; }
  Promise.resolve(({ stats, visits, users, games, reports, logs, maintenance, news })[t]())
    .catch(x => toast(errMsg(x), 1))
    .finally(() => { if (refresh) { refresh.disabled = false; refresh.textContent = '↻ Odśwież widok'; } });
}
async function stats() {
  const s = await rpc('admin_stats');
  const metrics = [
    ['♙', 'Użytkownicy', s.users, 'Konta w systemie', 'users'],
    ['⚔', 'Rozegrane gry', s.games, 'Łączna liczba pojedynków', 'games'],
    ['◉', 'Aktywni 24 h', s.active_users_24h, 'Aktywność społeczności', 'users'],
    ['✉', 'Otwarte zgłoszenia', s.open_reports, 'Wymagają uwagi', 'reports']
  ];
  const types = Object.entries(s.by_type || {}).sort((a,b) => b[1]-a[1]);
  const max = Math.max(1, ...types.map(x => Number(x[1]) || 0));
  $('#view').innerHTML = '<div class="admin-metrics">' + metrics.map((m,i) =>
    '<button class="metric-card metric-' + i + '" data-jump="' + m[4] + '"><span class="metric-icon">' + m[0] + '</span><span class="metric-label">' + m[1] + '</span><strong>' + Number(m[2] || 0).toLocaleString('pl-PL') + '</strong><small>' + m[3] + '</small><span class="metric-arrow">Otwórz →</span></button>'
  ).join('') + '</div><div class="admin-dashboard-grid"><section class="card admin-panel-card"><div class="panel-heading"><div><span class="admin-kicker">ANALITYKA</span><h3>Gry według typu</h3></div><span class="panel-icon">▥</span></div>' +
  (types.length ? '<div class="type-bars">' + types.map(([k,n]) => '<div class="type-bar-row"><div><span>' + esc(k) + '</span><b>' + Number(n).toLocaleString('pl-PL') + '</b></div><div class="type-track"><i style="width:' + Math.max(3,Number(n)/max*100) + '%"></i></div></div>').join('') + '</div>' : '<p class="mut">Brak danych do wyświetlenia.</p>') +
  '</section><section class="card admin-panel-card admin-shortcuts"><div class="panel-heading"><div><span class="admin-kicker">SZYBKIE AKCJE</span><h3>Centrum operacyjne</h3></div><span class="panel-icon">✦</span></div><button data-jump="reports">✉ <span><b>Obsłuż zgłoszenia</b><small>Odpowiedz graczom i zmień statusy</small></span><i>→</i></button><button data-jump="users">♙ <span><b>Zarządzaj użytkownikami</b><small>Saldo, VIP, blokady, nicki i role</small></span><i>→</i></button><button data-jump="logs">⌁ <span><b>Sprawdź dziennik</b><small>Historia działań administratorów</small></span><i>→</i></button></section></div>';
  $('#view').querySelectorAll('[data-jump]').forEach(b => b.onclick = () => go(b.dataset.jump));
}
const fmtN = n => Number(n || 0).toLocaleString('pl-PL');
const WREASON = { signup_bonus: 'Bonus startowy', stake: 'Stawka', win: 'Wygrana', refund: 'Zwrot', bonus: 'Kasyno / bonus', admin_adjustment: 'Korekta admina' };
const MIGR = 'Brak nowych funkcji w bazie. Uruchom w Supabase plik supabase/migrations/012_admin_users.sql.';
const dbErr = x => (x && (x.code === 'PGRST202' || /could not find the function/i.test(x.message || ''))) ? MIGR : errMsg(x);
const parseInt0 = v => { const s = String(v ?? '').replace(/\s/g, '').replace(',', '.'); if (!/^[+-]?\d+$/.test(s)) return NaN; return parseInt(s, 10); };

// Własne okno (zamiast prompt(), który przeglądarki potrafią po cichu blokować).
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
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });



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
      <section class="card visit-details"><div class="panel-heading"><div><span class="admin-kicker">SZCZEGÓŁY</span><h3>Aktywność w poszczególnych okresach</h3></div></div><div id="visitTable" class="tw"><p class="mut">Ładowanie...</p></div></section>
      <p class="mut visit-note">Wizyta jest liczona maksymalnie raz na 30 minut na tej samej przeglądarce. Unikalny odwiedzający jest rozpoznawany za pomocą losowego identyfikatora zapisanego lokalnie w przeglądarce.</p>
    </div>`;

  let period = 7;
  const buttons = view.querySelectorAll('[data-period]');
  buttons.forEach(b => b.onclick = () => {
    if (b.disabled || period === Number(b.dataset.period)) return;
    period = Number(b.dataset.period);
    loadVisits();
  });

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
      const rows = seriesRes.data || [];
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

async function users() {
  $('#view').innerHTML =
    '<div class="admin-list-toolbar users-toolbar">' +
      '<label>⌕ Szukaj (nick, e-mail, ID)<input id="q" placeholder="np. anna, @gmail.com…" autocomplete="off"></label>' +
      '<label>Filtr<select id="userFilter"><option value="all">Wszyscy</option><option value="vip">Tylko VIP</option><option value="banned">Zablokowani</option><option value="admin">Administratorzy</option><option value="unverified">Niezweryfikowani</option><option value="normal">Zwykli, aktywni</option></select></label>' +
      '<label>Sortuj<select id="userSort"><option value="new">Najnowsi</option><option value="balance">Saldo ↓</option><option value="games">Liczba gier ↓</option><option value="login">Ostatnie logowanie</option><option value="name">Nick A–Z</option></select></label>' +
      '<div class="users-tools"><span class="admin-result-count" id="userCount"></span><button class="btn sm ghost" id="bonusAll">🎁 Bonus dla wszystkich</button><button class="btn sm ghost" id="csvBtn">⬇ CSV</button></div>' +
    '</div><div id="userSummary" class="user-summary"></div><div id="userWarn"></div><div class="card tw" id="ul"><p class="mut">Ładowanie…</p></div>';

  let rows = [], legacy = false;

  const load = async () => {
    const q = $('#q').value.trim();
    try {
      rows = await rpc('admin_find_users', { p_query: q, p_limit: 300 }) || [];
      legacy = false;
    } catch (x) {
      // Starsza baza bez migracji 012: wróć do zwykłego zapytania, żeby lista nadal działała.
      const clean = q.replace(/[%_,()]/g, '');
      let r = sb.from('profiles').select('*').order('created_at', { ascending: false }).limit(200);
      if (clean) r = r.ilike('username', '%' + clean + '%');
      const { data, error } = await r;
      if (error) { toast(errMsg(error), 1); return; }
      rows = data || []; legacy = true;
    }
    $('#userWarn').innerHTML = legacy ? '<div class="adm-warn">⚠ ' + esc(MIGR) + ' Do tego czasu działa tylko część akcji (VIP, blokada, korekta salda).</div>' : '';
    draw();
  };

  const visible = () => {
    const mode = $('#userFilter').value, sort = $('#userSort').value;
    let out = rows.filter(u => mode === 'all' || (mode === 'vip' && u.vip) || (mode === 'banned' && u.banned) ||
      (mode === 'admin' && u.role === 'admin') || (mode === 'unverified' && u.email_confirmed === false) ||
      (mode === 'normal' && !u.vip && !u.banned && u.role !== 'admin'));
    const by = {
      balance: (a, b) => Number(b.balance) - Number(a.balance),
      games: (a, b) => Number(b.games_played) - Number(a.games_played),
      login: (a, b) => new Date(b.last_sign_in_at || 0) - new Date(a.last_sign_in_at || 0),
      name: (a, b) => String(a.username).localeCompare(String(b.username), 'pl'),
      new: (a, b) => new Date(b.created_at) - new Date(a.created_at)
    };
    return out.sort(by[sort] || by.new);
  };

  const draw = () => {
    const list = visible();
    $('#userCount').textContent = list.length + ' / ' + rows.length + ' kont';
    $('#userSummary').innerHTML = [
      ['Konta', rows.length], ['VIP', rows.filter(u => u.vip).length], ['Zablokowane', rows.filter(u => u.banned).length],
      ['Suma sald', fmtN(rows.reduce((s, u) => s + Number(u.balance || 0), 0)) + ' PLN']
    ].map(c => '<span class="chip">' + c[0] + ': <b>' + (typeof c[1] === 'number' ? fmtN(c[1]) : c[1]) + '</b></span>').join('');
    $('#ul').innerHTML = list.length
      ? '<table class="users-table"><tr><th>Gracz</th><th>Rola</th><th>Saldo</th><th>Gry</th><th>W/P</th><th>Ostatnie logowanie</th><th>Status</th><th>Akcje</th></tr>' + list.map(u =>
        '<tr data-user-row="' + esc(u.id) + '"><td><div class="u-cell"><span class="u-av">' + esc(u.avatar || '🦊') + '</span><div><b>' + esc(u.username) + '</b>' +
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
    const render = () => {
      const self = me && u.id === me.id, isAdm = u.role === 'admin';
      box.innerHTML =
        '<div class="adm-m-head"><div class="u-cell"><span class="u-av big">' + esc(u.avatar || '🦊') + '</span><div><h3>' + esc(u.username) + (isAdm ? ' <span class="badge adm-b">ADMIN</span>' : '') + (u.vip ? ' <span class="badge vip-b">✦ VIP</span>' : '') + (u.banned ? ' <span class="badge ban-b">zablokowany</span>' : '') + '</h3>' +
          '<small class="mut">' + (u.email ? esc(u.email) + (u.email_confirmed === false ? ' (niepotwierdzony)' : '') : 'e-mail niedostępny (brak migracji 012)') + '</small></div></div><button class="adm-x" id="mClose" aria-label="Zamknij">✕</button></div>' +
        '<div id="mErr" class="adm-err" hidden></div>' +
        '<div class="adm-m-grid">' +
          '<div class="adm-stat"><span>Saldo</span><b>' + fmtN(u.balance) + ' PLN</b></div>' +
          '<div class="adm-stat"><span>Gry (W/P)</span><b>' + fmtN(u.games_played) + ' (' + fmtN(u.wins) + '/' + fmtN(u.losses) + ')</b></div>' +
          '<div class="adm-stat"><span>Zysk w kasynie</span><b>' + fmtN(u.casino_profit) + '</b></div>' +
          '<div class="adm-stat"><span>Konto od</span><b>' + fdate(u.created_at) + '</b></div>' +
          '<div class="adm-stat"><span>Ostatnie logowanie</span><b>' + fdate(u.last_sign_in_at) + '</b></div>' +
          '<div class="adm-stat"><span>ID</span><b class="idv" title="Kliknij, aby skopiować" id="copyId">' + esc(u.id.slice(0, 8)) + '…</b></div>' +
        '</div>' +
        (u.banned && u.ban_reason ? '<div class="adm-warn">Powód blokady: ' + esc(u.ban_reason) + '</div>' : '') +

        '<section class="adm-sec"><h4>💰 Saldo</h4>' +
          '<label>Powód (zapisywany w dzienniku)<input id="mReason" value="Korekta administratora" maxlength="200"></label>' +
          '<div class="adm-row"><label>Dodaj / odejmij (np. 500 lub -200)<input id="mDelta" inputmode="numeric" placeholder="500"></label><button class="btn" id="mApply">Zastosuj</button></div>' +
          '<div class="adm-chips">' + [100, 500, 1000, 5000, -100, -500].map(n => '<button type="button" class="chip-btn" data-d="' + n + '">' + (n > 0 ? '+' : '') + n + '</button>').join('') + '</div>' +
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

        (u.wallet ? '<section class="adm-sec"><h4>🧾 Ostatnie zmiany salda</h4>' + (u.wallet.length ? '<div class="tw"><table><tr><th>Data</th><th>Typ</th><th>Zmiana</th><th>Saldo po</th></tr>' + u.wallet.map(t =>
          '<tr><td>' + fdate(t.created_at) + '</td><td>' + esc(WREASON[t.reason] || t.reason) + '</td><td class="' + (t.amount >= 0 ? 'win' : 'lose') + '">' + (t.amount >= 0 ? '+' : '') + fmtN(t.amount) + '</td><td>' + fmtN(t.balance_after) + '</td></tr>').join('') + '</table></div>' : '<p class="mut">Brak wpisów.</p>') + '</section>' : '') +
        (u.rounds && u.rounds.length ? '<section class="adm-sec"><h4>🎰 Ostatnie rundy w kasynie</h4><div class="tw"><table><tr><th>Data</th><th>Gra</th><th>Wynik</th><th>Zysk</th></tr>' + u.rounds.map(r =>
          '<tr><td>' + fdate(r.created_at) + '</td><td>' + esc(r.game_type) + '</td><td>' + (r.won ? '<span class="win">wygrana</span>' : '<span class="lose">przegrana</span>') + '</td><td class="' + (r.profit >= 0 ? 'win' : 'lose') + '">' + (r.profit >= 0 ? '+' : '') + fmtN(r.profit) + '</td></tr>').join('') + '</table></div></section>' : '');
      wire();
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
        act(e.currentTarget, () => rpc('admin_adjust_balance', { p_user: u.id, p_amount: n, p_reason: reason() }), 'Saldo zmienione o ' + (n > 0 ? '+' : '') + fmtN(n) + '.');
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
          if (dbErr(x) === MIGR) return rpc('admin_set_banned', { p_user: u.id, p_banned: ban }); // awaryjnie: stara funkcja bez powodu
          throw x;
        }), ban ? 'Konto zablokowane.' : 'Konto odblokowane.');
      };
    };
    try { await fetchDetails(); render(); } catch (x) { box.innerHTML = '<p class="lose">' + esc(dbErr(x)) + '</p><button class="btn ghost" id="mClose">Zamknij</button>'; $('#mClose').onclick = closeModal; }
  }

  // ---------- bonus dla wszystkich ----------
  $('#bonusAll').onclick = () => {
    const box = openModal('<div class="adm-m-head"><h3>🎁 Bonus dla wszystkich</h3><button class="adm-x" id="mClose" aria-label="Zamknij">✕</button></div>' +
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
  $('#csvBtn').onclick = () => {
    const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const head = ['nick', 'email', 'rola', 'vip', 'saldo', 'gry', 'wygrane', 'przegrane', 'zablokowany', 'konto_od', 'ostatnie_logowanie'];
    const lines = [head.join(',')].concat(visible().map(u => [u.username, u.email || '', u.role, u.vip ? 'tak' : 'nie', u.balance, u.games_played, u.wins, u.losses, u.banned ? 'tak' : 'nie', u.created_at, u.last_sign_in_at || ''].map(cell).join(',')));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'astra-uzytkownicy.csv'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  $('#q').oninput = () => { clearTimeout(users.t); users.t = setTimeout(load, 300); };
  $('#userFilter').onchange = $('#userSort').onchange = draw;
  await load();
}
async function games() {
  const { data, error } = await sb.from('games').select('*').order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  const ids = [...new Set(data.flatMap(g => [g.creator_id, g.winner_id, g.loser_id].filter(Boolean)))];
  const { data: ps } = await sb.from('profiles').select('id,username').in('id', ids);
  const nm = Object.fromEntries((ps || []).map(p => [p.id, p.username]));
  $('#view').innerHTML = '<div class="card tw"><table><tr><th>Kod</th><th>Typ</th><th>Status</th><th>Stawka</th><th>Twórca</th><th>Zwycięzca</th><th>Start</th><th>Koniec</th></tr>' + data.map(g => '<tr><td>' + esc(g.room_code) + '</td><td>' + esc(g.game_type) + '</td><td>' + g.status + '</td><td>' + g.stake + '</td><td>' + esc(nm[g.creator_id] || '—') + '</td><td>' + esc(nm[g.winner_id] || '—') + '</td><td>' + fdate(g.started_at) + '</td><td>' + fdate(g.finished_at) + '</td></tr>').join('') + '</table></div>';
}
async function reports() {
  const { data, error } = await sb.from('reports').select('*,profiles(username),report_messages(*)').order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  $('#view').innerHTML = '<div class="admin-list-toolbar"><label>⌕ Szukaj zgłoszenia<input id="reportSearch" placeholder="Numer, nick lub tytuł…"></label><label>Filtr statusu<select id="reportFilter"><option value="all">Wszystkie statusy</option><option value="new">Nowe</option><option value="in_progress">W trakcie</option><option value="resolved">Rozwiązane</option><option value="rejected">Odrzucone</option></select></label><span class="admin-result-count" id="reportCount"></span></div><div id="reportList">' + (data.length ? data.map(r => {
    const msgs = (r.report_messages || []).sort((a, b) => a.id - b.id)
      .map(m => '<div class="msg ' + (m.is_admin ? 'adm' : '') + '">' + (m.is_admin ? '<b>Admin:</b> ' : '<b>Gracz:</b> ') + esc(m.body) + '</div>').join('');
    const claim = r.status === 'new' ? '<button class="btn sm" data-claim="' + r.id + '">Przejmij · ustaw W TRAKCIE</button>' : '';
    return '<article class="card admin-ticket" data-ticket="' + r.id + '"><div class="ticket-head"><div><span class="badge ' + r.status + '">' + STL[r.status] + '</span> <b>#' + r.id + ' ' + esc(r.title) + '</b><div class="mut">' + esc(r.profiles && r.profiles.username) + ' · ' + esc(r.category) + ' · ' + esc(r.priority) + ' · ' + fdate(r.created_at) + '</div></div>' + claim + '</div><div class="msg">' + esc(r.description) + '</div><div class="ticket-thread">' + msgs + '</div><div class="ticket-reply"><label>Odpowiedź do gracza<textarea data-reply="' + r.id + '" placeholder="Napisz odpowiedź… (nie musisz zmieniać statusu osobno)" maxlength="2000"></textarea></label><button class="btn sm" data-send="' + r.id + '">Wyślij odpowiedź</button></div><div class="ticket-actions"><span class="mut">Zmień status:</span>' + Object.entries(STL).map(([k, l]) => '<button class="btn sm ghost" data-status="' + r.id + '|' + k + '">' + l + '</button>').join('') + '<button class="btn sm danger" data-delete="' + r.id + '">Usuń zgłoszenie</button></div></article>';
  }).join('') : '<div class="card"><p class="mut">Brak zgłoszeń.</p></div>') + '</div>';
  const applyReportFilters = () => {
    const q = ($('#reportSearch')?.value || '').trim().toLowerCase();
    const st = $('#reportFilter')?.value || 'all';
    let shown = 0;
    $('#reportList').querySelectorAll('[data-ticket]').forEach(card => {
      const row = data.find(r => String(r.id) === card.dataset.ticket);
      const hay = [row && row.id, row && row.title, row && row.description, row && row.profiles && row.profiles.username].join(' ').toLowerCase();
      const ok = (st === 'all' || (row && row.status === st)) && (!q || hay.includes(q));
      card.hidden = !ok; if (ok) shown++;
    });
    $('#reportCount').textContent = shown + ' / ' + data.length + ' zgłoszeń';
  };
  $('#reportSearch').oninput = applyReportFilters;
  $('#reportFilter').onchange = applyReportFilters;
  applyReportFilters();

  const reload = async () => { await reports(); };
  $('#view').querySelectorAll('[data-claim]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    try {
      await rpc('admin_set_report', { p_id: +b.dataset.claim, p_status: 'in_progress', p_reply: null });
      toast('Zgłoszenie przejęte. Status: W TRAKCIE.'); await reload();
    } catch (x) { b.disabled = false; toast(errMsg(x), 1); }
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
      try {
        await rpc('admin_set_maintenance', { p_on: next });
        on = next;
        toast(on ? 'Przerwa techniczna WŁĄCZONA.' : 'Przerwa techniczna wyłączona.');
      } catch (x) { toast(errMsg(x), 1); }
      draw();
    };
  };
  draw();
}
  async function news() {
  const { data, error } = await sb.from('news').select('*').order('id', { ascending: false }).limit(50);
  if (error) throw error;
  $('#view').innerHTML =
    '<section class="card admin-panel-card narrow"><div class="panel-heading"><div><span class="admin-kicker">AKTUALIZACJE</span><h3>Dodaj nowość</h3></div><span class="panel-icon">✨</span></div>' +
    '<p class="mut">Gracze zobaczą ją raz w oknie „Co nowego” po wejściu na stronę.</p>' +
    '<label>Emoji<input id="nEmoji" value="✨" maxlength="4"></label>' +
    '<label>Tytuł<input id="nTitle" maxlength="80" placeholder="np. Nowa gra: Plinko"></label>' +
    '<label>Opis<textarea id="nBody" maxlength="400" placeholder="Co się zmieniło?"></textarea></label>' +
    '<button class="btn" id="nAdd">Opublikuj</button></section>' +
    '<div class="card tw"><table><tr><th>Data</th><th>Wpis</th><th></th></tr>' + data.map(n =>
      '<tr><td>' + fdate(n.created_at) + '</td><td>' + esc(n.emoji) + ' <b>' + esc(n.title) + '</b><br><small class="mut">' + esc(n.body) + '</small></td><td><button class="btn sm danger" data-del="' + n.id + '">Usuń</button></td></tr>'
    ).join('') + '</table></div>';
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
  
async function logs() {
  const { data, error } = await sb.from('admin_logs').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  $('#view').innerHTML = '<div class="card tw"><table><tr><th>Data</th><th>Akcja</th><th>Cel</th><th>Szczegóły</th></tr>' + data.map(l => '<tr><td>' + fdate(l.created_at) + '</td><td>' + esc(l.action) + '</td><td>' + esc(l.target_type) + ' ' + esc(l.target_id) + '</td><td>' + esc(JSON.stringify(l.details)) + '</td></tr>').join('') + '</table></div>';
}
boot();
})();
