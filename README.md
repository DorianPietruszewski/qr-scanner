# Weeikołajki - Skaner QR

Samodzielna aplikacja skanera wyodrębniona z systemu gry. Zaloguj się istniejącym kontem Supabase. Nowa gra używa oddzielnych tabel, aby nie zmieniać danych wykorzystywanych przez oryginalną stronę.

## Konfiguracja

1. Skopiuj `.env.example` do `.env`.
2. Ustaw `VITE_SUPABASE_URL` oraz `VITE_SUPABASE_ANON_KEY` z ustawień projektu Supabase. Używaj wyłącznie klucza publicznego `anon`/publishable, nigdy `service_role`.
3. Zainstaluj zależności i uruchom aplikację:

   ```sh
   npm install
   npm run dev
   ```

Zmienne muszą być dostępne również podczas `npm run build`. Po ich zmianie zbuduj aplikację ponownie:

```sh
npm run build
```

Wynikiem jest katalog `dist/`. Serwer powinien udostępniać tę aplikację przez HTTPS (wymagane przez dostęp do kamery) i kierować żądania do aplikacji SPA na `index.html`.

## Backend

Aplikacja używa istniejącego projektu Supabase i istniejących kont użytkowników. Nowy przepływ gry wymaga tabel `game_codes`, `game_questions`, `game_user_state`, `game_scans`, `game_submissions` i `game_point_events` oraz funkcji RPC `preview_game_code`, `start_game_code` i `submit_game_answer`. Włącz RLS i ogranicz dostęp bezpośredni do tych tabel; klient powinien korzystać z funkcji RPC. Stare tabele `known_codes` i `used_codes` nie są zmieniane.

W kolumnie `game_codes.qr_code` wpisuj dokładnie tekst zakodowany w QR. Trigger `game_codes_sync_hash` automatycznie aktualizuje `code_hash`, którego używa funkcja RPC. Pytanie zamknięte ma `options` i `correct_answer`; pytanie otwarte ma `options = NULL`, `correct_answer = NULL` i `points = 0`. Kategoria `quiz` pozwala mieszać oba typy pytań w ramach jednej QR-ki.

Jednym skryptem można skonfigurować mieszane pytania, kody stacji i ponownie wstawić 19 pytań: `supabase-sql/supabase-full-game-setup.sql`. Wklej go w całości do Supabase SQL Editor. Wymaga, aby kody QR1-QR7 były już w `game_codes`. Skrypt usuwa odpowiedzi, punkty, skany i stan gry wszystkich graczy, ale zachowuje `game_codes` i stare tabele. Nie uruchamiaj go podczas wydarzenia ani po rozpoczęciu właściwej gry.

Znaki spoza ASCII w tym skrypcie używają składni PostgreSQL `U&` z sekwencjami Unicode, aby wklejanie do SQL Editor nie zamieniało polskich liter ani emoji na znaki zapytania. Po wykonaniu tekst będzie zapisany normalnie.

Zmiany samych opisów QR2-QR7 można bez resetowania postępów zastosować przez `supabase-sql/supabase-update-qr-stories.sql`. Emotikony w treściach pytań można zastosować bez resetu przez `supabase-sql/supabase-update-question-prompts.sql`.

Aktualny arkusz 48 kodów do wydruku to `GeneratedQR/index.html`, a ich dokładne payloady i mapowanie są w `GeneratedQR/kody-qr.txt`. Nowe historyjki elfów z nagrodą 1 pkt można dodać bez resetowania postępów przez `supabase-sql/supabase-add-story-elves.sql`; przed użyciem nowych grafik uruchom ten skrypt. Pełny reset i konfigurację całej gry wykonuje `supabase-sql/supabase-full-game-setup.sql`. Stary `station-qr-codes.html` zawiera poprzednie kody i nie należy go używać. Nie udostępniaj pliku z mapowaniem payloadów uczestnikom.

Użytkownik loguje się tu ponownie — sesja przeglądarki z innej domeny nie jest współdzielona. Odpowiedzi otwarte oczekujące na ocenę są dostępne w `game_submissions` ze statusem `submitted`; organizator przyznaje punkty przez dodanie zdarzenia do `game_point_events`.

Katalog można skopiować jako całość do osobnego repozytorium i wdrażać niezależnie. Obecna aplikacja pozostaje bez zmian.
