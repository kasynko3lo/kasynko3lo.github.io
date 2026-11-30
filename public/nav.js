// ASTRA CASINO — wspólna nawigacja (styl Stake) dla Gier i Bitew.
// Wstawiana SYNCHRONICZNIE zaraz po <body>, więc elementy z id (#bal, #playerAvatar, #settingsToggle,
// #snd, #logout …) istnieją, zanim wystartują skrypty strony.
(function () {
  'use strict';
  var me = document.currentScript;
  var PAGE = (me && me.getAttribute('data-page')) || 'index';
  var IDX = PAGE === 'index';
  var body = document.body;
  // Netlify na darmowym planie doklejają w prawym dolnym rogu plakietkę „Powered by Netlify”.
  // Na telefonie zostawiamy dla niej osobny pasek pod menu (ustaw false, jeśli plakietki nie masz).
  var RESERVE_BADGE = true;

  document.documentElement.classList.add('ai-nav');
  body.classList.add('ai-nav', 'ai-page-' + PAGE);
  if (RESERVE_BADGE && /\.netlify\.app$/i.test(location.hostname)) body.classList.add('ai-reserve');

  function ls(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {}
    return null;
  }
  function on(p) { return PAGE === p ? ' on' : ''; }

  // ----- ikony (spójny zestaw SVG zamiast emoji) -----
  var P = {
    chip: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.4"/><path d="M12 3v3.2M12 17.8V21M3 12h3.2M17.8 12H21"/>',
    swords: '<path d="M14.5 5.5L19 3l2 2-2.5 4.5L9 19l-2.5.5L5 18l.5-2.5z"/><path d="M9.5 5.5L5 3 3 5l2.5 4.5L15 19l2.5.5L19 18l-.5-2.5z"/><path d="M4.5 19.5l2.5-2.5M19.5 19.5L17 17"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>',
    cards: '<rect x="3" y="6" width="11" height="15" rx="2"/><path d="M8 4.2l8.7-1.6a1.6 1.6 0 0 1 1.9 1.3l2.1 11.6a1.6 1.6 0 0 1-1.3 1.9L17 17.6"/><path d="M8.5 11.5l1.5 1.8 1.5-1.8"/>',
    slot: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M9 5v14M15 5v14"/><path d="M5.8 12h.01M12 12h.01M18.2 12h.01" stroke-width="2.6"/>',
    bolt: '<path d="M13 2.5L4.5 14H11l-1 7.5L19.5 10H13z"/>',
    gift: '<rect x="3" y="8" width="18" height="4.5" rx="1.2"/><path d="M12 8v13M5 12.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7.5"/><path d="M7.6 8a2.5 2.5 0 1 1 0-5C10 3 12 8 12 8s2-5 4.4-5a2.5 2.5 0 1 1 0 5"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    trophy: '<path d="M8 4h8v5.2a4 4 0 0 1-8 0z"/><path d="M8 6H4v1.2A4 4 0 0 0 8 11M16 6h4v1.2A4 4 0 0 1 16 11M12 13.5V17M8.5 21h7M10 17h4"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20.5a6.5 6.5 0 0 1 13 0"/><path d="M15.8 4.6a3.5 3.5 0 0 1 0 6.8M18.2 14.2a6.5 6.5 0 0 1 3.3 6.3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.2 2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.4 9.4a2.7 2.7 0 1 1 3.7 2.5c-.7.3-1.1.9-1.1 1.7M12 17.2h.01"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>'
  };
  function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + P[n] + '</svg>'; }

  // pozycja listy: ikona + etykieta (+ odznaka)
  function li(icon, label, href, attrs, badge, active) {
    return '<a class="ai-li' + (active ? ' on' : '') + '" href="' + href + '" title="' + label + '" ' + (attrs || '') + '>' + ic(icon) +
      '<span class="lb">' + label + '</span>' + (badge ? '<span class="ai-badge" hidden></span>' : '') + '</a>';
  }

  // ----- JEDNO menu dla Kasyna i Bitew (identyczne na każdej stronie) -----
  // cat:*  -> kategoria gier (strona główna)   tab:* -> zakładka Bitew   goto:* -> przewinięcie na stronie głównej
  var G = IDX ? '#' : 'index.html';
  var list =
    '<p class="ai-cap"><span>Gry</span></p>' +
    li('grid', 'Wszystkie gry', G, 'data-act="cat:"', false, IDX) +
    li('cards', 'Stoły', G, 'data-act="cat:0"') +
    li('slot', 'Automaty i loteria', G, 'data-act="cat:1"') +
    li('bolt', 'Szybkie gry', G, 'data-act="cat:2"') +
    li('gift', 'Za darmo', G, 'data-act="cat:3"') +
    li('star', 'Ulubione', G, 'data-act="cat:fav"') +
    '<p class="ai-cap"><span>Bitwy</span></p>' +
    li('swords', 'Bitwy z graczami', 'duel.html', 'data-act="tab:play" data-tab="play"', false, !IDX) +
    li('users', 'Znajomi', 'duel.html', 'data-act="tab:friends" data-tab="friends"', true) +
    '<p class="ai-cap"><span>Konto</span></p>' +
    li('trophy', 'Ranking gier', G, 'data-act="goto:rankings"') +
    li('trophy', 'Ranking bitew', 'duel.html', 'data-act="tab:rank" data-tab="rank"') +
    li('clock', 'Historia', 'duel.html', 'data-act="tab:hist" data-tab="hist"') +
    li('user', 'Profil', 'duel.html', 'data-act="tab:prof" data-tab="prof"') +
    li('help', 'Pomoc', 'duel.html', 'data-act="tab:rep" data-tab="rep"');

  var sound = IDX
    ? '<button class="ai-item" id="snd" type="button">♫ Dźwięki: wył.</button>'
    : '<button class="ai-item" id="soundToggle" type="button" aria-pressed="false">♫ Dźwięk: wył.</button>';

  var html =
    '<div class="ai-top" role="banner">' +
      '<button class="ai-ico ai-burger" id="aiBurger" type="button" aria-label="Zwiń / rozwiń menu" aria-controls="aiSide" aria-expanded="false"><span></span><span></span><span></span></button>' +
      '<a class="ai-brand" href="index.html" aria-label="ASTRA CASINO"><img class="brand-logo" src="logo.png" alt="" width="36" height="36">astra<i>casino</i></a>' +
      '<div class="ai-mid"><div class="ai-bal" title="Twoje saldo"><span class="ai-coin">zł</span><span id="bal">0</span><small>PLN</small></div>' +
      '<button class="ai-vtop" id="vipTop" type="button" title="Odbierz dzienny bonus VIP" aria-label="Odbierz dzienny bonus VIP +250 PLN"><svg viewBox="0 0 24 24" aria-hidden="true">' + P.gift + '</svg><span>+250</span></button></div>' +
      '<div class="settings-wrap ai-profile" id="settingsWrap">' +
        '<button class="ai-me" id="settingsToggle" type="button" aria-label="Profil i ustawienia" aria-expanded="false" aria-controls="settingsMenu">' +
          '<span class="ai-av" id="playerAvatar">🦊</span><span class="ai-caret" aria-hidden="true"></span></button>' +
        '<div class="ai-menu" id="settingsMenu" hidden>' +
          '<div class="ai-mhead"><b id="playerName">Ładowanie profilu…</b><small id="playerRole">online</small>' +
            '<span class="ai-vip" id="vipBadge" hidden>✦ VIP</span>' +
            '<span id="menuName" hidden></span><span id="menuRole" hidden></span></div>' +
          (IDX ? '<div class="lv" id="lv"><b>Poziom 1</b><i><u></u></i></div>' : '') +
          '<button class="ai-item gold" id="vipBonus" type="button">✦ Bonus VIP +250</button>' +
          '<button class="ai-item" id="resetBalance" type="button">↻ Resetuj saldo do 1000</button>' +
          '<a class="ai-item" id="adminLink" href="admin.html" hidden>⚙ Panel administratora</a>' +
          sound +
          '<button class="ai-item danger" id="logout" type="button">↪ Wyloguj</button>' +
        '</div>' +
      '</div>' +
    '</div>' +

    '<aside class="ai-side" id="aiSide" aria-label="Nawigacja">' +
      '<div class="ai-side-head"><a class="ai-brand" href="index.html"><img class="brand-logo" src="logo.png" alt="" width="36" height="36">astra<i>casino</i></a>' +
        '<button class="ai-ico" id="aiClose" type="button" aria-label="Zamknij menu"><span style="font-size:20px;color:#b1bad3">✕</span></button></div>' +
      '<div class="ai-seg">' +
        '<a class="' + on('index').trim() + '" href="index.html" title="Kasyno">' + ic('chip') + '<span class="lb">Kasyno</span></a>' +
        '<a class="' + on('duel').trim() + '" href="duel.html" title="Bitwy" data-act="tab:play">' + ic('swords') + '<span class="lb">Bitwy</span></a>' +
      '</div>' +
      '<nav class="ai-list" aria-label="Sekcje">' + list + '</nav>' +
      '<div class="ai-spacer"></div>' +
      '<div class="ai-claim" id="aiClaim"><b>✦ Bonus VIP</b><span id="aiClaimTxt">Dzienny bonus +250 PLN czeka na odbiór.</span><button class="ai-claimbtn" id="vipClaim" type="button">Odbierz +250 PLN</button></div>' +
      '<div class="ai-promo"><b>✦ VIP na zawsze</b><span>20 PLN jednorazowo · codzienny bonus +250 PLN i wyróżnienie na koncie.</span><small>Płatność wkrótce</small></div>' +
      '<div class="ai-side-foot">Wirtualne PLN bez wartości pieniężnej. Brak wpłat i wypłat.</div>' +
    '</aside>' +
    '<div class="ai-scrim" id="aiScrim"></div>' +

    '<nav class="ai-bottom" aria-label="Szybka nawigacja">' +
      '<button type="button" id="aiMenuBtn">' + ic('menu') + '<span>Menu</span></button>' +
      '<a class="' + on('index').trim() + '" href="index.html">' + ic('grid') + '<span>Gry</span></a>' +
      '<a class="' + on('duel').trim() + '" href="duel.html" data-act="tab:play">' + ic('swords') + '<span>Bitwy</span></a>' +
      (IDX ? '<a href="#rankings">' + ic('trophy') + '<span>Rankingi</span></a>'
           : '<a href="duel.html" data-act="tab:rank">' + ic('trophy') + '<span>Rankingi</span></a>') +
    '</nav>';

  body.insertAdjacentHTML('afterbegin', html);

  var $ = function (id) { return document.getElementById(id); };
  var burger = $('aiBurger'), side = $('aiSide');
  var mq = window.matchMedia('(min-width:1000px)');

  if (ls('astra_side') === '1') body.classList.add('ai-collapsed');

  function setOpen(v) {
    body.classList.toggle('ai-open', v);
    burger.setAttribute('aria-expanded', String(v));
  }
  burger.onclick = function () {
    if (mq.matches) {
      var c = body.classList.toggle('ai-collapsed');
      ls('astra_side', c ? '1' : '0');
      burger.setAttribute('aria-expanded', String(!c));
    } else setOpen(!body.classList.contains('ai-open'));
  };
  burger.setAttribute('aria-expanded', String(!body.classList.contains('ai-collapsed')));
  $('aiMenuBtn').onclick = function () { setOpen(true); };
  $('aiClose').onclick = function () { setOpen(false); };
  $('aiScrim').onclick = function () { setOpen(false); };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
  var onMq = function () { setOpen(false); };
  if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);

  // ----- akcje pozycji menu (kategorie gier / zakładki Bitew) -----
  function markCat(a) {
    var all = side.querySelectorAll('[data-act^="cat:"]');
    for (var i = 0; i < all.length; i++) all[i].classList.toggle('on', all[i] === a);
  }
  function stash(k, v) { try { sessionStorage.setItem(k, v); } catch (_) {} }
  function act(e) {
    var a = e.target.closest('[data-act]');
    if (!a) return;
    var p = a.getAttribute('data-act').split(':'), kind = p[0], val = p.slice(1).join(':');
    if (kind === 'cat') {
      if (IDX) {
        e.preventDefault();
        pickCat(val);
        markCat(a);
      } else stash('astra_cat', val);               // przejdź do gier i otwórz kategorię
    } else if (kind === 'goto') {
      if (IDX) {
        e.preventDefault();
        var t = document.getElementById(val);
        if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else stash('astra_scroll', val);
    } else if (kind === 'tab') {
      var handled = false;
      if (!IDX && typeof window.AstraGo === 'function' && document.getElementById('tb')) {
        e.preventDefault();
        window.AstraGo(val);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        handled = true;
      }
      // Inna strona (np. kasyno) albo Bitwy jeszcze się ładują: zapamiętaj zakładkę i otwórz ją po wejściu.
      if (!handled) stash('astra_goto', val);
    }
  }
  function pickCat(val) {
    var btn = document.querySelector('.flt [data-c="' + val + '"]');
    if (btn) btn.click();
    var h = document.querySelector('main h2');
    if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  // Wejście na stronę główną z Bitew: otwórz wybraną kategorię / przewiń do rankingu.
  if (IDX) {
    var applyHandoff = function () {
      var c = null, g = null;
      try { c = sessionStorage.getItem('astra_cat'); g = sessionStorage.getItem('astra_scroll'); sessionStorage.removeItem('astra_cat'); sessionStorage.removeItem('astra_scroll'); } catch (_) {}
      if (c !== null) { pickCat(c); var m = side.querySelector('[data-act="cat:' + c + '"]'); if (m) markCat(m); }
      else if (g) { var t = document.getElementById(g); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    };
    var mo = new MutationObserver(function () {
      if (body.classList.contains('authenticated')) { mo.disconnect(); setTimeout(applyHandoff, 80); }
    });
    mo.observe(body, { attributes: true, attributeFilter: ['class'] });
    if (body.classList.contains('authenticated')) { mo.disconnect(); setTimeout(applyHandoff, 80); }
  }
  side.addEventListener('click', function (e) { act(e); if (e.target.closest('a')) setOpen(false); });
  document.querySelector('.ai-bottom').addEventListener('click', act);

  // ----- wspólne akcje portfela: bonus VIP i reset salda (identyczne na obu stronach) -----
  var who = '', vipOn = false, busy = false;
  function say(m, bad) { try { if (typeof toast === 'function') toast(m, bad); } catch (_) {} }
  function why(e) { try { if (typeof errMsg === 'function') return errMsg(e); } catch (_) {} return (e && e.message) || 'Błąd'; }
  function today() { return new Date().toISOString().slice(0, 10); }               // doba liczona w UTC, jak w bazie
  function lsClaim(v) { var k = 'astra_vip_' + (who || 'x'); if (v === undefined) return ls(k) === today(); ls(k, today()); return true; }
  function nextTxt() {
    var d = new Date(); d.setUTCHours(24, 0, 0, 0);
    var hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0');
    return 'Odebrano. Kolejny bonus od ' + hh + ':' + mm + '.';
  }
  function setClaimed(v) {
    body.classList.toggle('vip-claimed', !!v);
    var b1 = $('vipClaim'), b2 = $('vipBonus'), t = $('aiClaimTxt');
    b1.disabled = !!v; b2.disabled = !!v;
    b1.textContent = v ? '✓ Odebrano dzisiaj' : 'Odbierz +250 PLN';
    b2.textContent = v ? '✓ Bonus VIP odebrany' : '✦ Bonus VIP +250';
    t.textContent = v ? nextTxt() : 'Dzienny bonus +250 PLN czeka na odbiór.';
  }
  async function checkStatus() {
    if (typeof sb === 'undefined' || !sb) return;
    try {                                   // funkcja z migracji 013; gdy jej nie ma, używamy zapisu lokalnego
      var r = await sb.rpc('casino_vip_bonus_status');
      if (r && !r.error && typeof r.data === 'boolean') { setClaimed(!r.data); return; }
    } catch (_) {}
    setClaimed(lsClaim());
  }
  function pushBalance(n) {
    if (!isFinite(n)) return;
    $('bal').textContent = Math.round(n).toLocaleString('pl-PL');
    try { window.dispatchEvent(new CustomEvent('astra:balance', { detail: n })); } catch (_) {}
  }
  async function claim() {
    if (busy || typeof sb === 'undefined' || !sb) return;
    busy = true; $('vipClaim').disabled = true; $('vipBonus').disabled = true; $('vipTop').disabled = true;
    try {
      var r = await sb.rpc('casino_vip_daily_bonus');
      if (r.error) throw r.error;
      lsClaim(true); setClaimed(true); pushBalance(Number(r.data));
      say('Odebrano dzienny bonus VIP +250 PLN!');
    } catch (e) {
      if (/vip_bonus_claimed/.test((e && e.message) || '')) { lsClaim(true); setClaimed(true); }
      else { setClaimed(body.classList.contains('vip-claimed')); }
      say(why(e), 1);
    } finally { busy = false; $('vipTop').disabled = false; }
  }
  async function resetBal() {
    if (busy || typeof sb === 'undefined' || !sb) return;
    if (!confirm('Ustawić Twoje saldo na dokładnie 1000 PLN?')) return;
    busy = true; $('resetBalance').disabled = true;
    try {
      var r = await sb.rpc('casino_reset_balance');
      if (r.error) throw r.error;
      pushBalance(Number(r.data)); say('Saldo zostało ustawione na 1000 PLN.');
    } catch (e) { say('Nie udało się zresetować salda: ' + why(e), 1); }
    finally { busy = false; $('resetBalance').disabled = false; }
  }
  $('vipClaim').onclick = claim; $('vipBonus').onclick = claim; $('vipTop').onclick = claim; $('resetBalance').onclick = resetBal;
  document.addEventListener('visibilitychange', function () { if (!document.hidden && vipOn) checkStatus(); });

  // Menu profilu: na stronie gier obsługuje je skrypt strony, na Bitwach robimy to tutaj.
  if (!IDX) {
    var tg = $('settingsToggle'), mn = $('settingsMenu');
    var close = function () { mn.hidden = true; tg.setAttribute('aria-expanded', 'false'); };
    tg.onclick = function () { var open = mn.hidden; mn.hidden = !open; tg.setAttribute('aria-expanded', String(open)); };
    document.addEventListener('click', function (e) { if (!e.target.closest('.settings-wrap')) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    mn.addEventListener('click', function (e) {
      var el = e.target.closest('a,button');
      if (el && el.id !== 'soundToggle') close();
    });
    $('logout').onclick = function () { try { if (typeof sb !== 'undefined' && sb) sb.auth.signOut(); } catch (_) {} };
  }

  // Wywoływane przez duel.js (profil, aktywna zakładka, odznaka znajomych).
  window.AstraNav = {
    update: function (o) {
      if (!o) return;
      if (o.avatar != null) $('playerAvatar').innerHTML = o.avatar;
      if (o.name != null) { $('playerName').textContent = o.name; $('menuName').textContent = o.name; who = o.name; }
      if (o.role != null) { $('playerRole').textContent = o.role; $('menuRole').textContent = o.role; }
      if (o.vip !== undefined) {
        var nv = !!o.vip;
        $('vipBadge').hidden = !nv;
        body.classList.toggle('is-vip', nv);
        if (nv && !vipOn) { vipOn = true; checkStatus(); }
        if (!nv) { vipOn = false; body.classList.remove('vip-claimed'); }
      }
      if (o.admin !== undefined) $('adminLink').hidden = !o.admin;
      if (o.balance != null) $('bal').textContent = Math.round(Number(o.balance) || 0).toLocaleString('pl-PL');
    },
    tab: function (t) {
      var all = side.querySelectorAll('[data-tab]');
      for (var i = 0; i < all.length; i++) all[i].classList.toggle('on', all[i].getAttribute('data-tab') === t);
    },
    badge: function (t, n) {
      var el = side.querySelector('[data-tab="' + t + '"] .ai-badge');
      if (!el) return;
      el.hidden = !n; el.textContent = n > 99 ? '99+' : String(n || '');
    }
  };
})();
