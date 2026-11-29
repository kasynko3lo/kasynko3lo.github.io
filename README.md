# ASTRA Casino (zwykłe gry + konto online + opcjonalne bitwy 1v1)

Wszystkie żetony są **wirtualne** i nie mają wartości pieniężnej. Brak płatności i wypłat.

## Co jest w paczce

| Plik | Rola |
|---|---|
| `public/index.html` | Główna strona zwykłych gier kasyna; wspólny balans synchronizowany z kontem po zalogowaniu |
| `public/duel.html`, `duel.js` | Centrum konta: rejestracja, logowanie, profil, historia, rankingi i opcjonalne bitwy 1v1 |
| `public/admin.html`, `admin.js` | Panel administratora (`/admin`) |
| `public/common.js`, `style.css`, `config.js` | Wspólny kod, styl, konfiguracja (generowana przy wdrożeniu) |
| `supabase/migrations/001_init.sql` | Podstawowa baza: konta, bitwy, RLS i panel admina |
| `supabase/migrations/002_casino_online.sql` | Wspólny balans zwykłych gier, historia rund i rankingi kasyna |
| `scripts/make-config.js` | Tworzy `config.js` ze zmiennych środowiskowych Netlify |
| `netlify.toml`, `.env.example` | Wdrożenie i nagłówki bezpieczeństwa |

Główna strona (`index.html`) zawiera zwykłe gry kasyna. Po zalogowaniu przez „Konto / ranking” saldo jest pobierane z profilu Supabase i wspólne z trybem bitew. Wyniki zwykłych gier aktualizują statystyki kasyna, wspólny ranking zwycięstw i rozegranych gier oraz ranking zysku kasyna. Bitwy 1v1 pozostają opcjonalnym, oddzielnym trybem.
Nie użyłem Edge Functions: synchronizacja portfela i statystyk jest wykonywana przez funkcje SQL.

## Baza danych

`profiles` (wspólne saldo, rola, statystyki bitew i kasyna, ban) · `casino_rounds` (historia zwykłych rund kasyna) · `games` (pokój i gra w jednej tabeli: `room_code`, `status`, `stake`, `winner_id`…) ·
`game_players` · `game_secrets` (rzuty, bez dostępu klienta) · `wallet_transactions` (saldo przed i po, powód, gra) ·
`reports` · `report_messages` · `admin_logs`. Widoki: `leaderboard`, `my_history`.

## Konfiguracja Supabase (zrób ręcznie)

1. Załóż projekt na supabase.com.
2. **SQL Editor → New query**: uruchom kolejno `supabase/migrations/001_init.sql`, a następnie `supabase/migrations/002_casino_online.sql`. Jeśli masz już wdrożoną starą bazę ASTRA, uruchom tylko nowy plik `002_casino_online.sql` — nie uruchamiaj ponownie `001_init.sql`.
3. **Authentication → Providers → Email**: włącz „Confirm email".
4. **Authentication → URL Configuration**: ustaw *Site URL* na adres Netlify (np. `https://twoja-strona.netlify.app/duel.html`) i dodaj go do *Redirect URLs*.
5. **Wysyłka maili:** wbudowany SMTP Supabase ma bardzo niski limit wiadomości na godzinę. Do realnego użycia podłącz własny SMTP w *Authentication → SMTP Settings*.
6. **Realtime:** skrypt dodaje tabelę `games` do publikacji. Sprawdź w *Database → Replication*. Gdyby była wyłączona, klient i tak odpytuje bazę co 4 s.
7. Zarejestruj swoje konto na stronie, potwierdź e-mail, a następnie w SQL Editor uruchom:
   `update public.profiles set role = 'admin' where username = 'TWOJ_NICK';`
8. Z **Project Settings → API** skopiuj *Project URL* i klucz *anon public*. **Nie używaj klucza service_role w stronie.**

## Konfiguracja Netlify

1. Wrzuć folder do repozytorium GitHub i połącz je z Netlify (*Add new site → Import from Git*). Ustawienia buildu są w `netlify.toml`.
2. *Site configuration → Environment variables*: dodaj `SUPABASE_URL` i `SUPABASE_ANON_KEY` (patrz `.env.example`).
3. Wdróż. Alternatywa bez Gita: uruchom lokalnie `SUPABASE_URL=… SUPABASE_ANON_KEY=… node scripts/make-config.js` i przeciągnij folder `public` do Netlify Drop.

## Jak działa bezpieczeństwo

- Klient nie ma uprawnień do zapisu w `profiles` (poza `username` i `avatar`), `games`, `wallet_transactions`, `admin_logs`. Dodatkowo trigger blokuje zmianę chronionych kolumn.
- Saldo zmienia wyłącznie `wallet_apply`: blokada wiersza (`FOR UPDATE`) i warunek `balance >= 0`, więc równoległe żądania nie rozjadą salda.
- Kości losuje baza. Klient wysyła tylko „rzucam". Gra jest rozliczana raz (blokada wiersza gry i sprawdzenie statusu).
- Stawki są pobierane z góry (depozyt w puli), a zwycięzca dostaje pulę. Anulowanie niezajętego pokoju zwraca stawkę.
- Rola `admin` nie jest zmienialna z klienta. Operacje admina to funkcje `admin_*` sprawdzające rolę w bazie i zapisujące log. Logów nie da się usunąć z frontendu.
- Konto niezweryfikowane lub zablokowane nie może tworzyć gier, dołączać, rzucać ani zgłaszać błędów (`can_play()`).

## Znane ograniczenia (powiedziane wprost)

- **SQL nie był uruchomiony na prawdziwej bazie Supabase**: w moim środowisku nie ma PostgreSQL. Uruchom skrypt i przejdź checklistę poniżej. Jeśli Supabase zgłosi błąd, wklej mi go, a poprawię.
- **Zmowa dwóch kont:** ktoś z dwoma kontami może „przelewać" żetony, grając i celowo przegrywając. Przy walucie bez wartości to niegroźne, ale ranking żetonów można tak zawyżać. Nie ma limitów ani wykrywania zmowy.
- **Rankingi** zawierają wspólny balans, wyniki bitew i statystyki zwykłych gier. Tygodniowych i miesięcznych jeszcze nie ma.
- **Zrzuty ekranu** w zgłoszeniach nie są wdrożone (wymagają Supabase Storage).
- Porzucona aktywna gra zamraża stawki do poddania się któregoś gracza. Nie ma jeszcze automatycznego limitu czasu.
- Dostępna jest jedna gra online (Kości 1v1). Lobby pokazuje także planowane tryby (Orzeł czy reszka, Celność, Blackjack Duel, Minefield i Wyścig), ale są one oznaczone jako „Wkrótce” i nie przyjmują jeszcze rozgrywek. Każdy nowy tryb online wymaga osobnej, serwerowej logiki oraz migracji `games`/RPC — nie należy udawać, że sama zmiana interfejsu uruchamia multiplayer.
- `random()` w PostgreSQL wystarcza do dema, ale nie jest generatorem kryptograficznym.

## Checklista testów (po wdrożeniu)

1. Rejestracja → mail weryfikacyjny → logowanie. Przed weryfikacją „Utwórz pokój" ma być zablokowane.
2. Reset hasła i ponowne wysłanie maila.
3. Dwa urządzenia: A tworzy pokój, B dołącza kodem, obaj rzucają. Wynik pojawia się u obu, saldo zwycięzcy rośnie o stawkę.
4. Remis: gracze rzucają jeszcze raz.
5. Anulowanie niezajętego pokoju zwraca stawkę, a poddanie daje wygraną przeciwnikowi.
6. W konsoli przeglądarki na zalogowanym koncie wykonaj: `await sb.from('profiles').update({balance:999999}).eq('id', me.id)`. Ma zwrócić błąd, a saldo się nie zmienić.
7. To samo dla `games`, `wallet_transactions` i `role: 'admin'`. Każda zmiana ma być odrzucona.
8. Zwykłe konto na `/admin` ma zobaczyć „Brak dostępu", a zapytanie `sb.from('admin_logs').select()` ma zwrócić pustą listę.
9. Historia pokazuje zarówno bitwy, jak i zwykłe rundy kasyna. Rankingi obejmują wspólne saldo i statystyki zwykłych gier; osobne TOP pokazuje zysk i liczbę rund kasyna.
10. Zgłoszenie błędu: admin zmienia status i odpowiada, a użytkownik widzi odpowiedź.
11. Telefon (iPhone i Android): wszystkie widoki mieszczą się na ekranie.
12. Zaloguj się, przejdź do `index.html`, zagraj rundę i sprawdź, czy saldo oraz statystyki konta zmieniły się także po odświeżeniu.


## Ważne ograniczenie synchronizacji zwykłych gier

Gry w `index.html` nadal obliczają wyniki w przeglądarce. Nowe funkcje SQL synchronizują wspólny wirtualny balans i statystyki, ale nie weryfikują losowania po stronie serwera. Użytkownik techniczny może manipulować żądaniami klienta. To rozwiązanie nadaje się wyłącznie do demonstracyjnych żetonów bez wartości pieniężnej. Aby ranking był odporny na oszustwa, każdą grę (Mines, Blackjack, Crash itd.) trzeba przenieść na serwerową logikę rozliczania.


## ASTRA BATTLE — aktualizacja

- Saldo i stawki w interfejsie są opisane jako `PLN*`; to wyłącznie wirtualne punkty gry, bez wpłat i wypłat. Baza nadal przechowuje te same wartości liczbowe.
- Lobby zawiera więcej trybów. Tylko Kości 1v1 jest obecnie aktywną grą online; pozostałe są oznaczone „Wkrótce” i wymagają własnej logiki serwerowej.
- Dźwięki są generowane lokalnie przez Web Audio i działają po włączeniu przełącznika.
- Zgłoszenia: jedno aktywne zgłoszenie na konto. Po zamknięciu przez administratora można utworzyć następne. Użytkownik może usuwać własne zgłoszenia.
- Po aktualizacji istniejącej bazy uruchom w Supabase SQL Editor `supabase/migrations/006_reports_limits_delete.sql`. Dla nowej instalacji skorzystaj z zaktualizowanego `supabase/ALL_IN_ONE.sql`.


## Panel administratora: zarządzanie użytkownikami (migracja 012)

Po aktualizacji uruchom w Supabase SQL Editor `supabase/migrations/012_admin_users.sql` (nowa instalacja: zaktualizowany `ALL_IN_ONE.sql`). Dodaje funkcje: `admin_find_users`, `admin_user_details`, `admin_set_balance`, `admin_ban_user` (z powodem), `admin_set_username`, `admin_set_role`, `admin_reset_stats`, `admin_bonus_all`. Wszystkie sprawdzają rolę admina w bazie i zapisują wpis w dzienniku.

W zakładce **Użytkownicy**: wyszukiwanie po nicku/e-mailu/ID, filtry i sortowanie, okno **Zarządzaj** (korekta i dokładne ustawienie salda, VIP, rola admina, zmiana nicku, reset statystyk, blokada z powodem, historia portfela i rund), bonus dla wszystkich, eksport CSV. Bez migracji 012 lista, VIP, blokada i korekta salda nadal działają w trybie awaryjnym.

Logo strony to `public/logo.png` (+ `favicon.png`, `apple-touch-icon.png`).
