// ASTRA: zapis wejść, czasu na stronie i otwieranych gier. Dodaj PO skrypcie, który tworzy `sb`.
(() => {
'use strict';
const rand = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);

function storedId(store, key) {
  try {
    let id = window[store].getItem(key);
    if (!id) { id = rand(); window[store].setItem(key, id); }
    return id;
  } catch (_) { return rand(); }
}

// bez parametrów po "?" i "#", bo mogą tam być tokeny logowania
function cleanReferrer() {
  try { const u = new URL(document.referrer); return u.origin + u.pathname; }
  catch (_) { return null; }
}

const info = {
  visitor_id: storedId('localStorage', 'astraVid'),
  session_id: storedId('sessionStorage', 'astraSid'),
  referrer: cleanReferrer(),
  language: navigator.language,
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  screen: screen.width + 'x' + screen.height,
  platform: (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform,
  touch: navigator.maxTouchPoints > 0,
  network: (navigator.connection && navigator.connection.effectiveType) || null,
  cores: navigator.hardwareConcurrency || null,
  memory: navigator.deviceMemory || null,
  dpr: Math.round((window.devicePixelRatio || 1) * 100) / 100
};

// model telefonu i dokładne wersje: tylko Chrome / Edge / Android (iPhone i Firefox tego nie podają)
async function details() {
  try {
    const h = await navigator.userAgentData.getHighEntropyValues(['model', 'platformVersion', 'fullVersionList']);
    const b = (h.fullVersionList || []).filter(x => !/not.?a.?brand|chromium/i.test(x.brand))[0];
    info.model = h.model || null;
    info.os_version = h.platformVersion || null;
    info.browser_version = b ? b.brand + ' ' + b.version : null;
  } catch (_) { /* przeglądarka nie obsługuje */ }
}

// otwarta gra = atrybut data-g na #st, o ile jest widoczny
function currentGame() {
  const el = document.getElementById('st');
  return el && el.getClientRects().length ? el.dataset.g || null : null;
}

let queue = details(), lastGame = null;
function send(extra) {
  // kolejka: wysyłamy po jednym, żeby nie powstały dwa wpisy naraz
  queue = queue.then(async () => {
    if (typeof sb === 'undefined' || !sb) return;
    await sb.rpc('log_connection', { p: Object.assign({}, info, {
      page: location.pathname, viewport: innerWidth + 'x' + innerHeight, game: currentGame()
    }, extra) });
  }).catch(() => { /* log nie może psuć strony */ });
}

function watchGames() {
  const el = document.getElementById('st');
  if (!el) return;
  new MutationObserver(() => setTimeout(() => {
    const g = currentGame();
    if (g && g !== lastGame) { lastGame = g; send(); }
  }, 400)).observe(el, { attributes: true, attributeFilter: ['data-g'] });
}

function start() {
  send();
  watchGames();
  setInterval(() => { if (!document.hidden) send(); }, 60000);
  document.addEventListener('visibilitychange', () => send(document.hidden ? {} : { resume: true }));
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
})();
