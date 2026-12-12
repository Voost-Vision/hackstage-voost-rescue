# Promenada · Exercițiu · Reconstrucție 3D

Propunere de decor comun pentru festivalul din 8–12 iulie 2026 și parcul de vară din 2026. Ambele ediții folosesc aceeași geometrie. Toate firmele, meniurile și picturile murale sunt fictive. Decorul nu servește la orientare.

## Cadru la nivelul ochilor

În grila locală, așază camera la **X = 95 m, Y = 1,66 m, Z = −28 m** și orienteaz-o spre X = 78 m, Y = 2,47 m, Z = −37,4 m. Pentru reproducere directă în Three.js folosește `camera.position.set(95, 1.66, -28)` și `camera.lookAt(78, 2.47, -37.4)`, cu unghi vertical de 48° și raport 16∶9. La `night = 1`, firma „CAISĂ” se vede între stâlp și ghirlandă, deasupra tejghelei. În stânga, frontoanele calde se succed spre piațetă. Cadrul a fost probat fără figuranți. Camera, mulțimea, lumina generală și eticheta permanentă a exercițiului aparțin ansamblului.

## Scară și ipoteze

- Aleea longitudinală are 12 m lățime, iar cea transversală 13 m. Plăcile de 80 × 40 cm sunt la Y = 0,025 m. Cele două benzi ale sectorului lasă terenul descoperit între Z = −102 și −100. La vest, pavajul se oprește la X = −22 în dreptul sectorului scenei.
- Cele 18 standuri au lățimi între 12 și 22 m, corpuri de circa 8,5 m adâncime și tejghele de 1,09 m față de pavaj. Fiecare are un pivot la baza fațadei, inclusiv pentru firma și reflexele sale. Mobilierul public, ghirlandele și jardinierele rămân pe loc la mutarea unui stand. După mutări manuale trebuie reverificate culoarele.
- Cele patru familii de fațade folosesc copertine cu festoane, etaje retrase, arcade sau frontoane. În spatele lor apar galerii, terase sub pânze întinse, șase insule de gazon și arbori ornamentali. Reflexele sunt plane aditive, iar umbrele de contact sunt gradiente transparente. Efectele sunt excluse din export prin `noExport`.
- Pozițiile, capacitatea comercială, paleta, înălțimile și aspectul clădirilor sunt alegeri de scenografie. Coordonatele se referă la grila de construcție. Calibrarea geografică se aplică o singură dată în ansamblu.

## Matrice de surse

| Sursă consultată | Ediție și fapt folosit | Limită și contribuție |
| --- | --- | --- |
| [NIBIRU · Harta](https://nibiru.net/harta) | Prezentarea publică a parcului în 2D și 3D | Pagina textuală identifică modurile de vizualizare. Nu am măsurat contururi sau distanțe în harta interactivă. |
| [NIBIRU · Despre](https://nibiru.net/despre) | Parc de vară 2026, zonă pietonală cu terase, restaurante și spații verzi | Motivele funcționale au inspirat distribuția curților și a vitrinelor. |
| [NIBIRU · Prezentare](https://nibiru.net/) | Pietonal public descris la circa 200 m, restaurante și standuri | Reper de ordin de mărime. Latura comercială de la estul intersecției ocupă aproximativ 199 m din decor. |
| [Beach, Please! · Despre](https://beach-please.ro/about) | Contextul festivalului din iulie 2026, zonă de alimentație | Nu am dedus configurația standurilor din capacitatea sau programul festivalului. |
| [Contractul de sector](../../CONTRACT.md) | Ambele ediții, amprente, convenție metrică și culoare rezervate | Sursa limitelor de construcție. Toate dimensiunile interioare sunt estimate. |

Am folosit informațiile publice consultate la 12 decembrie 2026 doar ca repere descriptive. Nu am inclus hărți, fotografii, texturi, modele, sigle sau cod ale organizatorilor. Drepturile asupra paginilor rămân la titulari.

Singura bibliotecă a sectorului este [Three.js 0.180.0 din npm](https://www.npmjs.com/package/three/v/0.180.0), licență MIT, © 2010–2025 autorii three.js. Texturile, alfabetul și datele de probă se generează local, fără fonturi sau fișiere externe. OpenAI Codex a conceput și scris aici geometria, ilustrațiile procedurale, textele, testele și această notă, după cerințele lui Radu.

## Probă proprie

Cu dependența instalată, rulează `node --test street.test.js` din acest director. Proba folosește modulele standard Node.js și Three.js, cu generator determinist pornit de la 123.

Cele cinci teste au trecut pe Node.js 26.14.0. Verifică proiecția fiecărui triunghi în limitele rezervate și culoarele la înălțimea publicului, pavajul în patru puncte, vizibilitatea firmei prin șase raze, trecerile zi–apus–noapte, revenirea în timp, schimbarea ediției, păstrarea editărilor și bugetul geometric.

| Probă, numai sectorul | Rezultat |
| --- | --- |
| Cadrul propus, noapte, calitate înaltă | 36 apeluri de desenare, 61.581 triunghiuri după filtrarea camerei |
| Grilă la Y = 1,66 m, pas 1 m, calitate înaltă, inclusiv în spatele camerei | 67 plase, maximum 87.731 triunghiuri la X = 90 și Z = −45 |
| Plonjon de la 250 m, toate plasele | 58.951 triunghiuri |

Am inspectat local cadre de 960 × 540 în Chrome 158 cu WebGL și SwiftShader, lumină de probă și sol plat. În cadrul nocturn, contorul WebGL a indicat 37 apeluri și 61.583 triunghiuri cu planul de sol inclus. Am verificat și pavajul de la peste 300 m. Aceste măsurători exclud umbrele globale și postprocesarea. Nu am verificat filmul integrat, exportul GLB, frecvența cadrelor pe telefoane sau scenariul de confirmare selectivă. Sectorul nu implementează alerte sau transmisii radio.
