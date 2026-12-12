# Cât de aproape sunt cele două scene de imaginile din 2026?

**Exercițiu · Reconstrucție 3D** · Voost Rescue Mesh · 12 decembrie 2026

Comparăm proiecții în pixeli. Fixăm [geometria inițială](referinta-76b3792.json) din `76b379246089aff20414ec0548b1bca43dd947ef` și măsurăm [vârfurile modelului local](repere.mjs). Pentru fiecare pereche imagine–model căutăm camera care aliniază aceleași repere. Pe alte puncte, măsurăm cât greșește proiecția. Cotele rămân estimări de decor.

## Cum se repetă

În directorul sectorului, cu Three.js 0.180.0 instalat conform [contractului](../../CONTRACT.md), rularea este locală. Pe HP Forge am fixat procesul pe nucleul 6.

```sh
nice -n 17 taskset -c 6 node comparatie.mjs
nice -n 17 taskset -c 6 node comparatie.mjs --json
nice -n 17 taskset -c 6 node comparatie.mjs --sensibilitate
nice -n 17 taskset -c 6 node --test --test-concurrency=1 *.test.mjs
```

Prima comandă raportează erorile pe grupe. A doua afișează focala, poziția și rotațiile rezolvate, măsurarea, proiecția, diferența cu semn și norma pe fiecare punct. A treia repetă calculul cu focala schimbată cu ±20%. `node repere.mjs` scrie la ieșirea standard vârfurile locale. În primul commit al probei, înainte de schimbarea scenei, `node repere.mjs | cmp - referinta-76b3792.json` verifică identitatea cu baza. Datele se rotunjesc la cinci zecimale de metru pentru stabilitate între rulări. Precizia fizică este mult mai mică.

## Cadre oficiale

Am consultat vizual materialele publice NIBIRU în memorie. Pentru reverificare sunt date dimensiunile native și primii 16 digiți hexazecimali SHA-256 ai răspunsului HTTP pentru imagine sau MP4. Fișierele pot fi înlocuite de editor. Fotografiile provin din selecția 2026 de pe [pagina organizatorului](https://nibiru.net/) și din galeriile retrospective [Nebula X](https://nibiru.net/event/nebulax-2027), [Retrograde](https://nibiru.net/event/retrograde-2027) și [Rock Days](https://nibiru.net/event/rock-days-2027). Paginile promovează și 2027. Din ele folosim numai fotografii din `recap-2026`. Clipurile au fost vizionate din [pagina principală](https://nibiru.net/) și din [prezentare](https://nibiru.net/despre). Ele completează fotografiile. Zilele exacte de înregistrare și identitatea echipamentelor între seri rămân necunoscute.

| Cadru, URL și SHA-256 scurt | Pixeli | Y presupus, m | Rol |
| --- | --- | ---: | --- |
| [Nebula X](https://cdn.nibiru.net/assets/events/recap-2026/nebulax/nebulax-02.webp) `62852d4604a8036b` | 1600 × 1066 | 1,8 | Alegerea proporțiilor Arenei. Benzile și discul sunt aproape albe, conturul exterior e bronz deschis. |
| [Retrograde](https://cdn.nibiru.net/assets/events/recap-2026/retrograde/retrograde-04.webp) `6e684f5034c42aa8` | 1600 × 1198 | 22 | Alegerea adâncimilor. Fațada e văzută oblic de sus, se disting coturile și retragerea discului. |
| [Rock Days](https://cdn.nibiru.net/assets/events/recap-2026/rockdays/rockdays-04.webp) `18bc211f65f70a53` | 1600 × 1198 | 14 | Verificare din alt unghi, inclusiv capătul din stânga jos. |
| [Front](https://cdn.nibiru.net/media/nibiru/events/nibiru-arena-real-2026.webp) `ee5cccb82f4557d3` | 2100 × 900 | 1,8 | Verificare frontală. Fumul ascunde o parte din disc și întoarceri. |
| [Arena](https://cdn.nibiru.net/media/nibiru/events/homepage/NIBIRU_ARENAf_compressed.mp4) `51a907eb00756393` | 1080 × 1080 | 3,5 | Verificare dificilă la 00:06,000, cadrul 144 la 24 cadre/s. Capetele din dreapta ies din cadru. |
| [Promenada](https://nibiru.net/promenada/recap-2026/promenada_07_drone_night_lasers.webp) `3460a25f478256a3` | 1400 × 1048 | 12 | Alegerea proporțiilor Scenei Centrale. Turnuri, ecrane de jos, semicerc lateral și fronton. |
| [Centrală](https://cdn.nibiru.net/assets/about/divertisment.mp4) `9c1520643c27d1a2` | 1080 × 1080 | 1,7 | Verificare de jos la 00:09,000, cadrul 225 la 25 cadre/s. Se disting și emblema circulară și luminile de sub grindă. |

Antetul HTTP `Last-Modified` observat pentru clipul Arenei indică 21 iulie 2026, iar cel al clipului de divertisment indică 21 septembrie 2026. Aceste date privesc fișierele servite. Numărăm de la cadrul zero, cu începutul ambelor piste video la 0 s. Marcajul se referă la începutul montajului. În selecția FFmpeg am folosit `select=eq(n\,144)`, respectiv `select=eq(n\,225)`, fără redimensionare pentru măsurători. Pentru comparația de aspect am consultat și [Nebula X, detaliu](https://cdn.nibiru.net/assets/events/recap-2026/nebulax/nebulax-04.webp), [K-Pop Days](https://cdn.nibiru.net/assets/events/recap-2026/kpop/kpop-05.webp) și [Galaxia](https://cdn.nibiru.net/assets/events/recap-2026/galaxia/galaxia-03.webp). Se văd o ramă groasă în trepte, o bordură metalică, corpuri individuale în jurul ecranului și turnuri laterale ajurate.

## Cum am citit și proiectat

- [Citirile](cadre.mjs) sunt proprii, la pixel întreg. Originea este colțul de sus din stânga, u crește spre dreapta, v în jos. Am mărit decupaje peste o grilă, am urmărit muchia zonei luminoase și am verificat tranzițiile de culoare pe rânduri sau coloane. Am evitat umbrele siluetelor și reflexiile. Unde lumina se pierde în fum, o muchie prelungită până la intersecție poate deplasa colțul cu mai mulți pixeli. Pe conturul arcului am exclus reflexele greu de separat de lămpi.
- În codurile de patru caractere, `L/R` indică partea din imagine. La Arenă `0/1/2` numără benzile de jos în sus, `O/K/I` sunt capătul exterior, cotul și capătul dinspre disc. La Centrală `P/S/M` sunt turnul portalului, turnul secundar și monitorul lat, `O/I` indică exteriorul și interiorul. Ultima literă `T/B` arată sus sau jos. `LA/RA` sunt capetele frontonului. `D` și `C` desemnează discul LED și coroana, urmate de direcția limitei `L/R/T/B`. Forma compactă a fiecărui inel din referință este `[rază X, rază Y, centru Y, Z]`, cu centrul X nul.
- Camera folosește axele locale ale fiecărei scene. +Z privește publicul, X crește spre dreapta spectatorului, Y urcă de la pavaj. În [calcul](comparatie.mjs), `pose` și estimarea inițială `start` sunt `[X, Z, unghi Y, unghi X, unghi Z]`, metri și grade. Scădem poziția camerei, apoi aplicăm rotațiile spre axele camerei în ordinea Y, X, Z. Proiecția este `(lățime/2 − f·x/z, înălțime/2 + f·y/z)`, pentru z negativ. Presupunem pixeli pătrați, centrul optic la mijloc, distorsiune nulă și `f = 0,8 × lățime` în pixeli. Înălțimile din tabel sunt ipoteze alese după tipul vederii. Aceste constrângeri reduc ambiguitatea dintre înclinare și înălțimea scenei. Decupajele și obiectivele reale sunt necunoscute.
- Rezolvăm cinci parametri prin cele mai mici pătrate cu amortizare adaptivă, derivate numerice, maximum 100 de pași. Lista `anchors` cuprinde opt colțuri exterioare ale benzilor din mijloc și de sus, respectiv șase colțuri ale celor doi piloni centrali. În MP4-ul Arenei folosim patru colțuri exterioare din stânga și opt coturi. Recalculăm independent camerele ambelor versiuni cu aceleași ipoteze, porniri și puncte. Discul, coroana și conturul arcului nu intră în rezolvarea camerelor.
- RMSE este rădăcina mediei pătratelor erorilor pe grup. Pentru colțuri folosim distanța euclidiană în imagine. Pentru fiecare tangentă la disc sau coroană folosim diferența pe o singură axă între limita observată și extremul celor 108 vârfuri proiectate. Pentru fiecare citire a arcului folosim distanța minimă până la linia frântă proiectată. Comparația privește forma geometrică, fără eliminarea muchiilor acoperite de obiecte din față. Grupurile se raportează separat.
- Folosim punctele din afara calibrării camerei și pentru alegerea geometriei în Nebula X, Retrograde și Promenada. Celelalte imagini sunt probe de dezvoltare, văzute în timpul lucrului. Rezultatele nu reprezintă o evaluare oarbă. Lipsesc un reper metric măsurat pe teren, parametrii reali ai obiectivelor și o vedere frontală datată care să confirme că Essence și Centrala sunt fizic identice.

## Rezultate față de 76b3792

**56 de repere pentru camere și 118 observații în afara rezolvării lor.** În tabel, fiecare celulă arată RMSE inițial → revizuit, în pixeli nativi, cu f = 0,8 × lățimea. Coloana camerei descrie calitatea înregistrării. Coloanele următoare sunt calcule pe alte puncte. Numărul din paranteză este numărul de observații din acea celulă. Valorile sunt rotunjite la două zecimale pentru a putea verifica rularea.

| Cadru | Cameră | Alte colțuri | Disc LED | Coroană | Arc central |
| --- | ---: | ---: | ---: | ---: | ---: |
| Nebula X | 36,26 → 1,41 (8) | 71,38 → 5,50 (16) | 121,19 → 4,15 (3) | 96,14 → 8,54 (3) | — |
| Retrograde | 23,57 → 1,39 (8) | 54,07 → 3,41 (14) | 63,32 → 4,87 (4) | 46,69 → 4,45 (3) | — |
| Rock Days | 31,67 → 2,17 (8) | 83,37 → 34,63 (2) | 89,81 → 6,60 (4) | 78,46 → 4,72 (3) | — |
| Front | 44,15 → 2,09 (8) | 85,36 → 15,42 (6) | 144,66 → 9,06 (3) | 110,81 → 13,95 (3) | — |
| Arena 00:06 | 15,31 → 7,83 (12) | **35,07 → 44,91 (8)** | 83,35 → 41,52 (3) | — | — |
| Promenada | 3,44 → 2,75 (6) | 26,94 → 3,69 (18) | — | — | 5,32 → 0,77 (18) |
| Centrală 00:09 | 13,68 → 11,54 (6) | 30,83 → 23,65 (2) | — | — | 36,22 → 14,29 (5) |

Pentru a compara dimensiuni diferite de imagine, împărțim fiecare distanță de colț din afara calibrării la lățimea cadrului, apoi calculăm RMSE. Cu toate cadrele incluse, eroarea scade de la 3,95% la 1,83% pe cele 46 de colțuri ale Arenei și de la 2,04% la 0,74% pe cele 20 ale Centralei. Cadrele cu mai multe citiri au o pondere mai mare. Proporțiile includ și vederile folosite la modelare.

La **Rock Days**, discul măsurat între u = 705 și 960 are 255 px pe orizontală. Modelul revizuit îl proiectează între 709,5 și 955,9. Colțul exterior de jos al aripii stângi rămâne însă cu 35,3 px la dreapta și 7,4 px mai jos. Lățimea totală a podiumului e impusă de decor. În **Front**, discul are 339 px față de 346,6 px proiectați. Limita de sus a coroanei are o eroare de 23,1 px. În **Centrală 00:09**, maximul dintre colțuri este 27,75 px în stânga jos a monitorului lat. Numai două colțuri ale monitorului sunt clare în acel cadru.

**Regresie în clipul Arenei.** În 00:06, cel mai mare ecart apare la `R2IT`, capătul dinspre disc al benzii superioare din dreapta. Am citit (768, 163), iar proiecția dă (827,3, 142,6), la 62,73 px. Poziția cotului, geometria întoarcerilor, decupajul și distorsiunea obiectivului sunt surse plauzibile de abatere. Nu putem separa cauzele dintr-un singur cadru. Nu am mutat punctele sau eliminat filmarea.

| Verificare a sensibilității, RMSE inițial → revizuit | f = 0,64 × lățime | f = 0,80 × lățime | f = 0,96 × lățime |
| --- | ---: | ---: | ---: |
| Rock Days, disc | 94,44 → 12,49 | 89,81 → 6,60 | 87,08 → 10,63 |
| Arena 00:06, colțuri | 32,98 → 26,70 | 35,07 → 44,91 | 36,85 → 61,37 |
| Centrală 00:09, colțuri | 51,15 → 57,05 | 30,83 → 23,65 | 31,52 → 5,90 |
| Centrală 00:09, arc | 29,68 → 24,40 | 36,22 → 14,29 | 40,27 → 6,93 |

După recalcularea camerelor, conturul discului și arcul se apropie de repere la toate cele trei focale. Pentru colțurile din filmări, sensul diferenței depinde de focala presupusă. Aceste intervale ilustrează sensibilitatea la o ipoteză. Citirile manuale, supraexpunerea, distorsiunea, înălțimea camerei și adâncimile decorului introduc incertitudini suplimentare. Nu deducem o toleranță în metri din erorile în pixeli.

## Cum am ales cotele și materialele

**Arena.** În Nebula X am citit u = 655 și 933 pe disc, 581 și 1006 pe înveliș. Raportul aparent este 278 / 425 = 0,654. În Front este 339 / 527 = 0,643. Modelul inițial avea un raport local al diametrelor de 28,90 / 32,70 = 0,884. Cele două plane au adâncimi diferite. Am păstrat ca scară de lucru deschiderea de 82,2 m între capetele rândului mijlociu, pivotul și podiumul de 96 × 29 m. Am estimat prin proiecții succesive și ajustări numerice simetrice în Nebula X și Retrograde înălțimile, pozițiile coturilor, retragerile și profilul coroanei. Am rotunjit cotele și am așezat ansamblul în spatele muchiei podiumului, cu prima bandă la Z local = −0,50 m. Această translație comună nu se poate determina numai din fotografiile fațadei.

| Cotă locală în metri | 76b3792 | Revizie |
| --- | --- | --- |
| Diametru LED, centru Y, Z | 28,90 / 19 / −2,96 | 18,60 / 14,80 / −16,20 |
| Înveliș exterior, lățime × înălțime | 32,70 × 32,70 | 27,40 × 24,50, buză la Z = −15 |
| Înălțimi ale benzilor, de jos în sus | 4,26 / 4,26 / 4,26 | 3 / 2,70 / 2,65 |
| Lungimi de la ax la capăt | 47,80 / 41,10 / 34,40 | 47,80 / 41,10 / 31,70 |
| Distanțe de la ax la cot | 20,40 pe toate benzile | 15,60 / 15,50 / 15,40 |
| Adâncimea fiecărei întoarceri | 5,70 | 11,55 |
| Axa boxelor față de centru | 27,40 | 20,85 |

Panoul este circular. Învelișul ușor ovalizat și trecerea de la bronz la fildeș redau lățimea suplimentară de pe laturi. Profilele, cele 36 de lămpi din inel și suporturile sunt simplificări. Din surse nu putem distinge exact între o formă ovală, montanți mai lați și efectul perspectivei.

**Scena Centrală.** Am păstrat axele turnurilor portalului la ±11 m. Din fotografia Promenada am ajustat panourile și am urmărit muchia luminoasă pe 18 coloane. Un profil de semielipsă cu semiaxa de circa 8,5 m și urcare de 3,85 m aproximează capetele mai abrupte ale arcului. Frontonul începe la Y = 13,80 m și Z = −4,45 m, cu vârful la Y = 17,65 m. Cel anterior avea deschiderea de 20,40 m, vârful la 18,29 m și Z = −2 m. Cota de sus a ecranelor verticale principale scade de la 21 la 20,20 m. Turnurile exterioare se mută de la ±19 la ±20,80 m și se retrag de la −3,20 la −6,40 m. Ecranele late au 8,35 × 3,70 m la Z = −4 m. În stânga am citit baza arcului lateral între aproximativ (459, 368) și (529, 368), cu vârful lângă (493, 324). La adâncimea presupusă de −8 m, modelul îl reprezintă cu 5,84 × 3,52 m. Perechea simetrică din dreapta rămâne o ipoteză. Boxele acoperă parțial aceste ecrane din unele unghiuri.

**Culoare.** În dreptunghiurile de mai jos am calculat mediana pe fiecare canal RGB din pixelii decodați, cu limita din dreapta și cea de jos excluse. Măsurăm culoarea fotografiei expuse și comprimate. Nu avem o calibrare fotometrică a panourilor.

| Cadru, (stânga, sus) – (dreapta, jos) | Mediană R, G, B | Interpretare |
| --- | --- | --- |
| Rock Days (1250, 350) – (1450, 380) | 8, 49, 140 | Fond albastru cu accente reci |
| Retrograde (1070, 365) – (1290, 391) | 253, 204, 125 | Bandă chihlimbar |
| Nebula X (257, 354) – (375, 385) | 253, 253, 253 | Alb aproape saturat |
| Promenada (620, 257) – (750, 276) | 249, 183, 75,5 | Fronton luminos auriu |
| Promenada (564, 218) – (581, 302) | 249, 139, 80 | Pilon portocaliu |

Am creat o secvență proprie de treceri între stările de culoare de la concerte diferite. La Centrală, portalul și arcele au o grafică incandescentă, monitoarele late au trasee orizontale, iar apusul rămâne în fundal. Nu reconstruim cronologia unui spectacol sau conținutul ecranelor filmate.

## Proveniență și contribuție

Drepturile asupra materialelor consultate rămân la titulari. Nu presupunem permisiune de redistribuire. Păstrăm numai URL-uri, amprente scurte de fișiere și măsurători numerice ale decorului. Niciun cadru, material al organizatorului, identificator sau poziție de persoană reală nu intră în sector.

OpenAI Codex a consultat și măsurat cadrele, a propus ipotezele, a ajustat geometria și materialele, a scris calculele, datele de probă și documentația. Vizionarea și calculele exploratorii în memorie au folosit [Python 3.12.3](https://www.python.org/downloads/release/python-3123/) (PSF), [Requests 2.31.0](https://pypi.org/project/requests/2.31.0/) (Apache-2.0), [Pillow 10.2.0](https://pypi.org/project/pillow/10.2.0/) (HPND), [NumPy 1.26.4](https://pypi.org/project/numpy/1.26.4/) (BSD-3-Clause) și [FFmpeg și ffprobe 6.1.1](https://ffmpeg.org/) (pachetul Ubuntu 6.1.1-3ubuntu5, GPL-2.0 sau ulterior). Proba livrată folosește [Node.js 26.14.0](https://nodejs.org/) și [Three.js 0.180.0](https://www.npmjs.com/package/three/v/0.180.0) (MIT). Fără servicii, active externe sau dependențe noi în produs.
