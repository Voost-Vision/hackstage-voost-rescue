# Arena și Scena Centrală

**Exercițiu · Reconstrucție 3D**

Propunere de decor pentru filmul Voost Rescue Mesh, la scara de un metru pe unitate. Cotele, terasele, amprentele, grafica și numele de spectacol „Eclipsă” și „Maree” sunt ale decorului. Pozițiile se raportează la [convenția platoului](../../CONTRACT.md). Modelul nu oferă orientare în teren, capacități, acoperire radio sau localizări de incidente.

## Repere și surse

Consultare vizuală la 12 decembrie 2026. Drepturile asupra paginilor și fotografiilor rămân la titulari. Am folosit doar observații despre volum, ritm și context. Nicio hartă, fotografie, siglă, textură, bucată de cod sau machetă a organizatorilor nu este inclusă în decor.

| Reper public | Ediție | Observație folosită | Limită |
| --- | --- | --- | --- |
| [Harta Nibiru](https://nibiru.net/harta) și [prezentarea parcului](https://nibiru.net/despre) | Parc 2026 | Incintă de concert distinctă de spațiul promenadei, fațade joase și palmieri | Fără extragerea hărții. Delimitarea metrică vine din contract. |
| [Nibiru Arena](https://nibiru.net/location/nibiru-arena) și [fotografiile spectacolelor de vară](https://nibiru.net/article/nibiru-brings-immersive-shows-to-the-romanian-riviera) | Parc 2026 | Ecran circular, coroane de lumină, aripi LED oblice, balcoane laterale | Diametrul, numărul de ecrane, consolele și spatele scenei sunt estimate. |
| [Promenada](https://nibiru.net/promenada) și [galeria Nibiru](https://nibiru.net/) | Parc 2026 | Scenă deschisă cu semicerc, turnuri verticale, ecrane în trepte și lumină caldă | Nuanțele, proporțiile și orientarea exactă sunt ale propunerii. |
| [Prezentarea Beach, Please!](https://beach-please.ro/about) | Festival 8–12 iulie 2026 | Contextul ediției de festival | Echivalarea Scenei Centrale cu Essence este o ipoteză a decorului. Sursele consultate nu confirmă identitatea celor două configurații. |

## Comparație numerică cu 76b3792

[Fișa de calibrare](CALIBRARE.md) conține cele șapte surse oficiale, citirile în pixeli, camerele, ipotezele, erorile pe fiecare cadru și pașii de reproducere. [Datele proprii](cadre.mjs) separă 56 de repere pentru camere de 118 observații pe care le comparăm după proiecție. [Versiunea de bază](referinta-76b3792.json) a fost extrasă din geometria nemodificată. Calculul se repetă fără acces la materialele protejate.

În fotografia Rock Days, eroarea de reproiecție (RMSE) a limitelor discului scade de la 89,81 la 6,60 px. În filmarea Scenei Centrale la 00:09, eroarea arcului scade de la 36,22 la 14,29 px. La 00:06 în montajul Arenei, eroarea colțurilor dinspre disc **crește** de la 35,07 la 44,91 px la focala aleasă. Rezultatul pentru acele colțuri depinde de focala presupusă. Modelul păstrează o singură geometrie pentru cele două ediții.

## Comparația vizuală anterioară, din aceeași zi

Am verificat în memorie fotografiile și cadrele MP4 de mai jos. Pentru YouTube am verificat miniaturile temporale publice din bara de redare, la pas de 10 s pentru F3 și F4 și 5 s pentru P1. Marcajele YouTube indică poziția nominală a miniaturii. [Fișa filmărilor](../evidence/NOTES.md) documentează separat vizionarea echipei.

| Sursă și perioadă | Ce se vede | Încredere și alegere |
| --- | --- | --- |
| [Arena, montaj oficial](https://cdn.nibiru.net/media/nibiru/events/homepage/NIBIRU_ARENAf_compressed.mp4), 00:06 și 00:09, [vedere frontală 2026](https://cdn.nibiru.net/media/nibiru/events/nibiru-arena-real-2026.webp), [Rock Days 2026](https://cdn.nibiru.net/assets/events/recap-2026/rockdays/rockdays-04.webp) | Lângă disc se văd trei benzi orizontale pe fiecare parte. Benzile se întorc spre fundal lângă disc, iar cea de jos ajunge cel mai departe în lateral. Deasupra lor se disting suporturi cu boxe suspendate. | Ridicată pentru siluetă, medie pentru adâncime. Am înlocuit cele șase panouri verticale pe parte cu trei rânduri separate, fiecare cu o întoarcere. Am coborât linia aripilor sub centrul discului și am păstrat câte un turn de sunet pe parte. |
| [F3, festival, 29:00](https://www.youtube.com/watch?v=pWHUsciZ4fw&t=1740s) și [P1, parc, 04:00](https://www.youtube.com/watch?v=kVhYGEP0FzM&t=240s) | Discul se recunoaște în ambele perioade. În survol se văd și benzile laterale. | Ridicată pentru disc. Păstrăm aripile comune ca estimare. Miniatura din iulie nu permite numărarea panourilor. |
| [Promenadă, recapitulare 2026](https://nibiru.net/promenada/recap-2026/promenada_07_drone_night_lasers.webp), [montajul organizatorului](https://cdn.nibiru.net/assets/about/divertisment.mp4) la 00:09 și 00:10, [P1, parc, 01:25](https://www.youtube.com/watch?v=kVhYGEP0FzM&t=85s) | Fotografia frontală arată două turnuri înalte lângă un fronton arcuit, două mai scunde în exterior, ecrane late jos, benzi înguste în profunzime și trepte pe ax. În clip se disting grinda peste deschidere și reflectoarele. În survol se vede volumul acoperit din colț. | Ridicată pentru silueta din fotografie, medie pentru asocierea cu parcul după festival. Am înlocuit evantaiul de lamele cu o boltă adâncă de 14 m, fronton LED, portal, turnuri, scară și ecrane retrase. Datele exacte ale spectacolelor din montaj și fotografie lipsesc. |
| [Essence pe planul din iulie](https://static.infomusic.ro/media/2026/07/harta-beach-please-2026-scene.jpg), F4, festival, [06:00](https://www.youtube.com/watch?v=85l-A5BpeW4&t=360s), [15:10](https://www.youtube.com/watch?v=85l-A5BpeW4&t=910s), [16:00](https://www.youtube.com/watch?v=85l-A5BpeW4&t=960s) | Dinspre scenă se văd o prelungire scurtă cu lămpi pe margini, monitoare înclinate și o structură laterală cu panou vertical. | Medie pentru detaliile de avanscenă. Am inclus platforma, lămpile și monitoarele. Numărul, înălțimea și pozițiile lor sunt interpretări. |

**S-a schimbat scena estică între ediții?** Nu am putut stabili o diferență de structură. F4 arată avanscena dinspre interpreți, iar fotografia promenadei arată o scară spre o platformă joasă. Aceste vederi sunt compatibile. Lipsesc două vederi frontale datate care să permită compararea fațadelor. Folosim un singur ansamblu estimat la același pivot pentru Essence și Centrală. Numele de pe planuri nu dovedesc identitatea construcțiilor. Barierele și ritmul luminilor sunt alegeri de spectacol ale simulatorului.

## Cote și filmare

| Decor | Pivot frontal X, Z | Podium și înălțime de la pavaj | Public liber X, Z |
| --- | --- | --- | --- |
| Arena, privire spre nord | 54, 155 | 96 × 29 m, podea la 2,45 m, disc LED Ø 18,60 m, coroană de 27,40 × 24,50 m, vârf cu proiectoare la 27,40 m | [17, 91] × [78, 143] m |
| Scena Centrală, privire spre sud-vest | 221, −142 | 46 × 16 m, podea la 1,90 m, 13 panouri dreptunghiulare, fronton de 17 m lățime și două arce laterale, vârf la 20,64 m | [177, 214] × [−125, −107] m |

Ambele piețe sunt pavate la Y = 0,025 m. Cele șapte grupuri editabile au pivotul pe pavaj. Se pot repoziționa separat scenele, cele două galerii laterale ale Arenei, porticul și cele două terase ale Scenei Centrale. Înălțimea unui nivel este 4,10 m. Un modul de fațadă are 8 m. Cei 17 palmieri folosesc două niveluri de detaliu. În modul de calitate ridicată detaliile apropiate apar la mai puțin de 185 m de pivotul grupului.

În `festival` apar segmentele de barieră și crește ritmul spectacolului. În `park` rămân cele două scene și terasele. Mulțimea este furnizată separat. Eclipsa în cyan și violet, benzile albastre, chihlimbar și albe, arcele portocalii și apusul coral au grafică generată matematic. Halourile, conurile, petele de lumină și umbrele de contact sunt efecte transparente marcate `noExport`. Exportul GLB poate păstra cadrul static al ecranelor. Animația se rulează prin modulul sectorului.

Pentru un cadru frontal de noapte la 16:9 și un unghi vertical de 54°, camera de la (54, 4, 91) privește spre (54, 13, 157). La Scena Centrală, camera de la (192, 2, −114) privește spre (221, 9, −142). Pentru survol de zi, punctele de plecare sunt (47, 72, 16) și (153, 48, −90). Coordonatele sunt în ordinea X, Y, Z.

## Probă proprie și limite

Din directorul sectorului, cu dependența proiectului instalată, rulează `nice -n 17 taskset -c 6 node --test --test-concurrency=1 *.test.mjs` pe HP Forge. Primele cinci probe verifică amprentele și intersecția triunghiurilor cu spațiul publicului, datele geometriei și efectele, costul și variantele, revenirea în timp și editarea, respectiv stabilitatea centrului ecranului și culorile de bază. Următoarele două probe verifică forma și retragerea benzilor și trasează raze către ecrane din pozițiile camerelor Arena, Essence și Centrală. Testăm încadrarea la 16:9 și ocluziunea în fiecare grup de scenă, fără mulțime sau alte sectoare. Pozițiile manuale ulterioare nu sunt limitate de aceste teste. Verificăm și ordinea celor șapte grupuri, pivoții, metalul coroanei și trecerile de culoare. Cele patru probe de comparație verifică o cameră sintetică independentă, efectul unei citiri greșite în afara calibrării, reperele inițiale și proiecțiile celor șapte cadre.

| Festival noaptea, fără eliminarea obiectelor din afara cadrului | Triunghiuri | Apeluri de desenare estimate |
| --- | ---: | ---: |
| Toate grupurile forțate la detaliu apropiat | 66 482 | 53 |
| Detaliu redus | 32 294 | 46 |

Numărătoarea include instanțele și efectele pentru o trecere de culoare. Nu estimează costul umbrelor globale, postprocesarea sau cadrele pe secundă.

**Probă istorică, înainte de revizuirea scenelor** (commit `a3eca61`). Verificare vizuală locală în Chrome 158 cu WebGL, la 600 × 340 pixeli pe cadru, cu iluminare simplă de probă. Am verificat frontal ambele scene noaptea, survolul de zi și vederi oblice ale teraselor. Pentru export am folosit `GLTFExporter` cu `binary` și `onlyVisible`, ascunzând efectele marcate. La 4 s, `festival`, noapte 0,45, calitate ridicată, cameră la origine și generator constant 0,5, `GLTFLoader` a reîncărcat 30 din 30 de obiecte grafice, dintre care cinci cu textură, cu 17 instanțe de palmier în total. Centrul UV al discului a rămas la (0,5, 0,5). Proba privește numai sectorul separat. Integrarea cu mulțimea, iluminarea finală și proba de preluare pe două telefoane rămân în afara acestei verificări.

**Proba actuală.** Cele 13 teste Node trec. Am inspectat proiecții mici în memorie, cu un desen simplificat al triunghiurilor și texturilor pe procesor, fără iluminarea și postprocesarea studioului. Am verificat separat în memorie exportul acestui sector prin [funcția de integrare](../../exports.js), la 4 s, noapte 0,45, calitate ridicată, cameră la (115, 9, 0) și generator constant 0,5. Pentru funcțiile browserului am folosit adaptoare locale de probă și Pillow pentru codarea PNG. Am verificat antetul GLB, lungimea, inventarul, cele patru imagini PNG integrate și excluderea efectelor. Au rezultat 31 de geometrii exportate la festival și 29 în parc, cu șapte materiale și cele șapte grupuri ale editorului în ambele variante. Nu am repetat WebGL, reîncărcarea GLB, validarea ansamblului sau proba cu două telefoane. Sectorul nu transmite alerte.

## Contribuții și licențe

OpenAI Codex a comparat cadrele, a adaptat geometria originală și a creat în acest sector geometria, literele, textele, grafica ecranelor, texturile, animația, datele sintetice și probele. Singura dependență a decorului este [Three.js 0.180.0](https://www.npmjs.com/package/three/v/0.180.0), sub [licența MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE), declarată deja în proiect. Exportatorul și importatorul de probă provin din același pachet. Testele folosesc Node.js 26.14.0 cu modulele standard de testare și aserțiuni. Instrumentele pentru măsurători, edițiile și licențele sunt în [fișa de calibrare](CALIBRARE.md#proveniență-și-contribuție). Nicio dependență de rețea la vizionare și niciun set de date despre participanți.
