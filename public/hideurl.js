// Ukrywa ścieżkę w pasku adresu: strona zawsze wygląda jak https://twoja-domena.netlify.app/
// (bez /admin, /duel.html itd.). Po odświeżeniu (F5) wracasz na tę samą podstronę.
(function () {
  var me = document.currentScript, page = (me && me.getAttribute('data-page')) || 'index';
  var FILES = { index: 'index.html', duel: 'duel.html', admin: 'admin.html' };
  var store = { get: function () { try { return sessionStorage.getItem('astra_page'); } catch (e) { return null; } }, set: function (v) { try { sessionStorage.setItem('astra_page', v); } catch (e) {} } };

  // F5 na stronie głównej, a poprzednio byliśmy na innej podstronie -> wróć tam.
  if (page === 'index') {
    var nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
    var last = store.get();
    if (nav.type === 'reload' && last && last !== 'index' && FILES[last] && !location.hash) { location.replace(FILES[last]); return; }
  }
  store.set(page);

  var tries = 0;
  function hide() {
    // Poczekaj aż Supabase przetworzy ewentualny token z linku w mailu (#access_token=...).
    if ((location.hash || location.search) && tries++ < 8) { setTimeout(hide, 700); return; }
    try { if (location.pathname !== '/' || location.search || location.hash) history.replaceState(null, '', '/'); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(hide, 0); });
  else setTimeout(hide, 0);

  // Kotwice (#rankings itd.) przewijają stronę bez dopisywania #... do adresu.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href').slice(1), el = id && document.getElementById(id);
    if (el) { e.preventDefault(); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
  // Powrót wstecz po zmianie strony: pokaż ponownie czysty adres.
  window.addEventListener('pageshow', function () { store.set(page); tries = 99; hide(); });
})();
