# Fântâna sferică și copertinele

**Exercițiu · Reconstrucție 3D · Fără date radio** · 12 decembrie 2026

În camera „Fântâna sferică”, urmăriți conturul alb cald, trecerea de la albastru la roșu pe metal, jeturile deschise la culoare și reflexele de lângă margine. În spate, cele două coame au pante luminate diferit. Același decor apare în parc și la festival. Prezența exactă și luminile din iulie sunt ipoteze.

## Repere fotografice

Am consultat fotografiile publice NIBIRU în memorie pe 12 decembrie 2026. Data exactă a capturii, obiectivul, balansul de alb și expunerea rămân necunoscute. Drepturile rămân la titulari. Nu presupunem drept de republicare. Păstrăm doar observații și măsurători statice ale decorului, fără fotografii, texturi preluate, persoane sau poziții de persoane.

| Sursa organizatorului | Utilizare |
|---|---|
| [Pagina NIBIRU](https://nibiru.net/) · [Promenada 10, recapitularea 2026](https://nibiru.net/promenada/recap-2026/promenada_10_drone_golden_hour.webp) | 1.400 × 1.048. Sferă perforată, muchii frânte, inscripție albă cu margini calde, soclu întunecat, apă roșie, jeturi roz-alb, bară metalică și pânză deschisă. SHA-256 și ferestrele pentru pavaj, roz, auriu și inscripție sunt în [inventarul optic](../tonuri/zone.json), sub `fantana`. |
| [Promenada](https://nibiru.net/promenada) · [selecția 2026](https://nibiru.net/promenada/bestof-2026/nibiru-dome-drone.webp) | 2.000 × 1.498, aceeași vedere. După reducere la dimensiunile de mai sus, diferențele absolute medii RGB sunt 3,68 / 2,64 / 3,89 din 255. Am folosit varianta mare pentru a distinge grosimea tablei și sprijinul curbat al barei. SHA-256 `1479b6540dc09bafe3e8d933a8b637eb78cadcee7f7ab871cb482109d8ad2c27`. |
| [Hype Play aerian](https://cdn.nibiru.net/media/nibiru/events/Hype_Play_aerian_-_2400x900.webp), [Promenada 07 noaptea](https://nibiru.net/promenada/recap-2026/promenada_07_drone_night_lasers.webp) și [acces Promenada 2026](https://cdn.nibiru.net/media/nibiru/blog/promenada_nibiru_acces_2026.webp) | Am verificat dacă oferă o vedere independentă pentru măsurători. Nu am identificat suficient de sigur aceleași suprafețe. Nu am folosit valori de aici pentru reglaj. |

Ferestre suplimentare din prima imagine. Originea este sus în stânga, coordonatele finale sunt excluse. RGB sunt medianele separate ale canalelor. Y50 este mediana luminanței relative, în convenția sRGB din [analiza de tonuri](../tonuri/README.md). Ferestrele sferei includ ce se vede prin goluri.

| Detaliu | x₀, y₀, x₁, y₁ | RGB | Y50 |
|---|---|---|---|
| Panta mai rece | 623, 298, 633, 304 | 92 / 142 / 176 | 0,249 |
| Panta mai deschisă | 748, 296, 758, 302 | 163 / 183,5 / 205 | 0,464 |
| Sfera deasupra luminii | 498, 474, 621, 520 | 129 / 43 / 117 | 0,093 |
| Sfera dedesubt | 495, 640, 594, 662 | 225 / 4 / 62 | 0,167 |
| Apă lângă soclu | 503, 702, 533, 711 | 131 / 23 / 21 | 0,055 |
| Apă înspre bordură | 470, 735, 486, 751 | 253 / 2 / 56 | 0,212 |
| Jet din față | 493, 705, 498, 731 | 253 / 166 / 188,5 | 0,518 |

## Ce am modelat

[Geometria](index.js) păstrează pivotul (242, 0, 172), raza nominală 4,15 m, centrul la 5,04 m și amprenta anterioară. Am proiectat pe sferă panouri cu decupaje neregulate și muchii adânci. Am ales verigi întrerupte, cu miez alb și canturi de chihlimbar, pentru a sugera suprafața luminoasă fără a reproduce marca. Sub ea, inele de culoare, reflexe scurte și 16 jeturi sugerează apa agitată. Ondulațiile sunt fixe. Doar jeturile își schimbă înălțimea în timp. Lângă ele, bordura deschisă, bara cu reflex rece și suporturile subțiri delimitează bazinul.

Coamele rămân la 6,87 m, cu două deschideri de câte 8 m pe o lungime de 18 m. Panourile de pânză coboară cu 9 cm la mijloc. Cotele, interpretarea materialelor, culorile surselor, numărul de jeturi și ritmul sunt alegeri de filmare. Nu avem măsurători de teren sau o a doua vedere nocturnă sigură.

## Comparația luminii pe pavaj

Pentru a izola reflexul am adăugat 16 pete roz suprapuse pe un cerc de 7,30 m în jurul bazinului. Se sting ziua prin materialul comun. Am păstrat întinderea efectului, martorul îndepărtat de pe pavaj și iluminarea aurie sub copertine.

| Raport între medianele Y | Fotografie | Captură veche | Estimare locală după modificare |
|---|---:|---:|---:|
| Roz / pavaj | 3,07× | 1,44× | 3,08× |
| Auriu / pavaj | 6,77× | 6,74× | 6,71× |

Primele două coloane provin din [măsurătorile arhivate](../tonuri/masuratori.csv). Fotografia și [camera albumului](../../paths.js) au perspective diferite. Ultima coloană este un calcul pe geometrie, fără captură nouă. [Proba Node](fantana.test.mjs) trimite raze prin ferestrele albumului la 768 × 432, 5 s și `night=0.72`. Pe fundalul median al pavajului din captură aplică umbra, petele aditive cu alfa din cel mai apropiat texel, expunerea și vignetarea petelor, apoi [curba studioului](../../light.js). Raportăm Y50 la 0,06692863 din captura de referință. Cu efectul roz vechi, metoda estimează 1,40×. La `night=1`, schimbând numai intensitatea locală și ținând fondul și expunerea fixe, valoarea nouă este 3,51×. Aceasta este o probă de sensibilitate. Iluminarea globală, reflexele secundare, filtrarea texturilor, ceața și haloul de postprocesare pot modifica rezultatul filmat.

## Verificare și contribuții

Față de `dc5e44ef29843c551f3849c551b1de6da7ec4407` rămân șase obiecte desenabile și scădem de la 13.964 la 11.920 de triunghiuri. Probele verifică pozițiile, vizibilitatea, întoarcerea în timp, suprafețele, golurile, costul și efectul pe pavaj. Am verificat și [exportul GLB](../../exports.js) al piesei în memorie, cu un adaptor Node pentru citirea Blob. Rămân trei geometrii statice, fără jeturi, umbre sau pete aditive. Nu am rulat Chrome, randare completă ori probe de alertare pe telefoane.

Cu dependența Three.js instalată în `festival`, din acel director se pot repeta cele 85 de teste Node care au trecut pe această versiune, inclusiv cele patru noi.

```sh
nice -n 19 taskset -c 6 node --test --test-concurrency=1 *.test.mjs sectors/*/*test.js sectors/*/*test.mjs
```

OpenAI Codex a consultat sursele, a ales ferestrele, a calculat valorile și a scris aici modelul, testele și nota. Codul folosește elementele comune ale proiectului și [Three.js 0.180.0](https://www.npmjs.com/package/three/v/0.180.0) din [dependențele existente](../../package-lock.json), licență MIT. Pentru proba izolată am rezolvat importurile către o instalare temporară în acest sector. Nicio dependență nouă în produs.

Uneltele locale au fost [Node.js 26.14.0](https://nodejs.org/) (MIT și licențele componentelor), [CPython 3.12.3](https://docs.python.org/3.12/license.html) (PSF), [Pillow 10.2.0](https://pypi.org/project/Pillow/10.2.0/) (HPND), [libwebp 1.3.2](https://chromium.googlesource.com/webm/libwebp/+/refs/tags/v1.3.2/COPYING) (BSD-3-Clause), [Requests 2.31.0](https://pypi.org/project/requests/2.31.0/) (Apache-2.0) și [urllib3 2.0.7](https://pypi.org/project/urllib3/2.0.7/) (MIT).
