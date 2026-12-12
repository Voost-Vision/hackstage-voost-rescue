# Voost Rescue Mesh · studio de filmare

**Exercițiu · Reconstrucție 3D · Fără date radio**

Propunere vizuală pentru Radu. Cele două variante reprezintă festivalul Beach, Please! din iulie 2026 și parcul de vară NIBIRU după festival. Toată figurația este simulată. Acest decor estimativ nu servește la orientare sau intervenții și nu constituie o hartă oficială.

## Studioul public

[Parc · 12 s](https://voost-rescue-studio.ioan-cristian427.workers.dev/) · [Festival · 16 s](https://voost-rescue-studio.ioan-cristian427.workers.dev/festival) · [Promenadă · 9 s](https://voost-rescue-studio.ioan-cristian427.workers.dev/promenada) · [Descarcă pentru utilizare offline](https://voost-rescue-studio.ioan-cristian427.workers.dev/descarca)

Fiecare adresă încarcă direct traseul ales. Apasă **Spațiu** pentru redare sau trage pe imagine ca să explorezi liber. Varianta publică pornește în modul **Fluid**. Poți activa **Detaliu înalt** din **Lumină → Randare**. Pe Mac, deschide fișierul descărcat în Chrome. Pornește în parc și conține tot decorul. Salvează regia în JSON înainte să închizi fila.

Accesul este public, fără autentificare. Cloudflare livrează doar studioul autonom. Editarea, importul și exportul se fac în browser. [Pachetul public și probele](publicare/README.md) sunt separate de filmări și de aplicația radio.

## Prima filmare

Deschide [index.html](index.html) direct în Chrome cu WebGL 2 și accelerare grafică. Fișierul include codul, motorul, stilurile și generatoarele. Funcționează local, fără server, instalare sau internet. Dacă vezi textul sursă în editor, deschide fișierul cu browserul din sistem.

1. Apasă **Spațiu**, apoi **F**. Survolul începe dinspre mare și se termină la scenă. Revii cu **F**, **Esc** sau dublu clic.
2. Schimbă în **NIBIRU · vara 2026**. Scena mare temporară și publicul ei dispar. Vezi planetele pe peluză. Încearcă **Noapte**, apoi **Arenă**. Pentru survolul parcului încarcă [regie-parc.json](regie-parc.json) și apasă ▶.
3. Pentru un cadru la 1,70 m, alege **Alee**. În **Decor** selectează un stand, apasă **Încadrează** și modifică poziția sau rotirea. **Restabilește obiectul** revine la starea lui inițială.
4. În **Cameră** memorează două sau mai multe încadrări. Alege durata, verifică mișcarea cu glisorul și apasă **Salvează JSON**. Încarcă fișierul înainte de următoarea sesiune. La închiderea paginii modificările nesalvate se pierd.

![Festival la apus, cu Arena, roata și peluza](poster.jpg)

## Materiale locale

| Probă | Film Full HD, 24 cadre/s, fără sunet | Proiect de pornire |
|---|---|---|
| De pe litoral până la podium, trecere de la apus spre noapte | [Survol · 16 s](build/survol.mp4) | [Festival · 6 cadre](regie-festival.json), lumină fixă pentru reglaje |
| Peste roată și planete spre Arena | [Parcul · 12 s](build/parc.mp4) | [Parc · 6 cadre](regie-parc.json) |
| De-a lungul teraselor, la înălțimea privirii | [Promenada · 9 s](build/promenada.mp4) | [Promenadă · 4 cadre](regie-promenada.json) |

[Studioul deschis](build/studio.jpg) · [Vedere cu nordul în sus](build/vedere.jpg) · [Scena](build/scena.jpg) · [Arena](build/arena-noapte.jpg) · [Planete](build/parc.jpg) · [Roata](build/roata.jpg) · [Standuri](build/standuri.jpg)

Modelele [festivalului](build/decor.glb) și [parcului](build/parc.glb) sunt instantanee statice editabile. Fișierele mari și rapoartele de probă din `build/` sunt locale, ignorate de Git. Pentru vizionarea interactivă este suficient fișierul HTML. Sursele, cele trei proiecte, pagina și [posterul](poster.jpg) se păstrează în Git.

## Comenzi de regie

| Acțiune | Comandă |
|---|---|
| Orbitează în jurul punctului vizat, apropie, schimbă privirea | Trage cu butonul stâng, folosește rotița, trage cu butonul drept. Pe ecran tactil folosește două degete pentru deplasare și apropiere. |
| Deplasează camera | W A S D pe orizontală, E în sus, Q în jos, Shift accelerează. După folosirea unui selector, fă clic în decor înaintea deplasării. |
| Reglează perspectiva | **Cameră** oferă unghiul vertical de 20–90°, înălțimile de 1,70 și 90 m și durate de 4–90 s. **Nord** și **Litoral** oferă două vederi de ansamblu. Pe mobil glisează orizontal lista încadrărilor. |
| Redă sau oprește traseul | ▶ sau Spațiu. **Pauză decor** oprește separat animația. Cadrele memorate se pot reordona sau șterge. F păstrează marcajul de exercițiu. |
| Reglează atmosfera și oamenii | **Lumină** permite zi, apus, noapte și valori intermediare, orientarea soarelui, ceață, expunere și densitate. **Fără oameni** elimină toată figurația. **Fluid** reduce costul grafic. |
| Mută decorul | Dublu clic pe o piesă sau selectare din lista **Decor**. Sunt 69 de grupuri, inclusiv 18 standuri. Translația se exprimă în metri față de poziția inițială, rotirea în grade. |
| Compară alternative | În parc, selectează **Cortul circular** și apasă **Arată** pentru versiunea din planul ilustrat. **Portal** activează o recuzită fictivă în locul terenurilor. **Sport** le restabilește. |
| Păstrează pozițiile | **Salvează JSON** reține camera, cadrele, timpul decorului, durata, ediția, luminile, figurația, sectoarele și obiectele. **Încarcă** validează proiectul și reia traseul de la început. |

**PNG** exportă cadrul la rezoluția de randare curentă. **Video** pornește și oprește o înregistrare locală WebM în timp real. Delimitarea imaginii rămâne cea de la pornire. Schimbarea proporțiilor ferestrei poate introduce margini. Filmarea poate pierde cadre pe sisteme lente. Ambele exporturi includ marcajul și omit comenzile.

**GLB** păstrează poziții, grupuri, materiale, texturi statice și instanțe. Folosește un importator cu suport pentru `EXT_mesh_gpu_instancing`. Sunt excluse figurația, cerul, animația, halourile, o parte dintre detaliile dependente de distanță și efectele realizate în shadere. Unele suprafețe luminate au culorile normalizate pentru glTF. Metadatele scenei păstrează marcajul și atribuirea. Pentru o nouă filmare păstrează și proiectul JSON și studioul. Un program extern nu afișează automat marcajul la randarea GLB.

## Ce susține amplasarea

[Sursele și matricea de încredere](SURSE.md) includ măsurătorile, [34 de momente din opt filmări publice](sectors/evidence/NOTES.md), trei clipuri suplimentare ale organizatorului, [secțiunile prin țărm](sectors/terrain/NOTES.md) și anunțurile 2027, ținute separat. Au fost consultate secvențe publice. Nu am descărcat în masă filme și nu redistribuim cadrele, fotografiile, hărțile sau modelele terților. [Instrumentul pentru analiză cadru cu cadru](sectors/frames/NOTES.md) lucrează pe fișiere locale autorizate.

O unitate în scenă reprezintă 1 m. Centrul estimat este la 43,96454° N și 28,64323° E. Y = 0 este nivelul platoului, iar −Z are azimut aproximativ 22,81°. [Transformarea](geo.js) se aplică [grilei locale](CONTRACT.md). Suprafața de filmare de 520 × 400 m, clădirile, unghiurile de scenă și amplasarea pieselor sunt estimări. Rezultatul este o reconstrucție vizuală stilizată. Nu am făcut fotogrammetrie sau măsurători la fața locului. Asemănarea este mai bună în cadre largi. Figuranții din prim-plan au forme simplificate. Luminile sunt regizate, pot apărea treceri între niveluri de detaliu, iar traseele și editările libere nu previn intersecțiile.

## Refacerea locală

Comenzile pornesc din directorul `festival/`. Instalarea inițială pentru dezvoltare folosește registrul public npm și fișierul de versiuni blocat. Redarea paginii deja construite funcționează și separat. Pentru captură sunt necesare Chrome local și FFmpeg cu libx264 în PATH. Variabila `CHROME` poate indica executabilul browserului.

```sh
npm ci --no-audit --no-fund
npm run build
npm test
node interface.mjs
node validate-model.mjs
node reimport.mjs
node capture.mjs --stills
node capture.mjs
node capture.mjs regie-parc.json
```

Ultima comandă scrie `build/regie.mp4`. Păstrează filmul sub numele dorit înainte de a repeta comanda cu `regie-promenada.json` sau un proiect propriu. Comanda fără argument scrie `build/survol.mp4` și variază automat lumina. Captura avansează scena la pași de 1/24 s și folosește două fire de codare. `--stills` regenerează inclusiv posterul.

```sh
node --test --test-concurrency=1 sectors/arena/arena.test.mjs sectors/edge/edge.test.js sectors/crowd/test.mjs sectors/main/main.test.js sectors/street/street.test.js sectors/rides/rides.test.mjs
node sectors/terrain/verify.mjs
python3 -B sectors/frames/test_frames.py -v
```

## Probe efectuate

- 27 din 27 de teste de sector, teren verificat cu generatorul standard și valorile fixe 0, 0,5 și 0,999, inclusiv 561 de raze verticale per rulare. Cinci din cinci teste sintetice ale instrumentului video. Am indexat separat cele 888 de cadre ale celor trei filme proprii și am inspectat planșe cu eșantioane. [Timpi, amprente și indexuri](build/filme.json).
- Chrome 158.0.8127.108, ANGLE D3D11 pe Desktop Main, GeForce RTX 2070 SUPER. Pagina a rulat de pe disc cu rețeaua oprită în browser, la 1440 × 900 și 390 × 844. Am verificat interfața, marcajul, comutarea edițiilor, mișcarea, editarea, restabilirea, regia JSON și exporturile PNG, WebM și GLB. Dimensiunea mică este o fereastră simulată.
- [Cinci încadrări](build/geometry.json) cu matrice și coordonate finite. La 1024 × 576, în survolul de test, am înregistrat 327 de apeluri de desenare și 497.779 de triunghiuri, inclusiv trecerile suplimentare. Nu reprezintă o măsurare a vitezei pe orice calculator.
- Validatorul Khronos a raportat zero erori și zero avertismente la [festival](build/glb-validation.json) și [parc](build/glb-validation-parc.json). Are mesaje informative și nu verifică extensia de instanțiere. [Reimportul cu GLTFLoader](build/reimport.json) a verificat separat 8.460 și respectiv 5.429 de instanțe, inclusiv numărul și valorile transformărilor.
- Separat, cele cinci teste simulate din `tests/mesh.test.cjs` au trecut. În cazul cu două alerte, operatorul preia doar A și numai A acceptă confirmarea de preluare. Nu am folosit telefoane fizice, date de localizare a oamenilor sau trafic radio în studio.

## Origine, licențe și AI

Radu a stabilit cerințele și direcția creativă. OpenAI Codex a realizat aici codul, geometria, texturile procedurale, grafica originală a ecranelor, personajele fictive, animațiile, regia, integrarea, probele și documentația. Nouă contribuții separate acoperă cele șapte sectoare, documentarea video și analiza locală. Imaginile și filmele livrate sunt randări ale acestui model.

| Componentă și sursă | Versiune și utilizare |
|---|---|
| [Three.js](https://www.npmjs.com/package/three/v/0.180.0) | 0.180.0, MIT, inclusiv OrbitControls, BufferGeometryUtils, GLTFExporter și GLTFLoader pentru control. Licența este inclusă în HTML. |
| [esbuild](https://www.npmjs.com/package/esbuild/v/0.25.11) | 0.25.11, MIT, construire locală. |
| [Playwright Core](https://www.npmjs.com/package/playwright-core/v/1.56.1) și [validatorul glTF](https://www.npmjs.com/package/gltf-validator/v/2.0.0-dev.3.10) | 1.56.1 și 2.0.0-dev.3.10, Apache-2.0, verificare și captură. |
| [Proj4js](https://www.npmjs.com/package/proj4/v/2.19.10) | 2.19.10, cu mgrs 1.0.0 și wkt-parser 1.9.0, MIT, folosit punctual la calculul reperelor. |
| [Node.js](https://nodejs.org/), [Chrome](https://www.google.com/chrome/), [FFmpeg](https://ffmpeg.org/) și [x264](https://www.videolan.org/developers/x264.html) | Node 26.14.0 și 24.22.3, MIT și licențele componentelor, Chrome 158 în condițiile Google, FFmpeg 6.1.1 pe Linux și 9.1 pe Windows, cu libx264 sub GPL. Instrumente externe, fără redistribuirea executabilelor. [Detaliile probelor Python și ale fontului DejaVu Sans](sectors/frames/NOTES.md). |
| [Datele pentru mal și atribuirea completă](sectors/terrain/NOTES.md) | © ESA WorldCover project 2021, v200, CC BY 4.0. Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. Contains modified Copernicus Sentinel data (2026). Limite de apă generalizate și profil stilizat. |

[Inventarul detaliat](SURSE.md) separă informațiile publice, ipotezele și recuzita. Referințele vizuale rămân sub drepturile titularilor. Documentația fiecărui sector indică sursa și limitele probelor izolate. Rezultatele de mai sus privesc ansamblul integrat.
