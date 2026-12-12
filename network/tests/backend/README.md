# Mai multe relee pentru aceleași alerte · simulare pe PC

Din rădăcina proiectului, cu Python și Node.js, rulează probele pe
`127.0.0.1`. Fiecare comandă pornește și oprește propria stație pe două
porturi alese de sistem. Nu ai nevoie de consolă deschisă sau de telefoane.

```sh
python3 -B -m unittest -v network.tests.backend.test_backend
env -u CHROME python3 -B network/test_network.py
node network/tests/backend/burst.cjs 8 1,16,32
```

[Proba Python](test_backend.py) trimite copii simultane, inclusiv același
șir pe ambele sloturi. Verifică separarea răspunsurilor, ignorarea celor
întârziate după `refresh`, expirarea la 150 s de inactivitate cu ceas
simulat și antetele de răspuns. Cu 16 cereri ținute pe loc, o cerere în
plus este refuzată, iar consola poate actualiza răspunsurile. Verifică și
recuperarea locurilor după erori simulate la pornirea firului și închiderea
conexiunii. În versiunea inițială, 16 asemenea erori de același tip epuizau
toate locurile până la repornire.

[Proba IP existentă](../../test_network.py) verifică și limitele de
capacitate, rutele, originea consolei, resetarea și confirmările pe două
telefoane simulate. Comanda de mai sus omite proba opțională în Chrome.

## Cum se măsoară

[Proba cu relee](burst.cjs) resetează stația înaintea fiecărei serii,
generează două alerte A și B la același reper fictiv și trimite fiecare
pachet o dată înainte de cronometrare. Apoi măsoară trei etape.

1. `202` înseamnă că stația încă nu are un răspuns pentru telefon.
2. `received` întoarce primirea pe ambele telefoane.
3. `taken` întoarce preluarea numai pe telefonul ales, alternativ A și B
   la fiecare nouă dimensiune a grupului. Celălalt păstrează primirea.

În fiecare etapă primul argument dă numărul de runde. Al doilea dă numărul
de cereri pornite împreună în fiecare rundă. Releele repetă alternativ
pachetele A și B, inclusiv copii rămase în tranzit după preluare. Cele
două instanțe `Mesh.Phone` autentifică răspunsul de referință al fiecărui
slot în fiecare etapă cu HTTP 200. Proba compară fiecare răspuns măsurat
cu cel așteptat, verifică două cazuri și o singură preluare. Orice
nepotrivire oprește proba.

Fiecare linie JSON rezumă o etapă. `performance.now()` măsoară în ms
de la lansarea fiecărei cereri pe o conexiune TCP nouă până la citirea
integrală a răspunsului. `p50_ms` și `p95_ms` folosesc rangul rotunjit
în sus dintre cererile reușite. `lost`, `errors` și `max_lost_ms` raportează
separat eșecurile și durata maximă observată până la eroare. Limita pe
cerere este de 3.000 ms. La pierderi, proba continuă și iese cu codul 1.
HTTP 202 cu corp gol este un răspuns corect, fără confirmarea primirii.

## Comparație pe loopback

Pentru versiunea inițială, transmite direct din istoricul local fișierul
serverului către Python prin argumentul `-`. Folosește același client
pentru ambele versiuni. Rulează fiecare comandă separat chiar dacă prima
raportează pierderi.

```sh
git show 23e9910:network/server.py | node network/tests/backend/burst.cjs 8 1,16,32 -
node network/tests/backend/burst.cjs 8 1,16,32
git hash-object network/server.py
```

Pe Linux 6.8 x86-64, la 12 decembrie 2026, am comparat versiunea din
`23e9910` cu fișierul Git `4a275884951c4e84241fe9abb982890e7eb82c99`.
Am repetat perechea de trei ori, inversând ordinea la a doua repetare.
Tabelul arată medianele celor trei valori p50 și p95 pentru **32 de
cereri simultane** și pierderile însumate din 768 de încercări pe etapă
și versiune.

| Etapă | p50 inițial → nou (ms) | p95 inițial → nou (ms) | Pierderi inițial → nou |
| --- | ---: | ---: | ---: |
| 202 | 7,24 → 5,85 | 1.028,63 → 9,23 | 50 → 0 |
| Primire | 6,46 → 6,03 | 1.022,71 → 9,32 | 47 → 0 |
| Preluare A | 6,63 → 5,82 | 1.023,62 → 9,50 | 28 → 0 |

În total au apărut 125 de închideri `ECONNRESET` pe versiunea inițială,
după cel mult 8,50 ms. Versiunea nouă a returnat corect toate cele
2.304 răspunsuri la această încărcare. La 1 și 16 cereri nu s-a pierdut
nicio încercare pe niciuna dintre versiuni.

Am verificat separat grupurile mici cu argumentele `40 1,16`, cinci
perechi în ordine alternată. Ambele versiuni au returnat corect 10.200
din 10.200 de răspunsuri fiecare. Diferențele au variat între etape.
La 16 cereri, mediana p95 a trecut de la 6,22 la 6,47 ms pentru 202,
de la 6,15 la 5,67 ms pentru primire și de la 5,59 la 5,98 ms pentru
preluare. Nu am stabilit un avantaj constant la încărcare mică.

## Limite și surse

Doar portul telefoanelor cere acum o coadă TCP de 64 de conexiuni în
așteptare și acordă până la 20 ms după acceptare pentru eliberarea unui
loc când toate sunt ocupate. Rămân cel mult 16 cereri în lucru pe port.
Așteptarea în coada sistemului se adaugă separat. Suprasarcina prelungită
poate duce în continuare la pierderi. Testul măsoară timpul unei cereri
HTTP locale, fără intervalele reale între reîncercări, reacția omului,
Bluetooth, LAN, TLS, afișarea pe ecran sau deplasarea unui participant.
Valorile depind de încărcarea mașinii.

Am folosit [serverul](../../server.py), [stația](../../desk.js),
[Mesh](../../../web/mesh.js) și [contractul](../../../docs/TRANSPORT.md)
din proiect la `23e9910`. Probele folosesc doar biblioteca standard
Python 3.12.3 (PSF License Version 2) și modulele integrate din Node.js
26.14.0 (MIT pentru proiectul Node.js). OpenAI Codex (GPT-6.3 Astra)
a lucrat la modificările serverului, probe, măsurători și acest ghid.
Pachetele fictive sunt create aici, în memorie. Nu am adăugat biblioteci
sau date externe.
