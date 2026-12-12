# Space Theater · piațeta de pe promenadă

**Exercițiu · Reconstrucție 3D · Fără date radio** · 12 decembrie 2026

Din camera `cinema`, frontonul albastru și roz încadrează inscripția generică „CINEMA ÎN AER LIBER”. Desenul de pe suprafața de proiecție combină unde, o semilună și o orbită. Am desenat aici și literele, și proiecția. Cadrul aparține parcului din vara 2026. Folosirea aceluiași decor în săptămâna festivalului este o ipoteză.

## Ce putem măsura

[B1 TV, 20 iulie 2026](https://www.b1tv.ro/monden/nibiru-debut-spectaculos-pe-litoral-282-000-de-vizitatori-in-primele-patru-zile-galerie-foto-video-1711519.html) indică un ecran de 33 m folosit și pentru proiecțiile MINA. [3DLP](https://3dlp.ro/ro/galerie/space-theater-nibiru-2026) declară că a furnizat sistemul de videoproiecție în vara 2026. [Programul NIBIRU din 27 august 2026](https://nibiru.net/event/proiectie-teambuilding-2-nibiru-space-theater) confirmă locul. Datele exacte ale fotografiilor rămân necunoscute.

Am citit imaginile la rezoluția publicată, cu originea în stânga sus. Pozițiile în pixeli descriu doar muchii ale decorului. Am delimitat frontonul complet de la începutul șinei albastre superioare până la schimbarea de culoare deasupra proiecției, în apropierea axei. Am împărțit înălțimea aparentă la lățimea suprafeței utile, între montanți. Valorile sunt rotunjite. Ultima coloană identifică fișierul consultat prin primele 16 cifre hexazecimale din SHA-256.

| Sursa din selecția 2026 | Lățimea din imagine | Fronton, sus–jos | Raport | SHA-256 |
|---|---|---|---|---|
| A · [NIBIRU, Promenada](https://nibiru.net/promenada), [vederea frontală](https://nibiru.net/promenada/bestof-2026/space-theater-crowd.webp), 2.000 × 1.498 | x ≈ 312…1.771, lângă y = 260 | 130…257 px | 8,70% | `90596910ec6ad699` |
| B · [3DLP, vedere apropiată](https://cdn.sanity.io/images/auj64z4y/production/f9b70da6ba09849e5bb55b2d03cda92107185d10-2560x1439.jpg), 2.560 × 1.439 | x ≈ 88…2.462 la y = 683 | 476…662 px | 7,83% | `b6c53e3bb6bb7b59` |
| C · [3DLP, plan larg](https://cdn.sanity.io/images/auj64z4y/production/be95ddc39385d55c628cfef82431cffdafefc228-2560x1439.jpg), 2.560 × 1.439 | x ≈ 717…1.849 la y = 760 | 485…573 px | 7,77% | `c8cf8317181a405c` |

În B, căderea abruptă a luminozității mediane pe rând în ferestrele x = 160…370 și 2.180…2.370 apare la y ≈ 1.241 și 1.250. De la începutul proiecției, la y ≈ 659 și 658, rezultă 582 și 592 px. Raportul aparent de 24,5–24,9% susține înălțimea de lucru de 8,16 m la 33 m. Pentru lamele am urmărit maximele roșii pe coloanele x = 63 și 2.485. La stânga, între y ≈ 524 și 816, zece intervale dau 29,2 px în medie. La dreapta, între 510 și 1.189, 21 de intervale dau 32,3 px. În C, muchia întunecată centrală de circa 170 px, între x ≈ 1.183 și 1.353 la y = 827, ar putea fi pupitrul. O folosim doar ca indiciu de lățime.

| Reper | Baza `dc5e44e` | Revizie | Observație |
|---|---|---|---|
| Față activă | 33 × 8,16 m, bază la 0,33 m | 33 × 8,16 m, bază la 0,06 m | Arc de 0,29 radiani, rază 113,79 m. Lungimea desfășurată urmează convenția proiectului. |
| Fronton | circa 2,04 m până la muchia luminoasă de sus | 2,46 m, inclusiv șinele albastre | 7,45% din lățime. Rămâne cu 0,32–1,25 puncte procentuale sub raportul aparent. Am păstrat cota maximă de 10,68 m. |
| Laterale | 21 de inele pe fiecare parte la 0,50 m | 24 de lamele pe fiecare colț la 0,44 m | Pas relativ 1,33% față de 1,23–1,36% în B. Am estimat numărul total și întoarcerile pe lateral. |
| Pupitru | 4,37 m | 4,65 m | 14,1% din lățime față de circa 15% în C, cu pupitrul în prim-plan. Treptele, pupitrul, cele patru incinte acustice joase și structura posterioară sunt scenografie. |

Raporturile din fotografii depind de distanță, înclinare, distorsiune și porțiunile ascunse. Aceste măsurători statice permit o comparație vizuală. Nu avem o cotă verificată pentru curbură, înălțime, adâncime sau poziție.

## Culoare și lumină

În A, în dreptunghiul [350, 160, 1.720, 223) din fronton, 41,3% dintre pixeli au R > 120, G < 75 și B < 135, iar 35,8% au G > 166. Am ales litere roșii pe o bandă opalină, cu șine albastre și lamele roz. Carcasa folosește materialul mat al spațiilor comune. Lumina ecranului urmează parametrul `night`. Umbra de contact și reflexele pe pavaj folosesc materialele transparente comune și se omit la exportul GLB.

Comparația de mai jos folosește P10 / P50 / P90 ale luminanței relative Y. Valorile pentru A provin din [măsurătorile locale ale proiectului](../tonuri/masuratori.csv), cu [ferestrele din inventar](../tonuri/zone.json). În fiecare fereastră a modelului, [proba Node](cinema.test.mjs) eșantionează prin intersecții 112 × 24 de puncte la `night=0.72`, t = 5 s. Ecranul este sondat la 5–67% din lățime de la stânga și 4–54% din înălțime de sus. Pentru banda interioară a frontonului folosim 9–79% și 10–84%.

| Regiune | A, fotografie | Materiale în `dc5e44e` | Materiale revizuite | Estimare după curba de afișare |
|---|---|---|---|---|
| Ecran | 0,112 / 0,319 / 0,875 | 0,105 / 0,130 / 0,976 | 0,097 / 0,299 / 0,918 | 0,117 / 0,336 / 0,804 |
| Fronton | 0,157 / 0,333 / 0,775 | 0,080 / 0,080 / 0,999 | 0,159 / 0,297 / 0,810 | 0,154 / 0,341 / 0,745 |

Pentru materiale folosim RGB liniar interpolat, multiplicat cu nuanța materialului și limitat la 1 pe canal. În versiunea veche, zonele opace dintre luminile frontonului intră numai cu pigmentul lor. Ultima coloană pornește din nou de la valorile revizuite, înainte de limitare. Aproximăm [compoziția studioului](../../light.js) în camera `cinema`, 16∶9, expunere 1, calitate redusă, inclusiv vignetarea și haloul unei vecinătăți uniforme. Lipsesc amestecul real cu pixelii vecini, ceața, zgomotul și răspunsul dispozitivului. P90 al ecranului rămâne mai mic cu circa 0,071 față de fotografie. Rezultatele sunt estimări numerice, fără captură sau randare completă.

## Probă și proveniență

Proba pornește din directorul `festival` cu dependența Three.js declarată în [pachetul studioului](../../package.json).

```sh
nice -n 19 taskset -c 7 node --test --test-concurrency=1 sectors/cinema/cinema.test.mjs
```

Cele cinci probe verifică pivotul `commons-7` la (120, 0, 11), ordinea și editarea, limitele și exportabilitatea materialelor, arcul, nervurile, 25 de direcții de vizare între piesele spațiilor comune în fiecare ediție și revenirea luminii după derulare. Ansamblul are patru geometrii comasate și 4.157 de triunghiuri cu efecte, față de două geometrii și 4.222 de triunghiuri în versiunea de bază. Nu am rulat Chrome, exportul propriu-zis, proba alertelor sau teste pe dispozitive.

OpenAI Codex a consultat sursele publice, a măsurat în memorie, a scris geometria, literele, desenul, notițele și testele aici. Fotografiile și materialele proiectate rămân sub drepturile titularilor. Nu presupunem permisiune de redistribuire. Nu am păstrat imagini, persoane sau poziții ale acestora. Nu se încarcă nimic din rețea la vizionare.

- [Three.js 0.180.0](https://www.npmjs.com/package/three/v/0.180.0), MIT, versiunea și integritatea din [fișierul de blocare](../../package-lock.json). Folosim clasele geometrice, culorile și triangularea din Three.js, plus [materialele și construcția pe loturi din acest proiect](../edge/geometry.js). Nicio dependență nouă.
- Instrumente locale de analiză și testare, fără includere în decor — [Node.js 26.14.0](https://nodejs.org/), MIT și licențele componentelor sale, [Python 3.12.3](https://www.python.org/), PSF, [Pillow 10.2.0](https://pypi.org/project/pillow/10.2.0/), HPND, [NumPy 1.26.4](https://pypi.org/project/numpy/1.26.4/), BSD-3-Clause, [curl 8.5.0](https://curl.se/docs/copyright.html), licența curl.
