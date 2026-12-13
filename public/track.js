// ASTRA: zapis wejścia na stronę. Dodaj PO skrypcie, który tworzy `sb`.
(() => {
'use strict';
const rand = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);

function visitorId() {
  try {
    let id = localStorage.getItem('astraVid');
    if (!id) { id = rand(); localStorage.setItem('astraVid', id); }
    return id;
  } catch (_) { return null; }
}

// bez parametrów po "?" i "#", bo mogą tam być tokeny logowania
function cleanReferrer() {
  try { const u = new URL(document.referrer); return u.origin + u.pathname; }
  catch (_) { return null; }
}

async function send() {
  if (typeof sb === 'undefined' || !sb) return;
  try {
    await sb.rpc('log_connection', { p: {
      visitor_id: visitorId(),
      page: location.pathname,
      referrer: cleanReferrer(),
      language: navigator.language,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      screen: screen.width + 'x' + screen.height,
      viewport: innerWidth + 'x' + innerHeight,
      platform: (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform,
      touch: navigator.maxTouchPoints > 0,
      network: (navigator.connection && navigator.connection.effectiveType) || null
    } });
  } catch (_) { /* log nie może psuć strony */ }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', send);
else send();
})();
