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
var fdate = function (d) { try { return new Date(d).toLocaleString('pl-PL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };

function css() {
  var s = document.createElement('style');
  s.textContent =
    'body:not(.authenticated) #nfFloat,body:not(.authenticated) #nfPanel,body:not(.authenticated) #nfToast{display:none!important}' +
    '.nf-mb{margin-left:6px;display:inline-block;min-width:20px;height:20px;padding:0 6px;border-radius:99px;background:#ff4560;color:#fff;font:800 11px/20px Figtree,system-ui,sans-serif;text-align:center;vertical-align:middle}' +
    '.nf-mb[hidden]{display:none}' +
    '.nf-dot{position:relative}.nf-dot:after{content:"";position:absolute;top:6px;right:8px;width:10px;height:10px;border-radius:50%;background:#ff4560;border:2px solid #0f212e;box-shadow:0 0 0 0 #ff456088;animation:nfPulse 1.8s infinite}' +
    '@keyframes nfPulse{70%{box-shadow:0 0 0 8px #ff456000}}' +
    '#nfFloat{position:fixed;right:16px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:90;width:48px;height:48px;border-radius:50%;border:1px solid #2f5a3b;background:linear-gradient(145deg,#1a3624,#0c1710);color:#d9ffe3;font-size:22px;display:grid;place-items:center;cursor:pointer;box-shadow:0 10px 28px #000a}' +
    '#nfFloat i{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;padding:0 6px;border-radius:99px;background:#ff4560;color:#fff;font:800 11px/20px Figtree,system-ui,sans-serif;font-style:normal;text-align:center}' +
    '#nfFloat i[hidden]{display:none}' +
    '#nfPanel{position:fixed;right:14px;top:calc(72px + env(safe-area-inset-top,0px));z-index:9990;width:min(380px,calc(100vw - 24px));max-height:calc(100vh - 110px);display:flex;flex-direction:column;border:1px solid #2f5a3b;border-radius:20px;background:linear-gradient(160deg,#14271b,#0a120d);box-shadow:0 24px 70px #000d;color:#eaf5ec;font-family:Figtree,system-ui,sans-serif;animation:nfUp .22s cubic-bezier(.2,.9,.3,1)}' +
    '#nfPanel[hidden]{display:none}' +
    '#nfPanel header{position:static;display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid #ffffff14;background:none;backdrop-filter:none;box-shadow:none;font-weight:800;font-size:15px}' +
    '#nfPanel header button{width:30px;height:30px;border:0;border-radius:50%;background:#ffffff12;color:#b9c9bd;font-size:17px;cursor:pointer}' +
    '#nfList{overflow:auto;padding:10px;display:grid;gap:8px;overscroll-behavior:contain}' +
    '.nf-i{padding:12px 14px;border-radius:14px;background:#ffffff08;border:1px solid #ffffff12;animation:nfIn .3s both}' +
    '.nf-i.new{border-color:#00e70066;background:linear-gradient(90deg,#00e70016,#ffffff06 70%)}' +
    '.nf-i b{display:block;font-size:14px;color:#fff;overflow-wrap:anywhere}' +
    '.nf-i p{margin:4px 0 0;font-size:13px;line-height:1.5;color:#b9c9bd;overflow-wrap:anywhere;white-space:pre-wrap}' +
    '.nf-i small{display:block;margin-top:6px;font-size:11px;color:#7f9486}' +
    '.nf-i .all{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:99px;background:#ffd76a22;border:1px solid #ffd76a66;color:#ffd76a;font-size:9px;font-weight:800;letter-spacing:.06em}' +
    '.nf-e{margin:0;padding:22px 8px;text-align:center;font-size:13px;color:#7f9486}' +
    '#nfToast{position:fixed;top:calc(74px + env(safe-area-inset-top,0px));right:14px;z-index:99990;width:min(340px,calc(100vw - 28px));padding:14px 16px;border-radius:16px;border:2px solid #00e701;background:#0a1826f5;color:#fff;font-family:Figtree,system-ui,sans-serif;box-shadow:0 0 0 5px #00e70018,0 18px 50px #000c,0 0 40px #00e70033;cursor:pointer;opacity:0;pointer-events:none;transform:translateY(-14px) scale(.96);transition:opacity .28s,transform .35s cubic-bezier(.2,1.3,.4,1)}' +
    '#nfToast.on{opacity:1;pointer-events:auto;transform:none}' +
    '#nfToast b{display:block;font-size:15px;overflow-wrap:anywhere}' +
    '#nfToast span{margin-top:4px;font-size:13px;color:#b9c9bd;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}' +
    '#nfToast em{display:block;margin-top:6px;font-style:normal;font-size:11px;font-weight:800;color:#00e701}' +
    '@keyframes nfUp{from{opacity:0;transform:translateY(-8px) scale(.97)}}@keyframes nfIn{from{opacity:0;transform:translateY(8px)}}' +
    '@media(max-width:600px){#nfPanel{left:12px;right:12px;width:auto}}' +
    '@media(prefers-reduced-motion:reduce){.nf-dot:after,.nf-i,#nfPanel{animation:none}#nfToast{transition:none}}';
  document.head.appendChild(s);
}

function build() {
  var panel = document.createElement('section');
  panel.id = 'nfPanel'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Powiadomienia');
  panel.innerHTML = '<header><span>🔔 Powiadomienia</span><button type="button" id="nfClose" aria-label="Zamknij">×</button></header><div id="nfList"></div>';
  var toast = document.createElement('div');
  toast.id = 'nfToast'; toast.setAttribute('role', 'status'); toast.setAttribute('aria-live', 'polite');
  document.body.append(panel, toast);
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
  $('nfList').innerHTML = items.length ? items.map(function (x, i) {
    return '<div class="nf-i' + (x.id > base && fresh(x) ? ' new' : '') + '" style="animation-delay:' + Math.min(i, 8) * 30 + 'ms"><b>' + esc(x.title) + (x.user_id ? '' : '<span class="all">DLA WSZYSTKICH</span>') + '</b>' +
      (x.body ? '<p>' + esc(x.body) + '</p>' : '') + '<small>' + esc(fdate(x.created_at)) + '</small></div>';
  }).join('') : '<p class="nf-e">Brak powiadomień.</p>';
}

function openPanel() {
  prevSeen = seen(); isOpen = true;
  $('nfToast').classList.remove('on');
  $('nfPanel').hidden = false;
  if (items.length) mark(items[0].id);
  render();
}
function closePanel() { isOpen = false; $('nfPanel').hidden = true; render(); }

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
