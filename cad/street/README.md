# Promenada Beach, Please! și NIBIRU 2026

Reconstrucție estimativă pentru studioul Voost Rescue Mesh. Cele 97 de grupuri se folosesc în ambele ediții. Fiecare dintre cele 83 de puncte comerciale se poate selecta separat. Comercianții, amplasarea și funcționarea simultană în iulie și în parc rămân ipoteze. Modelul nu servește la orientare, intervenții, execuție sau calcul de capacitate.

## Integrare

`cad.street.build(s)` adaugă grupurile în scenă și întoarce implicit `None`. Toate cotele sunt în metri, în ordinea X, Z, înălțime. Originea și sensul axelor sunt cele ale [grilei de construcție](../../festival/CONTRACT.md). Nu aplicăm aici rotația geografică. Unghiurile CAD pozitive merg dinspre +X spre +Z. Un prag este dat prin centrul feței comerciale. Peretele din spate se află în direcția locală −V.

| Interfață | Solide | Pânze |
| --- | ---: | --- |
| `box`, `prism`, `beam`, `cylinder` | 922 | Prisme orizontale cu tivuri decupate |
| Motorul CAD cu `panel` disponibil | 949 | 66 de triunghiuri înclinate pentru umbrare, curți și Piațetă |

Parametrii fronturilor și ai traveilor se află în [commerce.py](commerce.py), cei ai scenelor în [stages.py](stages.py), cei ai curților și umbrarelor în [terraces.py](terraces.py). [Pavajul](__init__.py) pornește de la zero. Celelalte cote verticale din tabel sunt relative la pavaj.

## Repere și cote

| Grupuri | Ce se poate verifica în model |
| --- | --- |
| `street-pavaj` | 34 de solide, 52.680 m² în proiecție, fața superioară la 0,025 m. Rozeta este la (43,5, −29). Rămân libere de construcții culoarele de 12 și 13 m și aleea X ∈ [−54, −9], Z ∈ [−111, −103]. Pavajul păstrează rostul dintre Z = −102 și −100 și cele două întreruperi din dreptul rozetei. |
| `street-mancare-1…48`, `street-cafea-49…56`, `street-moda-1…27` | 18 standuri mari de 12–22 m și 65 de vitrine suplimentare de 6–16 m. Pergolele au câte 15 traverse interioare. Punctul 17 are pupitru și două platane. La 18, 41, 47 și 48, cele patru meniuri sunt la 14%, 46%, 56% și 96% din deschidere. La 18 golul măsoară 10,35 m. |
| `street-umbrar-*` | Axele la X = 82, 110, 161 și 196, Z = −19,54. Coloană de 3,98 m cu rază de 0,44 m, inel cu rază de 0,88 m, șase brațe până la raza de 3,90 m și înălțimea de 6,25 m. |
| `street-terase`, `street-lampi`, `street-nord`, `street-alee`, `street-arc`, `street-gradini` | Nouă platforme de 14,90 × 10,82 m, stâlpi la colțurile unei pânze de 13,70 × 9,68 m. În varianta înclinată prinderile sunt la 3,74 și 7,02 m. Patru peluze, rond, 34 de arbori, 22 de felinare, 13 bănci, 14 jardiniere și 26 de mese, dintre care șapte cu umbrelă. |
| `street-fool-scena`, `street-fool-gradene` | Pivot (155, 41), front spre −Z, podium de 15 × 8,24 m, ecran de 6,30 × 4,01 m, boxe, microfon, taburet, patru pânze și bar în relief. Opt rânduri în patru sectoare, trei scări cu câte 16 trepte, rază exterioară de 21,16 m. |
| `street-piateta` | Pivot (133, 6), front spre +X. Trei trepte cu raze de 5,81, 5,23 și 4,81 m, inel exterior până la raza de 8,65 m și șase stâlpi. |

## Surse și limite

Baza geometrică este `creative/nibiru` la `e55873a2876804e7be3f3d8323fbb258adb35e2d`. Versiunea cuprinde corecția frontului nordic după survol. Pentru a vedea o sursă fără schimbarea ramurii se poate folosi `git show e55873a:festival/sectors/street/MASURATORI.md`.

- Din `festival/sectors/street/` am folosit `index.js` și `mesh.js` pentru poziții și rotații, `pavement.js` pentru dale, `shops.js`, `market.js` și `stalls.js` pentru inventar și dimensiuni, `garden.js`, `courts.js` și `stages.js` pentru forme. `atlas.js`, `NOTES.md`, `masuratori.mjs` și `street.test.js` documentează culorile, proporțiile și reperele de control ale studioului.
- Fișa de măsurători `MASURATORI.md` identifică imaginile și clipul NIBIRU prin URL, rezoluție și amprentă. D, P și V susțin proporțiile umbrarelor, R ritmul celor patru meniuri, iar F2, F3, F4 și F gradenele, ecranul și fața exterioară. Marcajul `photo` se aplică celor patru umbrare și scenei The Fool pentru aceste proporții. Celelalte 92 de grupuri au marcajul `estimate`. Scara absolută și pozițiile rămân estimări inclusiv la `photo`. Serverul a returnat HTTP 403 la reconsultarea directă a fișierelor D, R, F2 și F3. Nu am refăcut măsurarea din pixeli.
- [Galeria oficială a promenadei](https://nibiru.net/promenada) și [prezentarea The Fool](https://nibiru.net/location/the-fool) oferă contextul retrospectivelor din 2026. Nu am folosit amenajări anunțate pentru 2027. Imaginile, clipurile și mărcile rămân ale titularilor, fără licență de redistribuire presupusă. Modelul nu include astfel de active.
- Pânzele sunt fațetate sau plane. Coroanele, vitrinele, firmele și mobilierul sunt simplificate. Nu modelăm toate mesele, scaunele, arborii, perforațiile, lamelele, efectele și inscripțiile. Ultimul rând de gradene se oprește înaintea parapetului. Am teșit colțul de nord-vest la standul 49, decupat terasa (140, −119) lângă jardiniera bulevardului și scurtat jardiniera de la X = 76 lângă bancă.
- Sectorul exclude bulevardul, terenurile sportive, Hype Play, Arena, berăria și toate construcțiile definite în afara `street`. Am folosit limitele vecine doar pentru verificarea încadrării și a degajărilor. Unele straturi de pavaj și socluri se întâlnesc sau se suprapun în ansamblu. Soliditatea fiecărei piese nu garantează absența tuturor interferențelor între piese.

## Probe, licențe și contribuții

Din rădăcina proiectului, cu Python 3.12, rulează `python3.12 -B -m unittest -v cad.street.test_street`. Cele zece probe folosesc un dublu în memorie și verifică API-ul, determinismul, bugetul, contururile, aria, zonele rezervate inclusiv padel, inventarul, separarea standurilor, orientarea, meniurile, umbrarele și scenele.

Pe 12 decembrie 2026 au trecut toate zece cu CPython 3.12.3, biblioteca standard (PSF License Version 2). Cu motorul din `cad/atlas-2026` la `7c54c31` am exportat temporar sectorul izolat în STEP și l-am reimportat. Au rămas 949 de solide valide, cu abatere maximă de 0 mm la limitele ansamblului. Pe grila studioului X variază de la −84 la 251,18 m, Z de la −183 la 49 m și înălțimea de la 0 la 8,455 m. Aceasta verifică transferul datelor, fără a evalua precizia în teren sau exportul întregului festival.

Codul și testele proprii folosesc doar biblioteca standard. Pentru verificarea separată a integrării am folosit mediul existent al motorului, cu [Shapely 2.2.0](https://github.com/shapely/shapely) (BSD-3-Clause), [cadquery-ocp-novtk și cadquery-ocp-proxy 8.0.1.1.0](https://github.com/CadQuery/OCP) (Apache-2.0 pentru legăturile Python) și [Open CASCADE 8.0.1](https://dev.opencascade.org/resources/licensing) (LGPL-2.1 cu excepția OCCT). Git 2.43.0 (GPL-2.0) a permis verificarea reviziilor. OpenAI Codex (GPT-6.3 Astra) a scris în acest repo geometria parametrică, testele și documentația pe baza cerințelor lui Radu și a datelor studioului. Nu se distribuie fișiere externe, biblioteci sau exporturi generate.
