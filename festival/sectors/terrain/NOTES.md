# Litoralul · Exercițiu · Reconstrucție 3D

Propunere de decor comun pentru festivalul din 8–12 iulie 2026 și parcul de vară din 2026. Tot ce se vede în afara incintei este o interpretare pentru film. Pozițiile din scenă nu permit orientarea pe teren.

## Repere și surse

Consultare la 12 decembrie 2026. Geometria, materialele, texturile și animația sunt create procedural în acest sector. Datele geografice au servit doar la estimarea direcției și curburii țărmului. Vizionarea nu încarcă fișiere externe.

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

Am trasat manual o curbă prin banda estimată și am netezit promontoriile. În grila calibrată, la Z = 0 apa începe în decor la aproximativ 265 m de limita estică a incintei. A lua destinația din link drept centrul scenei și a citi +X ca est geografic ar plasa în mod eronat apa pe platou. Diferențele dintre cele două clasificări nu măsoară eroziunea. La distanțe mari am continuat profilul liber pentru orizont, simplificând golfurile și omițând apele interioare.

## Dimensiuni și filmare

- Platoul de 520 × 400 m, rezerva nordică de camping de 450 × 148 m și parcarea vestică de 132 × 430 m sunt la Y = 0, primesc umbre și rămân libere. Sectorul edge adaugă mașinile și gardul.
- Calea ferată este la X = −285 m. Șoseaua de est trece la X = 278 m în dreptul platoului. Stațiunea începe după strada de la Z = 213 m. Pe lângă ea, camera vede loturi construite discontinuu între mare și șosea după indicațiile F1 din [fișa video](../evidence/NOTES.md). Silozurile nordice, clădirile, parcelele, drumurile, arborii și relieful sunt fictive.
- Profilul falezei începe cu 65 m înaintea malului. Marea este la Y = −7 m. Cota, nisipul, stâncile și valurile sunt alegeri vizuale. Scânteierea depinde de direcția camerei, cu o reflexie stilizată pe direcția +X a decorului. Ceața scenei se aplică și apei. Cerul și iluminatul global aparțin integratorului.
- Pentru un cadru cu reflexii, camera la (515, 45, 158) poate privi spre (585, −11, 75). Pentru ansamblul la apus, (210, 145, −365) spre (320, −12, 146). Pentru fațade noaptea, (−18, 1.6, 168) spre (−110, 7, 441).
- Cele șase grupuri se pot edita independent. Solul și apa au pivot comun pentru a păstra îmbinarea. În calitate ridicată, copertinele și balcoanele apar sub 380 m, iar ierburile de acostament sub 60 m. Schimbarea de detaliu este discretă. Exportul fără efecte păstrează o suprafață albastră statică sub valuri. Spuma, reflexiile și petele de lumină sau umbră au marcajul de excludere din GLB.

## Probă proprie

Din directorul sectorului, cu Three.js instalat în proiect, rulează `node verify.mjs`. Generatorul pornește de la 4325. Pentru cazurile limită, rulează aceeași comandă cu argumentul `0`, `0.5` sau `0.999`, care fixează toate extragerile la valoarea dată.

Am verificat 561 de raze verticale, limitele fiecărui triunghi inclusiv în instanțe, datele geometriei, revenirea animației, ferestrele, ambele variante și păstrarea transformărilor editate. Proba standard a numărat 24 de loturi vizibile și 77 802 de triunghiuri la apus și noaptea în detaliu ridicat, respectiv 20 și 69 866 ziua în detaliu redus. Maximul celor trei variante constante a fost 89 308 triunghiuri. Acestea sunt totaluri geometrice înaintea eliminării obiectelor din afara cadrului.

Am inspectat local opt cadre de 640 × 360 px cu Chrome 158 și WebGL prin SwiftShader, de la nivelul ochilor până la 410 m, cu fundal, ceață și iluminat de probă. Nu am măsurat viteza pe dispozitive, exportul GLB, integrarea cu celelalte sectoare sau fluxul de alerte pe telefoane.
