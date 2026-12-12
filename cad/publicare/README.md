# Beach, Please! × NIBIRU 2026 în 3D

[Deschide studioul CAD](https://voost-rescue-cad.ioan-cristian427.workers.dev/) și apasă **▶** pentru un tur de 56 de secunde. Trage pentru a roti camera, apropie cu rotița sau cu două degete și alege o destinație din „Explorează decorul…”. **F** ascunde comenzile, **Esc** le readuce. Pe ecran îngust, deschide meniul din dreapta sus pentru lumină și ediție.

| Vedere | Ce poți încerca |
| --- | --- |
| [Scena principală](https://voost-rescue-cad.ioan-cristian427.workers.dev/festival#main) | Alege **Noapte**. Urmărește luminile și ecranele LED. |
| [Parcul NIBIRU](https://voost-rescue-cad.ioan-cristian427.workers.dev/parc) | Compară peluza din vest cu cea din ediția de festival. |
| [Promenadă](https://voost-rescue-cad.ioan-cristian427.workers.dev/promenada) | Parcurge aleea la înălțimea unui pieton. |
| [Survol](https://voost-rescue-cad.ioan-cristian427.workers.dev/ansamblu#survol) | În **Cameră** alege una dintre cele 48 de poziții ale traseului. |
| [Detalii](https://voost-rescue-cad.ioan-cristian427.workers.dev/ansamblu#detalii) și [litoral](https://voost-rescue-cad.ioan-cristian427.workers.dev/statiune) | Folosește bara de timp pentru a inspecta cadrele. |
| [Studioul offline](https://voost-rescue-cad.ioan-cristian427.workers.dev/descarca) | Salvează fișierul HTML și deschide-l într-un browser cu WebGL 2. Legăturile către atlasul public cer internet. |

## Cum compari cu terenul

**Hartă** deschide [străzile din Costinești](https://voost-rescue-cad.ioan-cristian427.workers.dev/atlas?fundal=osm#bpmap). În atlas apasă **Hartă** pentru opacitate, fundal și geometrie. Poți deschide direct [desenul Beach, Please!](https://voost-rescue-cad.ioan-cristian427.workers.dev/atlas?fundal=official#bpmap), [desenul NIBIRU](https://voost-rescue-cad.ioan-cristian427.workers.dev/atlas?fundal=official#nbmap) sau [satelitul Sentinel-2B](https://voost-rescue-cad.ioan-cristian427.workers.dev/atlas?fundal=satellite#bpmap). La 0% opacitate vezi fundalul. **Plan → Măsoară** calculează distanța orizontală între două puncte. Atlasul oferă vederea în plan inclusiv fără WebGL 2.

- **Poziții după harta ilustrată** mută și rotește ansamblurile identificabile. Pe patru repere de control, diferențele mediane față de OSM sunt 3,04 m pentru festival și 3,64 m pentru parc. Clădirile pot avea abateri mai mari. Vezi [metoda, sursele și limitele](../project/README.md).
- [Ansamblul CAD complet](https://voost-rescue-cad.ioan-cristian427.workers.dev/atlas?fundal=osm) păstrează pozițiile din studio, inclusiv diferențele față de desen. Un fundal activ înlocuiește relieful convențional. Cu **Fără hartă** revii la întreaga geometrie.
- [Atlas CAD](https://voost-rescue-cad.ioan-cristian427.workers.dev/atlas) permite și examinarea documentației. Conturul cu 124 de puncte aparține proiectului de amenajări. Amplasarea festivalului este o estimare. Lipsesc măsurători topografice de control pentru construcțiile montate. Evită folosirea pentru execuție, navigație sau intervenții.

## Ce redă studioul

[Constructorul](../cinema/scene.mjs) folosește aceleași primitive parametrice din care se generează STEP și aceeași [triangulare](../viewer/geometry.mjs) ca atlasul. Cele 242 de grupuri distincte dau câte 222 pe ediție, cu 6.407 solide la festival și 5.858 în parc. Valoarea afișată este inventarul ediției. Ascunderea unui obiect în regie păstrează acest inventar. [Studioul din proiect](../../festival/README.md) furnizează camerele, regia, figurația și efectele optice. Iluminarea, oamenii, cabinele roții și mișcarea leagănelor sunt simulate. Modificările din regie rămân locale. GLB păstrează decorul vizibil în momentul exportului cu materiale statice. Figuranții și fasciculele de lumină sunt excluse.

## Reproducerea versiunii din 12 decembrie 2026

Din rădăcina depozitului complet, după [generarea atlasului](../README.md#reproducere), folosește un director separat ca să păstrezi intact pachetul CAD. Browserul poate fi specificat prin variabila CHROME.

```sh
mkdir -p cad/build/Lansare/Proiect
cp cad/build/Atlas/model.json cad/build/Lansare/
cp cad/build/Atlas/Proiect/sentinel.png cad/build/Lansare/Proiect/
CAD_ATLAS=cad/build/Atlas node --test cad/cinema/*.test.mjs cad/viewer/ground.test.mjs
node cad/cinema/build.mjs
node cad/viewer/build.mjs cad/build/Lansare
CAD_RELEASE=cad/build/Lansare node --test cad/publicare/export.test.mjs
node cad/viewer/check.mjs cad/build/Lansare cad/build/qa-atlas
node cad/publicare/pachet.mjs
(cd cad/build/public-site && node verifica.mjs)
node cad/publicare/check.mjs
```

[Pregătirea pachetului](pachet.mjs) copiază două documente HTML autonome sub mai multe adrese și antetele de răspuns. Datele geometrice necesare redării sunt în HTML. Arhiva de proiect, documentele sursă, aplicația Mesh și exporturile STEP și DXF rămân locale. Publicarea autorizată se face din `cad/build/public-site` cu `npm run deploy` în mediul autentificat, cu Wrangler 4.173.1 în cache. [Verificarea](verifica.mjs) controlează lista de fișiere și amprentele înainte de publicare. Destinația este exclusiv `voost-rescue-cad`.

Din rădăcină, `node cad/publicare/check.mjs --live` compară răspunsurile HTTPS cu documentele pregătite. Testează și fundalurile externe, descărcarea, redeschiderea offline și un ecran tactil simulat de 390 × 844. Proba nu măsoară performanța pe telefon fizic.

## Surse și contribuții

Radu a stabilit cerințele. OpenAI Codex (GPT-6.3 Astra) a integrat randarea, materialele, hărțile și testele. Au fost folosite [modelul și documentațiile CAD](../README.md#surse-licențe-și-contribuții), [studioul](../../festival/SURSE.md) din acest depozit și [versiunile npm fixate](../../festival/package-lock.json). Three.js 0.180.0 și esbuild 0.25.11 sunt MIT, playwright-core 1.56.1 și gltf-validator 2.0.0-dev.3.10 sunt Apache-2.0. Cloudflare Wrangler 4.173.1 este MIT sau Apache-2.0.

- © [contributorii OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL 1.0. [Serviciul de dale](https://operations.osmfoundation.org/policies/tiles/) se folosește la cerere, pentru zona vizibilă, cu maximum patru cereri simultane și cache-ul HTTP al browserului. Disponibilitatea serviciului extern poate varia.
- Contains modified Copernicus Sentinel data (2026). Decupajul Sentinel-2B din 10 iulie 2026 are 10 m/pixel. © ESA WorldCover project 2021 v200, CC BY 4.0. Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium.
- Hărțile ilustrate [Beach, Please!](https://beachpleaseapp.b-cdn.net/site/camping/festival-map-2026.webp) și [NIBIRU](https://nibiru.net/harta/harta-oficiala-2026-v2.webp) se încarcă la alegerea utilizatorului de la furnizorii originali. Drepturile rămân la titulari. O imagine cu dimensiuni schimbate este respinsă pentru a evita aplicarea unei calibrări greșite.
