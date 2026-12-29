# ADR-0007: Zatvorena registracija za MVP staging

**Status:** prihvaćeno (privremeno, do Etape 12) · **Datum:** 2026-12-29

## Kontekst
Prvi staging na Hetzneru služi za razvoj i interno testiranje, ne za javnost.
Otvorena registracija bi na serveru dopustila anonimno spremanje proizvoljnog
sadržaja. Za to još nemamo potrebne mjere: verifikaciju e-maila, rate limiting
registracije, moderaciju, politiku privatnosti ni postupak brisanja računa.
Te mjere spadaju u stabilizaciju i prvo javno izdanje (Etapa 12).

## Odluka
Javna registracija je isključena: ruta `/register` vraća 404. Korisnike
kreira isključivo administrator naredbom `php artisan app:create-user`.
Odluka vrijedi do Etape 12, kada se ponovno razmatra uz prvo javno izdanje.

Dok je staging zatvoren, stranice imaju `noindex`, a neprijavljeni posjetitelj
sa `/` ide na prijavu.

Razmatrano: pozivnice putem tokena i allowlist e-mail adresa — odbačeno za
MVP jer traže dodatni opseg (tablice, e-mail tok, UI) bez vrijednosti za
dokazivanje jezgre; otvorena registracija uz verifikaciju e-maila — odbačena
jer bi trebalo istodobno uvesti i sve ostale mjere iz konteksta.

## Posljedice
+ Nema površine za spam i zlouporabu, a nema ni obaveze moderacije.
+ Manje koda i testova u MVP-u; fokus ostaje na uređivaču.
− Svakog novog korisnika ručno dodaje administrator.
− Prije prvog javnog izdanja treba odabrati i implementirati model pristupa
  (otvorena registracija ili pozivnice), a testovi zaštite ruta moraju
  pokriti novi model.
