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

  var list;
  if (IDX) {
    list =
      '<p class="ai-cap"><span>Gry</span></p>' +
      li('grid', 'Wszystkie gry', '#', 'data-act="cat:"', false, true) +
      li('cards', 'Stoły', '#', 'data-act="cat:0"') +
      li('slot', 'Automaty i loteria', '#', 'data-act="cat:1"') +
      li('bolt', 'Szybkie gry', '#', 'data-act="cat:2"') +
      li('gift', 'Za darmo', '#', 'data-act="cat:3"') +
      li('star', 'Ulubione', '#', 'data-act="cat:fav"') +
      '<p class="ai-cap"><span>Konto</span></p>' +
      li('trophy', 'Rankingi', '#rankings', 'data-sec="rank"');
  } else {
    list =
      '<p class="ai-cap"><span>Bitwy</span></p>' +
      li('swords', 'Bitwy z graczami', 'duel.html', 'data-act="tab:play" data-tab="play"', false, true) +
      li('users', 'Znajomi', 'duel.html', 'data-act="tab:friends" data-tab="friends"', true) +
      '<p class="ai-cap"><span>Konto</span></p>' +
      li('clock', 'Historia', 'duel.html', 'data-act="tab:hist" data-tab="hist"') +
      li('trophy', 'Rankingi', 'duel.html', 'data-act="tab:rank" data-tab="rank"') +
      li('user', 'Profil', 'duel.html', 'data-act="tab:prof" data-tab="prof"') +
      li('help', 'Pomoc', 'duel.html', 'data-act="tab:rep" data-tab="rep"');
  }

  var sound = IDX
    ? '<button class="ai-item" id="snd" type="button">♫ Dźwięki: wył.</button>'
    : '<button class="ai-item" id="soundToggle" type="button" aria-pressed="false">♫ Dźwięk: wył.</button>';

  var html =
    '<div class="ai-top" role="banner">' +
      '<button class="ai-ico ai-burger" id="aiBurger" type="button" aria-label="Zwiń / rozwiń menu" aria-controls="aiSide" aria-expanded="false"><span></span><span></span><span></span></button>' +
      '<a class="ai-brand" href="index.html" aria-label="ASTRA CASINO"><img class="brand-logo" src="logo.png" alt="" width="36" height="36">astra<i>casino</i></a>' +
      '<div class="ai-mid"><div class="ai-bal" title="Twoje saldo"><span class="ai-coin">zł</span><span id="bal">0</span><small>PLN</small></div></div>' +
      '<div class="settings-wrap ai-profile" id="settingsWrap">' +
        '<button class="ai-me" id="settingsToggle" type="button" aria-label="Profil i ustawienia" aria-expanded="false" aria-controls="settingsMenu">' +
          '<span class="ai-av" id="playerAvatar">🦊</span><span class="ai-caret" aria-hidden="true"></span></button>' +
        '<div class="ai-menu" id="settingsMenu" hidden>' +
          '<div class="ai-mhead"><b id="playerName">Ładowanie profilu…</b><small id="playerRole">online</small>' +
            '<span class="ai-vip" id="vipBadge" hidden>✦ VIP</span>' +
            '<span id="menuName" hidden></span><span id="menuRole" hidden></span></div>' +
          (IDX ? '<div class="lv" id="lv"><b>Poziom 1</b><i><u></u></i></div>' : '') +
          (IDX ? '<button class="ai-item" id="resetBalance" type="button">↻ Resetuj saldo</button>' : '') +
          (IDX ? '<button class="ai-item gold" id="vipBonus" type="button" hidden>✦ Bonus VIP +250</button>' : '') +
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
      '<div class="ai-promo"><b>✦ VIP na zawsze</b><span>20 PLN jednorazowo · codzienny bonus +250 PLN i wyróżnienie na koncie.</span><small>Płatność wkrótce</small></div>' +
      '<button class="ai-claim" id="vipClaim" type="button" hidden><b>✦ Odbierz bonus VIP</b><span>Codzienna nagroda +250 PLN</span></button>' +
      '<div class="ai-side-foot">Wirtualne PLN bez wartości pieniężnej. Brak wpłat i wypłat.</div>' +
    '</aside>' +
    '<div class="ai-scrim" id="aiScrim"></div>' +

    '<nav class="ai-bottom" aria-label="Szybka nawigacja">' +
      '<button type="button" id="aiMenuBtn">' + ic('menu') + '<span>Menu</span></button>' +
      '<a data-bn="games" class="' + (IDX ? 'on' : '') + '" href="index.html">' + ic('grid') + '<span>Gry</span></a>' +
      '<a data-bn="battles" class="' + (IDX ? '' : 'on') + '" href="duel.html" data-act="tab:play">' + ic('swords') + '<span>Bitwy</span></a>' +
      (IDX ? '<a data-bn="rank" href="#rankings">' + ic('trophy') + '<span>Rankingi</span></a>'
           : '<a data-bn="rank" href="duel.html" data-act="tab:rank">' + ic('trophy') + '<span>Rankingi</span></a>') +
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
  function act(e) {
    var a = e.target.closest('[data-act]');
    if (!a) return;
    var p = a.getAttribute('data-act').split(':'), kind = p[0], val = p.slice(1).join(':');
    if (kind === 'cat') {
      e.preventDefault();
      var btn = document.querySelector('.flt [data-c="' + val + '"]');
      if (btn) btn.click();
      var h = document.querySelector('main h2');
      if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' });
      markCat(a);
    } else if (kind === 'tab') {
      var handled = false;
      if (!IDX && typeof window.AstraGo === 'function' && document.getElementById('tb')) {
        e.preventDefault();
        window.AstraGo(val);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        handled = true;
      }
      // Inna strona (np. kasyno) albo Bitwy jeszcze się ładują: zapamiętaj zakładkę i otwórz ją po wejściu.
      if (!handled) { try { sessionStorage.setItem('astra_goto', val); } catch (_) {} }
    }
  }
  side.addEventListener('click', function (e) { act(e); if (e.target.closest('a')) setOpen(false); });
  document.querySelector('.ai-bottom').addEventListener('click', act);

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

  // ----- podświetlenie dolnego paska: dokładnie jedna pozycja naraz -----
  function setBottom(key) {
    var all = document.querySelectorAll('.ai-bottom [data-bn]');
    for (var i = 0; i < all.length; i++) all[i].classList.toggle('on', all[i].getAttribute('data-bn') === key);
    var sr = side.querySelector('[data-sec="rank"]');
    if (sr) sr.classList.toggle('on', key === 'rank');
  }
  document.querySelector('.ai-bottom').addEventListener('click', function (e) {
    var a = e.target.closest('[data-bn]');
    if (a) setBottom(a.getAttribute('data-bn'));
  });
  if (IDX) {
    // Kasyno: „Rankingi” świeci, gdy sekcja rankingów jest na ekranie, w przeciwnym razie „Gry”.
    var rk = null, tick = false;
    var sync = function () {
      tick = false;
      rk = rk || document.getElementById('rankings');
      if (!rk) return;
      var r = rk.getBoundingClientRect();
      setBottom(r.top < window.innerHeight * 0.55 && r.bottom > 80 ? 'rank' : 'games');
    };
    var req = function () { if (!tick) { tick = true; requestAnimationFrame(sync); } };
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', req);
    window.addEventListener('load', sync);
    document.addEventListener('DOMContentLoaded', sync);
  }

  // „Resetuj saldo” (kasyno) i „Bonus VIP” (menu + dół panelu bocznego) obsługujemy tutaj.
  {
    var busy = false;
    var say = function (t) {
      var el = document.getElementById('toast');
      if (!el) { alert(t); return; }
      el.textContent = t; el.classList.add('on');
      clearTimeout(say.t); say.t = setTimeout(function () { el.classList.remove('on'); }, 2400);
    };
    var wallet = function (btn, rpc, ask, okMsg) {
      if (!btn) return;
      btn.onclick = function () {
        if (busy) return;
        if (ask && !confirm(ask)) return;
        if (typeof sb === 'undefined' || !sb) { say('Brak połączenia z serwerem.'); return; }
        busy = true; btn.disabled = true;
        sb.rpc(rpc).then(function (r) {
          if (r.error) throw r.error;
          $('bal').textContent = Math.round(Number(r.data) || 0).toLocaleString('pl-PL');
          say(okMsg);
          // odśwież stronę, żeby saldo w grach zgadzało się z serwerem
          setTimeout(function () { location.reload(); }, 1100);
        }).catch(function (e) {
          say((e && e.message) ? e.message : 'Operacja nie powiodła się.');
          busy = false; btn.disabled = false;
        });
      };
    };
    if (IDX) wallet($('resetBalance'), 'casino_reset_balance', 'Ustawić Twoje saldo na dokładnie 1000 PLN?', 'Saldo ustawione na 1000 PLN.');
    wallet($('vipBonus'), 'casino_vip_daily_bonus', null, 'Odebrano dzienny bonus VIP +250 PLN!');
    wallet($('vipClaim'), 'casino_vip_daily_bonus', null, 'Odebrano dzienny bonus VIP +250 PLN!');
  }

  // Wywoływane przez duel.js (profil, aktywna zakładka, odznaka znajomych).
  window.AstraNav = {
    update: function (o) {
      if (!o) return;
      if (o.avatar != null) $('playerAvatar').innerHTML = o.avatar;
      if (o.name != null) { $('playerName').textContent = o.name; $('menuName').textContent = o.name; }
      if (o.role != null) { $('playerRole').textContent = o.role; $('menuRole').textContent = o.role; }
      $('vipBadge').hidden = !o.vip;
      $('adminLink').hidden = !o.admin;
      if ($('vipBonus')) $('vipBonus').hidden = !o.vip;
      $('vipClaim').hidden = !o.vip;
      body.classList.toggle('is-vip', !!o.vip);
      if (o.balance != null) $('bal').textContent = Math.round(Number(o.balance) || 0).toLocaleString('pl-PL');
    },
    tab: function (t) {
      var all = side.querySelectorAll('[data-tab]');
      for (var i = 0; i < all.length; i++) all[i].classList.toggle('on', all[i].getAttribute('data-tab') === t);
      setBottom(t === 'rank' ? 'rank' : 'battles');
    },
    badge: function (t, n) {
      var el = side.querySelector('[data-tab="' + t + '"] .ai-badge');
      if (!el) return;
      el.hidden = !n; el.textContent = n > 99 ? '99+' : String(n || '');
    }
  };
})();
