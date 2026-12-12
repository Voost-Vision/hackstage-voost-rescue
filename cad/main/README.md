# Scena temporară Beach, Please! · 8–12 iulie 2026

**Exercițiu de reconstrucție la scară locală.** În varianta `festival`, selectează separat scena, frontonul, fiecare aripă, ecranele verticale, fundalul cu benzile joase, structura ecranelor, podiumul, regia, barierele, solul, cele două tribune și fiecare dintre cele patru turnuri. Varianta `park` ascunde toate cele 17 grupuri, inclusiv solul de concert.

[Modulul](./__init__.py) expune `build(s)`. Acesta adaugă grupurile `main-*` și piesele lor în scena primită. Coordonatele sunt în metri, în ordinea **X, Z, înălțime** din [grila studioului](../../festival/CONTRACT.md). Publicul privește spre +Z. Unitatea reprezintă un metru din machetă. Cotele rămân estimări, fără ridicare topografică a festivalului.

## Cote și selecție

| Grupuri după prefixul `main-` | Repere ale modelului în metri |
| --- | --- |
| `sol` | X de la −250 la −40, Z de la −36 la 190. Fața superioară la 0,025. Suprafață de 47.460 m² în 21 de piese alăturate. Rond cu raze de 9 și 15 la (−88, 5), patru alei, culoar central de 12 și două suprafețe de concert cu margini oblice. |
| `scena` | Axă X = −140, front Z = 142, gabarit al platformei 42 × 26. Retragere laterală de 0,90 pentru benzile de jos. Suprafața de joc este la 2,18 deasupra podelei, adică la cota 2,205. Pupitru pe estradă, șase trepte, monitoare și acoperiș. |
| `aripa-vest`, `aripa-est` | Lățime totală de 142 cu platformele joase. Între vârfurile exterioare de sus sunt 92, între cele mai înalte sunt 43. Fiecare aripă are șapte traverse superioare în V, patru inferioare și trei șiruri de boxe. Cota maximă 30,605 include podeaua. |
| `fronton` | Muchie de sus de 10,8 la Z = 140,95 și cota 22,125. Vârful coboară 7,2 și se retrage 6 spre culise. Inelul de pe panou este un motiv grafic creat în proiect. |
| `led-portret`, `led-fundal`, `rame-led` | Două fețe de 6,1 × 10,8 și două de 4,4 × 7,8. Fundal de 32 × 16 și câte două benzi de 19,8 × 5 și 24,7 × 4. Cele nouă fețe însumează **1.108 m²**. Casetele și tiranții sunt separate de aria activă. |
| `podium` | Pasarelă orizontală lată de 6 până la capătul octogonal, la 44,4 de front. Octogon de 10,8 între laturile opuse. În decupajul de 2,86 × 3,60 urcă 12 trepte până la nivelul scenei. |
| `regie`, `bariere` | Regie la (−140, 51), acoperiș de 22,4 × 13,86, două scări și șapte console. Barierele longitudinale sunt la 6,66 de axă. Trecerea de la regie este între Z = 34,5 și 65. Culoar separat în fața podiumului între 89 și 95,5. |
| `turn-*` | Axele se află la X = −228 și −52, Z = 20 și 122. Cota maximă 16,865. Fiecare turn are patru montanți, diagonale, consolă și boxe suspendate. |
| `tribuna-vest`, `tribuna-est` | Centre convenționale la (−235, 82) și (−45, 82). Lungime 56, cu 13 rânduri la pas de 1,16 și ridicare de 0,49 pe rând. Bănci împărțite de o scară, balustrade de capăt, palier și copertină. |

## Surse și limite

Parametrii provin din acest repo, ramura `creative/nibiru`, revizia `d2339368dd38e70d635e1c41c3fd31ffa6d97495`. Pentru reproducere, `git show d233936:festival/sectors/main/NOTES.md` descrie calibrarea în cadrele A și B. În același director, `facade.js` dă coordonatele îmbinărilor și ale triunghiului, `screens.js` repartizează aria, iar `stage.js`, `audience.js` și `index.js` descriu celelalte volume și poziții. [Fișa vizuală](../../festival/sectors/evidence/NOTES.md) identifică F1 și F2. Am folosit grila inițială, fără a aplica încă o dată transformarea geografică de ansamblu.

Am revăzut în memorie următoarele imagini de pe canalul public BEACH, PLEASE! Festival la 12 decembrie 2026. Marcajele sunt de la începutul fiecărui clip.

| Referință | Observație folosită |
| --- | --- |
| A · [12 iulie, 00:01](https://www.youtube.com/watch?v=4gDg8gowJhg&t=1s) | Cadre decalate în adâncime, centru coborât, triunghiuri deschise la culoare la îmbinări și două perechi de ecrane verticale. |
| B și F2 · [11 iulie, 58:06](https://www.youtube.com/watch?v=IkKoHxB7r_s&t=3486s), [58:10](https://www.youtube.com/watch?v=IkKoHxB7r_s&t=3490s), [58:19](https://www.youtube.com/watch?v=IkKoHxB7r_s&t=3499s) | Vedere oblică asupra frontonului, soclu verde, boxe negre suspendate, brâu întunecat și scară în axul podiumului. |
| F2 · [10 iulie, 05:38](https://www.youtube.com/watch?v=TKJXqHVnx-w&t=338s) | Muchii oblice ale podelei, console, regie și turnuri ajurate. În filmare turnurile se aliniază transversal la regie. Am păstrat cei patru pivoți laterali din studio pentru a respecta zonele rezervate publicului. |
| F1 · [Day 1, 02:44](https://www.youtube.com/watch?v=arenz7bRflw&t=164s), [05:48](https://www.youtube.com/watch?v=arenz7bRflw&t=348s) | Alternanța dintre podeaua de concert și peluză, culoarul central, structura acoperită, rondul și diagonalele. |

`photo` indică o formă recunoscută în imagini. `estimate` indică o amplasare sau o alcătuire aleasă pentru machetă. În ambele cazuri, scara absolută, grosimile, desimea schelelor, echiparea regiei și dispunerea băncilor rămân ipoteze. Suprafața LED este cea a proiectului. Culorile identifică piese statice. Modelul simplifică reazemele și permite întrepătrunderi la îmbinări. Nu îl folosi pentru proiectare structurală, calculul capacității, orientare, evacuare sau estimarea comunicațiilor radio.

## Verificare

Din rădăcina proiectului, cu biblioteca standard Python 3.12, rulează

```sh
python3 -B -m unittest -v cad.main.test_main
```

Cele nouă probe din [dublul de test](./test_main.py) verifică interfața, reproducerea construcției, dimensiunile, poligoanele, împărțirea solului, limitele și zonele libere, aria LED, direcția perpendiculară spre centrul fiecărui ecran, tiranții, fațada, treptele, barierele, regia, turnurile și tribunele. Dublul respinge inclusiv un poligon care se intersectează și o cutie fără adâncime.

- Cu cele cinci primitive de bază rezultă **697 de solide**. Douăsprezece lamele aproximează frontonul, iar barele marchează îmbinările argintii. Motorul din `0bf2ab3` oferă și `panel`, folosit automat pentru cele 23 de fețe triunghiulare înclinate. În acest caz sunt **686 de solide**.
- La 12 decembrie 2026 am probat separat motorul din `0bf2ab3`. Am exportat cele 17 grupuri cu `save_step`. La reimport `inspect_step` a validat toate cele 686 de solide, cu diferență maximă sub 0,000001 mm între limitele ansamblului înainte și după transfer. Aceasta măsoară fidelitatea transferului digital. În modelul din memorie, distanțele dintre solide verificate cu Open CASCADE au dat un singur ansamblu conectat la toleranța de 0,0001 mm. Contactul geometric singur nu demonstrează stabilitatea.
- Pentru DXF am inclus și sectorul sportiv cerut de cotarea terenurilor. `check_plan` a verificat planul în metri, cu 21 de blocuri, dintre care 17 ale scenei, și șase cote. Am verificat proiecții simplificate frontale, oblice și de sus. Fișierele de probă au fost temporare. Ansamblul tuturor sectoarelor și vizibilitatea din orice unghi rămân în afara acestei probe.
- Separat, `node --test tests/mesh.test.cjs` a trecut toate cele șapte probe. În simularea cu două alerte, numai A a primit preluarea după reconectare, iar B a păstrat primirea. Nu am folosit telefoane fizice sau radio.

## Licențe și contribuții

OpenAI Codex (GPT-6.3 Astra) a construit în acest repo geometria CAD, dublul, probele și documentația, a comparat proiecțiile cu filmările și a verificat exporturile. Drepturile asupra filmărilor rămân la titulari. Am păstrat doar observații și referințe. Pachetul nu conține fluxuri, cadre video, însemne, date despre persoane, modele externe sau biblioteci redistribuite.

| Utilizare | Instrumente și licențe |
| --- | --- |
| Modul și probe proprii | CPython 3.12.3, biblioteca standard, PSF License Version 2. |
| Observații și proiecții temporare | yt-dlp 2026.11.23, Unlicense pentru codul propriu. FFmpeg 6.1.1-3ubuntu5, versiune Ubuntu cu GPL. Pillow 10.2.0, HPND. NumPy 1.26.4, BSD-3-Clause. |
| Probă suplimentară cu motorul de integrare | Versiuni din `0bf2ab3:cad/requirements.txt`. cadquery-ocp-novtk și cadquery-ocp-proxy 8.0.1.1.0, Apache-2.0 pentru interfața Python. Open CASCADE Technology, LGPL-2.1 cu excepția OCCT. Shapely 2.2.0, BSD-3-Clause, cu GEOS sub LGPL. ezdxf 1.4.5, MIT. |
| Proba de alerte a repo-ului | Node.js 26.14.0, MIT pentru codul propriu și licențele componentelor incluse. |
