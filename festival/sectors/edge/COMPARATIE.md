# Berăria, arborii și fațadele din fotografiile NIBIRU

**Exercițiu · Reconstrucție 3D** · 12 decembrie 2026

În [fotografia de verificare 09](https://cdn.nibiru.net/assets/locations/beer-garden/beer-garden-09.webp), eroarea celor opt colțuri a scăzut de la **116,94 la 20,95 px**. Ecranul rămâne prea lat în proiecția aleasă. Comparația privește forma aparentă. Nu avem o scară măsurată pe teren, distanțe focale sau poziții reale ale camerelor.

## Cadre și măsurători

[Galeria oficială a Berăriei](https://nibiru.net/location/the-beer-garden) include fotografiile 01–14. Am inspectat vizual seria și montajul. Imaginile de mai jos aveau antetul HTTP `Last-Modified` din 28 septembrie 2026 pentru Berărie și 9 decembrie 2026 pentru cele două vederi ale parcului. Aceste date indică versiunea fișierelor pe site. Momentul exact al fiecărei filmări rămâne necunoscut.

| Referință | Ce am putut citi | Cum am folosit observația |
| --- | --- | --- |
| [07, 1600 × 1066](https://cdn.nibiru.net/assets/locations/beer-garden/beer-garden-07.webp) | Acoperiș în două ape, ecran retras, două benzi verticale pe fiecare parte, grupuri suspendate de boxe, placare închisă cu nervuri, coroane rotunjite, dale și bănci | Calibrare frontală. [Fotografia numită explicit „2026”](https://cdn.nibiru.net/media/nibiru/events/beer-garden-real-2026.webp) prezintă un decupaj din aceeași vedere. Am numărat-o o singură dată. |
| [09, 1600 × 1067](https://cdn.nibiru.net/assets/locations/beer-garden/beer-garden-09.webp) | Cadru strâns, aproape frontal. Se văd panoul central, benzile și marginea de sus a firmei | Verificare pe altă fotografie. Numai capetele streșinii stabilesc scara și centrul. Colțurile ecranului și ale benzilor din 09 nu au intrat în alegerea cotelor. |
| [01, 1600 × 1066](https://cdn.nibiru.net/assets/locations/beer-garden/beer-garden-01.webp) și [vederea oblică, 2560 × 1706](https://cdn.nibiru.net/assets/locations/beer-garden/hero.webp) | Două volume laterale înalte, fronturi întunecate cu lumină caldă dedesubt, mese fără acoperire în aceste fotografii, ghirlande în diagonală și transversal | Am înlocuit cazanele și umbrelele inventate. Am rotit mesele și am păstrat 40 de ansambluri. Numărul, pasul și adâncimea teraselor rămân alegeri de decor. |
| [Montajul Berăriei](https://cdn.nibiru.net/assets/locations/beer-garden/clip.mp4), 960 × 720, aproximativ 00:06–00:08 și 00:16–00:18 | Ecran luminos, boxe și fire cu becuri. La 00:16,85 se disting două curbe care se suprapun parțial | Săgeata ghirlandei de jos, estimată la mijlocul deschiderii. |
| [Vederea peluzei, 1600 × 1199](https://nibiru.net/about-us/media-leisure.webp) din [prezentarea parcului](https://nibiru.net/despre) | Arbori mici cu trunchi subțire și coroană scurtă, pe fundalul îndepărtat | Proporții pentru arborii de contur. Fotografie fără dată de captură, arbori mici în imagine. Identificarea speciei și distribuția pe întregul contur sunt incerte. |
| [Promenada de zi, selecția 2026, 2000 × 1333](https://nibiru.net/promenada/bestof-2026/promenade-day.webp) | Pânze colorate în tonuri de albastru și roz, arbori cu frunziș verde | Referință cromatică pentru pânzele exterioare. Transferul paletei pe întregul perimetru este o ipoteză. |

## Cum se reproduce comparația

Din rădăcina proiectului, cu Three.js 0.180.0 instalat conform [contractului](../../CONTRACT.md), se rulează `node --test --test-concurrency=1 festival/sectors/edge/*.test.js`. [Proba](comparison.test.js) conține datele numerice originale și citește vârfurile geometriei generate fără rețea sau fișiere media. Pentru verificarea referinței se pot consulta `git show 76b3792:festival/sectors/edge/brewery.js`, `garden.js` și `perimeter.js` la aceeași revizie. Valorile de referință corespund fețelor frontale din acele fișiere.

Originea imaginii este în stânga sus. Valorile sunt pixeli în fișierul original. În fiecare rând citim stânga sus, dreapta sus, stânga jos, dreapta jos. La laterale urmărim cele două muchii extreme ale graficii verticale. În `76b3792` erau două bannere late. În modelul revizuit sunt cele două benzi LED exterioare din patru.

| Cadru | Streașină, capete de sus | Ecran | Laterale |
| --- | --- | --- | --- |
| 07 | (662,555) (938,555) | (715,611) (884,611) (714,725) (886,725) | (555,586) (1043,586) (550,726) (1048,726) |
| 09 | (347,54) (1165,54) | (499,207) (1013,207) (499,550) (1013,551) | (38,142) (1466,148) (38,549) (1465,554) |

În 07 benzile se depărtează cu circa 5 px pe fiecare parte de sus în jos pe 140 px. Am aproximat convergența verticală cu o înclinare a camerei de 0,14 rad și distanța orizontală D = 4,1 × lățimea streșinii B. Am presupus simetrie și o cameră orientată spre mijlocul streșinii. Pentru 09, verticalele mult mai apropiate de paralele justifică o aproximare ortografică. Nu am ajustat perspectiva după eroarea obținută în 09.

În ambele versiuni, centrul de proiecție pe imagine este mijlocul celor două repere de la streașină. Fie h diferența de înălțime față de streașină, b retragerea spre fundal, c și s cosinusul și sinusul înclinării. Scara în pixeli pe metru este `k = (lățimea în pixeli / B) / (1 + c × (b × c + h × s) / D)`. Deplasarea în imagine este `(k × x, k × (b × s − h × c))` în axele locale ale curții. În 09 folosim D infinit și înclinare nulă. RMSE este rădăcina mediei pătratelor distanțelor euclidiene, câte o distanță pentru fiecare colț. Ancorele nu intră în eroare.

| Cadru | Ecran vechi → nou, px | Laterale vechi → noi, px | Toate 8, px | Toate 8 raportate la B în imagine |
| --- | ---: | ---: | ---: | ---: |
| 07, calibrare | 26,65 → 0,46 | 54,83 → 1,42 | 43,11 → 1,05 | 15,62% → 0,38% |
| 09, verificare | 78,90 → 27,10 | 145,35 → 11,97 | 116,94 → 20,95 | 14,30% → 2,56% |

În 07 citirea manuală are o incertitudine estimată de 2–4 px, mai mare la colțurile parțial ascunse. Eroarea de calibrare de 1,05 px nu dovedește precizie sub acest prag. La D/B de 3,1 și 5,1, RMSE al modelului revizuit devine 3,40 și 2,19 px. În 09 proiecția estimează 557 px pentru lățimea ecranului, față de 514 px observați. Retragerea ecranului, perspectiva reziduală și alegerea capetelor streșinii afectează comparația.

Am ales în model B = 9,60 m, streașina la 7,20 m și coama la 8,36 m. Ecranul de 6,54 × 4,35 m se află la 4,55 m în spatele frontului. Benzile au lățimea de 0,58 m și înălțimile de 6 și 4,8 m. Aceste cote sunt o soluție posibilă în curtea de 45 × 68 m. Cei 17,4 m din versiunea inițială descriau lățimea porticului plat.

## Alte verificări și limite

- În 07 am citit coama la (800,522) și colțurile superioare exterioare ale fațadelor la (250,592), (1336,590). Reziduurile de calibrare sunt 0,11 px pentru coamă și 7,09 px RMSE pentru cele două colțuri. Aripile placate, la 6,6 m în model, lipsesc din versiunea veche. Nu le-am atribuit o eroare fictivă.
- Nervurile verticale din două porțiuni de placare din 07 au o perioadă aparentă de circa 2 px. În ferestrele (268,609,46,15) și (1265,608,41,20), maximul mediei pe rânduri a modulului transformatei Fourier orizontale a intensității medii RGB, de la frecvența 2 în sus, este la 23 și 19 cicluri. E aproape de limita rezoluției. Pasul procedural de circa 9 cm, cu filtrare la distanță, este estimat.
- În 07 vârfurile arborilor la (425,652) și (1173,641) dau 6,03 px RMSE după reconstruirea lor. Am introdus 12 arbori în vase pe terasă cu coroane de aproximativ 2,3 m lățime și înălțimi totale de 3,4–4,3 m. Numărul este convențional.
- În vederea peluzei am citit la abscisele aproximative 1366, 1431, 1497 și 1567 lățimile și înălțimile totale de 23/57, 26/61, 27/59 și 23/59 px. Contururile sunt difuze, cu circa 3 px incertitudine la fiecare margine. Pentru cele 79 de instanțe „Plopi” generate cu sămânța 2026, mediana lățimii X împărțite la înălțimea Y, incluzând rotațiile și scările, trece de la 0,173 la 0,416. Eroarea medie absolută față de cele patru rapoarte trece de la 0,246 la 0,023. Este o calibrare a proporțiilor colective. Nu identificăm arbori individuali din model în fotografie.
- La 00:16,85 în MP4, capetele firului de jos sunt aproximativ (87,173) și (573,179), mijlocul (330,182). Săgeata raportată la deschidere este circa 6/486 = 1,23%. Modelul trece de la 2,95% la 1,30% pentru ghirlanda transversală. Înclinarea și suprapunerea firelor pot schimba citirea cu câțiva pixeli. Dispunerea celorlalte fire este artistică.

## Materiale

Ferestrele sunt date sub forma (x, y, lățime, înălțime). Am calculat medianele fiecărui canal sRGB pe imaginea decodată la rezoluție întreagă. Pentru paletă împărțim fiecare componentă la suma celor trei și calculăm media diferențelor absolute în puncte procentuale. Comparăm culorile de bază ale vârfurilor, înainte de iluminare și texturi. Acest indicator nu măsoară luminozitatea, luciul sau fidelitatea unei randări.

| Material | Cadru și fereastră | Mediană RGB | Culoare veche → nouă | Eroare veche → nouă |
| --- | --- | --- | --- | ---: |
| Pavaj | 07 (784,895,34,18) | 82 / 94 / 105 | #c49572 → #82858b | 9,01 → 2,11 |
| Pantă stângă | 07 (782,535,38,12) | 100 / 100 / 114,5 | #1e363d → #8c929e | 7,41 → 0,72 |
| Pânză, accent roz | Promenada (687,710,28,12) | 141 / 47 / 105,5 | #59818c → #b12e69 | 15,45 → 3,95 |
| Pânză, accent albastru | Promenada (863,708,30,18) | 31 / 37 / 93 | #293d54 → #1d2459 | 8,40 → 0,28 |

În 07 placarea întunecată are medianele 40 / 38 / 28 în (265,604,52,40) și 80 / 60 / 42 în (1260,602,56,35). Frunzișul în (414,661,36,22) și (1146,657,39,26) are 43 / 50 / 9 și 12 / 28 / 5. Diferențele dintre cele două laturi justifică prudența. Am folosit un brun închis cu nervuri, verde măsliniu și umbre pe partea de jos a coroanelor. Reflexiile, expunerea și momentul zilei rămân necunoscute.

## Origine

OpenAI Codex a consultat materialele oficiale în memorie, a ales reperele, a calculat comparațiile, a creat geometria, paleta, textura procedurală, grafica abstractă și probele. Drepturile fotografiilor și montajului rămân la titulari. Nicio licență de redistribuire nu este presupusă. Nu păstrăm în proiect cadre, filmări, sigle, hărți, trasee sau poziții de persoane.

Instrumentele locale de consultare au fost [curl 8.5.0](https://curl.se/docs/copyright.html) (licența curl), [Python 3.12.3](https://www.python.org/psf/license/) (PSF), [Pillow 10.2.0](https://github.com/python-pillow/Pillow/blob/10.2.0/LICENSE) (HPND), [NumPy 1.26.4](https://github.com/numpy/numpy/blob/v1.26.4/LICENSE.txt) (BSD-3-Clause) și [FFmpeg 6.1.1](https://ffmpeg.org/legal.html) (pachetul local GPL-2.0-or-later). Acestea nu intră în decor. [Fișa sectorului](NOTES.md) documentează dependența Three.js și probele offline.
