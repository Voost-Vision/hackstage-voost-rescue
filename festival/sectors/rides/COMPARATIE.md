# Roata, caruselul și pendulul în imagini din 2026

**Exercițiu · Reconstrucție 3D** · 12 decembrie 2026 · [Fișa sectorului](NOTES.md)

În vederea largă a parcului se disting **20 de prinderi de cabină**. În survolul caruselului se disting **10 brațe**, fiecare cu o pereche de locuri. La pendul se văd **patru bănci** în jurul unui gol, cu câte patru locuri în interpretarea noastră. Am refăcut instalațiile în ambele ediții. Geometria din timpul festivalului rămâne o extrapolare. Nu avem o pereche de cadre datate care să confirme că instalațiile au rămas neschimbate între festival și parc.

## Reproducerea comparației

Cu Node.js 26.14.0 și Three.js 0.180.0 instalat, din acest director rulează

```sh
nice -n 17 taskset -c 8 node comparatie.mjs --baza
nice -n 17 taskset -c 8 node comparatie.mjs
nice -n 17 taskset -c 8 node --test rides.test.mjs
```

Comenzile sunt pentru HP Forge. Prima citește prin Git exact cele trei module de construcție din `76b379246089aff20414ec0548b1bca43dd947ef`. A doua măsoară copia curentă. Ambele construiesc obiectele Three.js la secunda zero și citesc pozițiile vârfurilor și transformările instanțelor. [Programul de comparație](comparatie.mjs) conține datele numerice proprii. Nu are nevoie de imagini, rețea sau GPU. [Testele](rides.test.mjs) verifică și funcționarea instalațiilor în sector.

| Reper | Probe | 76b3792, px | Revizie, px |
| --- | ---: | ---: | ---: |
| Prinderi pe roată, fotografia A | 16 | 14,10 / 19,16 | 1,45 / 3,23 |
| Prinderi pe roată, filmul B la 00:05,00 | 12 | 9,07 / 12,46 | 2,90 / 4,60 |
| Vârfuri de braț, B la 00:03,64 | 5 | 27,30 / 39,95 | 1,86 / 2,98 |
| Lățime și înălțime cabină, fotografia C | 8 | 8,41 / 9,40 | 0,77 / 1,26 |
| Lățime și înălțime cabină, fotografia D | 6 | 12,62 / 13,16 | 1,25 / 1,60 |

Fiecare pereche arată **eroarea RMS și maximul absolut**. RMS este rădăcina mediei pătratelor erorilor. Pentru un reper sunt distanțe euclidiene între două puncte, iar la cabine fiecare dimensiune este o probă separată. Valorile sunt în pixeli la rezoluția sursei. Rotunjirea coordonatelor, luminile difuze și perspectiva pot domina erorile mici. Numerele nu exprimă precizia întregii reconstrucții.

## Imagini oficiale consultate

Am citit fișierele originale, cu originea în stânga sus, X spre dreapta și Y în jos. Am inspectat în memorie inclusiv decupaje mărite cu grilă, apoi am citit pozițiile în pixelii originali. Timpul pornește de la zero, la fel și numărul cadrului. Ultima coloană dă primele 16 cifre hexazecimale din SHA-256 al fișierului primit, pentru a detecta schimbarea sursei.

| Reper și URL | Dimensiuni | Utilizare | SHA-256, prefix |
| --- | --- | --- | --- |
| [A · Cadru general](https://cdn.nibiru.net/media/nibiru/events/NIBIRU_-_Cadru_general_-_2400x900.webp) | 2400 × 900 | Prinderi, jante, spițe. Se văd și cele două instalații vecine | `a3d266a55e1384c6` |
| [B · Divertisment](https://cdn.nibiru.net/assets/about/divertisment.mp4) | 1080 × 1080, 25 cadre/s | 00:01,00, 00:03,64 și 00:05,00, cadrele 25, 91 și 125. Culori, brațe, verificarea roții | `9c1520643c27d1a2` |
| [C · Galeria parcului](https://cdn.nibiru.net/assets/location/parc-de-distractii/2.webp) | 1920 × 1080 | Patru cabine pe arc, pendul ziua și eșantioane de culoare | `68af9a361c621b6e` |
| [D · Parcul în pagina Despre](https://nibiru.net/about-us/loc-parc.webp) | 1600 × 1200 | Control pe alte trei cabine, spatele băncilor pendulului | `59c995517d2d6a16` |
| [E · Dinspre arcada de acces](https://cdn.nibiru.net/media/nibiru/events/Poarta_acces_NIBIRU_-_2400x900.webp) | 2400 × 900 | Profilul coroanei și verificarea pendulului din lateral | `d6e35864b360887b` |
| [F · Hype Play](https://cdn.nibiru.net/assets/locations/hype-play/clip.mp4) | 540 × 960, 30 cadre/s | 00:04,00–00:04,50, mașinuțe parțial vizibile. 00:05,00, cadrul 150, control pe deschiderea dintre bănci | `5b780dfe9ed39b44` |
| [G · Selecția de noapte 2026](https://nibiru.net/promenada/bestof-2026/rides-night-crowd.webp) | 2000 × 1333 | Pendul în mișcare, lumini și gol central | `d884d6be12fd310e` |
| [H · Atracții 2026](https://cdn.nibiru.net/media/nibiru/events/amusement-park-real-2026.webp) | 1920 × 1080 | Scaune verzi distincte pe același cadru, armături subțiri și capete triunghiulare | `1b0af6f74527c2e4` |

[Bilanțul oficial](https://nibiru.net/article/nibiru-incheie-primul-sezon-2026) confirmă roata și parcul de distracții în primul sezon. G și H sunt din selecția 2026. A, C și E au antete HTTP de modificare din 6–7 august 2026, B din 21 septembrie. Aceste date indică versiunea publicată a fișierului. Ziua filmării nu este cunoscută. Am folosit și D și F după asemănarea cu instalațiile observate, cu aceeași rezervă de datare.

[Coperta despre familii](https://cdn.nibiru.net/media/nibiru/blog/seara_familie_parc_nibiru.webp) este identică octet cu octet cu C, iar [coperta despre acces](https://cdn.nibiru.net/media/nibiru/blog/promenada_nibiru_acces_2026.webp) cu E. [Bannerul de noapte](https://cdn.nibiru.net/media/nibiru/events/Parc_de_distract_ii_NIBIRU_-_2400x900.webp) este un decupaj din G. Le-am numărat o singură dată. Am exclus [vederea din articolul publicat pe 12 iunie 2026](https://nibiru.net/article/nibiru-i-beach-please-atrag-peste-un-sfert-din-turi-tii-str-ini-nregistra-i-n-constan-a). Fotografia arată o roată cu iluminare diferită și precedă deschiderea din iulie.

## Cum am separat forma de perspectivă

**Roata.** În A, cele două diametre dintre prinderile aproape opuse măsoară circa 360 și 311 px. Pentru fiecare vedere am determinat câte o transformare proiectivă a planului roții din patru prinderi, la sferturi de tură. În A sunt (1747, 200), (1905, 396), (1745, 560), (1596, 365). În B sunt (655, 30), (760, 135), (668, 241), (573, 153). Pentru fiecare marcaj rămas am măsurat distanța până la prinderea proiectată cea mai apropiată. Această măsură permite și vechii roți să aleagă din toate cele 24 de prinderi, fără penalizare suplimentară pentru cele în plus. În B am omis patru poziții ambigue, marcate `null`. Am folosit B ca verificare separată, cu propria perspectivă.

Am perturbat independent fiecare dintre cele opt coordonate de calibrare din A cu −2 sau +2 px, în toate cele 256 de combinații, păstrând celelalte puncte. RMS a variat între **14,15 și 14,61 px** pe versiunea veche și între **2,36 și 4,05 px** pe cea nouă. Acesta este un test de sensibilitate la alegerea reperelor, fără interpretare statistică.

**Cercurile și cabinele.** Pe A am citit câte 2, 4 și 4 puncte la mijlocul benzilor interioare. După inversarea perspectivei, razele medii raportate la raza suspensiilor sunt **0,195, 0,343 și 0,641**. Am ales 0,195, 0,34 și 0,64. Modelul vechi avea o singură centură la 0,667. Cele două fețe sunt decalate în adâncime, astfel că aproximarea cu un singur plan lasă o incertitudine. În C, plafoanele au 34–36 px, distanța de la prindere la bază are 38–39 px, iar coarda medie între prinderi are 71,60 px. În D am citit 49, 55 și respectiv 99,41 px. Pentru ambele modele am estimat raza în pixeli prin coarda medie împărțită la `2 × sin(π / 20)`, folosind numărul din A. Am comparat proporțiile pe arc scurt aproape frontal. Înclinarea cabinei, adâncimea și rotația conturului octogonal pot introduce erori. D verifică proporțiile condiționat de numărul citit în A.

**Caruselul.** În B, la 00:03,64, am urmărit în sens orar nouă capete consecutive, de la (551, 417). Al zecelea este parțial ascuns de catarg. Pentru fiecare geometrie am potrivit planul vârfurilor cu indicii 0, 2, 5 și 7. Am verificat indicii 1, 3, 4, 6 și 8. Ipoteza este că nu lipsește vreun braț între cele nouă vizibile. În E, între vârfurile (614, 115) și (897, 128) sunt 283 px pe orizontală. Muchia de jos a coroanei este la Y ≈ 201. Ridicarea aparentă de 79,5 px față de această muchie dă un raport de 0,562 față de semilățime. Modelul vechi depășea înălțimea cu 65,89 px, cel nou cu 1,41 px. Este o potrivire frontală aproximativă folosită la construcție.

**Pendulul.** În C și E am marcat axul de sus, articulația, centrul grupului de bănci și extremitățile transversale. Am luat lungimea aparentă ax–centru drept scară și am comparat lățimea geometrică la faza zero cu deschideri de 234,03 și 141,15 px. Eroarea semnată, model minus fotografie, trece de la **+37,96 la −2,30 px** în C și de la **+22,47 la −1,75 px** în E. Articulația nouă la 59% din braț rămâne la **12,33 și 11,18 px** de punctele citite. Modelul anterior nu avea o articulație intermediară comparabilă. Proiecția oblică scurtează diferit brațul și băncile. Aceste diferențe estimează proporțiile, fără a reconstitui faza și camera reală.

În F am citit colțurile exterioare de jos ale cadrelor negre la X ≈ 62, 203, 360 și 506 px. Raportată la 444 px lățime, distanța dintre colțurile centrale este de 157 px. Proiecția simplificată la 45° în jurul axului băncilor dă **149,74 px**, o diferență de −7,26 px. Discul continuu din versiunea veche închidea golul. Grosimea barelor contează. Pentru această comparație am luat vârfurile inferioare cele mai depărtate de ax. Muchia interioară ar da doar aproximativ 91 px.

**Culoare.** În C, medianele RGB pe pătrate de 15 × 15 px centrate pe (878, 328) și (950, 321) sunt (183, 16, 24) pe braț și (56, 131, 83) pe banda de pe suport. Noaptea în G, la (1179, 326) și (1436, 357), sunt (246, 90, 36) și (151, 235, 201). Am ales vopsea lucioasă roșie, montanți deschiși, lumină roșu-portocaliu pe braț și verde pe montanți. La carusel, verdele scaunelor din H rămâne distinct de benzile reci și calde din B. Panoul cu romburi este grafică originală. Nu am calibrat expunerea sau răspunsul culorilor în WebGL.

## Limite, proveniență și drepturi

Programul măsoară repere și proporții. Nu cuantifică întregul contur pixel cu pixel, mișcarea efectivă, înălțimea fizică, orientarea geografică sau siguranța instalațiilor. Cele 20 de cabine, cele 10 brațe și cele 16 locuri sunt interpretări vizuale, fără fișă tehnică a producătorului. Nu am dedus numărul de mașinuțe din prim-planul scurt din F. Celelalte atracții rămân la nivelul de precizie din [fișa sectorului](NOTES.md).

OpenAI Codex a consultat materialele publice, a citit reperele, a realizat măsurătorile, geometria originală, testele și documentația. Pentru consultarea în memorie am folosit [Python 3.12.3](https://www.python.org/downloads/release/python-3123/) (PSF), [Pillow 10.2.0](https://pypi.org/project/pillow/10.2.0/) (HPND), [NumPy 1.26.4](https://pypi.org/project/numpy/1.26.4/) (BSD cu trei clauze) și [FFmpeg 6.1.1](https://ffmpeg.org/) (GPL-2.0-or-later în instalarea locală). Aceste instrumente nu intră în produs. Pentru verificarea numerică se folosesc modulele standard Node.js și [Three.js 0.180.0](https://www.npmjs.com/package/three/v/0.180.0), [MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE). Drepturile imaginilor aparțin titularilor. Nu presupunem permisiune de redistribuire. În proiect intră doar măsurători ale instalațiilor, fără active de referință, identificări sau poziții de persoane.
