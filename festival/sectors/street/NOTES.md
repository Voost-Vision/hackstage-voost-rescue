# Promenada · Exercițiu · Reconstrucție 3D

Decor comun festivalului din 8–12 iulie 2026 și parcului din vara lui 2026. Pe fațade apar numai produse sau categorii generice. Numele inventate rămân identificatori în editor pentru compatibilitate. Meniurile, picturile și recuzita sunt interpretări originale. Decorul este destinat filmării. Nu oferă orientare și nu conține persoane, date radio sau incidente.

## Revizia cantitativă față de 76b3792

[Măsurătorile și instrucțiunile de reproducere](MASURATORI.md) includ cadrele oficiale, timpii, punctele de referință, erorile pe ambele versiuni, instrumentele, licențele și contribuția AI. În vederea oblică The Fool, eroarea medie la cele două colțuri superioare ale ecranului scade de la 160,41 la 20,72 px. În panorama promenadei, media la cele șase vârfuri ale umbrarului scade de la 9,48 la 5,05 px, cu două puncte mai slabe. Măsurăm proporții în imagini. Scara în metri și amplasarea rămân estimări.

Cele patru umbrare au acum brațe până la raza de 3,90 m și înălțimea de 6,25 m la capătul axei profilului. Patru standuri au primit o fațadă cu două goluri, meniuri grupate, 80 de nervuri verticale și 18 lamele pe tejghea. The Fool are ecran de 6,30 × 4,01 m și o grilă de 110 × 34 de perforații înainte de acoperirea centrului, cu marginile coborâte. Pe spate am adăugat un bar în relief cu firmă generică roz. Amplasarea lui este o ipoteză. Am păstrat ordinea și transformările inițiale ale celor 24 de grupuri.

## Cadre de filmare

Poziție și țintă în metri pe grila de construcție, în ordinea X, Y, Z. Unghi vertical de 48°, raport 16∶9. În Three.js, aplică prima coloană numerică prin `camera.position.set(...)` și a doua prin `camera.lookAt(...)`. Calibrarea geografică se aplică o singură dată în ansamblu.

| Cadru | Poziție | Țintă |
| --- | --- | --- |
| Promenadă, panoul „ÎNGHEȚATĂ”, cadru inițial | 95, 1.66, −28 | 78, 2.47, −37.4 |
| Food Corner, curtea de nord | 67, 2.1, −145 | 78, 3.535, −163.048 |
| Cafenea sau bar, nord | 98, 2, −141 | 106, 3.535, −122.352 |
| Fashion Street, panoul „MODĂ” | 122, 2, −72.6 | 113.5, 3.535, −57.552 |
| Frontul curbat de est | 199, 4.5, −52 | 212.835, 3.535, −68.689 |
| Tarabele dinspre amfiteatru | 211, 3.5, 15 | 194.352, 3.535, 19.6 |
| The Fool, de peste gradene | 145, 7.3, 14 | 155, 6.285, 45.41 |
| The Fool, fața exterioară, sugestie verificată doar pe sectorul izolat | 154, 3, 60 | 155, 4, 46 |
| Piațeta Nibiru, podiumul mic | 151, 4.7, 10.5 | 131.35, 2.375, 6 |

Am verificat în geometria sectorului șase raze spre panoul „ÎNGHEȚATĂ” în festival și câte o rază centrală spre celelalte panouri în ambele ediții. Iluminatul general, figurația și eticheta permanentă a exercițiului aparțin ansamblului.

## Legenda și editarea

[Inventarul](market.js) alocă fiecare număr o singură dată în categoria lui. Sunt 48 de puncte de mâncare (1–48), opt cafenele sau baruri (49–56) și 27 de magazine de modă (1–27). Numărul din legendă ajută la verificarea acoperirii. Asocierea lui cu o vitrină din decor este convențională. Repetările aceluiași număr pe desen, partenerii, serviciile și alte categorii ale parcului nu intră în total.

La integrare, standul 17 de mâncare a primit un mic pupitru cu două platane după legenda muzicală de vară. Mobilierul rămâne și în iulie, fără a-l număra printre scenele festivalului.

Primele 18 standuri rămân editabile individual, cu aceleași ID-uri, în aceeași ordine. „NISIP FIN” are acum pragul la (17, −73), iar „FOC DOMOL” la (19, 16), în coordonate X, Z. Am retras inclusiv pavajul și efectele din X < 1 pentru Z > −100, unde se află cinematograful și cupolele. Culoarele de 12 și 13 m rămân libere. Dalele de 80 × 40 cm sunt la Y = 0,025 m. Rostul dintre sectoare la Z între −102 și −100 rămâne teren.

După cele 18 standuri sunt înregistrate șase grupuri. Cele 65 de vitrine suplimentare se mută în grup, împreună cu mobilierul propriei curți. Pavajul comun, grădinile laterale și terasele vechi rămân fixe. Verifică din nou limitele după mutări manuale.

| Grup | Pivot X, Z | Conținut și dimensiuni estimate |
| --- | --- | --- |
| Curțile de nord | 34, −143 | 20 de puncte între două fronturi, terase sub pânze, umbrele și arbori |
| Aleea modei | 115, −69 | 24 de puncte, două șiruri de vitrine cu haine pe umerașe, fanioane și o cafenea |
| Terasele de pe arc | 222, −12 | 18 puncte pe cotul aleii și în jurul unei curți cu pânză întinsă |
| Piața mirodeniilor | 190, 19 | Trei tarabe cu deschideri de 10,8 m lângă gradene |
| Amfiteatrul The Fool | 155, 41 | Scenă de 15 × 8,24 m spre −Z, microfon, taburet, panouri perforate, pânze, proiectoare, opt rânduri în patru sectoare de arc, rază exterioară 21,16 m |
| Piațeta Nibiru | 133, 6 | Podium circular în trei trepte, rază la bază 5,81 m, pânză ondulată, inel de piatră și iluminat |

## Comparația vizuală inițială din 12 decembrie 2026

Tabelul descrie etapa `76b3792`. Pentru cotele și finisajele actuale se aplică [revizia cantitativă](MASURATORI.md).

Am urmărit cadrele direct din fișierele publice ale organizatorului, în memorie. Timpii pornesc de la începutul fiecărui clip. Galeria [Promenada](https://nibiru.net/promenada) separă retrospectiva 2026 de programul 2027. Pentru survol, prezența planetelor pe peluză susține interpretarea de parc, în acord cu [P1](../evidence/NOTES.md). Data exactă a captării rămâne necunoscută. Am păstrat aceeași scenografie în iulie și în parc. Încrederea în echivalența celor două perioade este scăzută.

| Sursă și perioadă | Ce se vede | Ce am schimbat și cu ce încredere |
| --- | --- | --- |
| [Promenadă de zi, selecția 2026](https://nibiru.net/promenada/bestof-2026/promenade-day.webp), [survol, 00:07,6](https://cdn.nibiru.net/media/nibiru/events/homepage/site_clip_3_web_1.mp4#t=7.6) | Coloane albe lățite sus, brațe metalice cu pânze triunghiulare ocru, stâlpi subțiri cu braț drept, arbori tineri și mese în șir. La survol se vede lumină violetă la îmbinarea cu pânzele. | Încredere mare în siluetă. În locul ghirlandelor de pe ax am pus lămpi, iar în locul palmierilor de pe acest front, arbori tineri. Am grupat mese deschise și am modelat patru umbrare de 6,42 m înălțime. Pozițiile retrase pe margine păstrează culoarul liber. Numărul, înălțimea și cele șase brațe sunt estimări. |
| [Survol, 00:10,4](https://cdn.nibiru.net/media/nibiru/events/homepage/site_clip_3_web_1.mp4#t=10.4), [Business, 00:01 și 00:03](https://cdn.nibiru.net/assets/about/business.mp4#t=1,3.5), montaje oficiale fără dată individuală | Din aer se văd volume dreptunghiulare, pergole cu traverse paralele și mese rotunde pe acoperiș. În Business se văd cadre suprapuse și o scară oblică sub platformă, cu roata în fundal. | Încredere medie în atribuirea sezonului. Am înlocuit arcadele, frontoanele și copertinele dungate cu cadre plane, pergole și terase mobilate. Scara laterală e sugerată în relief. Poziția fiecărui modul este convențională. |
| [Restaurante, fotografie oficială nedatată](https://cdn.nibiru.net/media/nibiru/events/Restaurante___Fast_food_NIBIRU_-_2400x900.webp), [parada din galeria 2026](https://nibiru.net/promenada/bestof-2026/drummers-parade.webp) | Prima fotografie arată fronturi oranj, galbene și roșii cu nervuri verticale, tejghea lungă de lemn, panouri verticale între goluri, bancă albă simplă. În a doua se disting benzi comerciale luminoase și drepte. | Încredere mare în forme, medie în datarea primului cadru. Am lărgit golurile, am adăugat meniuri pe montanți și am schimbat băncile. Produsele, culorile fiecărui stand și distribuția pe front sunt alegeri de filmare. |
| [The Fool](https://nibiru.net/location/the-fool), [exterior 2026](https://cdn.nibiru.net/media/nibiru/events/the-fool-real-2026.jpg), [gradene](https://cdn.nibiru.net/assets/location/the-fool/2.webp), [scenă](https://cdn.nibiru.net/assets/location/the-fool/3.webp), [pânze](https://cdn.nibiru.net/assets/location/the-fool/4.webp) | La exterior apare barul cu litere roz. În interior se văd gradene de lemn fără spătare, trepte galbene cu muchii întunecate, mese rotunde negre și scaune colorate. Pe scenă apar panouri perforate deschise, fundal central întunecat și stive de boxe. Deasupra se văd fante de cer între pânze. | Încredere mare în aspect, medie în datarea galeriei interioare. Am corectat băncile, scările și boxele. Patru pânze înlocuiesc acoperișul plin, iar panourile înlocuiesc cortinele. Punctele sunt desenate procedural. Am ales șase mese, un microfon desenat din linii și un titlu generic. Nu am reconstituit barul exterior sau sigla. |

Am folosit exclusiv observații despre forme și culori. Fotografiile și clipurile rămân sub drepturile titularilor, fără licență presupusă de redistribuire. OpenAI Codex a comparat cadrele, a scris corecțiile, probele și aceste note. Nicio imagine, pistă audio, identitate, grafică de marcă sau textură externă nu a fost salvată. Nu am adăugat biblioteci.

## Matrice de surse

| Sursă publică sau internă | Observație | Limită și transpunere |
| --- | --- | --- |
| [NIBIRU, harta oficială 2026 v2](https://nibiru.net/harta/harta-oficiala-2026-v2.webp) | Consultată vizual. Legenda enumeră Food Corner, Cafenea / Bar și Fashion Street. Fronturi în șiruri și pe arc, peluze între alei, Piațeta Nibiru V, amfiteatrul D la sud de piațetă și lângă zona de jocuri E. | Încredere ridicată în categorii și indicii din legendă, medie în vecinătăți. Pozițiile individuale, adâncimile, vegetația și numărul treptelor sunt alegeri pentru filmare. |
| [Beach, Please! 2026, harta scenelor publicată de InfoMusic](https://static.infomusic.ro/media/2026/07/harta-beach-please-2026-scene.jpg) | Consultată vizual. Legenda din iulie numește The Fool la D. Desenul păstrează gradenele arcuite între piață și jocuri. | Susține includerea amfiteatrului în ambele ediții. Nu confirmă programul fiecărei scene sau funcționarea tuturor comercianților în fiecare zi. |
| [Harta NIBIRU](https://nibiru.net/harta), [prezentare](https://nibiru.net/despre), [festival](https://beach-please.ro/about) și [matricea ansamblului](../../SURSE.md) | Contextul sezonului 2026, pietonal, clădiri joase, terase și spații verzi | Repere de ansamblu din documentarea proiectului. Nu s-au dedus dimensiuni prin măsurarea imaginilor. |
| [Contractul de sector](../../CONTRACT.md) | Ambele ediții, amprente, convenție metrică și culoare rezervate | Dimensiunile interioare sunt estimări artistice. Standurile inițiale au lățimi de 12–22 m, iar cele noi de 6–16 m. |

Imaginile au fost consultate în memorie pe 12 decembrie 2026. Drepturile asupra lor rămân la titulari. Nu distribuim hărți, fotografii, texturi, modele, sigle sau cod ale organizatorilor. Geometria și materialele sunt generate local, fără fonturi și active externe.

Singura bibliotecă a sectorului este [Three.js 0.180.0 din npm](https://www.npmjs.com/package/three/v/0.180.0), licență MIT, © 2010–2025 autorii three.js. OpenAI Codex a scris în acest proiect geometria, ilustrațiile, alfabetul, textele, testele și documentația după cerințele lui Radu. Extinderea continuă cele patru fișiere de lucru ale aceleiași sarcini din acest sector, atlas.js, garden.js, market.js și shops.js.

## Probă proprie și limite

Cu Three.js disponibil, rulează în acest director `nice -n 17 taskset -c 7 node --test --test-isolation=none street.test.js`. Cele 14 teste au trecut pe Node.js 26.14.0, cu sămânța 123. Primele zece acoperă limitele fiecărui triunghi, cele două culoare, pavajul, firmele și camerele, separarea amprentelor comerciale, inventarul, editările, schimbările de ediție, ziua, apusul, noaptea, revenirea în timp și nivelurile de detaliu. Verifică și etichetele generice și vizibilitatea la 1,66 m a celor patru coloane, a unui meniu și a peretelui scenei. Cele patru probe noi verifică omografia, erorile de reproiecție și pasul texturilor, separarea finisajelor și vizibilitatea barului după rotirea pivotului.

Geometriile sunt comasate pe material și pivot, cu o planșă comună pentru firme și finisaje. Indicii detaliilor apropiate sunt retrași din desenare la distanță. Umbrele de contact dispar de la 34 m la calitate înaltă și 22 m la calitate redusă. Efectele folosesc materiale transparente excluse din export prin `noExport`. Proiectoarele folosesc suprafețe emisive și reflexe aditive.

| Probă geometrică la noapte, sector izolat | Rezultat calculat |
| --- | --- |
| Grilă la Y = 1,66 m, pas 1 m, calitate înaltă, inclusiv în spatele camerei | 82 de plase construite, maximum 67 de apeluri active și 87.655 de triunghiuri, vârful de triunghiuri la X = 191, Z = −40 |
| Cadrul inițial, după filtrarea volumului camerei, calitate înaltă | 30 de apeluri și 51.367 de triunghiuri |
| Cadrul inițial, fără filtrarea camerei | 80.142 de triunghiuri la calitate înaltă, 73.774 la calitate redusă |
| Plonjon de la 250 m, fără filtrarea camerei | 65.966 de triunghiuri |

Valorile sunt calculate din plasele active și intervalele de indici. Nu includ umbrele globale și postprocesarea. Nu am randat studioul și nu am repetat exportul după aceste corecții. Probele anterioare ale ansamblului sunt în [ghidul studioului](../../README.md#probe-efectuate).
