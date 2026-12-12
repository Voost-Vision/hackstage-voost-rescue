# Marginea incintei · propunere pentru film

**Exercițiu · Reconstrucție 3D.** Decorul rămâne același în variantele festival și parc de vară din 2026. Tot ce se vede aici este o interpretare la scară, în metri. Pozițiile, capacitatea parcării, clădirea și portalurile secundare sunt convenții de filmare. Forma arcadei luminoase se bazează pe [fotografiile parcului](../../OBSERVATII.md). Decorul nu servește orientării și nu descrie acoperirea radio.

[Comparația măsurată cu versiunea 76b3792](COMPARATIE.md) cuprinde cadrele, coordonatele în pixeli, proiecția, sursele suplimentare, paleta, licențele și limitele. În fotografia 09 păstrată pentru verificare, eroarea celor opt colțuri trece de la 116,94 la 20,95 px. Ecranul încă apare prea lat în proiecția ortografică. Potrivirea în imagine nu garantează cote exacte. În această revizie am păstrat conturul curții, amprentele sectoarelor, cele patru grupuri editabile și ordinea lor.

## Surse și dimensiuni

| Sursa consultată | Ce am reținut | Ce am construit pentru ambele variante din 2026 | Incertitudini |
| --- | --- | --- | --- |
| [Contractul de sector](../../CONTRACT.md) și [harta publică Nibiru](https://nibiru.net/harta) | Relația între incintă, zona de berărie și parcarea vestică. În integrare am rotit parcarea după [confruntarea cu planul](../evidence/NOTES.md). | Gard la X ±258 și Z ±198, înalt de 2,24 m, cu șase portaluri de 8,45 m și o arcadă de circa 10,35 m. Alei de 4,35 m pe laturi și 5,9 m pe nord și sud. | Traseu, lățimi, deschideri, culori și iluminat estimate. Originile locale provin din contract. Fără măsurare pe hartă. |
| [Berăria, galeria oficială](https://nibiru.net/location/the-beer-garden) și [prezentarea parcului](https://nibiru.net/despre) | [Scenă acoperită, mese sub cer liber și ghirlande](https://cdn.nibiru.net/media/nibiru/events/beer-garden-real-2026.webp). | Pivot X −227,5 și Z −142,5. Curte de 45 × 68 m. Acoperiș în două ape de 9,6 × 7,35 m, coamă la 8,36 m, patru benzi LED și ecran de 6,54 × 4,35 m. Două tejghele, 40 de mese și 12 arbori în vase. | Scara, firma, mobilierul și culorile sunt interpretări pentru film. Prezența aceleiași amenajări în iulie rămâne o ipoteză. |
| [Prezentarea festivalului](https://beach-please.ro/about) și [harta publică](https://nibiru.net/harta) | Context de festival în aer liber, cu parcare. | Pivot X −399 și Z −35, rotit cu 90° față de alocarea inițială. Platformă de 430 × 132 m. Patru tronsoane cu câte șase rânduri duble, locuri late de 2,8 m și adânci de 5,19 m. Automobile cu lungimi de circa 3,9–4,8 m. | Ocupare generată din `rng`. Două siluete, culori și orientări variate. Fără plăcuțe, mărci sau trafic real. |
| [Spațiile libere din contract](../../CONTRACT.md) și [vederea peluzei](https://nibiru.net/about-us/media-leisure.webp) | Margini înguste și două grupuri de arbori în vest. | Plopi, pini, salcâmi, tufe și ierburi stilizate. Ramurile și coroanele au volum. | Speciile, densitatea și talia sunt alegeri artistice. |

Paginile publice au servit doar la interpretarea informațiilor. Codul, formele, literele, materialele, texturile procedurale și datele de probă au fost create aici cu OpenAI Codex. Nu am preluat hărți, fotografii, cod, modele sau active ale organizatorilor. Singura bibliotecă a sectorului este [Three.js 0.180.0](https://www.npmjs.com/package/three/v/0.180.0), licență [MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE), deja declarată de proiect. Proba folosește modulele standard de testare și aserțiuni din Node.js.

## Filmare și limite

Cele patru grupuri editabile sunt împrejmuirea cu portalurile, berăria, parcarea și vegetația. Pivotul împrejmuirii și cel al vegetației sunt la originea platoului. Deplasarea lor independentă poate schimba alinierea. Camera „Berăria” din studio privește spre ecranul scenei, de deasupra meselor.

Iluminatul folosește suprafețe autoluminoase și pete aditive reglate prin `night`. Umbrele de contact sunt aproximări pe sol. Numai scena cu terasa și ansamblul portalurilor pot proiecta umbre de la luminile integratorului. Petele, contactul și detaliile instanțiate selectate în funcție de cameră sunt excluse din export prin `noExport`. În `low` și în cadrele aeriene se păstrează volumele principale. În `high` apar succesiv grilele mașinilor, frunzișul fin, prinderile, roțile și obiectele de pe mese. La limitele de distanță se poate observa schimbarea detaliilor.

## Probă proprie

Din rădăcină, cu Three.js rezolvat din dependențele proiectului, rulează `node --test --test-concurrency=1 festival/sectors/edge/*.test.js`. Cele 11 probe au trecut local cu [Node.js 26.14.0](https://nodejs.org/) (MIT) și Three.js r180. Verifică limitele triunghiurilor și ale efectelor, trecerile cu raze la înălțimea de 1,6 m, revenirea în timp, lumina, schimbarea ediției, nivelul de detaliu și păstrarea editărilor. [Comparația](comparison.test.js) verifică și vizibilitatea ecranului cu nouă raze din camera de filmare în ambele ediții.

Pentru sămânța 2026 au rezultat 834 de mașini. Am numărat toate obiectele vizibile din sector înainte de eliminarea celor din afara cadrului, fără treceri suplimentare de umbre.

| Poziția camerei | Obiecte desenabile | Triunghiuri |
| --- | ---: | ---: |
| Aerian sau calitate redusă | 38 | 75.478 |
| Terasă | 43 | 82.298 |
| Arbori în vest | 43 | 88.322 |
| Parcare | 42 | 88.342 |

Cu sămânța studioului, o grilă de 8.456 de poziții la 2 m deasupra solului în jurul terasei și arborilor a dat maximum 89.552 de triunghiuri. Aceste valori depind de distribuția aleatoare și de poziția camerei. Am verificat compoziția prin proiecții locale simplificate pe CPU. Nu am măsurat cadre pe secundă, exportul GLB, aspectul în randarea integrată sau umbrele globale. Sectorul nu include telefoane ori alerte. Proba de preluare selectivă rămâne la integrarea produsului.
