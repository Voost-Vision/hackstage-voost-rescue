# Verificarea unui cadru de exercițiu Sunmi

[Validatorul](check_signal.py) măsoară dacă verdele pentru **MESAJ** sau albastrul pentru **RĂSPUNS** acoperă ecranul până la margini. Rulează local, cu Python 3.9+ și biblioteca standard. Folosește numai PNG-uri anonime de exercițiu, fără notificări personale, coduri sau identificatori. Programul citește fișierul indicat și scrie rezultatul JSON la terminal. Nu colectează capturi și nu anonimizează imaginile.

Din rădăcina proiectului, înlocuiește numele de exemplu cu fișierul local.

```sh
python3 tests/devices/signal/check_signal.py mesaj.png --size 720x1440 --expect green
python3 tests/devices/signal/check_signal.py raspuns.png --size 720x1440 --expect blue
python3 tests/devices/signal/check_signal.py alt-ecran.png --size 1080x2400
```

Folosește **rezoluția completă cunoscută** în ordinea lățime × înălțime. Fără `--size`, programul folosește dimensiunile din PNG. O decupare salvată ca PNG nou poate trece atunci drept ecran întreg. Fără `--expect`, poate trece oricare dintre cele două culori.

## Citirea rezultatului

| Cod de ieșire | Ce înseamnă |
| --- | --- |
| 0 | `ok` este adevărat. Cadrul îndeplinește pragurile și opțiunile cerute. |
| 1 | Cadrul este citibil. `reasons` indică dimensiunea greșită, culoarea neașteptată, ambiguitatea, acoperirea insuficientă sau laturile și colțurile cu probleme. |
| 2 | Fișier inaccesibil, incomplet, deteriorat sau format neacceptat. Argumentele greșite dau tot codul 2, cu instrucțiuni pe stderr. |

- `coverage_pct` măsoară pe întregul cadru proporția fiecărei culori. Se admit ±16 inclusiv pe fiecare canal RGB față de verde `#52ff58` și albastru `#42afff`. Pragul de 75% lasă loc săgeții și inscripțiilor. Dacă ambele culori ating 1% fiecare, rezultatul este ambiguu. `candidate` indică doar culoarea măsurată, iar verdictul se citește în `ok`.
- `edges` măsoară separat fiecare latură, pe linia exterioară și pe fâșia de 3% din dimensiunea perpendiculară. `corners_pct` măsoară cele patru intersecții ale fâșiilor. Fiecare măsurătoare trebuie să atingă 85%. Verdictul folosește valorile înainte de rotunjire.
- `possible_system_bars_px` estimează câte linii consecutive de la fiecare margine au sub 50% din culoarea dominantă. Rezultatul este `null` dacă nu există o culoare neambiguă pe mai mult de jumătate din imagine. O bandă a aplicației poate arăta ca o bară Android. O bară de aceeași culoare cu fundalul poate trece neobservată. Toți pixelii rămân în calcul.

De exemplu, la 720 × 1440, cu 48 de rânduri întunecate sus și 96 jos, albastrul ocupă 90%. Raportul indică 48 și 96 px și respinge cadrul din cauza marginilor. Pragurile sunt alegeri pentru probe sintetice. Un fundal uniform poate trece singur. Fără OCR, programul nu verifică textul, săgeata, identitatea POS-ului, luminozitatea, durata sau cauza apariției culorii.

Sunt acceptate capturi statice RGB și RGBA complet opace, 8 biți pe canal, fără întrețesere, paletă sau transparență declarată prin `tRNS`. Limitele sunt 64–8192 px pe latură, 16 milioane de pixeli și 64 MiB pe fișier. Programul verifică CRC, finalul PNG și fluxul comprimat, aplică filtrele 0–4 și compară valorile RGB brute. Ignoră profilurile de culoare și orientarea din metadate.

## Probe offline și limita semnalului

```sh
python3 -B -m unittest discover -s tests/devices/signal -v
node --test tests/mesh.test.cjs
```

[Testele Python](test_check_signal.py) generează doar imagini proprii. Acoperă ambele culori, alte rezoluții, marcaje interioare, bandă compactă, margini, colțuri, amestec de culori, decupare, transparență, filtre, fișiere incomplete și coduri de ieșire.

[Semnalul POS](../../../chain/tests/signal/README.md) indică sensul unui cadru local. Pentru [proba comună A/B](../../OFFLINE.md#proba-de-urmărit-pe-ambele-telefoane), verifică separat telefoanele simulate. Ambele primesc confirmarea primirii. Operatorul preia doar A în pauza legăturii. Până la revenire ambele păstrează doar primirea. Apoi A vede preluarea și B păstrează primirea. Într-o rundă nouă cu B ales, rezultatele se inversează. În ambele runde rămân două cazuri și o preluare.

Pe baza `23e9910`, cele 7 teste Mesh din comanda de mai sus au trecut, inclusiv preluarea lui A. Într-o probă separată în memorie cu [Mesh.Phone și Mesh.Desk](../../../web/mesh.js) am verificat ambele alegeri și respingerea răspunsului destinat celuilalt telefon. Transportul și telefoanele au fost simulate. Nu am verificat capturi reale, interfața Android, aparate sau Bluetooth.

## Surse, licențe și contribuții AI

OpenAI Codex (GPT-6.3 Astra) a scris în proiect validatorul, generatorul de cadre fictive, testele și ghidul pe baza cerinței echipei, a culorilor din [SignalScreen](../../../chain/src/SignalScreen.java) și a [distincției dintre primire și preluare](../../../docs/adr/0001-primire-si-preluare.md). Nu s-au importat imagini, cod sau pachete externe. Mediul local de verificare a folosit CPython 3.12.3 și biblioteca standard (PSF License Version 2), zlib 1.3 (licența zlib) și, pentru simularea separată, Node.js 26.14.0 (MIT și licențele componentelor incluse). Python 3.9 nu a fost rulat.
