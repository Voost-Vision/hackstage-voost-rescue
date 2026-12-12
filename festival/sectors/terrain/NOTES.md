# Litoralul · Exercițiu · Reconstrucție 3D

Propunere de decor comun pentru festivalul din 8–12 iulie 2026 și parcul de vară din 2026. Tot ce se vede în afara incintei este o interpretare pentru film. Pozițiile din scenă nu permit orientarea pe teren.

[Măsurătorile reviziei după 76b3792](MASURATORI.md) includ fotografiile, timpii, citirile în pixeli, calculele, ipotezele, limitele și drepturile. Revizia privește epava, Obeliscul, digurile, apa, plaja și solul din incintă.

## Repere și surse

Consultare la 12 decembrie 2026. Geometria, materialele, texturile și animația sunt create procedural în acest sector. Datele geografice susțin pozițiile unor repere și estimarea profilului litoral. Vizionarea nu încarcă fișiere externe.

| Sursă și ediție | Ce am reținut | Drepturi și limite |
| --- | --- | --- |
| [Contractul sectoarelor](../../CONTRACT.md), versiunea 8fb65e9 | Axe, unități, dreptunghiurile rezervate, calea ferată, cele două variante | Convenții ale echipei. Originea și amplasamentele sunt ipoteze de lucru. |
| Calibrarea ansamblului din `festival/geo.js` și `festival/SURSE.md`, versiunea 47b0244 | Axa −Z are azimutul 22,81°. Centrul scenei e la aproximativ 192 m vest și 303 m nord față de reperul public. | Convenție a ansamblului derivată din segmentul cadastral de control, cu incertitudine de poziție și orientare. |
| [NIBIRU, Cum ajungi](https://nibiru.net/cum-ajungi) și [destinația asociată](https://maps.app.goo.gl/naiGK9dFFoncGNcJ6) | Litoral între Costinești și Tuzla, acces feroviar și rutier. Redirecționarea indică 43,9618116° N, 28,645624° E. | Pagini publice, drepturi rezervate. Am verificat destinația, fără a prelua hărți, fotografii ori itinerarii. |
| [Hartă](https://nibiru.net/harta), [Despre NIBIRU](https://nibiru.net/despre), [Beach, Please!](https://beach-please.ro/about) | Stațiune, parc și festival în aceeași zonă. Pagina hărții oferă vederi 2D și 3D. Paginile anunță și 2027, ediție exclusă din scenă. | Drepturi rezervate. Consultare a informațiilor publice, fără extragerea materialelor sau măsurători din harta interactivă. |
| [Zanaga et al., 2022, ESA WorldCover 10 m 2021 v200](https://doi.org/10.5281/zenodo.7254221), dala N42E027 | Control istoric prin clasa 80, apă permanentă | [CC BY 4.0](https://esa-worldcover.org/en/data-access). © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. |
| [Sentinel-2B L2A, 10 iulie 2026, 09:07 UTC](https://earth-search.aws.element84.com/v1/collections/sentinel-2-c1-l2a/items/S2B_T35TPJ_20260710T090701_L2A), procesare 05.12, strat SCL de 20 m | Control în timpul festivalului prin clasa 6, apă | Contains modified Copernicus Sentinel data (2026). [Condiții de utilizare Sentinel](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice). Eșantioane de clasificare, fără raster redistribuit. |
| [Three.js 0.180.0](https://www.npmjs.com/package/three/v/0.180.0) din proiect | Geometrie, materiale, instanțiere, fragmente standard pentru ceață și conversia culorii | MIT, © 2010–2025 three.js authors. Singura dependență a sectorului. |

OpenAI Codex a scris codul, shaderul, proba și această notă și a calculat transectele. Pentru citirea punctuală a datelor publice s-au folosit local Python 3.12.3, Pillow 10.2.0, NumPy 1.26.4 și Requests 2.31.0. Nu sunt necesare la vizionare sau la rularea probei. Niciun model, cadru, textură, date personale sau date radio importate.

## Unde începe apa

Am aplicat calibrarea din 47b0244 doar pentru verificarea geografică. Pentru fiecare Z am mers de la X = −400 m spre +X cu pas de 5 m. Am reținut primul X de la care zece citiri la intervale de 10 m în WorldCover sau cinci citiri la intervale de 20 m în SCL au indicat apă. Pentru WorldCover am folosit grila WGS84. Pentru SCL am convertit în UTM 35N, cu reperul din link la aproximativ E 632022 m, N 4868948 m. Rotunjirea în metri permite repetarea calculelor. Clasificarea apei la contactul cu nisipul și spuma poate deplasa trecerea cu zeci de metri sau mai mult.

| Z local (m) | X WorldCover 2021 (m) | X Sentinel-2 2026 (m) | X decor (m) |
| ---: | ---: | ---: | ---: |
| −400 | 630 | 700 | 665 |
| −200 | 550 | 585 | 571 |
| 0 | 515 | 535 | 525 |
| 200 | 470 | 495 | 479 |
| 400 | 345 | 415 | 379 |

Am trasat manual o curbă prin banda estimată și am netezit promontoriile. În grila calibrată, la Z = 0 apa începe în decor la aproximativ 265 m de limita estică a incintei. A lua destinația din link drept centrul scenei și a citi +X ca est geografic ar plasa în mod eronat apa pe platou. Diferențele dintre cele două clasificări nu măsoară eroziunea. La nord de aceste secțiuni continuarea spre orizont este artistică.

## Costinești și Schitu în vara 2026

[Strategia de dezvoltare locală 2021–2027 a Primăriei Costinești](https://primariacostinesti.ro/storage/2026/04/SDL2021_2027-Comuna-Costinesti_Judetul-Constanta.pdf) documentează cele două opriri feroviare și parcul la sud de Costinești Tabără (p. 31), apoi Obeliscul de 18,5 m, epava, lacul, Golful Francezului și mănăstirea (p. 115). [Apele Române, reducerea eroziunii, faza II](https://rowater.ro/activitatea-institutiei/proiecte/proiecte-in-curs-de-implementare/reducerea-si-reabilitarea-zonei-costiere/) descrie proiectul cu diguri și înnisipări, iar [Apele Române, licitațiile din 2026](https://rowater.ro/activitatea-institutiei/licitatii/plaje/) identifică sectoare de plajă la Costinești. Aceste documente confirmă tipurile de zone. Nu stabilesc inventarul instalațiilor sau ce porțiuni erau deschise în fiecare zi din iulie.

### Repere punctuale

Punctele sunt în ordinea latitudine N, longitudine E. Pentru a obține X și Z am inversat rotația și translația din [geo.js](../../geo.js), cu centrul la aproximativ 43,964539 N, 28,643226 E. [Proba](verify.mjs) verifică revenirea la coordonatele publice după rotunjirea la metru. Această verificare măsoară doar calculul. Sursele de mai jos sunt fișe publice secundare consultate pe 12 decembrie 2026. Pot indica un punct convenabil din vecinătate, la zeci de metri de obiect. Nu sunt ridicări topografice.

| Reper și sursă | N, E în grade | X, Z în metri | Ce apare în model |
| --- | --- | --- | --- |
| [Epava Evangelia](https://mapcarta.com/W31137490) | 43.96068, 28.65068 | 718, 163 | Două fragmente pe 131,5 × 17,47 m, prova spre uscat, axă la 26° față de +X, degradare estimată. |
| [Reperul de la dig](https://constanta.guide/costinesti/ce-explorez/epava-evangelia/) | 43.96135, 28.64755 | 457, 192 | Fișa descrie țărmul, lungimea inițială de 131,5 m și ruptura. Punctul e la circa 263 m de cel al epavei. Am folosit poziția din larg pentru corpul navei. |
| [Obeliscul](https://constanta.guide/costinesti/ce-explorez/obeliscul/) | 43.94667, 28.63746 | 343, 2010 | Două ramuri continue și patru arce mediane. Înălțime 18,5 m, deschidere modelată 5,84 m. |
| [Lacul Costinești](https://constanta.guide/costinesti/ce-explorez/lacul-costinesti/) | 43.94627, 28.63451 | 142, 2142 | Oglindă de apă de circa 7,23 ha în decor, canal de 20 m lățime, pod și pontoane. Fișa indică circa 7 ha, canalul, terasele, vilele și teatrul. |
| [Parcul de distracții](https://mapcarta.com/W226370787) | 43.94638, 28.63086 | −133, 2245 | Un carusel în acest punct. Parcul de 96 × 88 m, jocurile și culorile sunt recuzită. Prezența fiecărei atracții în 2026 este neconfirmată. |
| [Terasa de lângă teatru](https://constanta.guide/costinesti/unde-mananc/terasa-for-you/) | 43.94476, 28.63416 | 181, 2308 | Terasă generică, teatru în evantai la circa 48 m spre sud-vestul grilei. Poziția teatrului este estimată. |
| [Zona Forum](https://amfostacolo.ro/hotel9.php?d=forum-hotel--costinesti&id=702) | 43.941407, 28.637155 | 547, 2558 | Front în trepte cu balcoane și bazin. Trei volume de 6–8 etaje alese pentru siluetă, fără firme. |
| [Sfânta Elena de la Mare](https://constanta.guide/costinesti/ce-explorez/manastirea-sfanta-elena-de-la-mare/) | 43.92339, 28.63413 | 1099, 4498 | Siluetă cu două turle pe marginea sudică a decorului. Amprenta curții și proporțiile sunt estimări. |

Coordonatele de pe Mapcarta sunt atribuite © [contributorilor OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL 1.0. Am consultat două puncte descriptive, fără contururi, hărți, trasee sau baze de date importate. Pentru paginile editoriale, municipale și ale administrațiilor de apă, drepturile rămân ale titularilor. Am folosit fapte și dimensiuni publice. Nu se redistribuie materialele lor.

### Controlul litoralului din sud

Am eșantionat în memorie clasa 6 din același SCL Sentinel-2B din 10 iulie 2026, cu pas de 5 m pe X. Pentru o repetare aproximativă, originea grilei este la E 631823, N 4869247 în UTM 35N, unghiul local corectat pentru convergență fiind circa 21,66°. X-ul din tabel indică începutul intervalului marin dominant, ignorând apa izolată din lac și întreruperile de la diguri. Pixelii de 20 m pot rata plaje înguste, canalul sau apa puțin adâncă. Datele au ghidat o linie simplificată, cu malul lagunei desenat separat. Nu se deduc cote din clasificare.

| Z local (m) | X apă marină în SCL (m) | X decor (m) |
| ---: | ---: | ---: |
| 1000 | 245 | 233 |
| 1600 | 290 | 295 |
| 1800 | 390 | 391 |
| 2000 | 460 | 459 |
| 2200 | 550 | 555 |
| 2500 | 670 | 671 |
| 2700 | 750 | 732 |
| 3100 | 585 | 587 |
| 3600 | 655 | 653 |
| 4200 | 1110 | 1100 |
| 4500 | 1225 | 1225 |

[Secțiunile comune](sections.js) aliniază faleza, nisipul, apa, promenada și podul. Marea și lacul sunt la Y = −7 m. Profilul central se aplatizează sub Obelisc. În zona golfului din sud, faleza urcă până la aproximativ 13 m față de apă. Cele șase diguri și brațul transversal urmează aproximativ axele din TCI. Cotele, treptele, vegetația și lățimile plajelor sunt interpretări. Străzile, parcelele, iluminatul și clădirile comune sunt procedurale. Densitatea scade în Schitu. Nu s-au verificat individual clădirile, starea din fiecare zi sau toate instalațiile sezoniere.

## Integrare și filmare

Se păstrează cele șase grupuri editabile, denumirile și pivoții. Apa, lacul și epava țin de teren. Obeliscul, promenada, parcul și clădirile țin de stațiune. Mutarea separată a grupurilor poate desface îmbinările. Platoul de 520 × 400 m, campingul X [−260, 260], Z [−380, −195], parcarea și platforma din vest X [−465, −333], Z [−357, 180] rămân libere în sectorul de teren. După integrare, calea ferată de la X = −285 continuă între aceste zone. Cinci raze de control intersectează terasamentul între Z = −470 și −193. Cele două peroane și curbura căii ferate spre sud sunt schematice.

Grupurile de vile, copaci și terase folosesc instanțe și praguri de distanță. Dinspre festival rămân siluetele principale. La altitudine mare reapar cartierele. Schimbarea nivelului de detaliu este discretă și se poate vedea la traversarea pragului. Materialele ferestrelor, felinarelor, caruselelor și monumentului reacționează la lumina studioului. GLB va include detaliile vizibile la momentul exportului. Valurile și petele aditive sunt excluse, cu un strat static de apă păstrat.

[Șase cadre în formatul studioului](shots.js), incluse în meniul „Costinești și Schitu”. Pozițiile și țintele sunt în metri X, Y, Z în scena nemodificată. Unghiurile sunt verticale.

| Cadru | Cameră | Țintă | Unghi |
| --- | --- | --- | ---: |
| Epava | 781, 30, 39 | 718, 1, 163 | 38° |
| Obeliscul | 385, 8.5, 2020 | 343, 9.25, 2010 | 33° |
| Lacul | 391, 186, 2263 | 142, −7, 2142 | 55° |
| Podul | 325, 6.5, 2094 | 302, 2.4, 1992 | 52° |
| Caruselele | −20, 54, 2331 | −133, 6, 2245 | 43° |
| Faleza sudică | 674, 68, 2630 | 547, 12, 2558 | 40° |

## Probă proprie și contribuții

OpenAI Codex a extins geometria, texturile procedurale, iluminatul, verificările, documentația și calculul pozițiilor în acest sector. Three.js 0.180.0, MIT, rămâne singura bibliotecă în execuție. Eșantionarea suplimentară a folosit Python, Requests și Pillow, fără raster salvat în proiect. Contains modified Copernicus Sentinel data (2026).

În directorul sectorului, cu Three.js instalat, rulează pe rând `nice -n 17 taskset -c 7 node verify.mjs`, apoi aceeași comandă cu argumentele `0`, `0.5` și `0.999`, separat. Proba standard pornește de la 4325. Celelalte trei fixează extragerile generatorului furnizat sectorului. Textura de oxid are propriul generator determinist.

În Node 26.14.0 au trecut cele patru probe. Am verificat 748 de raze verticale în zonele rezervate, limitele triunghiurilor și instanțelor, profilul apei, cotele lacului și podului, calibrarea a șase puncte, revenirea animației, ambele ediții și păstrarea editărilor. Pentru fiecare cadru, la ambele niveluri de detaliu, raza centrală intersectează întâi reperul dorit dintre suprafețele opace vizibile. Am parcurs și axa Z din 45 în 45 m cu camera la X = 150, Y = 14.

Pe sămânța standard, la festival, noaptea, Y = 1,67, sunt 45 de loturi și 70 482 de triunghiuri. La lac sunt 52 de loturi și 80 918 de triunghiuri. Maximele în cele patru serii sunt 54 de loturi și 88 792 de triunghiuri, înainte de eliminarea obiectelor din afara cadrului. Nu sunt măsurători de timp sau cadre pe secundă. Probele vizuale și rezultatele exporturilor întregului decor sunt în [ghidul studioului](../../README.md#probe-efectuate).

În revizie am verificat suplimentar pivoții și ordinea grupurilor, ariile triunghiurilor la repere și diguri, deschiderea magaziilor, ruptura și pupa, dimensiunile și golurile Obeliscului, continuitatea apei statice la canal și încadrarea completă a ambelor siluete la 16:9. Proiecții simple de control în memorie, fără randare completă a studioului. Comparativ cu baza, în proba standard sunt 1 440 de triunghiuri în plus și același număr de loturi.

La comparația în memorie cu `76b3792`, folosind sămânța calculată de studio din `terrain`, toate cele 63 de loturi și-au păstrat numele și ordinea. Generatorul a ajuns la aceeași stare finală. Am verificat pozițiile vârfurilor și matricile instanțelor. Diferă apa statică, îmbinarea canalului sub valuri, epava, digurile și pietrele lor, monumentul și luminile de la bază. Cele două camere pentru repere și-au păstrat cheile și au primit încadrări noi.

Am compilat și legat shaderul de apă cu fragmentele Three.js și ceață exponențială, într-un context software OpenGL ES 3.2, Mesa 25.2.8, cu conversie de ieșire liniară. Am probat separat în memorie [exportul proiectului](../../exports.js) numai pe teren, cu Node, înlocuitori temporari pentru FileReader și canvas și codare PNG prin zlib. [Khronos glTF Validator 2.0.0-dev.3.10](https://www.npmjs.com/package/gltf-validator/v/2.0.0-dev.3.10), Apache-2.0, din dependențele de test ale studioului, a raportat zero erori și zero avertismente în ambele variante. Au rămas mesajele informative `UNSUPPORTED_EXTENSION` și `UNUSED_OBJECT`. Aceste probe punctuale nu măsoară performanța WebGL sau rezultatul pe telefon. Nu am rulat proba cu alerte și nu am folosit radio.
