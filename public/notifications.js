/* ASTRA · powiadomienia dla gracza (pozycja w menu, lista i wyskakujące okienko).
   Czyta tabelę notifications (pola: id, user_id, title, body, created_at),
   do której zapisuje admin_notify z panelu admina. Puste user_id = dla wszystkich.
   Otwierane z menu: elementy [data-notif] (panel boczny) i #notifBtnMenu (menu profilu).
   Gdy strona nie ma takich elementów, pojawia się pływający dzwonek (awaryjnie).
   Stan "przeczytane" jest zapamiętywany w przeglądarce (localStorage). */
(function () {
'use strict';
if (window.__astraNotif) return; window.__astraNotif = 1;

var DAYS = 14, POLL = 45000;
var uid = null, items = [], popped = 0, prevSeen = 0, isOpen = false, toastT = null, started = false, floating = null;
var $ = function (id) { return document.getElementById(id); };
var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var key = function () { return 'astra_notif_seen_' + uid; };
var seen = function () { try { return Number(localStorage.getItem(key())) || 0; } catch (e) { return 0; } };
var mark = function (n) { try { localStorage.setItem(key(), String(n)); } catch (e) { /* brak storage */ } };
var fresh = function (n) { return Date.now() - new Date(n.created_at) < DAYS * 864e5; };
var unread = function () { var s = seen(); return items.filter(function (n) { return n.id > s && fresh(n); }); };
var ago = function (d) { var t = new Date(d), m = Math.floor((Date.now() - t) / 60000); if (!(m >= 0)) m = 0; if (m < 1) return 'przed chwilą'; if (m < 60) return m + ' min temu'; var h = Math.floor(m / 60); if (h < 24) return h + ' godz. temu'; if (h < 48) return 'wczoraj, ' + t.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }); return fdate(d); };
var fdate = function (d) { try { return new Date(d).toLocaleString('pl-PL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };

function css() {
  var s = document.createElement('style');
  s.textContent =
    'body:not(.authenticated) #nfFloat,body:not(.authenticated) #nfPanel,body:not(.authenticated) #nfToast,body:not(.authenticated) #nfScrim{display:none!important}' +
    '.nf-mb{margin-left:6px;display:inline-block;min-width:20px;height:20px;padding:0 6px;border-radius:99px;background:#ff4560;color:#fff;font:800 11px/20px Figtree,system-ui,sans-serif;text-align:center;vertical-align:middle}' +
    '.nf-mb[hidden]{display:none}' +
    '.nf-dot{position:relative}.nf-dot:after{content:"";position:absolute;top:6px;right:8px;width:10px;height:10px;border-radius:50%;background:#ff4560;border:2px solid #0f212e;box-shadow:0 0 0 0 #ff456088;animation:nfPulse 1.8s infinite}' +
    '@keyframes nfPulse{70%{box-shadow:0 0 0 8px #ff456000}}' +
    '#nfFloat{position:fixed;right:16px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:90;width:48px;height:48px;border-radius:50%;border:1px solid #2f5a3b;background:linear-gradient(145deg,#1a3624,#0c1710);color:#d9ffe3;font-size:22px;display:grid;place-items:center;cursor:pointer;box-shadow:0 10px 28px #000a}' +
    '#nfFloat i{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;padding:0 6px;border-radius:99px;background:#ff4560;color:#fff;font:800 11px/20px Figtree,system-ui,sans-serif;font-style:normal;text-align:center}' +
    '#nfFloat i[hidden]{display:none}' +
    '#nfScrim{position:fixed;inset:0;z-index:9989;background:#02080ccc;-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);opacity:0;pointer-events:none;transition:opacity .22s}' +
    '#nfScrim.on{opacity:1;pointer-events:auto}' +
    '@media(min-width:601px){#nfScrim{background:transparent;-webkit-backdrop-filter:none;backdrop-filter:none}}' +
    '#nfPanel{position:fixed;right:14px;top:calc(72px + env(safe-area-inset-top,0px));z-index:9990;width:min(400px,calc(100vw - 24px));max-height:calc(100vh - 110px);display:flex;flex-direction:column;overflow:hidden;border:1px solid #2f5a3b;border-radius:22px;background:radial-gradient(420px 170px at 100% 0,#00e70018,transparent 70%),linear-gradient(165deg,#15291d,#0a120d);box-shadow:0 28px 80px #000e,0 0 0 1px #00000040;color:#eaf5ec;font-family:Figtree,system-ui,sans-serif;animation:nfUp .24s cubic-bezier(.2,.9,.3,1)}' +
    '#nfPanel[hidden]{display:none}' +
    '.nf-h{display:flex;flex-direction:row;align-items:center;gap:11px;padding:16px 16px 14px;border-bottom:1px solid #ffffff12;text-align:left}' +
    '.nf-h .ti{flex:none;width:38px;height:38px;border-radius:12px;display:grid;place-items:center;font-size:19px;background:linear-gradient(145deg,#1f4a31,#12281b);border:1px solid #2f5a3b}' +
    '.nf-h b{flex:1;min-width:0;font-size:17px;font-weight:800;letter-spacing:-.01em;color:#fff}' +
    '.nf-h em{flex:none;font-style:normal;padding:4px 10px;border-radius:99px;background:#00e70020;border:1px solid #00e70055;color:#00e701;font-size:11px;font-weight:800}' +
    '.nf-h em:empty{display:none}' +
    '.nf-h .x{flex:none;width:34px;height:34px;border:0;border-radius:50%;background:#ffffff12;color:#c4d4c8;font-size:20px;line-height:1;cursor:pointer;transition:background .15s}' +
    '.nf-h .x:hover{background:#ffffff20}' +
    '#nfList{overflow:auto;padding:12px;display:grid;gap:9px;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}' +
    '.nf-i{position:relative;display:grid;grid-template-columns:42px minmax(0,1fr);gap:12px;align-items:start;padding:13px 14px;border-radius:16px;background:#ffffff08;border:1px solid #ffffff10;text-align:left;animation:nfIn .32s both}' +
    '.nf-i .ic{width:42px;height:42px;border-radius:13px;display:grid;place-items:center;font-size:20px;background:#ffffff0d}' +
    '.nf-i.new{border-color:#00e70055;background:linear-gradient(100deg,#00e70018,#ffffff06 78%)}' +
    '.nf-i.new .ic{background:#00e70024;box-shadow:inset 0 0 0 1px #00e70040}' +
    '.nf-i.new:after{content:"";position:absolute;top:14px;right:14px;width:9px;height:9px;border-radius:50%;background:#00e701;box-shadow:0 0 10px #00e701}' +
    '.nf-i .tx{min-width:0}' +
    '.nf-i b{display:block;padding-right:18px;font-size:14.5px;line-height:1.3;color:#fff;overflow-wrap:anywhere}' +
    '.nf-i p{margin:4px 0 0;font-size:13px;line-height:1.5;color:#b9c9bd;overflow-wrap:anywhere;white-space:pre-wrap}' +
    '.nf-i .mt{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:11.5px;color:#7f9486;font-weight:700}' +
    '.nf-i .all{padding:2px 8px;border-radius:99px;background:#ffd76a1c;border:1px solid #ffd76a55;color:#ffd76a;font-size:9.5px;font-weight:800;letter-spacing:.07em}' +
    '.nf-e{display:grid;justify-items:center;gap:6px;padding:34px 12px;text-align:center;color:#7f9486;font-size:13px}' +
    '.nf-e span{font-size:38px;opacity:.7}.nf-e b{color:#c4d4c8;font-size:15px}' +
    '#nfToast{position:fixed;top:calc(74px + env(safe-area-inset-top,0px));right:14px;z-index:99990;width:min(340px,calc(100vw - 28px));padding:14px 16px;border-radius:16px;border:2px solid #00e701;background:#0a1826f5;color:#fff;font-family:Figtree,system-ui,sans-serif;box-shadow:0 0 0 5px #00e70018,0 18px 50px #000c,0 0 40px #00e70033;cursor:pointer;opacity:0;pointer-events:none;transform:translateY(-14px) scale(.96);transition:opacity .28s,transform .35s cubic-bezier(.2,1.3,.4,1)}' +
    '#nfToast.on{opacity:1;pointer-events:auto;transform:none}' +
    '#nfToast b{display:block;font-size:15px;overflow-wrap:anywhere}' +
    '#nfToast span{margin-top:4px;font-size:13px;color:#b9c9bd;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}' +
    '#nfToast em{display:block;margin-top:6px;font-style:normal;font-size:11px;font-weight:800;color:#00e701}' +
    '@keyframes nfUp{from{opacity:0;transform:translateY(-8px) scale(.97)}}@keyframes nfIn{from{opacity:0;transform:translateY(8px)}}@keyframes nfSheet{from{transform:translateY(100%)}}' +
    '@media(max-width:600px){#nfPanel{left:0;right:0;top:auto;bottom:0;width:auto;max-height:78vh;border-radius:26px 26px 0 0;border-bottom:0;padding-bottom:env(safe-area-inset-bottom,0px);animation:nfSheet .3s cubic-bezier(.2,.9,.3,1)}' +
    '#nfPanel:before{content:"";display:block;width:44px;height:4px;margin:9px auto 0;border-radius:4px;background:#ffffff30}' +
    '.nf-h{padding-top:12px}}' +
    '@media(prefers-reduced-motion:reduce){.nf-dot:after,.nf-i,#nfPanel{animation:none}#nfToast,#nfScrim{transition:none}}';
  document.head.appendChild(s);
}

function build() {
  var panel = document.createElement('section');
  panel.id = 'nfPanel'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Powiadomienia');
  panel.innerHTML = '<div class="nf-h"><span class="ti">🔔</span><b>Powiadomienia</b><em id="nfCnt"></em><button type="button" class="x" id="nfClose" aria-label="Zamknij">×</button></div><div id="nfList"></div>';
  var scrim = document.createElement('div'); scrim.id = 'nfScrim';
  var toast = document.createElement('div');
  toast.id = 'nfToast'; toast.setAttribute('role', 'status'); toast.setAttribute('aria-live', 'polite');
  document.body.append(scrim, panel, toast);
  // awaryjnie: pływający dzwonek tylko wtedy, gdy strona nie ma pozycji w menu
  if (!document.querySelector('[data-notif],#notifBtnMenu')) {
    floating = document.createElement('button');
    floating.id = 'nfFloat'; floating.type = 'button'; floating.setAttribute('data-notif', '1'); floating.setAttribute('aria-label', 'Powiadomienia');
    floating.innerHTML = '🔔<i class="ai-badge" hidden>0</i>';
    document.body.appendChild(floating);
  }
  $('nfClose').onclick = closePanel;
  toast.onclick = function () { toast.classList.remove('on'); openPanel(); };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen) closePanel(); });
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-notif],#notifBtnMenu')) { e.preventDefault(); isOpen ? closePanel() : openPanel(); return; }
    if (isOpen && !e.target.closest('#nfPanel')) closePanel();
  }, true);
}

function paintBadges(n) {
  var txt = n > 9 ? '9+' : String(n);
  document.querySelectorAll('[data-notif] .ai-badge,.nf-mb').forEach(function (b) { b.textContent = txt; b.hidden = !n; });
  ['aiMenuBtn', 'aiBurger'].forEach(function (id) { var e = $(id); if (e) e.classList.toggle('nf-dot', !!n); });
}

function render() {
  if (!$('nfList')) return;
  paintBadges(isOpen ? 0 : unread().length);
  var base = isOpen ? prevSeen : seen();
  var cnt = $('nfCnt'); if (cnt) { var k = items.filter(function (x) { return x.id > base && fresh(x); }).length; cnt.textContent = k ? k + (k === 1 ? ' nowe' : ' nowe') : ''; }
  $('nfList').innerHTML = items.length ? items.map(function (x, i) {
    return '<div class="nf-i' + (x.id > base && fresh(x) ? ' new' : '') + '" style="animation-delay:' + Math.min(i, 8) * 35 + 'ms"><span class="ic">' + (x.user_id ? '💬' : '📢') + '</span><div class="tx"><b>' + esc(x.title) + '</b>' +
      (x.body ? '<p>' + esc(x.body) + '</p>' : '') + '<div class="mt"><span>' + esc(ago(x.created_at)) + '</span>' + (x.user_id ? '' : '<span class="all">DLA WSZYSTKICH</span>') + '</div></div></div>';
  }).join('') : '<div class="nf-e"><span>🔕</span><b>Brak powiadomień</b>Gdy pojawi się coś nowego, zobaczysz to tutaj.</div>';
}

function openPanel() {
  prevSeen = seen(); isOpen = true;
  $('nfToast').classList.remove('on');
  $('nfPanel').hidden = false; $('nfScrim').classList.add('on');
  if (items.length) mark(items[0].id);
  render();
}
function closePanel() { isOpen = false; $('nfPanel').hidden = true; $('nfScrim').classList.remove('on'); render(); }

function toast(list) {
  var n = list[0], t = $('nfToast');
  t.innerHTML = '<b>🔔 ' + esc(n.title) + '</b>' + (n.body ? '<span>' + esc(n.body) + '</span>' : '') + (list.length > 1 ? '<em>+' + (list.length - 1) + ' więcej</em>' : '<em>Kliknij, aby zobaczyć</em>');
  t.classList.add('on'); clearTimeout(toastT);
  toastT = setTimeout(function () { t.classList.remove('on'); }, 9000);
}

async function load() {
  try {
    var s = await sb.auth.getSession(), u = s && s.data && s.data.session && s.data.session.user;
    if (!u) return;
    if (u.id !== uid) { uid = u.id; popped = 0; items = []; }
    var q = await sb.from('notifications').select('id,user_id,title,body,created_at').order('id', { ascending: false }).limit(30);
    if (q.error) return;
    items = (q.data || []).filter(function (n) { return !n.user_id || n.user_id === uid; });
    if (isOpen) { if (items.length) mark(items[0].id); }
    else { var un = unread(); if (un.length && un[0].id > popped) { popped = un[0].id; toast(un); } }
    render();
  } catch (e) { /* brak tabeli lub uprawnień: lista zostaje pusta */ }
}

function start() {
  if (started || typeof sb === 'undefined' || !sb) return; started = true;
  css(); build(); render(); load();
  try { sb.channel('astra-notifications').on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, function () { load(); }).subscribe(); } catch (e) { /* realtime opcjonalny */ }
  setInterval(function () { if (!document.hidden) load(); }, POLL);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
}

if (document.body.classList.contains('authenticated')) start();
else {
  var mo = new MutationObserver(function () { if (document.body.classList.contains('authenticated')) { mo.disconnect(); start(); } });
  mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
}
})();
