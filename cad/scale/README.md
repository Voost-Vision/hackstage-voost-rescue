# Două secțiuni de control pentru Costinești 2026

**La Y = 0 rezultă circa 506 m între marginile exterioare. La X = −200 rezultă circa 376–377 m.** O planșă de urbanism a Primăriei Costinești și conturul Nibiru din OpenStreetMap susțin aceste două distanțe. Păstrăm grila din `bd62bf2:cad/geo`, în metri, cu `(X, Y) = (X, −Z)` din studio. Valorile permit verificarea decorului la scară de ansamblu. Gardurile, intrările și construcțiile montate efectiv în iulie rămân de măsurat.

| Secțiune | Primărie, 11 februarie | OpenStreetMap, 21 august | Platou în `93264de` |
|---|---:|---:|---:|
| Y = 0, de la vest la est | X −292,6 … +213,6 | X −292,8 … +213,4 | X −260 … +260 |
| Distanță pe X | 506,1 m | 506,2 m | 520 m |
| X = −200, de la sud la nord | Y −178,4 … +197,8 | Y −176,1 … +201,0 | Y −200 … +200 |
| Distanță pe Y | 376,2 m | 377,0 m | 400 m |

Am rotunjit separat capetele și lungimile. Mijlocul primei secțiuni cade în jurul lui X = −39,7 m. Axa căii ferate din OSM intersectează aceeași secțiune la X ≈ −322,5 m, față de −285 m în `93264de:cad/coast/__init__.py`. Marginea estică are retrageri. X = 260 fixează coarda dintre punctele 32 și 9, iar la Y = 0 parcela 114172 ajunge doar până la X ≈ 213,4. O redimensionare uniformă în jurul originii ar păstra eroarea de centrare și ar altera dimensiunile locale deja calibrate.

## Ce perioadă descriu datele

- [Anunțul Primăriei](https://primariacostinesti.ro/2026/02/17209/) și [planșa 2061](https://primariacostinesti.ro/wp-content/uploads/2026/02/2061.pdf), p. 1, consemnează intenția din 11 februarie 2026 de elaborare a unui PUZ inițiat de NIBIRU Real Estate, elaborator Agorapolis, aviz de oportunitate 1865 din 10 februarie. Zona cuprinde 114173, 106994, 114172, 114174, DE 314/24 și un teren în curs de transfer. Secțiunile unesc limitele exterioare ale zonei studiate și includ spațiile intermediare. Planșa precedă amenajarea de vară.
- [Beach, Please!](https://beach-please.ro/previous-editions) a avut loc între 8 și 12 iulie 2026. [Organizatorul NIBIRU](https://nibiru.net/article/everything-you-need-to-know-about-nibiru) anunța deschiderea parcului pe 16 iulie. [Istoricul organizatorului](https://nibiru.net/despre) leagă ambele de sezonul 2026. Punctele OSM ale incintei folosite aici au fost editate pe 28 iulie sau 2 august. Data editării nu stabilește data fotografiei aeriene.
- [Nibiru, versiunea 6](https://api.openstreetmap.org/api/0.6/way/1366545872/6) este o zonă de evenimente cartată de comunitate. [Linia 800, versiunea 28](https://api.openstreetmap.org/api/0.6/way/398720943/28) dă controlul feroviar. Ambele versiuni sunt din 21 august 2026. Verificarea fiecărui nod folosește ruta publică OSM `/api/0.6/node/{node}/{version}` cu valorile din [osm.csv](osm.csv). Ultimele două rânduri sunt feroviare.

## O deplasare de 38 m la trecerea în WGS84

[Memoriul Arhi-Tem, martie 2026](https://www.ziuaconstanta.ro/images/stories/2026/03/31/nibiru-real-estate-srl-lidl-memoriu.pdf), pp. 14–15, furnizează X nord și Y est în Stereo 70. Folosim perechi (est, nord). Mijlocul segmentului 32 → 9 are E = 792745,4765 m și N = 280318,3125 m în Stereo 70, respectiv (260, 0) în grila CAD. Axa +Y locală urmează segmentul. Rotația și translația locale rămân neschimbate.

Parametrii [preluați pentru studio](https://epsg.io/3844.proj4) în `bd62bf2:cad/geo/check_studio.mjs` au dat coordonatele folosite în `80249df:festival/geo.js`. Acestea diferă cu aproximativ 38,1 m la ambele capete față de conversia prin [operația EPSG 15995](https://epsg.org/transformation_15995/Pulkovo-1942-58-to-WGS-84-19.html). Operația specifică rotații ale reperului (`coordinate_frame`, metoda 9607). [PROJ explică schimbarea semnelor](https://proj.org/en/stable/operations/transformations/helmert.html) la trecerea în convenția `position_vector`. La conversia din EPSG 3844 în EPSG 4326, [verificarea](check.py) selectează explicit 15995 și îi compară rezultatul cu `+towgs84=2.329,-147.042,-92.08,-0.309,0.325,0.497,5.69`. La cele zece colțuri, cele două variante coincid la mai puțin de 10⁻⁹ grade.

| Punct | Longitudine E | Latitudine N |
|---|---:|---:|
| 9 | 28,6475441147° | 43,9650999059° |
| 32 | 28,6455545186° | 43,9616816048° |
| Originea CAD (0, 0) | 28,6435644809° | 43,9642970695° |

Punctele 9, 10, 14, 15, 16, 29, 30, 32, 51 și 53 corespund probabil colțurilor și retragerilor din OSM după poziția lor relativă. Identificatorii sunt în `CORNERS`. Fără ajustarea vreunui parametru pe aceste observații, distanțele geodezice până la nodurile OSM au mediana 37,942 m și intervalul 36,385–42,451 m cu vechile semne. Cu 15995 rezultă 1,160 m și 0,317–4,918 m. Abaterea maximă rămâne la punctul 30. EPSG indică 3 m pentru operație. Acordul între surse și zecimalele de reproducere nu certifică precizia pe teren.

## Cum am verificat scara independent

1. În JPEG-ul de 2480 × 3504 px din PDF 2061, originea pixelilor este sus în stânga. Pe partea vestică a căii ferate, legenda indică marcaje de 100 și 20 m. Pe rândurile 960–1269 ajustăm câte o dreaptă pentru fiecare linie întreruptă. La rândul 1200 proiectăm distanța pe normala la direcția lor medie. Aproximativ 174,4 px împărțiți la **80 m** dau 2,180 px/m. Folosirea aceleiași părți evită o ipoteză despre lățimea căii ferate.
2. Citirile P9 (1818, 1272) și P32 (1502, 2115) fixează doar direcția și originea secțiunilor. Distanța obținută separat pe planșă este 413,006 m față de 412,248 m în Stereo 70. La marcajele roșii exterioare citim patru porțiuni locale. Folosim centrul pixelilor selectați pe fiecare rând sau coloană, ajustare liniară și eliminarea reziduurilor de cel puțin 2 px. Ferestrele și pragurile sunt în `measure_scan`. Nu se generează conturul zonei.
3. În OSM folosim segmentele dintre perechile de noduri consecutive enumerate în `sections`. Transformăm independent longitudinea și latitudinea în Stereo 70 prin inversa 15995, apoi intersectăm segmentele cu aceleași două secțiuni CAD. Testul refuză extrapolarea. Datele OSM și planșa folosesc aceeași convenție de orientare și origine. Scările provin din surse diferite.

Scanarea poate avea deformații și grosimea marcajelor afectează citirea. O diferență de 1 px în intervalul de 174,4 px ar schimba o lățime de 506 m cu circa 2,9 m. Aceasta este o probă de sensibilitate. Nu avem o toleranță de teren, o ridicare a festivalului sau o verificare a suprafeței accesibile. Folosire exclusiv pentru decor, fără navigație, execuție sau intervenții.

## Reproducere și drepturi

Din rădăcina proiectului, cu CPython 3.12.3, biblioteca standard recalculează secțiunile din coloanele Stereo 70 și rulează șase probe. A șaptea se activează cu pyproj.

```sh
python3.12 -B cad/scale/check.py
python3.12 -B -m unittest -v cad.scale.test_scale
```

Pentru reverificarea celor 19 perechi în Stereo 70, a convențiilor de rotație și a scanării, într-un mediu cu pyproj 3.7.2 și Pillow 13.0.0, rulează

```sh
curl -fsSL https://primariacostinesti.ro/wp-content/uploads/2026/02/2061.pdf |
  python3.12 -B cad/scale/check.py --proj --plan
python3.12 -B -m unittest -v cad.scale.test_scale
```

- Documente consultate la 12 decembrie 2026. PDF 2061 are SHA-256 `59ee6d845710b12b68b7fd09490b181742f075659861d2bb1a64aacbd80d4986`. Memoriul are SHA-256 `10622051c7c8e638b82a789ab9ddff92d3f9d8becfd44b66c27245a1ab40d919`. Folosim informații factuale. Drepturile documentelor și ale materialelor organizatorilor rămân la titulari. Nu includem pagini sau imagini.
- [osm.csv](osm.csv) conține date © [contributorii OpenStreetMap](https://www.openstreetmap.org/copyright), oferite sub [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), inclusiv coloanele E și N calculate aici și rotunjite la milimetru pentru reproducere. Sursa și versiunea fiecărui nod sunt în tabel.
- [CPython 3.12.3](https://www.python.org/downloads/release/python-3123/) sub PSF License Version 2, [pyproj 3.7.2](https://pypi.org/project/pyproj/3.7.2/) și [PROJ 9.5.1](https://proj.org/) sub MIT, registrul EPSG v11.022 din PROJ, [Pillow 13.0.0](https://pypi.org/project/pillow/13.0.0/) sub MIT-CMU. Bibliotecile externe nu sunt incluse. OpenAI Codex (GPT-6.3 Astra) a cercetat sursele publice, a asociat punctele, a calculat secțiunile și a scris programul, [testele](test_scale.py) și această fișă pentru Voost Rescue Mesh.
