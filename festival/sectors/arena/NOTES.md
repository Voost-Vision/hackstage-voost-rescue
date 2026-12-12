# Arena și Scena Centrală · exercițiu de reconstrucție 3D

Propunere de decor pentru filmul Voost Rescue Mesh, la scara de un metru pe unitate. Cotele, terasele, amprentele, grafica și numele de spectacol „Eclipsă” și „Maree” sunt ale decorului. Pozițiile se raportează la [convenția platoului](../../CONTRACT.md). Modelul nu oferă orientare în teren, capacități, acoperire radio sau localizări de incidente.

## Repere și surse

Consultare vizuală la 12 decembrie 2026. Drepturile asupra paginilor și fotografiilor rămân la titulari. Am folosit doar observații despre volum, ritm și context. Nicio hartă, fotografie, siglă, textură, bucată de cod sau machetă a organizatorilor nu este inclusă în decor.

| Reper public | Ediție | Observație folosită | Limită |
| --- | --- | --- | --- |
| [Harta Nibiru](https://nibiru.net/harta) și [prezentarea parcului](https://nibiru.net/despre) | Parc 2026 | Incintă de concert distinctă de spațiul promenadei, fațade joase și palmieri | Fără extragerea hărții. Delimitarea metrică vine din contract. |
| [Nibiru Arena](https://nibiru.net/location/nibiru-arena) și [fotografiile spectacolelor de vară](https://nibiru.net/article/nibiru-brings-immersive-shows-to-the-romanian-riviera) | Parc 2026 | Ecran circular, coroane de lumină, aripi LED oblice, balcoane laterale | Diametrul, numărul de ecrane, consolele și spatele scenei sunt estimate. |
| [Promenada](https://nibiru.net/promenada) și [galeria Nibiru](https://nibiru.net/) | Parc 2026 | Scenă deschisă cu semicerc, turnuri verticale, ecrane în trepte și lumină caldă | Nuanțele, proporțiile și orientarea exactă sunt ale propunerii. |
| [Prezentarea Beach, Please!](https://beach-please.ro/about) | Festival 8–12 iulie 2026 | Contextul ediției de festival | Echivalarea Scenei Centrale cu Essence este o ipoteză a decorului. Sursele consultate nu confirmă identitatea celor două configurații. |

## Cote și filmare

| Decor | Pivot frontal X, Z | Podium și înălțime de la pavaj | Public liber X, Z |
| --- | --- | --- | --- |
| Arena, privire spre nord | 54, 155 | 96 × 29 m, podea la 2,45 m, disc LED Ø 28,90 m, vârf la circa 35,5 m | [17, 91] × [78, 143] m |
| Scena Centrală, privire spre sud-vest | 221, −142 | 46 × 16 m, podea la 1,90 m, 17 panouri și 46 de lamele, vârf la circa 22 m | [177, 214] × [−125, −107] m |

Ambele piețe sunt pavate la Y = 0,025 m. Cele șapte grupuri editabile au pivotul pe pavaj. Se pot repoziționa separat scenele, cele două galerii laterale ale Arenei, porticul și cele două terase ale Scenei Centrale. Înălțimea unui nivel este 4,10 m. Un modul de fațadă are 8 m. Cei 17 palmieri folosesc două niveluri de detaliu. În modul de calitate ridicată detaliile apropiate apar la mai puțin de 185 m de pivotul grupului.

În `festival` apar segmentele de barieră și crește ritmul spectacolului. În `park` rămân cele două scene permanente și terasele. Mulțimea este furnizată separat. Eclipsa în cyan și violet și apusul coral au grafică generată matematic. Halourile, conurile, petele de lumină și umbrele de contact sunt efecte transparente marcate `noExport`. Exportul GLB poate păstra cadrul static al ecranelor. Animația se rulează prin modulul sectorului.

Pentru un cadru frontal de noapte la 16:9 și un unghi vertical de 54°, camera de la (54, 4, 91) privește spre (54, 13, 157). La Scena Centrală, camera de la (192, 2, −114) privește spre (221, 9, −142). Pentru survol de zi, punctele de plecare sunt (47, 72, 16) și (153, 48, −90). Coordonatele sunt în ordinea X, Y, Z.

## Probă proprie și limite

Din directorul sectorului, cu dependența proiectului instalată, rulează `node --test arena.test.mjs`. Cele cinci probe verifică amprentele și intersecția triunghiurilor cu spațiul publicului, datele geometriei și efectele, costul și variantele, revenirea în timp și editarea, respectiv stabilitatea centrului ecranului și culorile de bază. Pozițiile manuale ulterioare nu sunt limitate de aceste teste.

| Festival noaptea, fără eliminarea obiectelor din afara cadrului | Triunghiuri | Apeluri de desenare estimate |
| --- | ---: | ---: |
| Toate grupurile forțate la detaliu apropiat | 65 000 | 51 |
| Detaliu redus | 28 124 | 44 |

Numărătoarea include instanțele și efectele pentru o trecere de culoare. Nu estimează costul umbrelor globale, postprocesarea sau cadrele pe secundă.

Verificare vizuală locală în Chrome 158 cu WebGL, la 600 × 340 pixeli pe cadru, cu iluminare simplă de probă. Am verificat frontal ambele scene noaptea, survolul de zi și vederi oblice ale teraselor. Pentru export am folosit `GLTFExporter` cu `binary` și `onlyVisible`, ascunzând efectele marcate. La 4 s, `festival`, noapte 0,45, calitate ridicată, cameră la origine și generator constant 0,5, `GLTFLoader` a reîncărcat 30 din 30 de obiecte grafice, dintre care cinci cu textură, cu 17 instanțe de palmier în total. Centrul UV al discului a rămas la (0,5, 0,5). Proba privește numai sectorul separat. Integrarea cu mulțimea, iluminarea finală și proba de preluare pe două telefoane rămân în afara acestei verificări.

## Contribuții și licențe

OpenAI Codex a creat în acest sector geometria, literele, textele, grafica ecranelor, texturile, animația, datele sintetice și probele. Singura dependență a decorului este [Three.js 0.180.0](https://www.npmjs.com/package/three/v/0.180.0), sub [licența MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE), declarată deja în proiect. Exportatorul și importatorul de probă provin din același pachet. Testele folosesc Node.js 26.14.0 cu modulele standard de testare și aserțiuni. Nicio dependență de rețea la vizionare și niciun set de date despre participanți.
