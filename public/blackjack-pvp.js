(() => {
  const box = document.getElementById('app');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const card = n => '<b class="c' + (Math.floor(n / 13) % 2 ? ' r' : '') + '">' +
    ['A','2','3','4','5','6','7','8','9','10','J','Q','K'][n % 13] + '♠♥♣♦'[Math.floor(n / 13)] + '</b>';
  const value = c => {
    let s = 0, a = 0;
    c.forEach(n => { const r = n % 13 + 1; if (r === 1) { a++; s += 11; } else s += Math.min(r, 10); });
    while (s > 21 && a--) s -= 10;
    return s;
  };
  let busy = false, last = '';

  async function call(name, args) {
    if (busy) return;
    busy = true;
    const { error } = await sb.rpc(name, args);
    busy = false;
    if (error) alert(error.message);
    last = '';
    load();
  }

  function game(t) {
    const opp = esc(t.is_host ? t.guest_name : t.host_name);
    const hidden = '<b class="c">?</b>'.repeat(t.opp_count || 0);
    let h = '<div class="box"><p>Stół #' + t.id + ' · stawka ' + t.stake + ' PLN</p>';
    if (t.status === 'waiting')
      return h + '<p>Czekam na przeciwnika…</p><button data-a="leave" data-id="' + t.id + '">Anuluj (zwrot stawki)</button></div>';
    h += '<p>' + opp + (t.opp_cards ? ': ' + value(t.opp_cards) : '') + '</p><p>' +
      (t.opp_cards ? t.opp_cards.map(card).join('') : hidden) + '</p>' +
      '<p>Ty: ' + value(t.my_cards) + '</p><p>' + t.my_cards.map(card).join('') + '</p>';
    if (t.status === 'finished')
      return h + '<h3>' + (t.draw ? 'Remis, stawka wraca' : t.won ? 'Wygrana! +' + t.stake + ' PLN' : 'Przegrana −' + t.stake + ' PLN') + '</h3></div>';
    h += t.my_turn
      ? '<p><b>Twój ruch</b></p><button data-a="hit" data-id="' + t.id + '">Dobierz</button><button data-a="stand" data-id="' + t.id + '">Pasuję</button>'
      : '<p>Ruch przeciwnika…</p>';
    return h + '<button data-a="leave" data-id="' + t.id + '">' + (t.my_turn ? 'Poddaj' : 'Zakończ (wygrasz po 2 min braku ruchu, wcześniej to poddanie)') + '</button></div>';
  }

  async function load() {
    const { data, error } = await sb.rpc('bj_state');
    if (error) { box.textContent = error.message; last = ''; return; }
    const json = JSON.stringify(data);
    if (json === last) return;
    last = json;
    const mine = data.filter(t => t.mine);
    const open = data.filter(t => !t.mine && t.status === 'waiting');
    document.getElementById('games').innerHTML = mine.map(game).join('');
    document.getElementById('open').innerHTML = open.map(t =>
      '<div class="box">' + esc(t.host_name) + ' · ' + t.stake + ' PLN <button data-a="join" data-id="' + t.id + '">Dołącz</button></div>'
    ).join('') || '<p>Brak otwartych stołów.</p>';
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('button[data-a]');
    if (!b) return;
    const a = b.dataset.a, id = Number(b.dataset.id);
    if (a === 'create') call('bj_create', { p_stake: Math.floor(Number(document.getElementById('stake').value)) });
    if (a === 'join') call('bj_join', { p_id: id });
    if (a === 'hit' || a === 'stand') call('bj_move', { p_id: id, p_hit: a === 'hit' });
    if (a === 'leave' && confirm('Na pewno?')) call('bj_leave', { p_id: id });
  });

  async function start() {
    const { data } = await sb.auth.getSession();
    if (!data.session) { box.innerHTML = '<p>Najpierw zaloguj się na stronie głównej.</p>'; return; }
    box.innerHTML = '<input id="stake" type="number" min="1" step="1" value="50"> <button data-a="create">Stwórz stół</button>' +
      '<div id="games"></div><h2>Otwarte stoły</h2><div id="open"></div>';
    load();
    setInterval(load, 2000);
  }
  start();
})();
