# Scena principală · Eclipsă la mal

**Exercițiu · Reconstrucție 3D**. Decor original pentru secvențele Beach, Please! din 8–12 iulie 2026. Tot sectorul dispare în varianta de parc. Dimensiunile sunt în metri convenționali ai decorului. Folosirea pentru orientare, calcule de structură sau acoperire radio ar fi nesigură.

Am măsurat **21 de colțuri în trei cadre rezervate verificării**. La 1920 × 1080, eroarea de reproiecție RMS a scăzut de la **69,98 px în `76b3792` la 25,60 px**. În cadrul apropiat E rămâne o eroare de 43,21 px. Comparația măsoară proporțiile vizibile ale fațadei. Scara absolută, adâncimile și întinderea laterală a întregului montaj rămân estimări.

## Ce s-a schimbat în geometrie

Scena are pivotul în (−140, 0,025, 142) în [grila sectorului](../../CONTRACT.md). Publicul privește spre +Z, X pozitiv e la stânga în vederea frontală. În tabel, coordonatele sunt față de pivot. Perechile sunt simetrice față de X = 0.

| Reper | `76b3792` | Acum |
| --- | --- | --- |
| Distanță între ultimele două vârfuri argintii de sus | 126 m | 92 m |
| Distanță între cele două îmbinări cele mai înalte | 64 m | 43 m |
| Triunghi central, lățime × cădere verticală | 13,1 × 10,4 m | 10,8 × 7,2 m |
| Muchie superioară a triunghiului (Y, Z) și retragerea vârfului spre culise | (24,3, −1,4), 0 m | (22,1, −1,05), 6 m |
| Ecrane verticale interioare, lățime × înălțime și centru (±X, Y, Z) | 10 × 17 m la (±32, 14,3, 2,5) | 6,1 × 10,8 m la (±21,5, 15,8, 7,1) |
| Ecrane verticale exterioare, lățime × înălțime și centru (±X, Y, Z) | 8 × 13 m la (±52, 12,1, 4) | 4,4 × 7,8 m la (±39,8, 14,2, 11,45) |

[Fațada](facade.js) conține cele șapte vârfuri de sus și patru de jos de pe fiecare aripă. Am retras montanții în spatele muchiilor în V, am deschis acoperișul sub triunghi și am repoziționat boxele suspendate, diagonalele, proiectoarele și soclurile verzi în trepte. Vârfurile argintii delimitează numai partea înaltă a decorului. Platformele tehnice joase de la capete păstrează lățimea convențională totală de 142 m. În ambele versiuni, solidele scenei ocupă X [−71, 71], Z [−1,69, 31,104] și ajung la Y = 30,58 m în coordonate locale.

Cele nouă panouri active însumează 1.108 m². Pe lângă cele patru ecrane măsurate, modelul include fundalul de 32 × 16 m și două perechi de benzi de 19,8 × 5 m și 24,7 × 4 m. Împărțirea suprafeței rămase, montajul din spate, lățimea traverselor și desimea schelelor sunt alegeri de decor. Fețele animate se află cu 0,032 m în fața planurilor din tabel, pentru a evita suprapunerea la desenare.

## Cadre și măsurători

Canalul public BEACH, PLEASE! Festival, consultat la 12 decembrie 2026. Datele sunt de publicare. Timpii pornesc de la începutul fiecărui clip. A și E adaugă o vedere largă și una foarte apropiată față de sursele anterioare. Am exclus din măsurători reclamele suprapuse, zonele mascate și colțurile ambigue.

| Cadru | Clip și timp | Publicat | Utilizare |
| --- | --- | --- | --- |
| A | [00:01](https://www.youtube.com/watch?v=4gDg8gowJhg&t=1s) | 12 iulie 2026 | Zi, aproape frontal, ambele aripi complete. Estimarea formei. |
| B | [58:06](https://www.youtube.com/watch?v=IkKoHxB7r_s&t=3486s) | 11 iulie 2026 | Oblic la asfințit, adâncimi vizibile. Estimarea formei. |
| C | [00:15](https://www.youtube.com/watch?v=TKJXqHVnx-w&t=15s) | 10 iulie 2026 | Zi, oblic. Verificarea triunghiului și a șapte colțuri de ecran. |
| D | [02:50](https://www.youtube.com/watch?v=TKJXqHVnx-w&t=170s) | 10 iulie 2026 | Cadru strâns. Triunghiul și un colț de ecran. |
| E | [02:20](https://www.youtube.com/watch?v=4gDg8gowJhg&t=140s) | 12 iulie 2026 | Aproape, unghi larg. Triunghiul și patru colțuri de ecran. |
| Aerian | [05:45](https://www.youtube.com/watch?v=TKJXqHVnx-w&t=345s) | 10 iulie 2026 | Verificare vizuală a adâncimii fermelor, podiumului și turnurilor din dreptul regiei. |

### Reproducerea comparației

Cu dependența Three.js a proiectului instalată, rulează din rădăcină `node --test festival/sectors/main/main.test.js`. [Proba](main.test.js) folosește doar [citirile numerice proprii](measurements.js), [calculul de proiecție](projection.js) și geometria din sector. Rulează fără rețea. Datele și calculul rămân în afara codului de redare.

1. Pentru recitire am selectat în memorie fluxul video 299, 1920 × 1080 la 60 cadre/s, și am decodat cu FFmpeg primul cadru de la secunda întreagă indicată (`-ss` înainte de intrare, un cadru RGB24, fără sunet). Am citit vârfurile și colțurile pe o grilă, cu decupaje mărite. Originea pixelilor e sus în stânga. Pozițiile lipsă sunt `null`. Un remontaj, altă decodare, ceața, reflexiile și contururile neclare pot schimba citirile.
2. `reconstruct(A, B)` estimează împreună forma simetrică și două camere. Are 45 de parametri de formă, cu două perechi de ecrane verticale dreptunghiulare, și câte opt parametri de cameră. Fixăm Y = 28 m la cele două vârfuri superioare cele mai înalte, Y = 4 m și Z = 0 la perechea inferioară de sub ele. Aceste convenții aleg originea și scara. Nu avem o cotă măsurată pe teren. Ajustarea prin pătrate minime amortizate, cu diferențe finite și cel mult 60 de pași, adaugă reziduurile `12 × (înălțime − 2)` și `100 × k` pentru fiecare cameră. Ele favorizează camere joase și distorsiuni mici. După rotunjire și alinierea montanților, fiecare punct din decor rămâne la sub 0,15 m de soluția numerică. Aceasta este toleranța modelării.
3. `landmarks` citește muchiile din prismele instanțiate și colțurile din suprafețele animate. Pentru referință am verificat cele 41 de poziții din `original` aplicând aceeași funcție geometriei din `76b379246089aff20414ec0548b1bca43dd947ef`. Diferența maximă pe coordonată după conversia la Float32 a fost 0,000000763 m.
4. `compare` reestimează separat camera pentru fiecare versiune și cadru, numai pe vârfurile îmbinărilor argintii vizibile, cel mult 14 sus și opt jos. Folosește aceleași valori inițiale, punct principal (960, 540), înălțime 2 m, distanțe pe Z între 20 și 140 m din 10 în 10 m. Optimizează deplasarea laterală, trei unghiuri și focala. În varianta radială adaugă factorul `1 + k × r²` pentru raza normalizată a imaginii, cu penalizarea `100 × k`. Respinge proiecțiile care inversează sensul radial la repere. Această opțiune este doar pentru analiză.
5. Cele trei colțuri ale triunghiului central și colțurile vizibile ale ecranelor verticale nu intră în potrivirea camerei de evaluare. Toate punctele A și B au participat la estimarea formei. C, D și E au rămas în afara acelei estimări. C și D sunt din același clip, E este din clipul A. Nu sunt trei filmări independente. `perspective` reproduce camera obișnuită în Three.js. Testul verifică eroarea colțurilor și prin `Vector3.project`, apoi caută cu raze obstacole opace în scenă până la 6 cm în fața fiecărei poziții folosite.

### Erorile de reproiecție

Fiecare triplet indică în pixeli **RMS repere / RMS colțuri / maxim la colțuri**. RMS = `√(Σ(Δx² + Δy²) / numărul de puncte)`. Maximul este distanța euclidiană cea mai mare. Pentru totaluri am grupat punctele înaintea extragerii rădăcinii.

| Cadru | Repere + colțuri | `76b3792` | Acum, perspectivă | Acum, cu termen radial |
| --- | ---: | ---: | ---: | ---: |
| A | 22 + 19 | 55,02 / 45,81 / 75,19 | 5,02 / 6,08 / 12,88 | 1,70 / 4,13 / 9,75 |
| B | 17 + 12 | 70,84 / 63,88 / 96,69 | 4,02 / 6,32 / 12,83 | 2,53 / 5,25 / 12,36 |
| C | 17 + 10 | 56,91 / 62,47 / 103,77 | 4,64 / 7,70 / 14,13 | 3,18 / 5,38 / 11,09 |
| D | 11 + 4 | 84,85 / 76,13 / 91,90 | 4,54 / 4,94 / 6,68 | 4,19 / 4,24 / 5,60 |
| E | 11 + 7 | 106,62 / 76,19 / 93,73 | 49,67 / 43,21 / 59,93 | 5,24 / 9,09 / 19,54 |

Pe C, D și E, RMS la colțuri este **69,98 → 25,60 px** în perspectivă și **75,43 → 6,69 px** dacă ambele versiuni primesc și termenul radial. La E, valoarea estimată pentru modelul nou este k ≈ −0,248. Distorsiunea explică o parte din abatere, dar poate compensa și geometria aproximativă. Nu cunoaștem parametrii reali ai obiectivului. Studioul folosește perspectiva obișnuită.

În perspectivă, pe cele nouă observații ale vârfurilor triunghiului, RMS scade de la 67,65 la 20,94 px. Pentru cele 12 colțuri ale ecranelor scade de la 71,68 la 28,59 px.

**De ce am înclinat triunghiul.** Am refăcut ajustarea din A și B și cu triunghiul constrâns la un plan vertical (`vertical: true`). Înainte de rotunjire, la verificarea pe C, D și E, RMS pe triunghi e 36,50 px cu plan vertical și 21,61 px cu înclinare liberă. Pe ecrane diferența e mică și în sens opus, 27,36 față de 28,13 px. Datele susțin înclinarea. Retragerea de 6 m depinde de scara aleasă.

Pe A, D și E, soluția de referință atinge limita de 140 m. Ca probă de sensibilitate, `freeCamera` pornește din soluția de perspectivă, elimină grila de distanțe și permite mișcarea verticală cu penalizarea de la pasul 2. Pe aceleași 21 de colțuri rezultă **70,81 → 32,36 px**. La E noua cameră urcă la 9,45 m în model și colțurile se abat cu 55,22 px RMS. Acest cadru nu permite o concluzie sigură despre adâncime.

### Verificare nocturnă pe un al patrulea clip

[00:59, publicat pe 12 iulie 2026](https://www.youtube.com/watch?v=rlAFP37pL3Q&t=59s). Am luat media canalelor RGB pe rândurile 767–773. Pentru fiecare margine citită vizual am căutat maximul diferenței absolute `|I(x+1) − I(x−1)|` în ±5 px. Pentru abscisele ordonate a, b, c, d, raportul `√((b−a)(d−c)/((c−a)(d−b)))` dă lățimea unui ecran împărțită la distanța dintre centre. Presupune două ecrane egale, paralele, coplanare, cu muchii verticale, și o proiecție fără distorsiune. Ultima coloană variază independent fiecare margine cu ±3 px, în toate cele 16 combinații. Intervalul arată sensibilitatea citirii.

| Pereche | Margini la rândul 770, px | Observat | `76b3792` | Acum | Sensibilitate |
| --- | --- | ---: | ---: | ---: | ---: |
| Interioară | 543, 642, 1224, 1331 | 15,03% | 15,63% | 14,19% | 14,15–15,90% |
| Exterioară | 311, 381, 1522, 1602 | 6,15% | 7,69% | 5,53% | 5,66–6,65% |

RMS pentru ambele perechi scade de la 1,17 la 0,74 puncte procentuale. **Perechea interioară era mai apropiată înainte** (eroare absolută de 0,60 față de 0,84 puncte). Pentru exterior eroarea scade de la 1,54 la 0,63 puncte, dar valoarea rămâne sub interval. Reflexiile, saturația albului și distorsiunea sunt surse posibile de eroare. Nu am ajustat geometria după această probă.

## Lumina și reperele pentru filmare

În A se văd linii verzi pe un fond întunecat și îmbinări metalice. În B se disting bine soclurile verzi, panourile stinse și boxele suspendate. În clipul nocturn, [00:31](https://www.youtube.com/watch?v=rlAFP37pL3Q&t=31s) și [00:59](https://www.youtube.com/watch?v=rlAFP37pL3Q&t=59s) arată benzi late albe și cele patru ecrane verticale, [01:59](https://www.youtube.com/watch?v=rlAFP37pL3Q&t=119s) o fază aproape întunecată și [02:00](https://www.youtube.com/watch?v=rlAFP37pL3Q&t=120s) accente portocalii.

Grafica originală arată o eclipsă deasupra apei, cu reflexia fragmentată de valuri. Ziua apar contururi verzi pe cadre și panouri. Seara, benzile, ecranele, fasciculele și reflexiile trec treptat prin faze comune. În ciclul propriu de 24 s, la 9 s predomină albul, la 14 s aripile se sting aproape complet, iar la 19 s predomină chihlimbarul. Compoziția, culorile și ritmul sunt interpretări. Nu am reprodus însemnele, imaginile ecranelor sau coregrafia concertelor. Nu am calibrat expunerea sau intensitatea luminii în unități fizice.

| Cadre WebGL de probă | Cameră XYZ în grila globală | Țintă XYZ | Unghi vertical | Timp în decor |
| --- | --- | --- | ---: | --- |
| Frontal din culoar, zi și noapte | −140, 4, 70 | −140, 12, 143 | 48° | 4,29 s |
| Frontal, apus și trei faze de noapte | −140, 4, 70 | −140, 12, 143 | 48° | 3,8 s la apus, 9, 14 și 19 s noaptea |
| Oblic lângă podium, noapte | −168, 6, 104 | −136, 12, 144 | 44° | 3 s |
| De sus spre culise, zi | −140, 74, 103 | −140, 11, 145 | 58° | 4,29 s |

Am verificat vizual sectorul izolat la 864 × 486 cu iluminarea din [studio](../../light.js), fără public, la detaliu redus și cu harta umbrelor redusă la 128 × 128. Am inspectat și perspectivele A, B și C la detaliu ridicat, cu lumină de zi, la 4,29 s. Aceste cadre de lucru nu schimbă camerele sau traseele din studio.

## Piese păstrate și limite

- Podeaua la Y = 0,025 ocupă X [−250, −40], Z [−36, 190]. Scena centrală are aproximativ 42 × 26 m, la 2,18 m deasupra podelei. Pasarela lată de 6 m avansează aproximativ 44,4 m. Capătul octogonal are 10,8 m între laturile opuse. Pentru contextul gazonului, diagonalelor și rondului vezi [F1 și F2](../evidence/NOTES.md).
- Regia este la X = −140, Z = 51. Barierele centrale se întrerup la regie. Tribunele au câte 13 rânduri pe lungimea de 56 m. Cele patru turnuri auxiliare au aproximativ 17 m. În imaginile aeriene turnurile sunt aliniate transversal. În decor păstrăm amplasamentele convenționale de pe marginile zonei de public.
- Cei 11 pivoți ai editorului își păstrează ordinea. Scena, podiumul, regia, tribunele, fiecare turn, podeaua și barierele se pot muta separat. Culoarele au fost verificate în poziția de bază. După mutări trebuie reverificate. Oamenii sintetici, atmosfera, iluminarea globală, umbrele globale și interfața aparțin integrării. Efectele din sector folosesc materiale aditive și texturi calculate local.

## Sursele de context din versiunea de referință

Pagini publice consultate la 12 decembrie 2026. Drepturile asupra imaginilor și materialelor editoriale aparțin titularilor. Sursele vizuale au servit doar la observație. Niciun activ al organizatorilor sau al presei nu este inclus în decor.

| Reper | Ediție | Ce susține | Ce rămâne estimat |
| --- | --- | --- | --- |
| [Harta Nibiru](https://nibiru.net/harta), [Despre Nibiru](https://nibiru.net/despre), [Cum ajungi](https://nibiru.net/cum-ajungi) | Parc și festival | Contextul litoral, amplasamentul general și existența arenei permanente | Harta interactivă nu a furnizat cote verificabile. Nu am extras harta sau modelul 3D. |
| [Beach, Please! · About](https://beach-please.ro/about) | Istoricul ediției 2026 și anunțul pentru 2027 | Festivalul de cinci zile și contextul din Costinești | Nu am transpus dimensiuni sau dotări din 2027. |
| [Știrile PRO TV, 7 iulie](https://stirileprotv.ro/divers/statiunile-care-incaseaza-in-cinci-zile-cat-intr-o-luna-de-vara-de-pe-urma-nibiru-cazarea-ajunge-si-la-9-000-de-lei.html) și [Constanța Financiară](https://constantafinanciara.ro/beach-please-deschide-statiunea-nibiru-organizatorii-estimeaza-un-impact-de-400-de-milioane-de-euro-in-economia-judetului-constanta/) | Festival 2026 | Peste 1.100 m² LED pe scena principală și o structură de schele extinsă | Suprafața exactă, împărțirea pe panouri și desimea diagonalelor sunt ale propunerii. |
| [mateco România, relatarea despre montajul din Costinești](https://www.linkedin.com/company/mateco-romania) | Vara 2026 | Furnizorul indică peste 130 m lățime, aproape 30 m înălțime și peste 1.100 m² LED | Reper aproximativ din postarea publică indexată. Profilul se actualizează. Deschiderea exactă a aripilor rămâne ipotetică. |
| [ZIUA de Constanța, 11 iulie](https://www.ziuaconstanta.ro/stiri/eveniment/video-inna-si-deliric-x-silent-strike-au-electrizat-scena-beach-please-945674.html) și [galeria din 12 iulie](https://www.ziuaconstanta.ro/stiri/actualitate/foto-ziua-4-la-beach-please-2026-future-si-quavo-au-ridicat-costinestiul-in-picioare-945676.html) | Festival 2026 | Cadre scenice deschise, boxe suspendate, panouri înalte, fascicule deasupra publicului | Pentru geometria revizuită am folosit filmările datate de mai jos. |
| [Contractul de sector](../../CONTRACT.md) | Decor 2026 | Sistem metric, axă, față, zonele publicului, variante | Înregistrarea în teren și repartizarea echipamentelor nu sunt măsurate topografic. |

### Prima comparație vizuală, inclusă în `76b3792`

În acea versiune am comparat cadre din două concerte de pe canalul Beach, Please! cu o proiecție frontală simplificată a geometriei locale. Marcajele sunt de la începutul fiecărui clip. Datele de mai jos sunt cele de publicare. Am ignorat reclamele pentru 2027 suprapuse peste imagini.

| Sursa consultată direct · festival iulie 2026 | Ce se vede | Interpretare în model |
| --- | --- | --- |
| [Concert publicat la 10 iulie · 00:15](https://www.youtube.com/watch?v=TKJXqHVnx-w&t=15s) | Cadre cu montanți drepți, adâncime vizibilă sub traverse, triunghiuri deschise la culoare la îmbinări, corpuri mici suspendate și ecrane verticale. | Încredere mare în contur. Am înlocuit arcadele teșite cu grinzi care se întâlnesc spre public, fețe metalice și lumini încastrate. |
| [Același concert · 05:38](https://www.youtube.com/watch?v=TKJXqHVnx-w&t=338s) | Din aer se văd console ieșite spre public, o rețea densă de schele, pasarela închisă la culoare, turnurile ajurate cu boxe în dreptul regiei. | Încredere mare pentru aceste forme, medie pentru adâncime. Am adăugat diagonale în spatele fațadei și console ajurate pe turnuri. În filmare turnurile sunt aliniate transversal. Cei patru pivoți existenți de pe marginile zonei de public rămân convenționali. |
| [Concert publicat la 11 iulie · 58:06](https://www.youtube.com/watch?v=IkKoHxB7r_s&t=3486s) | Din lateral se disting un soclu verde continuu în trepte, boxe negre suspendate în grupuri, un triunghi plin cu bordură și o bandă închisă pe muchia podiumului. | Încredere mare pentru contrast și poziția relativă. Am folosit panouri verzi mate fără imprimeu, prisme fără însemne, șiruri de boxe și un brâu întunecat. Panta aparentă a pasarelei rămâne incertă. Am păstrat planul orizontal. |
| [Același concert · 58:10](https://www.youtube.com/watch?v=IkKoHxB7r_s&t=3490s) și [58:19](https://www.youtube.com/watch?v=IkKoHxB7r_s&t=3499s) | Frontal se văd vârfurile cele mai înalte deasupra ecranelor interioare, centrul coborât, cadrele mai joase spre extremități și scara din mijlocul podiumului. | Încredere mare în siluetă și existența scării. Am ales șapte cadre pe fiecare parte și 12 trepte într-un decupaj de 2,86 × 3,60 m. Numărul treptelor, profilul octogonal, pozițiile luminilor și toate cotele sunt estimări. |

Am revăzut și cele trei fotografii din articolul ZIUA de Constanța din 12 iulie legat mai sus. Nu oferă o vedere suficientă asupra scenei principale pentru a stabili alte cote. Ecranele, efectele și grafica rămân creații ale proiectului. Am păstrat axa, amprenta, ordinea celor 11 pivoți și camerele. Nu am mutat obiecte în suprafețele rezervate publicului.

## Probe proprii și proveniență

Cele zece teste din sector verifică zona rezervată publicului și limitele solidelor, înălțimea podelei, ordinea editorului, aria și orientarea panourilor, revenirea în timp, ciclul de lumini, edițiile, editările și bugetul geometric. Verifică prin raze centrele celor nouă panouri, scara de la capătul pasarelei și vizibilitatea reperelor din cele cinci camere estimate. Comparația numerică și secțiunea nocturnă sunt incluse în aceeași comandă. Vizibilitatea din orice unghi rămâne neverificată.

La camera (−140, 5, 85), noaptea, am numărat 51 de apeluri de desen și 73.560 de triunghiuri la detaliu ridicat, 45 și 67.800 la detaliu redus. La 450 m înălțime și detaliu redus sunt 42 și 40.992. Numărătoarea include toate obiectele vizibile din sector înainte de eliminarea celor din afara cadrului. Nu am măsurat cadre pe secundă.

Am exportat sectorul în memorie cu [makeGLB](../../exports.js), la detaliu ridicat, noapte, t = 4,29 s, și l-am reimportat cu GLTFLoader. Pentru cele 24 de prisme, abaterea maximă între elementele matricelor în coordonate globale a fost 4,77 × 10⁻⁷. Fișierul de 1.699.716 octeți a păstrat fundalul static, fără ecrane animate sau fascicule. Vizualizatorul trebuie să accepte `EXT_mesh_gpu_instancing`. Probele au vizat sectorul izolat. Nu am regenerat pachetul întreg, nu am testat livrarea alertelor pe telefoane și nu am efectuat măsurători la fața locului.

OpenAI Codex a consultat materialele publice în memorie, a citit punctele, a scris ajustarea numerică, geometria, grafica, animațiile, datele sintetice, testele și documentația sectorului pentru Radu. Drepturile asupra filmărilor și fotografiilor rămân la titulari. Nicio licență de redistribuire nu este presupusă. Nu am stocat cadre, fluxuri sau materiale grafice externe. Citirile descriu exclusiv decorul. Nu am înregistrat date despre persoane sau date radio.

| Utilizare | Sursă, versiune și licență |
| --- | --- |
| Redare și probe GLB | [Three.js 0.180.0 din npm](https://www.npmjs.com/package/three/v/0.180.0), [MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE), inclusiv GLTFExporter și GLTFLoader. Singura dependență de redare a sectorului. |
| Calcul și teste | [Node.js](https://nodejs.org/) 26.14.0, MIT pentru codul propriu. Biblioteca standard și Three.js. |
| Observație în memorie | [yt-dlp](https://github.com/yt-dlp/yt-dlp) 2026.11.23, Unlicense pentru codul propriu. [FFmpeg](https://ffmpeg.org/) 6.1.1-3ubuntu5, versiune Ubuntu compilată cu GPL. [Python](https://www.python.org/) 3.12.3, PSF. [Pillow](https://pypi.org/project/pillow/10.2.0/) 10.2.0, HPND. [NumPy](https://pypi.org/project/numpy/1.26.4/) 1.26.4, BSD-3-Clause. [Requests](https://pypi.org/project/requests/2.31.0/) 2.31.0, Apache-2.0. |
| WebGL local, fără server | [playwright-core](https://www.npmjs.com/package/playwright-core/v/1.56.1) 1.56.1, Apache-2.0. Google Chrome 158.0.8127.107, licență Google Chrome, cu SwiftShader. |

Uneltele de observație și de probă nu intră în decor. Redarea nu cere acces la rețea.
