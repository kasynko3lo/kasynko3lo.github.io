/* ASTRA CASINO — wspólna nawigacja w stylu Stake (gry + bitwy).
   Buduje: pasek górny (burger, logo, saldo, profil), sidebar (desktop) / szufladę (telefon)
   oraz dolny pasek na telefonie. Style: nav.css.
   API: AstraNav.update({name, role, balance, vip, admin, avatar}), AstraNav.tab(t), AstraNav.badge(name, n). */
(function () {
  'use strict';
  var me = document.currentScript;
  var page = (me && me.getAttribute('data-page')) || 'index';
  var doc = document, root = doc.documentElement, body = doc.body;
  var isIndex = page === 'index';

  root.classList.add('ai-nav');
  body.classList.add('ai-nav', 'ai-page-' + page);

  var P = {
    games: '<rect x="2" y="7" width="20" height="11" rx="4"/><path d="M7 10v5M4.5 12.5h5"/><circle cx="16" cy="11.2" r=".7"/><circle cx="18.6" cy="13.8" r=".7"/>',
    swords: '<path d="M4 20 18 6M14 6h4v4M20 20 6 6M10 6H6v4"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="9" cy="15" r="1"/><circle cx="15" cy="15" r="1"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.2A6.2 6.2 0 0 1 21.5 20"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    play: '<path d="M7 5v14l12-7z"/>'
  };
  function svg(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + P[k] + '</svg>'; }

  var DUEL_TABS = [
    ['play', 'Tryby gier', 'play'],
    ['friends', 'Znajomi', 'users'],
    ['hist', 'Historia', 'clock'],
    ['rank', 'Rankingi', 'trophy'],
    ['prof', 'Profil', 'user'],
    ['rep', 'Pomoc', 'help']
  ];

  function brand(extra) {
    return '<a class="ai-brand" href="index.html"' + (extra || '') + '><img class="ai-logo" src="logo.png" alt=""><span>astra<i>casino</i></span></a>';
  }
  function liDuel(t) {
    return '<a class="ai-li" href="duel.html" data-t="' + t[0] + '">' + svg(t[2]) + '<span class="lb">' + t[1] + '</span>' +
      (t[0] === 'friends' ? '<span class="ai-badge" data-b="friends" hidden>0</span>' : '') + '</a>';
  }

  var html = '' +
    '<header class="ai-top">' +
      '<button class="ai-ico ai-burger" id="aiBurger" type="button" aria-label="Menu"><span></span><span></span><span></span></button>' +
      brand() +
      '<div class="ai-mid"><div class="ai-bal" id="aiBal" hidden><span class="ai-coin">PLN</span><span id="bal">0</span><small>PLN</small></div></div>' +
      '<div class="ai-profile" id="aiProfile" hidden>' +
        '<button class="ai-me" id="aiMe" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Profil">' +
          '<span class="ai-av" id="playerAvatar">🦊</span>' +
          '<span id="playerName" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Gracz</span>' +
          '<span class="ai-caret"></span>' +
        '</button>' +
        '<div class="ai-menu" id="aiMenu" hidden>' +
          '<div class="ai-mhead"><b id="menuName">Gracz</b><small id="menuRole">GRACZ ONLINE</small><span class="ai-vip" id="aiVip" hidden>★ VIP</span></div>' +
          (isIndex ? '<div class="lv" id="lv" tabindex="0"><b>Poziom 1</b><i><u></u></i></div>' : '') +
          '<button class="ai-item gold" id="aiVipBonus" type="button" hidden>🎁 Dzienny bonus VIP (+250)</button>' +
          '<button class="ai-item" id="aiReset" type="button">↺ Ustaw saldo na 1000</button>' +
          (isIndex ? '<button class="ai-item" id="snd" type="button" data-on="0">♫ Dźwięk: wył.</button>' : '') +
          '<a class="ai-item" id="aiAdmin" href="admin.html" hidden>🛠 Panel admina</a>' +
          '<button class="ai-item danger" id="logout" type="button">⎋ Wyloguj</button>' +
        '</div>' +
      '</div>' +
    '</header>' +
    '<aside class="ai-side" id="aiSide">' +
      '<div class="ai-side-head">' + brand() + '<button class="ai-ico" id="aiClose" type="button" aria-label="Zamknij menu" style="color:#b1bad3;font-size:22px">✕</button></div>' +
      '<div class="ai-seg">' +
        '<a href="index.html" data-seg="index"' + (isIndex ? ' class="on"' : '') + '>' + svg('games') + '<span class="lb">Gry</span></a>' +
        '<a href="duel.html" data-seg="duel"' + (!isIndex ? ' class="on"' : '') + '>' + svg('swords') + '<span class="lb">Bitwy</span></a>' +
      '</div>' +
      '<div class="ai-cap"><span>Kasyno</span></div>' +
      '<nav class="ai-list">' +
        '<a class="ai-li" href="' + (isIndex ? '#cat' : 'index.html') + '" data-go="cat">' + svg('dice') + '<span class="lb">Oryginały ASTRA</span></a>' +
        '<a class="ai-li" href="' + (isIndex ? '#rankings' : 'index.html') + '" data-go="rankings">' + svg('trophy') + '<span class="lb">TOP Graczy</span></a>' +
      '</nav>' +
      '<div class="ai-cap"><span>Bitwy</span></div>' +
      '<nav class="ai-list">' + DUEL_TABS.map(liDuel).join('') + '</nav>' +
      '<div class="ai-spacer"></div>' +
      '<div class="ai-promo"><b>ASTRA VIP</b><span>Dzienny bonus +250 PLN, własny awatar i ranga przy nicku.</span><small>Zapytaj administratora</small></div>' +
      '<div class="ai-side-foot">Wirtualne PLN bez wartości pieniężnej. Brak wpłat i wypłat.</div>' +
    '</aside>' +
    '<div class="ai-scrim" id="aiScrim"></div>' +
    '<nav class="ai-bottom" id="aiBottom">' +
      '<a href="index.html" data-seg="index"' + (isIndex ? ' class="on"' : '') + '>' + svg('games') + '<span>Gry</span></a>' +
      '<a href="duel.html" data-seg="duel"' + (!isIndex ? ' class="on"' : '') + '>' + svg('swords') + '<span>Bitwy</span></a>' +
      '<a href="duel.html" data-t="friends">' + svg('users') + '<span>Znajomi</span><span class="ai-badge" data-b="friends" hidden style="position:absolute;top:6px;left:calc(50% + 6px);min-width:16px;padding:0 4px;font-size:10px;line-height:16px">0</span></a>' +
      '<button type="button" id="aiMore">' + svg('menu') + '<span>Menu</span></button>' +
    '</nav>';

  var wrap = doc.createElement('div');
  wrap.innerHTML = html;
  var first = body.firstChild;
  while (wrap.firstChild) body.insertBefore(wrap.firstChild, first);

  var $ = function (id) { return doc.getElementById(id); };
  var menu = $('aiMenu'), meBtn = $('aiMe');

  /* ---------- helpers ---------- */
  function say(msg, bad) { try { if (typeof window.toast === 'function') window.toast(msg, bad ? 1 : 0); } catch (_) {} }
  function errText(e) { try { return typeof window.errMsg === 'function' ? window.errMsg(e) : (e && e.message) || 'Błąd'; } catch (_) { return 'Błąd'; } }
  function client() { try { return typeof sb !== 'undefined' ? sb : null; } catch (_) { return null; } }
  function fmt(n) { try { return Number(n).toLocaleString('pl-PL'); } catch (_) { return String(n); } }

  /* ---------- szuflada / zwijanie ---------- */
  function closeDrawer() { body.classList.remove('ai-open'); }
  function closeMenu() { menu.hidden = true; meBtn.setAttribute('aria-expanded', 'false'); }
  try { if (localStorage.getItem('astra_nav_collapsed') === '1') body.classList.add('ai-collapsed'); } catch (_) {}
  $('aiBurger').onclick = function () {
    var c = body.classList.toggle('ai-collapsed');
    try { localStorage.setItem('astra_nav_collapsed', c ? '1' : '0'); } catch (_) {}
  };
  $('aiMore').onclick = function () { body.classList.add('ai-open'); };
  $('aiClose').onclick = closeDrawer;
  $('aiScrim').onclick = closeDrawer;

  /* ---------- menu profilu ---------- */
  meBtn.onclick = function (e) {
    e.stopPropagation();
    var open = menu.hidden;
    menu.hidden = !open;
    meBtn.setAttribute('aria-expanded', String(open));
  };
  menu.addEventListener('click', function (e) { e.stopPropagation(); });
  doc.addEventListener('click', closeMenu);
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeMenu(); closeDrawer(); } });

  /* ---------- przełączanie zakładek bitew ---------- */
  function openTab(t, ev) {
    if (typeof window.AstraGo === 'function' && !isIndex) {
      if (ev) ev.preventDefault();
      window.AstraGo(t);
      closeDrawer();
      return;
    }
    try { sessionStorage.setItem('astra_goto', t); } catch (_) {}
    /* bez preventDefault: link prowadzi do duel.html */
  }
  Array.prototype.forEach.call(doc.querySelectorAll('[data-t]'), function (a) {
    a.addEventListener('click', function (e) { openTab(a.getAttribute('data-t'), e); });
  });
  Array.prototype.forEach.call(doc.querySelectorAll('.ai-li[data-go]'), function (a) {
    a.addEventListener('click', function () { closeDrawer(); });
  });
  Array.prototype.forEach.call(doc.querySelectorAll('.ai-seg a, .ai-bottom a[data-seg]'), function (a) {
    a.addEventListener('click', function (e) {
      var seg = a.getAttribute('data-seg');
      if (seg === page) { e.preventDefault(); closeDrawer(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    });
  });

  /* ---------- akcje z menu profilu ---------- */
  function pushBalance(n) {
    if (n == null) return;
    window.dispatchEvent(new CustomEvent('astra:balance', { detail: Number(n) }));
  }
  $('aiVipBonus').onclick = async function () {
    var c = client(); if (!c) return;
    try {
      var r = await c.rpc('casino_vip_daily_bonus');
      if (r.error) throw r.error;
      pushBalance(r.data); say('Odebrano dzienny bonus VIP: +250 PLN'); closeMenu();
    } catch (e) { say(errText(e), 1); }
  };
  $('aiReset').onclick = async function () {
    var c = client(); if (!c) return;
    if (!window.confirm('Ustawić saldo na dokładnie 1000 PLN?')) return;
    try {
      var r = await c.rpc('casino_reset_balance');
      if (r.error) throw r.error;
      pushBalance(r.data); say('Saldo ustawione na 1000 PLN'); closeMenu();
    } catch (e) { say(errText(e), 1); }
  };
  /* na stronie głównej #logout i #snd obsługuje index.html; tu tylko pozostałe strony */
  if (!isIndex) {
    $('logout').onclick = async function () {
      var c = client(); try { if (c) await c.auth.signOut(); } catch (_) {}
    };
  }

  /* ---------- API ---------- */
  window.AstraNav = {
    update: function (o) {
      o = o || {};
      if (o.name != null) { $('menuName').textContent = o.name; $('playerName').textContent = o.name; }
      if (o.role != null) $('menuRole').textContent = o.role;
      if (o.avatar != null) $('playerAvatar').innerHTML = o.avatar;
      if (o.balance != null) $('bal').textContent = fmt(o.balance);
      if (o.vip != null) {
        body.classList.toggle('is-vip', !!o.vip);
        $('aiVip').hidden = !o.vip;
        $('aiVipBonus').hidden = !o.vip;
      }
      if (o.admin != null) $('aiAdmin').hidden = !o.admin;
      $('aiBal').hidden = false;
      $('aiProfile').hidden = false;
    },
    tab: function (t) {
      Array.prototype.forEach.call(doc.querySelectorAll('.ai-side .ai-li[data-t]'), function (a) {
        a.classList.toggle('on', a.getAttribute('data-t') === t);
      });
    },
    badge: function (name, n) {
      Array.prototype.forEach.call(doc.querySelectorAll('.ai-badge[data-b="' + name + '"]'), function (b) {
        b.textContent = n > 99 ? '99+' : String(n);
        b.hidden = !(n > 0);
      });
    }
  };
})();
