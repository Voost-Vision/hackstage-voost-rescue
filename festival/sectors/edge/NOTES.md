# Marginea incintei · propunere pentru film

**Exercițiu · Reconstrucție 3D.** Decorul rămâne același în variantele festival și parc de vară din 2026. Tot ce se vede aici este o interpretare la scară, în metri. Pozițiile, capacitatea parcării, clădirea și portalurile secundare sunt convenții de filmare. Forma arcadei luminoase se bazează pe [fotografiile parcului](../../OBSERVATII.md). Decorul nu servește orientării și nu descrie acoperirea radio.

## Surse și dimensiuni

| Sursa consultată | Ce am reținut | Ce am construit pentru ambele variante din 2026 | Incertitudini |
| --- | --- | --- | --- |
| [Contractul de sector](../../CONTRACT.md) și [harta publică Nibiru](https://nibiru.net/harta) | Relația între incintă, zona de berărie și parcarea vestică. În integrare am rotit parcarea după [confruntarea cu planul](../evidence/NOTES.md). | Gard la X ±258 și Z ±198, înalt de 2,24 m, cu șase portaluri de 8,45 m și o arcadă de circa 10,35 m. Alei de 4,35 m pe laturi și 5,9 m pe nord și sud. | Traseu, lățimi, deschideri, culori și iluminat estimate. Originile locale provin din contract. Fără măsurare pe hartă. |
| [Berăria, prezentarea Nibiru](https://nibiru.net/location/the-beer-garden) și [despre parc](https://nibiru.net/despre) | [Scenă acoperită, mese sub cer liber și ghirlande](https://cdn.nibiru.net/media/nibiru/events/beer-garden-real-2026.webp). | Pivot X −227,5 și Z −142,5. Curte de 45 × 68 m. Portic de 17,4 × 8,65 m, acoperiș la 9,1 m. Două tejghele, șase cazane, 40 de mese și 12 umbrele. | Arhitectura, firma, mobilierul și culorile sunt creații pentru film. Cazanele sunt recuzită. |
| [Prezentarea festivalului](https://beach-please.ro/about) și [harta publică](https://nibiru.net/harta) | Context de festival în aer liber, cu parcare. | Pivot X −399 și Z −35, rotit cu 90° față de alocarea inițială. Platformă de 430 × 132 m. Patru tronsoane cu câte șase rânduri duble, locuri late de 2,8 m și adânci de 5,19 m. Automobile cu lungimi de circa 3,9–4,8 m. | Ocupare generată din `rng`. Două siluete, culori și orientări variate. Fără plăcuțe, mărci sau trafic real. |
| [Spațiile libere din contract](../../CONTRACT.md) | Margini înguste și două grupuri de arbori în vest. | Plopi, pini, salcâmi, tufe și ierburi stilizate. Ramurile și coroanele au volum. | Speciile, densitatea și talia sunt alegeri artistice. |

Paginile publice au servit doar la interpretarea informațiilor. Codul, formele, literele, materialele, texturile procedurale și datele de probă au fost create aici cu OpenAI Codex. Nu am preluat hărți, fotografii, cod, modele sau active ale organizatorilor. Singura bibliotecă a sectorului este [Three.js 0.180.0](https://www.npmjs.com/package/three/v/0.180.0), licență [MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE), deja declarată de proiect. Proba folosește modulele standard de testare și aserțiuni din Node.js.

## Filmare și limite

Cele patru grupuri editabile sunt împrejmuirea cu portalurile, berăria, parcarea și vegetația. Pivotul împrejmuirii și cel al vegetației sunt la originea platoului. Deplasarea lor independentă poate schimba alinierea. Dinspre vest, o cameră la (−238, 2, −73) privind spre (−258, 3, −73) vede portalul între două grupuri de arbori. De la (−234, 4,5, −152) spre (−226, 4, −117) se vede firma deasupra meselor.

Iluminatul folosește suprafețe autoluminoase și pete aditive reglate prin `night`. Umbrele de contact sunt aproximări pe sol. Numai scena cu terasa și ansamblul portalurilor pot proiecta umbre de la luminile integratorului. Petele, contactul și detaliile instanțiate selectate în funcție de cameră sunt excluse din export prin `noExport`. În `low` și în cadrele aeriene se păstrează volumele principale. În `high` apar succesiv grilele mașinilor, frunzișul fin, prinderile, roțile și obiectele de pe mese. La limitele de distanță se poate observa schimbarea detaliilor.

## Probă proprie

Cu Three.js rezolvat din dependențele proiectului, rulează `node --test festival/sectors/edge/edge.test.js` din rădăcină. Proba a trecut local cu Node.js 26.14.0 și Three.js r180. Verifică limitele triunghiurilor și ale efectelor, trecerile cu raze la înălțimea de 1,6 m, revenirea în timp, lumina, schimbarea ediției, nivelul de detaliu și păstrarea editărilor. Pentru fiecare portal, razele la centru și la ±5 m trec, iar cele la ±10 m întâlnesc gardul.

Pentru sămânța 2026 au rezultat 834 de mașini. Am numărat toate obiectele vizibile din sector înainte de eliminarea celor din afara cadrului, fără treceri suplimentare de umbre.

| Poziția camerei | Obiecte desenabile | Triunghiuri |
| --- | ---: | ---: |
| Aerian sau calitate redusă | 33 | 74.478 |
| Terasă | 38 | 82.334 |
| Arbori în vest | 38 | 87.322 |
| Parcare | 37 | 87.342 |

Aceste valori depind de distribuția aleatoare și de poziția camerei. Am verificat compoziția prin proiecții locale simplificate pe CPU. Nu am măsurat cadre pe secundă, exportul GLB, aspectul în randarea integrată sau umbrele globale. Sectorul nu include telefoane ori alerte. Proba de preluare selectivă rămâne la integrarea produsului.
