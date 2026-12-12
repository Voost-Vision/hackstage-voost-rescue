# Arena și scena estică · Beach, Please! și NIBIRU 2026

**Machetă de studiu la scară 1:1 în grila studioului.** Unitatea este metrul. Dimensiunile provin din reconstrucția de film și din estimări. Lipsesc măsurători la fața locului și planuri de execuție. Nu folosi modelul pentru orientare, trasare, evacuare, capacități sau dimensionare structurală.

Funcția [`build(s)`](__init__.py) adaugă 21 de grupuri comune, cu 658 de solide. Festivalul include și cele două bariere demontabile, în total **23 de grupuri și 694 de solide**. Scena estică reprezintă Centrala în parc și o interpretare a scenei Essence în iulie. Identitatea structurii între ediții rămâne neconfirmată.

## Cote de model

Coordonatele de integrare sunt `(X, Z, înălțime)`. Pavajul ocupă intervalul vertical 0–0,025 m. Celelalte cote verticale din tabel se măsoară de pe pavaj. În sistemul fiecărei scene, `u` crește spre dreapta spectatorului, iar `v` spre public. Pivotul este mijlocul muchiei frontale a podiumului. Unghiul lui `u` se măsoară dinspre +X spre +Z. Transformarea geografică și conversia în milimetri la export se fac în afara sectorului.

| Reper | Arena | Centrală / Essence |
|---|---|---|
| Amprentă pavată X × Z | [−12, 119] × [56, 192] | [168, 254] × [−183, −103] |
| Pivot X, Z și unghi | (54, 155), 180° | (221, −142), 45° |
| Podium și cota podelei | 96 × 29 m, +2,45 m | 46 × 16 m, +1,90 m |
| Vârf | +27,40 m, proiectoare | +20,64 m, capacele turnurilor |
| Spațiu rezervat publicului X × Z | [17, 91] × [78, 143], cu excepțiile de mai jos | [177, 214] × [−125, −107] |

**Arena.** Fața discului LED de Ø 18,60 m este la (54, 171,20), cu centrul la +14,80 m. Coroana urmărește o elipsă de 27,40 × 24,50 m, cu 36 de segmente tubulare și 36 de lămpi. Cele trei rânduri LED de pe fiecare parte au capetele la 47,80, 41,10 și 31,70 m de ax, cu întoarceri de 11,55 m în adâncime. Boxele sunt suspendate la 20,85 m de ax. Galeriile au câte zece travei de 8 m, două niveluri de 4,10 m și gradene cu cinci rânduri. Numărul rândurilor și scările cu zece trepte sunt propuneri CAD.

**Regia și insulele.** Simulatorul mulțimii lasă liber un dreptunghi de 8,80 × 7,60 m la (54, 97,50) și două cercuri de rază 6 m la (26, 91) și (82, 91). Aici intră regia de 7 × 5,40 m, cu acoperiș de 7,44 × 5,72 m, și cele două insule ocru cu rază exterioară de 5,60 m. Sunt singurele excepții din spațiul publicului.

**Scena estică.** Cele 13 panouri dreptunghiulare includ turnurile la ±11 și ±20,80 m de ax. Frontonul de 17 m urcă de la +13,80 la +17,65 m. Arcul lateral din dreapta este dedus prin simetrie. Pe ax, cinci trepte coboară către platforma de 4,80 × 2,96 m, la +0,82 m. Poziția platformei tehnice laterale (172,70, −116), terasele și amenajările din culise sunt ipoteze.

## Surse și precizie

`photo` indică o formă identificabilă în imagini. `estimate` indică o interpretare a amplasării sau a construcției. Ambele categorii folosesc cote estimate. Formele curbe sunt aproximări în benzi și bare, cu excepția discului, cilindrilor și torurilor analitice. Ecranele sunt colorate static. Modelul simplifică structurile de sprijin, îmbinările, instalațiile și fațadele. Nu include oameni, vegetație, logo-uri sau conținutul ecranelor originale.

Reperele interne provin din această arhivă Git, ramura `creative/nibiru`, revizia `88ceb33`. Consultă [contractul](../../festival/CONTRACT.md), [sectorul](../../festival/sectors/arena/NOTES.md), [observațiile F3, F4 și P1](../../festival/sectors/evidence/NOTES.md), [amenajările comune](../../festival/details.js) și [zonele rezervate](../../festival/sectors/crowd/test.mjs). Pentru podiumuri, pivoți, retrageri și travei am folosit cotele din `festival/sectors/arena/{index,stages,galleries,light}.js`. Revizia `b7d8770` a sectorului înlocuiește diametrul de 28,90 m din sinteza veche cu 18,60 m. Dacă fișa de calibrare lipsește din copia locală, se poate citi cu `git show 88ceb33:festival/sectors/arena/CALIBRARE.md`. Erorile de proiecție din acea fișă privesc modelul de film. Nu definesc o toleranță metrică pentru CAD.

Imagini oficiale consultate vizual pe 12 decembrie 2026, cu primii 16 digiți SHA-256 ai răspunsului pentru identificarea versiunii.

| Sursă | SHA-256 scurt | Observație |
|---|---|---|
| [Rock Days 2026](https://cdn.nibiru.net/assets/events/recap-2026/rockdays/rockdays-04.webp) | `18bc211f65f70a53` | Disc, contur metalic, boxe suspendate și panouri albastre |
| [Retrograde 2026](https://cdn.nibiru.net/assets/events/recap-2026/retrograde/retrograde-04.webp) | `6e684f5034c42aa8` | Retragerile celor trei benzi și acoperișul curbat al regiei |
| [Arena dinspre scenă](https://cdn.nibiru.net/assets/events/recap-2026/banner-arena-drone.webp) | `baa8c2c8ccb32a03` | Regie, portal în spatele publicului și barieră în V larg |
| [Hype Play din aer](https://cdn.nibiru.net/media/nibiru/events/Hype_Play_aerian_-_2400x900.webp) | `ef2a2411a1bc6e2f` | Insule în pavaj și pavilion jos |
| [Promenada 2026](https://nibiru.net/promenada/recap-2026/promenada_07_drone_night_lasers.webp) | `3460a25f478256a3` | Fronton, turnuri, scară, ecrane retrase și regie laterală |

## Verificare

Din rădăcina proiectului, cu biblioteca standard Python 3.12, rulează

```sh
python3.12 -B -m unittest -v cad.arena.test_arena
```

[Cele șapte probe](test_arena.py) reconstruiesc piesele cu un dublu al interfeței. Controlează inventarul celor două ediții, repetiția construcției, dimensiunile pozitive, contururile prismelor, amprentele după rotație, pavajul fără suprapuneri, spațiile publicului, cotele principale și intersecțiile între paralelipipede. Pentru bare și toruri se verifică încadrarea. Nu s-a testat absența tuturor interferențelor între piese curbe.

La 12 decembrie 2026 au trecut toate cele șapte probe. Separat, cu motorul din `0bf2ab3` și `assemble(["arena"])`, Open CASCADE a validat individual cele 694 de solide prin `BRepCheck_Analyzer`. Toate au volum pozitiv. Limitele fiecărei piese în milimetri corespund celor calculate de dublu, cu abatere sub 0,001 mm. Aceasta este o verificare numerică internă. Nu am exportat STEP sau DXF în proba sectorului.

## Contribuții și licențe

OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect construcția parametrică, testele și documentația. A comparat vizual fotografiile cu proiecții simplificate ale modelului. Drepturile fotografiilor rămân la titulari. Am păstrat doar observații, URL-uri și amprente de fișier. Nu presupunem permisiune de redistribuire. Codul și dublul folosesc numai CPython 3.12.3 și biblioteca standard (PSF License Version 2).

Pentru inspecția în memorie am utilizat curl 8.5.0 (licența curl) și Pillow 10.2.0 (HPND). Verificarea suplimentară a folosit mediul comun CAD cu cadquery-ocp-novtk și cadquery-ocp-proxy 8.0.1.1.0 (Apache-2.0), Open CASCADE (LGPL-2.1 cu excepția OCCT), Shapely 2.2.0 (BSD-3-Clause) și NumPy 2.5.5 (BSD-3-Clause și licențele componentelor incluse). Aceste pachete rămân în mediul de integrare.
