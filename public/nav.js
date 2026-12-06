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
    medal: '<circle cx="12" cy="14.5" r="5.5"/><path d="M8.6 10L6 3h4.2l1.8 4.2M15.4 10L18 3h-4.2L12 7.2"/><path d="M12 12l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2L8.8 14.3 11 14z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15v4M17 17h4"/>',
    bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>'
  };
  function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + P[n] + '</svg>'; }

  // pozycja listy: ikona + etykieta (+ odznaka)
  function li(icon, label, href, attrs, badge, active) {
    return '<a class="ai-li' + (active ? ' on' : '') + '" href="' + href + '" title="' + label + '" ' + (attrs || '') + '>' + ic(icon) +
      '<span class="lb">' + label + '</span>' + (badge ? '<span class="ai-badge" hidden></span>' : '') + '</a>';
  }

  // Jedno menu dla Kasyna i Bitew: te same pozycje na obu stronach.
  // Na „obcej” stronie pozycja przenosi do właściwej (kategoria gier -> index.html, zakładka Bitew -> duel.html).
  function cat(icon, label, val, active) {
    return li(icon, label, IDX ? '#' : 'index.html', 'data-act="cat:' + val + '"', false, IDX && active);
  }
  function tab(icon, label, t, badge, active) {
    return li(icon, label, 'duel.html', 'data-act="tab:' + t + '" data-tab="' + t + '"', badge, PAGE === 'duel' && active);
  }
  var list =
    '<p class="ai-cap"><span>Gry</span></p>' +
    cat('grid', 'Wszystkie gry', '', true) +
    cat('cards', 'Stoły', '0') +
    cat('slot', 'Automaty i loteria', '1') +
    cat('bolt', 'Szybkie gry', '2') +
    cat('gift', 'Za darmo', '3') +
    cat('star', 'Ulubione', 'fav') +
    '<p class="ai-cap"><span>Bitwy</span></p>' +
    tab('swords', 'Bitwy z graczami', 'play', false, true) +
    tab('users', 'Znajomi', 'friends', true) +
    '<p class="ai-cap"><span>Konto</span></p>' +
    li('medal', 'Osiągnięcia', '#', 'data-ach="1"') +
    li('target', 'Seria i misje', '#', 'data-rt="1"', true) +
    li('spark', 'Co nowego', '#', 'data-news="1"') +
    li('bell', 'Powiadomienia', '#', 'data-notif="1"', true) +
    (IDX ? li('trophy', 'Rankingi', '#rankings', 'data-sec="rank"') : tab('trophy', 'Rankingi', 'rank')) +
    tab('clock', 'Historia bitew', 'hist') +
    tab('user', 'Profil', 'prof') +
    li('bag', 'Sklep', 'shop.html', '', false, PAGE === 'shop') +
    tab('help', 'Pomoc', 'rep');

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
          '<div class="lv" id="lv"><b>Poziom 1</b><i><u></u></i></div>' +
          '<button class="ai-item" id="achBtn" type="button">🏆 Osiągnięcia</button>' +
          '<button class="ai-item" id="rtBtnMenu" type="button">🎯 Seria i misje</button>' +
          '<button class="ai-item" id="newsBtnMenu" type="button">✨ Co nowego</button>' +
          '<button class="ai-item" id="notifBtnMenu" type="button">🔔 Powiadomienia <span class="nf-mb" hidden></span></button>' +
          '<button class="ai-item" id="resetBalance" type="button">↻ Resetuj saldo</button>' +
          '<button class="ai-item gold" id="vipBonus" type="button" hidden>✦ Bonus VIP +250</button>' +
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
      // karta VIP: widoczna tylko dla kont bez VIP-a (body.is-vip ją chowa)
      '<div class="ai-promo"><b>✦ VIP na zawsze</b><span class="ai-price">20 PLN jednorazowo</span>' +
        '<ul class="ai-perks">' +
          '<li>+250 PLN do odebrania codziennie</li>' +
          '<li>Własny avatar: zdjęcie lub GIF</li>' +
          '<li>Odznaka ✦ VIP przy nicku</li>' +
        '</ul><small>Płatność wkrótce</small></div>' +
      // przycisk odbioru bonusu: widoczny tylko dla kont z VIP-em (CSS: body:not(.is-vip))
      '<button class="ai-claim" id="vipClaim" type="button" hidden><b>✦ Odbierz bonus VIP</b><span>+250 PLN raz dziennie</span><i class="ai-cbar"><u></u></i></button>' +
      '<div class="ai-side-foot">Wirtualne PLN bez wartości pieniężnej. Brak wpłat i wypłat.</div>' +
    '</aside>' +
    '<div class="ai-scrim" id="aiScrim"></div>' +

    '<nav class="ai-bottom" aria-label="Szybka nawigacja">' +
      '<button type="button" id="aiMenuBtn">' + ic('menu') + '<span>Menu</span></button>' +
      '<a data-bn="games" class="' + (IDX ? 'on' : '') + '" href="index.html">' + ic('grid') + '<span>Gry</span></a>' +
      '<a data-bn="battles" class="' + (PAGE === 'duel' ? 'on' : '') + '" href="duel.html" data-act="tab:play">' + ic('swords') + '<span>Bitwy</span></a>' +
      '<button type="button" id="aiAchBtn">' + ic('medal') + '<span>Osiągnięcia</span></button>' +
      (IDX ? '<a data-bn="rank" href="#rankings">' + ic('trophy') + '<span>Rankingi</span></a>'
           : '<a data-bn="rank" href="duel.html" data-act="tab:rank">' + ic('trophy') + '<span>Rankingi</span></a>') +
    '</nav>';

  body.insertAdjacentHTML('afterbegin', html);

  var $ = function (id) { return document.getElementById(id); };
  var burger = $('aiBurger'), side = $('aiSide');
  var mq = window.matchMedia('(min-width:1000px)');

  // Style karty VIP wstrzyknięte tutaj, żeby nie zależały od pliku CSS.
  // flex-shrink:0 -> karty w sidebarze nie są już ściskane (wcześniej napisy były ucięte).
  var vs = document.createElement('style');
  vs.textContent =
    '.ai-side>*{flex-shrink:0}' +
    '.ai-promo,.ai-claim{flex:none;min-height:min-content}' +
    '.ai-promo b,.ai-claim b{line-height:1.3}' +
    '.ai-promo .ai-price{display:block;margin:1px 0 4px;font:900 20px/1.2 Figtree,system-ui,sans-serif;color:#00e701;letter-spacing:.01em}' +
    '.ai-promo .ai-perks{list-style:none;margin:2px 0 4px;padding:0;display:grid;gap:6px;position:relative;z-index:1}' +
    '.ai-promo .ai-perks li{position:relative;padding-left:22px;font-size:12px;line-height:1.35;font-weight:700;color:#d4f3dd}' +
    '.ai-promo .ai-perks li:before{content:"\\2713";position:absolute;left:0;top:0;width:15px;height:15px;border-radius:50%;background:#00e70026;color:#00e701;font-size:10px;line-height:15px;text-align:center;font-weight:900}' +
    '.ai-claim{margin-top:8px;display:flex!important;flex-direction:column;align-items:center;justify-content:center;gap:3px;text-align:center;padding:12px 15px;min-height:58px}' +
    '.ai-claim b,.ai-claim span{display:block;margin:0;line-height:1.25;text-align:center}' +
    '.ai-claim[hidden]{display:none!important}' +
    '.ai-claim.cool{cursor:default;filter:saturate(.55) brightness(.9);border-color:#6b5a2a}' +
    '.ai-claim.busy{opacity:.75;cursor:progress}' +
    '.ai-claim.cool span{font-variant-numeric:tabular-nums}' +
    '.ai-cbar{display:none;width:100%;height:4px;margin-top:7px;border-radius:3px;background:#00000066;overflow:hidden}' +
    '.ai-claim.cool .ai-cbar{display:block}' +
    '.ai-cbar u{display:block;height:100%;width:0;border-radius:3px;background:linear-gradient(90deg,#d6a743,#ffd77d);transition:width 1s linear}' +
    '.ai-item.gold.cool{color:#9a8a5a;font-variant-numeric:tabular-nums}';
  document.head.appendChild(vs);

  if (ls('astra_side') === '1') body.classList.add('ai-collapsed');

  // Przycisk odbioru bonusu widoczny tylko dla VIP-ów (klasa is-vip na <body> ustawiana przez strony).
  var claimBtn = $('vipClaim');
  var syncVip = function () { claimBtn.hidden = !body.classList.contains('is-vip'); };
  syncVip();
  new MutationObserver(syncVip).observe(body, { attributes: true, attributeFilter: ['class'] });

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
    if (!a) return;
    var all = side.querySelectorAll('[data-act^="cat:"]');
    for (var i = 0; i < all.length; i++) all[i].classList.toggle('on', all[i] === a);
  }
  // Przełącza kategorię gier (na Kasynie od razu, z Bitew — po przejściu na index.html).
  function goCat(val) {
    var btn = document.querySelector('.flt [data-c="' + val + '"]');
    if (btn) btn.click();
    var h = document.querySelector('main h2');
    if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' });
    markCat(side.querySelector('[data-act="cat:' + val + '"]'));
  }
  function act(e) {
    var a = e.target.closest('[data-act]');
    if (!a) return;
    var p = a.getAttribute('data-act').split(':'), kind = p[0], val = p.slice(1).join(':');
    if (kind === 'cat') {
      if (IDX) { e.preventDefault(); goCat(val); }
      else { try { sessionStorage.setItem('astra_cat', val || 'all'); } catch (_) {} } // link prowadzi do index.html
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

  // Menu profilu: na stronie gier obsługuje je skrypt strony, na Bitwach (i w Sklepie) robimy to tutaj.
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

  // „Resetuj saldo” i „Bonus VIP” — to samo menu na Kasynie i w Bitwach, obsługa tutaj.
  {
    var busy = false;
    var say = function (t) {
      var el = document.getElementById('toast');
      if (!el) { alert(t); return; }
      el.textContent = t; el.classList.add('on');
      clearTimeout(say.t); say.t = setTimeout(function () { el.classList.remove('on'); }, 2400);
    };
    var wallet = function (btn, rpc, ask, okMsg) {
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
    wallet($('resetBalance'), 'casino_reset_balance', 'Ustawić Twoje saldo na dokładnie 1000 PLN?', 'Saldo ustawione na 1000 PLN.');
  }

  // ----- Dzienny bonus VIP: stany (gotowy / odbieranie / odliczanie), przyjazne komunikaty -----
  // Zasada resetu: 'utc-midnight' = nowy bonus od północy UTC (01:00/02:00 w Polsce),
  // albo 'hours:24' = 24 h od odbioru. Ustaw tak, jak liczy to funkcja casino_vip_daily_bonus w bazie.
  var VIP_RESET = 'hours:24'; // 24 h od chwili odbioru (np. odbiór 16:30 -> kolejny dopiero jutro o 16:30)
  var vipUser = '', vipBusyFlag = false, vipTimer = null;
  function vipNextReset() {
    var d = new Date();
    if (VIP_RESET.indexOf('hours:') === 0) return d.getTime() + Number(VIP_RESET.slice(6)) * 3600000;
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
  }
  function vipPeriod() { return VIP_RESET.indexOf('hours:') === 0 ? Number(VIP_RESET.slice(6)) * 3600000 : 86400000; }
  // Gdy serwer mówi „już odebrano”, a nie znamy godziny odbioru (inne urządzenie), próbujemy ją odczytać z profilu.
  function vipDetect(cb) {
    try {
      sb.auth.getUser().then(function (r) {
        var u = r && r.data && r.data.user;
        return u ? sb.from('profiles').select('*').eq('id', u.id).single() : null;
      }).then(function (r) {
        var row = r && r.data, best = 0;
        if (row) Object.keys(row).forEach(function (k) {
          var v = row[k];
          if (/vip|bonus|claim|clim/i.test(k) && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) { var t = Date.parse(v); if (t > best) best = t; }
        });
        cb(best);
      }).catch(function () { cb(0); });
    } catch (_) { cb(0); }
  }
  // Przy wejściu na stronę pobierz z serwera godzinę ostatniego odbioru, żeby odliczanie było zawsze zgodne z bazą.
  var vipSynced = '';
  function vipSync() {
    if (typeof sb === 'undefined' || !sb || vipSynced === vipUser) return;
    vipSynced = vipUser;
    vipDetect(function (t) {
      if (t && t + vipPeriod() > Date.now()) { ls(vipKey(), String(t + vipPeriod())); vipPaint(); }
    });
  }
  function vipKey() { return 'astra_vip_next' + (vipUser ? ':' + vipUser : ''); }
  function vipLeft() { var t = Number(ls(vipKey())); return t > Date.now() ? t - Date.now() : 0; }
  function vipFmt(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000)), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(Math.floor(s / 3600)) + ':' + p(Math.floor(s % 3600 / 60)) + ':' + p(s % 60);
  }
  function vipPaint() {
    var cb = $('vipClaim'), mb = $('vipBonus'), left = vipLeft(), cool = left > 0;
    if (!cb || !mb) return;
    cb.classList.toggle('cool', cool); cb.classList.toggle('busy', vipBusyFlag); mb.classList.toggle('cool', cool);
    cb.querySelector('b').textContent = vipBusyFlag ? '✦ Odbieram…' : cool ? '✓ Bonus odebrany' : '✦ Odbierz bonus VIP';
    cb.querySelector('span').textContent = vipBusyFlag ? 'Chwileczkę…' : cool ? 'Następny za ' + vipFmt(left) : '+250 PLN raz dziennie';
    cb.querySelector('.ai-cbar u').style.width = cool ? Math.max(0, Math.min(100, (1 - left / vipPeriod()) * 100)) + '%' : '0%';
    mb.textContent = cool ? '✓ Następny bonus za ' + vipFmt(left) : '✦ Bonus VIP +250';
    cb.setAttribute('aria-disabled', String(cool || vipBusyFlag));
    if (cool && !vipTimer) vipTimer = setInterval(vipPaint, 1000);
    if (!cool && vipTimer) { clearInterval(vipTimer); vipTimer = null; }
  }
  function vipClaimNow() {
    if (vipBusyFlag) return;
    var left = vipLeft();
    if (left > 0) { say('Bonus już odebrany. Następny za ' + vipFmt(left) + '.'); return; }
    if (typeof sb === 'undefined' || !sb) { say('Brak połączenia z serwerem.'); return; }
    vipBusyFlag = true; vipPaint();
    sb.rpc('casino_vip_daily_bonus').then(function (r) {
      if (r.error) throw r.error;
      var bal = Number(r.data);
      if (isFinite(bal)) $('bal').textContent = Math.round(bal).toLocaleString('pl-PL');
      ls(vipKey(), String(vipNextReset()));
      say('🎁 Odebrano dzienny bonus VIP +250 PLN!');
      try { window.dispatchEvent(new Event('astra:balance')); } catch (_) {}
      if (IDX) setTimeout(function () { location.reload(); }, 1400); // Kasyno: odśwież saldo w grach
    }).catch(function (e) {
      var m = String((e && (e.message || e.code)) || '');
      if (/claim|clim|already|cooldown|too.?soon|wait|today|once|daily|odebran|limit|bonus/i.test(m) && !/not_vip|require|only_vip/i.test(m)) {
        return new Promise(function (resolve) {
          vipDetect(function (t) {
            var next = t && t + vipPeriod() > Date.now() ? t + vipPeriod() : vipNextReset();
            ls(vipKey(), String(next));
            say('Bonus już odebrany. Następny za ' + vipFmt(vipLeft()) + '.');
            resolve();
          });
        });
      } else if (/vip/i.test(m) && /(requir|only|not|brak|must)/i.test(m)) {
        say('Bonus dziennego odbioru jest tylko dla kont VIP.');
      } else {
        try { console.warn('vip bonus:', e); } catch (_) {}
        say('Nie udało się odebrać bonusu. Spróbuj za chwilę.');
      }
    }).then(function () { vipBusyFlag = false; vipPaint(); });
  }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('#vipBonus,#vipClaim');
    if (!b) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    vipClaimNow();
  }, true);
  vipPaint();


  // ----- Osiągnięcia (dane z localStorage 'astra_st', zapisywane przez Kasyno przy każdej rundzie) -----
  var ACH = [
    ['first', '🎯', 'Pierwsza runda', 'Zagraj 1 rundę', function (s) { return [s.rounds, 1]; }],
    ['w10', '🔥', 'Dobra passa', 'Wygraj 10 rund', function (s) { return [s.wins, 10]; }],
    ['x10', '💥', 'Mocny strzał', 'Wygraj mnożnik ×10', null],
    ['r100', '🎖️', 'Weteran', 'Zagraj 100 rund', function (s) { return [s.rounds, 100]; }],
    ['all', '🧭', 'Odkrywca', 'Zagraj w 10 różnych gier', function (s) { return [s.games, 10]; }],
    ['hr', '💎', 'High roller', 'Postaw 1 000 PLN naraz', null],
    ['rich', '💰', 'Magnat', 'Zgromadź 10 000 PLN', null],
    ['lv5', '🧗', 'Wspinaczka', 'Dojdź do poziomu 5', function (s) { return [s.level, 5]; }]
  ];
  var DAILY = [
    ['Zagraj 10 rund', function (d) { return d.r; }, 10],
    ['Wygraj 5 rund', function (d) { return d.w; }, 5],
    ['Zagraj w 3 różne gry', function (d) { return d.g.length; }, 3]
  ];
  function num(v) { v = Number(v); return isFinite(v) && v > 0 ? v : 0; }
  function level() {
    var xp = num(ls('astra_xp')), l = Math.floor(Math.sqrt(xp / 4)) + 1, a = (l - 1) * (l - 1) * 4, b = l * l * 4;
    return { l: l, earned: Math.max(0, xp - a), need: b - a };
  }
  function readSt() {
    var s = {};
    try { s = JSON.parse(ls('astra_st') || '{}') || {}; } catch (_) { s = {}; }
    var d = s.d && typeof s.d === 'object' ? s.d : {};
    var today = new Date().toISOString().slice(0, 10);
    var fresh = d.day === today;
    return {
      ach: s.ach && typeof s.ach === 'object' ? s.ach : {},
      rounds: num(s.rounds), wins: num(s.wins),
      games: s.pg && typeof s.pg === 'object' ? Object.keys(s.pg).length : 0,
      level: level().l,
      d: { r: fresh ? num(d.r) : 0, w: fresh ? num(d.w) : 0, g: fresh && Array.isArray(d.g) ? d.g : [] }
    };
  }
  function bar(v, max) { return '<div class="pr"><i style="width:' + Math.max(0, Math.min(100, v / max * 100)) + '%"></i></div>'; }

  body.insertAdjacentHTML('beforeend',
    '<div class="ai-modal-bg" id="aiAchBg" hidden>' +
      '<div class="ai-modal" role="dialog" aria-modal="true" aria-labelledby="aiAchT">' +
        '<div class="ai-mh"><h3 id="aiAchT">Osiągnięcia <small id="aiAchCnt"></small></h3>' +
          '<button class="ai-x" id="aiAchX" type="button" aria-label="Zamknij">✕</button></div>' +
        '<div id="aiAchBody"></div>' +
      '</div>' +
    '</div>');

  function renderAch() {
    var s = readSt(), done = 0, h = '';
    ACH.forEach(function (a) {
      var ok = !!s.ach[a[0]], pr = a[4] ? a[4](s) : null;
      if (ok) done++;
      var cur = pr ? Math.min(pr[0], pr[1]) : 0;
      h += '<div class="ai-ach' + (ok ? ' done' : '') + '"><span class="e">' + a[1] + '</span><div class="tx"><b>' + a[2] + '</b><small>' + a[3] + '</small>' +
        (pr && !ok ? bar(cur, pr[1]) + '<em>' + cur.toLocaleString('pl-PL') + ' / ' + pr[1].toLocaleString('pl-PL') + '</em>' : '') +
        '</div><span class="st">' + (ok ? '✓' : '🔒') + '</span></div>';
    });
    var dh = '';
    DAILY.forEach(function (c) {
      var v = Math.min(c[1](s.d), c[2]);
      dh += '<div class="ai-ach' + (v >= c[2] ? ' done' : '') + '"><span class="e">📅</span><div class="tx"><b>' + c[0] + '</b>' +
        bar(v, c[2]) + '<em>' + v + ' / ' + c[2] + '</em></div><span class="st">' + (v >= c[2] ? '✓' : '') + '</span></div>';
    });
    $('aiAchCnt').textContent = done + ' / ' + ACH.length;
    $('aiAchBody').innerHTML =
      '<div class="ai-ach-total">' + bar(done, ACH.length) + '</div>' +
      '<div class="ai-ach-list">' + h + '</div>' +
      '<p class="ai-ach-cap">Wyzwania dnia</p><div class="ai-ach-list">' + dh + '</div>';
  }
  var achBg = $('aiAchBg');
  function openAch() {
    setOpen(false);
    var m = $('settingsMenu'), tg = $('settingsToggle');
    if (m) { m.hidden = true; if (tg) tg.setAttribute('aria-expanded', 'false'); }
    renderAch();
    achBg.hidden = false;
    body.classList.add('ai-modal-open');
    $('aiAchX').focus();
  }
  function closeAch() { achBg.hidden = true; body.classList.remove('ai-modal-open'); }
  $('aiAchX').onclick = closeAch;
  achBg.addEventListener('click', function (e) { if (e.target === achBg) closeAch(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !achBg.hidden) closeAch(); });
  $('achBtn').onclick = openAch;
  $('aiAchBtn').onclick = openAch;
  side.addEventListener('click', function (e) {
    if (e.target.closest('[data-ach]')) { e.preventDefault(); openAch(); }
  });

  // ----- Seria logowań i misje (okno z retention.js) -----
  function openRt() {
    setOpen(false);
    var m = $('settingsMenu'), tg = $('settingsToggle');
    if (m) { m.hidden = true; if (tg) tg.setAttribute('aria-expanded', 'false'); }
    if (window.AstraRetention) window.AstraRetention.open('streak');
  }
  side.addEventListener('click', function (e) {
    if (e.target.closest('[data-rt]')) { e.preventDefault(); openRt(); }
  });
  $('rtBtnMenu').onclick = openRt;

  // ----- Co nowego (okno z retention.js) -----
  function openNews() {
    setOpen(false);
    var m = $('settingsMenu'), tg = $('settingsToggle');
    if (m) { m.hidden = true; if (tg) tg.setAttribute('aria-expanded', 'false'); }
    if (window.AstraRetention) window.AstraRetention.news();
  }
  side.addEventListener('click', function (e) {
    if (e.target.closest('[data-news]')) { e.preventDefault(); openNews(); }
  });
  $('newsBtnMenu').onclick = openNews;

  // pasek poziomu w menu profilu (na Kasynie dodatkowo odświeża go skrypt gry)
  function paintLevel() {
    var v = level(), box = $('lv');
    box.querySelector('b').textContent = 'Poziom ' + v.l;
    box.querySelector('u').style.width = Math.max(0, Math.min(100, v.earned / v.need * 100)) + '%';
  }
  paintLevel();
  $('settingsToggle').addEventListener('click', paintLevel);

  // Wywoływane przez duel.js i shop.html (profil, aktywna zakładka, odznaka znajomych).
  window.AstraNav = {
    cat: goCat,
    achievements: openAch,
    update: function (o) {
      if (!o) return;
      if (o.avatar != null) $('playerAvatar').innerHTML = o.avatar;
      if (o.name != null) { if (vipUser !== o.name) { vipUser = o.name; vipPaint(); } $('playerName').textContent = o.name; $('menuName').textContent = o.name; }
      if (o.role != null) { $('playerRole').textContent = o.role; $('menuRole').textContent = o.role; }
      $('vipBadge').hidden = !o.vip;
      if (o.vip) vipSync();
      $('adminLink').hidden = !o.admin;
      if ($('vipBonus')) $('vipBonus').hidden = !o.vip;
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
