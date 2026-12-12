# Acces, Berărie, parcare și camping · 2026

**Exercițiu de reconstrucție la scara 1:1 în grila studioului.** Cotele sunt în metri. Pozițiile și dimensiunile reale din teren rămân incerte. Modelul nu stabilește limite cadastrale, capacități, trasee de acces ori condiții de exploatare.

[Constructorul](./__init__.py) primește scena prin `build(s)` și adaugă 28 de grupuri selectabile cu prefixul `edge-`. Toate apar în ambele ediții. Continuitatea dintre Beach, Please! și parcul de vară NIBIRU este o convenție de decor. Eticheta `photo` indică o formă susținută de imagini în documentația studioului. Poziția și scara absolută rămân estimate inclusiv pentru aceste piese. Grupurile marcate `estimate` includ amplasările de lucru și exemplele de ocupare.

Coordonatele sunt `(X, Z, înălțime)` în [grila de construcție](../../festival/CONTRACT.md). Nordul convențional al planului este spre −Z. Motorul de integrare transformă Z în −Y și convertește metrii în milimetri la scrierea STEP. Sectorul nu aplică încă o rotație geografică.

## Ce se poate măsura în model

| Ansamblu | Cote și reprezentare |
|---|---|
| [Garduri și acces](perimeter.py) | X = ±258, Z = ±198, înălțime 2,24. Travei de circa 3,60, cu montanți integrați în profilul extrudat. La nord axele sunt X = −226, 43,5 și 162. La sud X = −17 și 124,5. Pe est Z = −29, pe vest Z = −73. Cele șase portaluri secundare au gol nominal în gard de 15,40 și vârf la 8,45. |
| Arcada nord-vestică | Ax la (−226, −198), centru al arcelor la înălțimea 1,25, raze 5,83 și 9,10, vârf la 10,35. Soclurile ocupă 18,23 pe lățime. Gardul se oprește la marginea lor pentru a evita intersectarea pânzelor cu soclul. Intradosul și extradosul sunt aproximate prin secțiuni orizontale, cele două benzi colorate prin segmente. |
| Magazin sezonier | Gol separat în gardul estic între Z = −169 și −98. Hala de 16 × 64 este centrată la (261,5, −135). Acoperiș de 16,74 lățime cu coama la 9,34, nervuri la 4, vitrină cu 11 travei și copertină de 17,40 × 3,46. Cei 1.024 m² ai halei sunt convenția studioului. |
| [Berărie](brewery.py) | Curte de 45 × 68 la (−227,5, −142,5). Scena privește spre −Z. Frontul acoperișului este la Z = −121,40. Acoperiș de 9,60 × 7,35, streașină la 7,20 și coamă la 8,36. Ecran de 6,54 × 4,35 retras cu 4,55. Patru benzi LED de 0,58 lățime, două turnuri cu câte șapte boxe, două tejghele, 40 de mese cu bănci, 12 arbori în vase și 11 ghirlande cu săgeată la mijloc. |
| [Parcare](grounds.py) | Platformă de 132 × 430 în X, Z la (−399, −35), la vest de calea ferată. Patru tronsoane × șase rânduri duble × 32 de locuri pe fiecare parte. Cele 1.536 de celule desenate au pas de 2,80 și adâncime 5,19. Un exemplu de autoturism de 4,30 sau 4,56 în fiecare rând dublu, cinci insule cu stâlpi de iluminat. |
| Terminal | Platformă de 132 × 103 la (−399, −305), marcaj circular de recuzită, peron cu 11 travei și șapte alveole. Șase autocare de aproximativ 12 m cu trei axe fiecare. A cincea alveolă de la nord rămâne liberă. Rotația locală de −0,52 radiani din studio devine +29,79° către +Z. |
| Camping | Platformă de 410 × 142 la (−12, −298). Opt loturi, fiecare cu opt fâșii de câte 13 poziții teoretice. Pas de 6,28 pe X și 7,25 pe Z. Eșantion fix de 14 corturi de 3,72 × 4 la înălțimea 2,10 și două corturi clopot de diametru 4,96 și înălțime 3,33 cu lămpi joase. |
| [Turnul cu leagăne](swings.py) | La (−113, −129), platformă de rază 11,60 și catarg de 35, cu lampa până la 35,29. Poziție statică la secunda zero. Zece brațe cu vârfurile la raza 5,45 și înălțimea 21,10. Câte două șezuturi pe braț. Înclinarea de circa 34,6° provine din echilibrul unui pendul conic de 7,30 la 0,84 rad/s. |

Grila parcării păstrează delimitările prin [profile continue](profiles.py). Mobilierul, balustradele, caroseria, țesăturile și structura turnului sunt simplificate. Corturile clopot au înveliș în trepte. Eșantioanele reproduc tipurile și distanțele dintre rânduri, fără a reconstitui numărul de vehicule sau de corturi din fotografii. Pavajul de acces al celor trei porți nordice aparține grupului comun `com-alei`. Sectorul exclude aleile, terenul general, drumurile, calea ferată și celelalte atracții.

## Surse din proiect

Reperele provin din `creative/nibiru`, revizia `e55873a` din 12 decembrie 2026. Am verificat și versiunea `88ceb33`. Schimbările între aceste versiuni păstrează reperele folosite aici. Pentru o copie de lucru cu un studio mai vechi, sursele se pot citi prin Git, de exemplu `git show e55873a:festival/sectors/edge/COMPARATIE.md`.

- [Fișa sectorului](../../festival/sectors/edge/NOTES.md), [pivoții](../../festival/sectors/edge/index.js), [gardurile](../../festival/sectors/edge/perimeter.js) și [parcarea](../../festival/sectors/edge/parking.js) dau orientarea Berăriei, sensul laturilor și amplasarea vestică a parcării.
- [Comparația Berăriei](../../festival/sectors/edge/COMPARATIE.md) documentează fotografiile NIBIRU 01, 07, 09 și montajul de la 16,85 s. Am folosit dimensiunile revizuite ale [scenei](../../festival/sectors/edge/concert.js), [terasei](../../festival/sectors/edge/brewery.js) și [arborilor](../../festival/sectors/edge/garden.js). Ecranul din studio apare încă prea lat în proiecția fotografiei 09. Nu am recalibrat fotografia.
- [Observațiile vizuale](../../festival/OBSERVATII.md) consemnează fotografia arcadei și oferta de camping. [Matricea](../../festival/SURSE.md) explică diferența dintre suprafața comunicată a magazinului și cea proiectată. [Spațiile comune](../../festival/commons.js), [campingul](../../festival/details.js), [terminalul și hala](../../festival/spots.js) fixează pivoții și cotele locale.
- [Comparația caruselului](../../festival/sectors/rides/COMPARATIE.md), cadrele B, E și H, și [instalația revizuită](../../festival/sectors/rides/machines.js) justifică zece brațe în locul primei estimări de 12. [Inventarul atracțiilor](../../festival/sectors/rides/index.js) fixează centrul.

## Probe și limite

Din rădăcina proiectului, cu biblioteca standard Python 3.12, rulează

```sh
python3.12 -B -m unittest -v cad.edge.test_edge
```

La 12 decembrie 2026 au trecut [cele zece probe](test_edge.py). Dublul cu `box`, `beam`, `cylinder`, `prism` și `hoop` produce 780 de solide. În această configurație acoperișurile au profil în trepte, iar coroanele arborilor sunt cilindrice. Când motorul oferă `panel` și `sphere`, două ape înclinate acoperă scena, magazinul și corturile obișnuite, iar coroanele devin sferice. Rezultă 799 de solide. Testele controlează și repetabilitatea, contururile simple, cotele, amprentele, trecerea pe o lățime centrală de 10 m la 1,60 m înălțime la toate cele șapte intrări, alveola liberă și geometria suspendată.

Am verificat suplimentar motorul CAD din `0bf2ab3` cu fișiere temporare. Open CASCADE a validat individual toate piesele în ambele configurații și a calculat volume pozitive. Exportul STEP al grupurilor `edge` cu panouri a păstrat 799 de solide valide la reimport. Diferența maximă între limitele exterioare raportate de motor a fost 0 mm. Pentru DXF am asamblat `edge`, `commons` și `sports`. Recitirea a confirmat unitatea metru și inventarul de 49 de blocuri la festival și 68 în parc. Aceste rezultate verifică schimbul numeric al pieselor.

La integrarea de probă din `7c54c31` am comparat proiecțiile pieselor și intervalele de înălțime cu sectoarele `commons`, `sports`, `arena` și `coast`. Intersecțiile de peste 5 mm pe verticală au fost la baza magazinului cu pavajul estic (25 mm) și sub arcadă și portalul nordic din mijloc cu pavajul intrărilor (16 mm). Sunt volume de decor independente. Proba nu certifică absența interferențelor în ansamblul complet sau stabilitatea construcțiilor.

## Contribuții și licențe

OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect geometria, datele sintetice de ocupare, dublul, probele și documentația. Modulul și testele folosesc CPython 3.12.3 cu biblioteca standard (PSF License Version 2). Studioul de referință folosește Three.js 0.180.0 (MIT). Sectorul CAD nu importă Three.js și nu include fotografii, filmări, hărți, sigle sau modele ale organizatorilor. Drepturile materialelor vizuale citate în fișele studioului rămân la titulari.

Verificările de integrare au folosit [mediul CAD comun](../requirements.txt) cu cadquery-ocp-novtk și cadquery-ocp-proxy 8.0.1.1.0 (Apache-2.0), Open CASCADE (LGPL-2.1 cu excepția OCCT), Shapely 2.2.0 (BSD-3-Clause), ezdxf 1.4.5 (MIT) și NumPy 2.5.5 (BSD-3-Clause și licențele componentelor incluse). Aceste biblioteci rămân în mediul de integrare.
