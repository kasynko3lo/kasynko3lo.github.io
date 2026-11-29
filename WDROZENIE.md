# ASTRA Casino Online: wdrożenie (Netlify + Supabase)

## Dlaczego miałeś „Page not found"
W starym zip-ie ścieżki plików były zapisane z odwróconymi ukośnikami (`folder\plik`), a strona leżała w podfolderze `public/`.
Netlify szuka `index.html` w głównym katalogu publikowanym, więc go nie widział. Teraz masz dwie gotowe paczki:

| Paczka | Do czego |
|---|---|
| `astra-casino-netlify-drop.zip` | Wdrożenie przez przeciągnięcie (Netlify Drop). `index.html` leży od razu w głównym folderze. |
| `astra-casino-project.zip` | Pełny projekt dla GitHuba (z `netlify.toml`, `public/`, SQL). |

## Sposób A: przeciągnięcie na Netlify (najprościej)
1. Rozpakuj `astra-casino-netlify-drop.zip`.
2. Otwórz `config.js` w Notatniku i wpisz swój **Project URL** oraz klucz **anon public** z Supabase (*Project Settings → API*). Tu nie ma kroku budowania, więc Netlify nie uzupełni tych wartości sam.
3. Wejdź na app.netlify.com/drop i przeciągnij **cały rozpakowany folder** (`index.html` ma być bezpośrednio w nim).
4. Po zmianie `config.js` wdróż folder ponownie.

## Sposób B: GitHub + Netlify
1. Wgraj **zawartość** `astra-casino-project.zip` do repozytorium tak, żeby `netlify.toml` i folder `public` leżały **w głównym katalogu repozytorium** (nie w podfolderze!). To najczęstsza przyczyna „Page not found".
2. Netlify → *Site configuration → Environment variables*: dodaj `SUPABASE_URL` i `SUPABASE_ANON_KEY`.
3. *Deploys → Trigger deploy → Clear cache and deploy site*. Publikowany katalog (`public`) jest ustawiony w `netlify.toml`.
4. Awaryjnie, gdy repozytorium jest nadal złożone błędnie: w głównym katalogu jest `index.html`, który przekieruje na `public/index.html`.

## Supabase
- **Nowy projekt:** wklej **cały** `supabase/ALL_IN_ONE.sql` do SQL Editor i uruchom **jeden raz**.
- **Projekt, w którym uruchamiałeś już 001 i 002:** uruchom tylko `migrations/004_vip_and_balance_reset.sql`, a potem `migrations/005_perf.sql`.
- *Authentication → Providers → Email*: włącz „Confirm email". W *URL Configuration* ustaw *Site URL* i *Redirect URLs* na adres swojej strony z Netlify.
- Pierwszy admin (po rejestracji i weryfikacji maila): `update public.profiles set role = 'admin' where username = 'TWOJ_NICK';`
- Panel admina: `/admin` (po zalogowaniu na koncie admina pojawia się też link w nagłówku).

## Ważne ostrzeżenie o bezpieczeństwie
W trybie „kasyno" gry liczą się w przeglądarce, a serwer tylko zapisuje saldo. Funkcja `casino_wallet_change` pozwala więc zalogowanemu graczowi z konsoli przeglądarki dopisać sobie żetony,
a ranking tych gier nie jest odporny na oszustwa. Dla grania ze znajomymi to zwykle wystarcza, ale **nie traktuj salda i rankingu z tych gier jako wiarygodnych**.
Tryb pojedynków (`duel.html`) rozstrzyga gry na serwerze i jest odporny na taką manipulację.


## Aktualizacja ASTRA BATTLE / Wieża / zgłoszenia (007)

1. W Supabase SQL Editor uruchom `supabase/migrations/007_admin_delete_reports.sql`.
2. Administrator może teraz usuwać zgłoszenia przez bezpieczną funkcję `admin_delete_report`; uprawnienia są sprawdzane w bazie.
3. W panelu administratora przycisk „Przejmij” ustawia status „W TRAKCIE”. Odpowiedź można wysłać osobnym przyciskiem, bez klikania statusu. Wysłanie odpowiedzi do nowego zgłoszenia automatycznie ustawi status „W TRAKCIE”.
4. Wieża ma stałe 8 pięter i 5 pól na piętrze. Trudność: EASY 1 bomba, MEDIUM 2 bomby, HARD 4 bomby. Nie ma ustawień liczby pięter.
5. ASTRA BATTLE korzysta z tej samej palety i stylu animacji co strona główna. Przełącznik dźwięku zapamiętuje ustawienie wspólnie jako `astra_snd`.


## ASTRA ADMIN v3 — usprawnienia panelu

- Nowy nagłówek Control Center, wskaźnik systemu online, odświeżanie aktualnej zakładki i animowane menu.
- Dashboard z kartami KPI i szybkimi przejściami do zgłoszeń, użytkowników i logów.
- Wykresy paskowe gier według typu, zbudowane z istniejących danych `admin_stats`.
- Zgłoszenia: wyszukiwarka po numerze, tytule, opisie i nicku oraz filtr statusu.
- Użytkownicy: filtry VIP / zablokowani / zwykli; dodatkowe potwierdzenie blokowania i odblokowywania.
- Responsywny układ mobilny i obsługa `prefers-reduced-motion`.
- Nie dodano nowych tabel ani kolumn w bazie; funkcje korzystają z obecnych endpointów i danych.


## ASTRA v4 — pasek górny i ustawienia

- W ASTRA BATTLE nagłówek korzysta z jednego wspólnego logo ASTRA CASINO z index.html.
- W głównym menu link do pojedynków ma krótką nazwę „Bitwy”.
- Dźwięki, wylogowanie i panel administratora znajdują się w menu pod ikoną koła zębatego w prawym górnym rogu.
- Po najechaniu na poziom wyświetla się zdobyte XP / XP wymagane do następnego poziomu oraz liczba brakujących XP.
- Usunięto gwiazdkę z wartości salda w profilu i podsumowaniu profilu. Oznaczenia w opisach stawek pozostają, aby odróżniać wirtualne środki.


## Aktualizacja: pokoje 2-4 graczy i wybór trybu (009)

1. W Supabase SQL Editor uruchom `supabase/migrations/009_rooms_multiplayer.sql` (nowy projekt: `ALL_IN_ONE.sql` już to zawiera). Jeśli wcześniej uruchomiłeś wersję 008, nic nie cofaj, 009 ją zastępuje.
2. Pokój ma od 2 do 4 graczy. Host startuje grę, gdy są min. 2 osoby (przy pełnym pokoju start jest automatyczny).
3. Tryb wybieracie **głosowaniem** (wszyscy muszą wskazać ten sam) albo **draftem** (na zmianę usuwacie tryby, ostatni zostaje). Wybory widać na żywo.
4. Przycisk **Opuść pokój**: przed startem i w wyborze trybu stawka wraca, w trakcie gry przepada.
5. Tryby: Kości, Wyższa karta (2-4 graczy, serwer losuje), Papier-kamień-nożyce i Orzeł/reszka (tylko 1v1, serwer rozstrzyga), Celność, Łucznictwo, Kręgle, Minefield, Blackjack (2-4 graczy, wynik liczy przeglądarka, serwer pilnuje tylko zakresu, więc nie jest odporny na oszustwa).

## Aktualizacja: multiplayer plus (010)

1. W Supabase SQL Editor uruchom `supabase/migrations/010_multiplayer_extras.sql` (po 009; nowy projekt: `ALL_IN_ONE.sql` zawiera już wszystko). Zmienia sygnaturę `create_game`, więc wdróż też nowy `public/`.
2. Link zaproszenia (`/duel.html?room=KOD`): po zalogowaniu gracz sam dołącza do pokoju.
3. Pokoje publiczne z listą do dołączenia, rewanż jednym kliknięciem, czat i reakcje na żywo, wyrzucanie nieaktywnych po 2 minutach.


## Aktualizacja v10: znajomi, avatary VIP, czat, karty (011)

1. W Supabase SQL Editor uruchom `supabase/migrations/011_friends_avatars.sql` (po 010; nowy projekt: `ALL_IN_ONE.sql` zawiera już wszystko). Skrypt tworzy też bucket Storage `avatars` (publiczny odczyt, max 2 MB, tylko obrazy) i jest bezpieczny przy ponownym uruchomieniu.
2. Wdróż nowy `public/` oraz `netlify.toml` (CSP dopuszcza teraz obrazy z `*.supabase.co`).
3. **Znajomi** (zakładka 👥): wyszukiwarka nicków, zaproszenia (przyjmij / odrzuć / anuluj), blokowanie, status online / w grze (Supabase Presence), tryb niewidoczny, ranking znajomych, szybkie zaproszenie do pokoju 1v1 oraz zaproszenia z poczekalni. Zaproszenie do pokoju trafia do znajomego jako baner z przyciskiem „Dołącz”. Limity: 100 znajomych, 30 wysłanych zaproszeń, 1 zaproszenie do pokoju na minutę do tej samej osoby.
4. **Avatar zdjęcie/GIF tylko dla VIP** (Profil): przycinanie do 256×256, GIF zachowuje animację. Uprawnienia pilnuje baza (polityki Storage + funkcja `set_avatar_url`); po odebraniu VIP zdjęcie przestaje być widoczne, a emoji wraca.
5. **Czat**: cooldown 2,5 s na wiadomość, 1,2 s na reakcję, blokada 8 s po 6 wiadomościach w 12 s, limit także po stronie odbiorcy, wyciszanie gracza kliknięciem w nick, zwijanie czatu, licznik nieprzeczytanych. Reakcje pojawiają się jako latające emoji na całym ekranie, także w trakcie gier zręcznościowych.
6. **Karty**: zakryta karta bota (Blackjack, Wyższa karta) jest teraz ukryta tak samo na telefonie i komputerze.

## Aktualizacja v10.2: wspólne logowanie i natychmiastowa blokada

- Nowy plik `public/auth-ui.js`: jeden, identyczny ekran logowania / rejestracji / resetu hasła / weryfikacji e-maila na stronie głównej, w Bitwach i w panelu admina (wcześniej były dwa różne).
- Zablokowane konto jest wylogowywane natychmiast (Realtime + sprawdzanie co 15 s + po powrocie do karty) i od razu widzi ekran logowania z komunikatem o blokadzie. To samo dzieje się na wszystkich otwartych kartach.
- Panel `/admin` pokazuje ten sam ekran logowania zamiast prośby o przejście do `duel.html`.
- Jeśli Realtime dla tabeli `profiles` jest wyłączony, blokada zadziała z opóźnieniem do 15 s (polling).

## Aktualizacja v10.3: poprawki „smaczków”

- Strona główna: koniec z mignięciem ekranu logowania po powrocie z Bitew. Przy zapisanej sesji widać ekran startowy, a logowanie tylko gdy naprawdę trzeba się zalogować.
- Zdarzenia sesji (powrót do karty, odświeżenie tokenu) nie przeładowują już strony głównej i nie resetują otwartej gry.
- Ranking na stronie głównej nie miga napisem „Ładowanie” co 30 s.
- Bitwy: odświeżenie strony albo powrót ze strony głównej wraca do otwartego pokoju; zamknięcie karty w trakcie gry o stawkę pyta o potwierdzenie.
- Znajomi: lista nie przerysowuje się, gdy nic się nie zmieniło (zachowuje wpisaną stawkę i przewinięcie).
- Ekran „Potwierdź e-mail” sam przechodzi dalej po kliknięciu linku w mailu (sprawdza co 5 s).
