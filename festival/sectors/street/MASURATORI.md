# Promenada și The Fool în cadrele NIBIRU 2026

**Exercițiu · Reconstrucție 3D** · măsurători la 12 decembrie 2026

Am comparat două versiuni ale decorului în coordonatele fotografiilor. Am urmărit proporții, limite de suprafețe și distanțe între repetiții. Imaginea singură nu stabilește scara în metri. Pozițiile clădirilor pe grila studioului, distanța între umbrare și echivalența parcului de vară cu săptămâna festivalului rămân ipoteze.

## Cum se repetă comparația

Din acest director, cu Node.js 26.14.0, Git și Three.js 0.180.0, rulează pe rând comenzile de mai jos. Dacă lipsește Three.js, vezi [instalarea locală din contract](../../CONTRACT.md). Proba nu folosește rețeaua, nu scrie imagini și nu schimbă ramura.

```sh
nice -n 17 taskset -c 7 node masuratori.mjs --base
nice -n 17 taskset -c 7 node masuratori.mjs
nice -n 17 taskset -c 7 node --test --test-isolation=none street.test.js
```

[Proba](masuratori.mjs) citește la prima comandă modulele sectorului din `76b379246089aff20414ec0548b1bca43dd947ef` prin `git show`. La a doua citește fișierele locale. În ambele cazuri construiește sectorul cu sămânța 123 și folosește intervalul de indici pentru vederea de la 250 m. Astfel măsurăm aceleași piese de bază și excludem accesoriile care apar numai de aproape. Proiecția fotografică se face separat, pe vârfurile locale ale pieselor și pe texturile generate. Nu am comparat două randări pixel cu pixel.

## Ce s-a schimbat

Valorile sunt în pixeli la dimensiunile originale. La puncte, fiecare eroare este distanța euclidiană dintre poziția proiectată și cea citită. La intersecții sau la pas este diferența absolută pe axa indicată. Media este aritmetică. Proba afișează și fiecare abatere individuală. Nu agregăm rezoluții sau subiecte diferite.

| Reper | Observații | Media în 76b3792 | Media după corecție | Maxim după corecție |
| --- | ---: | ---: | ---: | ---: |
| F3 · colțurile de sus ale ecranului, ajustare | 2 | 203,15 | 3,92 | 4,00 |
| F3 · muchiile laterale la y = 565 | 2 | 201,56 | 3,62 | 4,14 |
| F4 · colțurile de sus, control oblic | 2 | 160,41 | 20,72 | 21,10 |
| F4 · muchiile laterale la y = 660 | 2 | 161,29 | 22,52 | 23,66 |
| D · vârfurile profilelor, ajustare | 4 | 78,99 | 14,16 | 18,33 |
| D · tivul central, pe verticală | 1 | 9,45 | 3,44 | 3,44 |
| P · vârfurile din aer | 6 | 9,48 | 5,05 | 9,76 |
| R · colțurile meniurilor, ajustare | 16 | 121,58 | 4,04 | 7,86 |
| R · pasul nervurilor pe orizontală | 3 | 94,36 | 0,32 | 0,39 |
| R · pasul lamelelor pe verticală | 5 | 7,69 | 0,12 | 0,19 |

La F4 rămâne un decalaj de circa 21 px, aproximativ 3,3% din lățimea de 630 px între colțurile de sus. La P, în ordinea punctelor de mai jos, ultimele două erori **cresc** de la 6,40 la 9,76 px și de la 4,95 la 6,21 px. Celelalte patru scad. Aceasta este o verificare internă pe cadre cunoscute. Nu avem imagini de control independente de selecția autorului.

## Fișiere oficiale consultate în memorie

Originea este colțul de sus din stânga, x spre dreapta și y în jos. Coordonatele din perechi sunt separate prin virgulă. În tabelele de coordonate, punctul indică zecimale. Ultima coloană dă primele 16 caractere hexazecimale din SHA-256 al răspunsului HTTP pentru a detecta înlocuirea materialului. Datele sunt din antetul `Last-Modified`, în UTC. Ele indică versiunea fișierului, fără a proba data filmării.

| Cod și sursă NIBIRU | Pixeli | Modificare în 2026 | SHA-256, început |
| --- | --- | --- | --- |
| [D · selecția de zi 2026](https://nibiru.net/promenada/bestof-2026/promenade-day.webp) | 2000 × 1333 | 9 decembrie | `43f8a1794febb227` |
| [P · panoramă aeriană](https://cdn.nibiru.net/media/nibiru/events/promenada-nibiru.jpg) | 1600 × 1199 | 11 septembrie | `0d77990fa0a7d02d` |
| [V · survol la 00:07,600](https://cdn.nibiru.net/media/nibiru/events/homepage/site_clip_3_web_1.mp4#t=7.6) | 1080 × 1080, 30 cadre/s | 6 august | `53b8dea43722f53c` |
| [R · restaurante](https://cdn.nibiru.net/media/nibiru/events/Restaurante___Fast_food_NIBIRU_-_2400x900.webp) | 2400 × 900 | 6 august | `e96963b49f9e93b2` |
| [F2 · gradene](https://cdn.nibiru.net/assets/location/the-fool/2.webp) | 1800 × 1200 | 7 august | `47c22290273fd2a4` |
| [F3 · scenă](https://cdn.nibiru.net/assets/location/the-fool/3.webp) | 1800 × 1200 | 7 august | `216b2d9627528c2f` |
| [F4 · scenă oblică](https://cdn.nibiru.net/assets/location/the-fool/4.webp) | 1800 × 1200 | 7 august | `9a50dda365c5e42a` |
| [A · detaliu al marginii din dreapta](https://nibiru.net/about-us/loc-the-fool.webp) | 1280 × 1600 | 9 decembrie | `aa204faeb18595e8` |
| [F · exterior nocturn 2026](https://cdn.nibiru.net/media/nibiru/events/the-fool-real-2026.jpg) | 1254 × 1254 | 16 noiembrie | `8f91f9cdc4bf329c` |

P și A completează [galeria promenadei](https://nibiru.net/promenada) și [galeria The Fool](https://nibiru.net/location/the-fool) prin legăturile oficiale de navigare și [prezentare](https://nibiru.net/despre). [Imaginea principală The Fool](https://cdn.nibiru.net/assets/location/the-fool/HERO.jpg) are același conținut ca F. O numărăm o dată. În V am verificat și pozițiile din montaj la 00:09,600 și 00:10,400. Măsurarea de mai jos folosește cadrul 228, numerotat de la zero.

## The Fool

În F3 am numărat 11 coloane de găuri pe un panou. Între cele două schimbări de nivel de sus sunt șase panouri, deci 65 de pași între centrele găurilor extreme. În F4 se văd încă două panouri în stânga, iar în F3 încă două în dreapta. În F4 se pot urmări 32 de rânduri până la rostul de jos. Am estimat încă două rânduri până la podium, folosind A pentru marginea parțial ascunsă. Ecranul din A pornește lângă y = 56 și ajunge spre y = 1.000, cu pas vertical local de aproximativ 32–34 px. Marginea inferioară nu se vede complet.

| Cadru | Centre din primul rând, stânga și dreapta | Aceleași coloane, 20 de pași mai jos | Colțuri superioare ale ecranului | Control la mijloc, x stânga și dreapta |
| --- | --- | --- | --- | --- |
| F3 | (236.5,263.4) (1411.8,296.1) | (228,651.1) (1421.7,649.6) | (423,346) (1260,366) | 419 și 1265 la y = 565 |
| F4 | (700,420.2) (1591.5,284.5) | (697.2,671.6) (1617,634.1) | (775,458) (1405,378) | 772 și 1420 la y = 660 |

Am citit găurile prin centrele petelor întunecate din ferestre restrânse la panou, cu prag de gri 121–135 din 255 și control vizual. Am folosit doar cele patru găuri pentru omografia fiecărei vederi. Aceasta mapează dreptunghiul de 65 × 20 de pași în fotografie. În coordonatele peretelui complet, prima gaură este la 22,5 pași de marginea stângă și 0,5 de sus. Folosim aceeași normalizare a dreptunghiului exterior pentru ambele versiuni. Grila generată de fiecare versiune este numărată separat în textura mapată, înainte de acoperirea ei cu ecranul.

În F3, omografia inversă dă pentru colțurile de sus aproximativ (9.59,4.10) și (55.81,4.19) față de prima gaură. Am centrat un ecran de 46,2 pași cu marginea la 4,6 pași de sus. Cele 32 × 48 de repetiții vechi, cu pas orizontal de circa 47 cm și vertical de 14 cm, deveneau ovale. Am folosit 110 × 34, pas aproape pătrat de 13,6 cm la deschiderea păstrată de 15 m. Diametrul desenat este 0,426 din pas. În F3 se văd pete de aproximativ 8 px la pas de 19–20 px în stânga. Ecranul trece de la 9,30 × 6,12 la 6,30 × 4,01 m. Titlul generic rămâne pe banda superioară.

Nu am folosit muchiile intermediare și colțurile ecranului din F4 la alegerea lățimii. Am tratat ecranul și peretele drept coplanare pentru această probă. În realitate pot exista adâncimi diferite, rosturi neregulate și distorsiuni de obiectiv. Decalajul în aceeași direcție al celor două colțuri în F4 este compatibil cu această limită. Eroarea raportată nu verifică distanța până la scenă sau înălțimea absolută.

În F2 se văd cel puțin cinci benzi de lemn și patru muchii închise pe treptele galbene din stânga. Am păstrat opt rânduri în decor, cu plasă și contravântuiri desenate sub banca de lemn. F3 și F4 arată câte patru incinte negre suprapuse pe soclu. În F, zona roz ocupă x = 196–1126, cu înălțimi locale de 88–95 px, deasupra unei benzi calde de circa 110 px. Am simulat în relief o firmă generică roz, șase vitrine reci și o ghirlandă. Amplasarea acestei fețe pe spatele scenei nu se poate determina din fotografie. Se încadrează în marginea existentă a platformei. Nu am reconstituit marca sau amenajarea interioară.

## Umbrare

În D am fixat înălțimea coloanei la 3,98 m și am ajustat un hexagon regulat. Punctele folosite, de la stânga spre dreapta, sunt vârfurile (62,174) (89,24) (722,11) (1044,156), inelul (442,441) (469,438) (581,435) (661,441) și baza (494,938) (510,943) (568,943). Am minimizat suma pătratelor erorilor în x și y, fără distorsiune radială, cu centrul optic la (1000,666.5). Pentru repetarea ajustării se poate folosi funcția de proiecție `dayPoint` pe vârfuri la unghiuri de 0°, 60°, 120° și 180° în planul XZ, apoi pe aceleași direcții la inel și primele trei la bază.

| Parametru | Pornire | Ajustare |
| --- | --- | --- |
| Rază vârfuri, înălțime vârfuri, raze bază și inel, m | 3.9, 6.45, 0.49, 0.84 | 4.018, 6.253, 0.479, 0.885 |
| Focală în px, adâncime până la centrul inelului în m | 2100, 16 | 1926.924, 15.612 |
| Înclinare, rotație în plan orizontal și ruliu, radiani | 0.18, 0.18, 0.012 | 0.006529, 0.030221, 0.007394 |
| Proiecția centrului inelului | (552,438) | (550.832,444.882) |

Camera ajustată rămâne fixă la comparație. Am păstrat raza la sol de 0,44 m și cele patru centre. Pentru a proteja culoarul am limitat raza brațelor la 3,90 m în locul valorii ajustate de 4,018 m. Vârfurile vechi erau la raza 3,31 și cota 6,42 m. Cele noi sunt la cota 6,25 m, cu inel de 0,88 m, montanți, diagonale, pânze curbate și proiectoare violete. Proba ia media celor opt vârfuri de triunghi de la capătul fiecărui profil. Pe tivul central din D, în afara ajustării camerei, am citit y ≈ 88 între x = 415 și 450. Proiecția mijlocului tivului trece de la (447.24,78.55) la (424.68,91.44).

În P am citit cele șase vârfuri în ordine circulară la (943,910) (960,880) (1041,870) (1110,890) (1078,925) (1012,931). Pentru o vedere aproximativ ortografică, am estimat orientarea și comprimarea axelor din hexagonul observat. Semiaxele ajustate sunt 84,18 și 31,99 px. Am folosit doar raportul lor pentru înclinare, cu scara verticală dată separat de cei 80 px estimați între centrele inelului (1025,949) și bazei (1025,1029). Poziția acestora este aproximativă. P verifică scara relativă a brațelor și înălțimea, dar orientarea folosește chiar punctele comparate.

În V la 00:07,600 lățimea extremă este aproximativ 287 − 86 = 201 px, iar cea la capul coloanei 218 − 173 = 45 px. Raportul aparent este **4,47**. Raportul razelor din model trece de la 3,94 la 4,43. Compresia, perspectiva și citirea a doar 45 px limitează precizia. O diferență de doi pixeli la inel ar duce raportul între 4,28 și 4,67.

## Front comercial și finisaje

Am raportat R la golul de 10,35 × 3 m al standului „JAR ȘI SARE”. Nu presupunem că standul fictiv are identitatea sau locul localului fotografiat. Patrulaterul golului pornește din stânga sus și trece prin (465,249) (1530,205) (1530,489) (466,569). Coordonatele celor 16 colțuri, în aceeași ordine pentru fiecare meniu, se află în `menuError`. În această perspectivă rectificată, centrele în lățimea golului sunt la aproximativ 14%, 46%, 56% și 96%. Am folosit aceleași proporții pentru cele patru standuri cu această terasă. Comparația ignoră retragerea diferită în adâncime a panourilor vechi. Verifică dispunerea frontală sub ipoteza unui plan comun.

Pentru refacerea măsurătorilor de pas, ferestrele sunt date prin colțul de sus din stânga și dimensiuni în pixeli. Am convertit în tonuri de gri, am făcut media pe direcția paralelă cu lamelele, am scăzut tendința liniară și am aplicat o fereastră Hann. Am ales maximul spectrului discret cu 4.096 eșantioane prin completare cu zerouri, pentru perioade între 2,5 și 20 px. Perioada este 4.096 împărțit la indicele maximului. Zecimalele indică rezultatul numeric al metodei, nu precizia fotografiei.

| Element | Ferestre de măsură | Pas observat, px | Pas proiectat după corecție, px |
| --- | --- | --- | --- |
| Nervuri verticale | 130 × 38 la (470,60) (660,60) (840,60) | 7.76, 7.47, 6.98 | 7.38, 7.08, 6.81 |
| Lamele de lemn | 15 × 56 la (475,477) (765,459) (980,446) (1100,439) (1325,426) | 5.33, 5.15, 4.90, 4.91, 4.79 | 5.14, 4.99, 4.87, 4.80, 4.68 |

În model, proba măsoară pasul mediu între începuturile benzilor întunecate din textura feței, folosind pragul la mijloc între minimul și maximul profilului mediu pe canalul roșu. Proiectează acest pas la centrele ferestrelor prin aceeași omografie, prelungită deasupra golului. Am trecut de la un pas de circa 94 cm pe parapet la 6,46 cm pe câmpul cu 80 de nervuri. La tejghea, de la 12,54 la 4,83 cm, cu 18 lamele pe 87 cm. Textura veche reprezenta o altă suprafață în acest loc. Rezultatul cuantifică diferența de ritm vizibilă în fațadă, fără a stabili dacă materialul real are exact această secțiune.

Am citit și mediane RGB, fără corecția expunerii. În D, pânza la (360,110) pe 110 × 70 px dă (174,151,119), iar coloana la (508,544) pe 52 × 157 px dă (203,212,214). În R, prima fereastră de pe nervuri dă (193,110,3), iar prima de pe lamele aproximativ (71,34,12). Am folosit contrastul dintre suprafețe pentru pânza caldă, stâlpul deschis, tabla ocru și lemnul închis. [Planșa procedurală](atlas.js) separă finisajele printr-o hartă liniară de 512 × 384, comună pentru rugozitate și metalicitate. Rugozitățile de 0,94 pentru pânză, 0,37 pentru aluminiu, 0,57 pentru lamele și 0,35 pentru ecran sunt alegeri de iluminare. Nu am măsurat proprietăți optice fizice.

## Origine și limite

Drepturile asupra paginilor, fotografiilor și montajului rămân la titulari. Nu presupunem o licență de reutilizare. Am consultat fișierele în memorie, fără arhivarea sau includerea lor în decor, probe sau documentație. Am măsurat numai elemente de arhitectură și mobilier. Nu am extras identități sau poziții de persoane.

OpenAI Codex a selectat și inspectat imaginile, a citit reperele, a ajustat proiecțiile, a scris geometria, texturile procedurale, probele și nota. Codul continuă sectorul propriu din concurs. Singura bibliotecă a sectorului rămâne [Three.js 0.180.0](https://www.npmjs.com/package/three/v/0.180.0), MIT, © 2010–2025 autorii three.js. Proba offline folosește modulele standard [Node.js 26.14.0](https://nodejs.org/) (MIT și licențele componentelor) și [Git 2.43.0](https://git-scm.com/) (GPL-2.0) pentru versiunea de bază.

Pentru citirile în memorie am utilizat instrumentele deja prezente pe mașină, fără a le adăuga în produs. [Python 3.12.3](https://www.python.org/) are licența PSF, [Requests 2.31.0](https://pypi.org/project/requests/2.31.0/) Apache-2.0, [Pillow 10.2.0](https://pypi.org/project/pillow/10.2.0/) HPND, [NumPy 1.26.4](https://pypi.org/project/numpy/1.26.4/) BSD-3-Clause, iar [FFmpeg și ffprobe 6.1.1-3ubuntu5](https://ffmpeg.org/) GPL-2.0-or-later în instalarea locală. Am inspectat și proiecții mici ale plaselor izolate în memorie. Ele nu evaluează umbrele, reflexiile și lumina ansamblului în WebGL.
