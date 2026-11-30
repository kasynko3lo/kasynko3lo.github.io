// ASTRA — anonimowe zliczanie wizyt (bez e-maila, nicku ani adresu IP w tabeli).
(() => {
  if (typeof sb === 'undefined' || !sb) return;
  const KEY = 'astra_analytics_visitor_v1';
  try {
    let visitorKey = localStorage.getItem(KEY);
    if (!visitorKey) {
      visitorKey = crypto.randomUUID();
      localStorage.setItem(KEY, visitorKey);
    }
    // Baza ogranicza zapis do jednej wizyty na identyfikator w ciągu 30 minut.
    sb.rpc('track_site_visit', { p_visitor_key: visitorKey })
      .then(({ error }) => { if (error) console.warn('ASTRA analytics:', error.message); })
      .catch(error => console.warn('ASTRA analytics:', error));
  } catch (error) {
    console.warn('ASTRA analytics unavailable:', error);
  }
})();
