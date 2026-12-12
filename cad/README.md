# Atlas CAD · Costinești 2026

[Ce poți deschide](CITESTE.md) · [Proiecte și verificări](project/README.md) · [Planșele de urbanism](urban/README.md) · [Controlul scării](scale/README.md) · [Proiectanți și furnizori](design/README.md) · [Repere fotografice](design/REPERE.md)

Pe această ramură, după generare, fișierele utilizatorului sunt în `cad/build/Atlas/`. Deschide `Atlas.html` fără server. În pachetul extras, ghidul `CITESTE.md` se află lângă atlas și are legături către fișiere. Exporturile mari rămân locale.

În [studioul CAD public](https://voost-rescue-cad.ioan-cristian427.workers.dev/) poți explora decorul în perspectivă, cu animație și lumini. În [atlasul online](https://voost-rescue-cad.ioan-cristian427.workers.dev/atlas?fundal=osm#bpmap), apasă **Hartă** ca să alegi fundalul, geometria și opacitatea. **Poziții după harta ilustrată** include doar reperele interpretate și amprentele disponibile. **Ansamblul CAD complet** păstrează configurația studioului. Cu un fundal activ, harta înlocuiește relieful convențional. Pentru a vedea tot litoralul, alege **Fără hartă**.

## Cum se citește atlasul

**Proiect → Teren** suprapune conturul GRIDPOLIS peste suprafețele OpenStreetMap. Selectează „Pavaj pietonal” și apoi **Izolează**. În plan poți activa decupajul Sentinel-2 din 10 iulie. Un pixel acoperă 10 m. **PUZ** arată cele trei zone propuse în februarie. **67 corpuri** ordonează volumele după numărul din memoriu. **Hală**, **Grădină** și **Piațetă** sunt studii de detaliu.

**Proiect → Amplasare BP / Amplasare parc** arată o estimare separată pentru construcțiile care pot fi localizate din hărțile ilustrate. În parc, activează separat [fronturile comerciale](fronturi/README.md) și simbolurile comercianților. [Atracțiile](activitati/README.md) au inventare pe ambele ediții. Coordonatele afișate în Stereo 70 exprimă poziția cursorului pe plan. Relevanța în teren depinde de sursa fiecărui strat. Comparația cu OSM nu dă eroarea reală de amplasare.

**Beach, Please!** și **NIBIRU** redau decorul complet al studioului, cu 222 de grupuri pe ediție, respectiv 6.407 și 5.858 de solide. În 3D trage pentru rotire și folosește butonul drept pentru deplasare. Pe ecran tactil folosește două degete pentru deplasare. În plan, **Măsoară** fixează două puncte și calculează distanța orizontală. **În afara conturului** marchează în roșu porțiunile din proiecțiile grupurilor care depășesc amplasamentul proiectat. Campingul și parcarea pot fi firesc exterioare. Apasă **i** pentru surse și limite. Browserul poate comuta la plan dacă WebGL 2 lipsește.

Geometria CAD urmărește parametrii de studio, inclusiv analogii pentru relief, mașini, corturi, vegetație și obiecte repetitive. Nu include oameni, animații, efecte de iluminare sau detalii structurale certificate. În relief, înălțimile sunt convenționale. Pentru scenografie, 1 m reprezintă un metru de model. Fișierele STEP au solide colorate grupate și identificate, fără istoric parametric nativ. Pentru editarea parametrilor se modifică sursele Python și se regenerează fișierele. DXF păstrează blocuri editabile și proiectează anvelope pentru unele piese înclinate. GLB și vizorul folosesc suprafețe triunghiulare.

## Reproducere

În depozit pornește din rădăcină. În arhiva extrasă pornește din `Atlas/Surse`. Folosește Python 3.12, Node.js, npm și DejaVu Sans, Sans Bold și Sans Mono din `/usr/share/fonts/truetype/dejavu`. Pachetele se instalează cu acces la internet. Modelul se poate genera ulterior offline.

```sh
python3.12 -m venv cad/.venv
cad/.venv/bin/python -m pip install -r cad/requirements.txt
npm ci --prefix festival
cad/.venv/bin/python -B -m unittest discover -s cad -t .
python3 -B cad/fronturi/test_contururi.py
cad/.venv/bin/python -B -m cad.build --jobs 5
node cad/viewer/check.mjs cad/build/Atlas cad/build/QA-final
cad/.venv/bin/python -B -m cad.package
```

Variabila `CHROME` poate indica executabilul local Chrome sau Chromium. Implicit este `/usr/bin/google-chrome`. Verificarea deschide fișierul în regim offline, în două dimensiuni de ecran și cu WebGL dezactivat. Salvează capturi și raportul `offline.json`. Telefonul este simulat. În depozitul complet, `node --test tests/mesh.test.cjs` verifică separat preluarea alertei A la două telefoane simulate. Nu a fost o probă Bluetooth fizică.

Pentru iterații rapide folosește `cad/.venv/bin/python -m cad.build --targets viewer pdf --out cad/build/Schiță`. Folosește un director distinct pentru probe parțiale. Motorul STEP permite 1–8 procese independente prin `--jobs`. Fișierele generează identificatori și date de export, astfel că nu se așteaptă fișiere binare identice între rulări. În directorul livrat, `sha256sum -c SHA256SUMS` verifică integritatea exemplarelor primite.

## Controale și limite

- `step-check.json` compară numărul de solide, volumele pozitive, validitatea Open CASCADE și limitele ansamblului la reimport. Toleranța numerică a cutiei de încadrare este 0,01 mm. Nu este o precizie topografică.
- `dxf-check.json` verifică unitățile, blocurile, contururile și auditul DXF. `glb-check.json` verifică validarea glTF și reîncărcarea. Axele studioului (X, Z, înălțime) devin (X, −Z, înălțime) în CAD și (X, înălțime, Z) în GLB.
- `control-optic.json` verifică proiecția pe terenurile de padel. La cadrul 372 abaterea mediană a nouă puncte este 1,28 px. Scara presupune terenuri de 10 × 20 m. `Proiect/compatibilitate.json` compară proiecții pe sectoare ale celor două decoruri complete pentru piese care ating minimum 10 cm înălțime, la praguri de 5 mm vertical și 1 cm² orizontal. Verificarea exclude interiorul sectoarelor, planșele de amplasare și suprapunerile superficiale cu pavajul, inclusiv 16–25 mm la acces și magazin.
- Pentru trasare sau proiectare sunt necesare ridicarea topografică și cotele confirmate de proiectanți. Modelul este o reconstrucție pentru studiu. Nu folosi aceste date pentru intervenții, orientare, structură sau capacități.

## Surse, licențe și contribuții

Radu a stabilit obiectivul. OpenAI Codex (GPT-6.3 Astra) a realizat documentarea, măsurătorile, modelarea parametrică, controalele, vizorul, planșele și ambalarea. Sectoarele, datele optice și convențiile provin din lucrările acestui depozit pentru ediția 2026. Am folosit studioul până la `f285de7`, [măsurătorile](../festival/analiza/README.md) și [inventarul surselor](../festival/SURSE.md). Notele de sector detaliază [scena principală](main/README.md), [Arena](arena/README.md), [promenada](street/README.md), [atracțiile](rides/README.md), [perimetrul](edge/README.md), [litoralul](coast/README.md) și [parcela](geo/README.md). [Sportul](sports.py) și [spațiile comune](commons.py) păstrează justificările pe grupuri.

- Informații factuale din documentele și fotografiile identificate în [registrul de surse](project/README.md), [inventarul municipal](urban/surse.csv) și [inventarul foto](design/REPERE.md). Nu redistribuim documentațiile, hărțile ilustrate, fotografiile sau filmările originale. Drepturile rămân la autori.
- [OpenStreetMap](https://www.openstreetmap.org/copyright) © contributorii OpenStreetMap, ODbL 1.0. Extrasul separat și metadatele sunt în [osm.json](project/osm.json). Contains modified Copernicus Sentinel data (2026). Profilul litoralului folosește indirect © ESA WorldCover project 2021 v200, CC BY 4.0. Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium.
- Python 3.12.3, PSF License Version 2. [Versiunile Python exacte](requirements.txt) includ cadquery-ocp-novtk și proxy 8.0.1.1.0 (Apache-2.0), Open CASCADE 8 (LGPL-2.1 cu excepția OCCT), ezdxf și pyproj (MIT), PROJ (MIT), Shapely și NumPy (BSD), GEOS (LGPL), ReportLab (BSD), Pillow 13 (MIT-CMU), charset-normalizer, fonttools și pyparsing (MIT), certifi (MPL-2.0) și typing-extensions (PSF). PDF-urile folosesc DejaVu Sans 2.37, licența Bitstream Vera și extensiile DejaVu. Textul licenței este în pachet.
- Node.js 26.14.0, Three.js 0.180.0 și esbuild 0.25.11 (MIT), gltf-validator 2.0.0-dev.3.10 și playwright-core 1.56.1 (Apache-2.0). [Versiunile npm și integritatea](../festival/package-lock.json). Browserul și bibliotecile de generare rămân în mediul de lucru. Licența Three.js însoțește vizorul.
