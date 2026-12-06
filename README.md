# Weeikołajki - Skaner QR

Samodzielna aplikacja skanera wyodrębniona z systemu gry. Zaloguj się istniejącym kontem Supabase — zeskanowane kody oraz punkty są zapisywane w tym samym projekcie i tabelach co w oryginalnej stronie.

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

Aplikacja używa istniejącego projektu Supabase, tabel `known_codes` i `used_codes` oraz istniejących kont użytkowników. Dostęp i zapis zależą od konfiguracji RLS w tym projekcie. Użytkownik loguje się tu ponownie — sesja przeglądarki z innej domeny nie jest współdzielona.

Katalog można skopiować jako całość do osobnego repozytorium i wdrażać niezależnie. Obecna aplikacja pozostaje bez zmian.
