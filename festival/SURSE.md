# Decorul Voost Rescue Mesh · surse și incertitudini

**Exercițiu · Reconstrucție 3D**. Propunere pentru film. Nu este hartă oficială, ghid de orientare, plan de incidente sau simulare radio. Cercetare la 12 decembrie 2026. Absența unei confirmări aici nu exclude alte anunțuri.

## Matricea ansamblului

| Reper | Ediție și sursă publică | Observație | Încredere și transpunere |
|---|---|---|---|
| Calendar | [Beach, Please!](https://beach-please.ro/about), [program 2026](https://beach-please.ro/previous-editions) | Festival 8–12 iulie 2026 | Ridicată pentru date. Nu certifică amplasarea fiecărei scene. |
| Parc | [Descriere](https://nibiru.net/despre), [planul ilustrat cu vederi 2D și 3D](https://nibiru.net/harta) și [prezentare](https://nibiru.net/) | Parc între calea ferată și strada dinspre litoral, arenă la sudul zonei de promenadă, roată spre calea ferată, scene, berărie, sport, atracții și planete | Ridicată pentru existența zonelor. Medie pentru vecinătăți. Planul ilustrat nu are o scară topografică verificată. Pozițiile exacte sunt interpretări. |
| Referință WGS84 | [Acces public NIBIRU](https://nibiru.net/cum-ajungi), destinația din [legătura indicată acolo](https://maps.app.goo.gl/naiGK9dFFoncGNcJ6) | 43,9618116° N, 28,645624° E, reper public de acces | Ridicată pentru destinația linkului. Este originea calculelor locale, fără pretenția de centru sau poartă măsurată. |
| Direcție și dimensiune | [Memoriul Arhi-Tem, martie 2026, pp. 14–15](https://www.ziuaconstanta.ro/images/stories/2026/03/31/nibiru-real-estate-srl-lidl-memoriu.pdf), imobil 114172. [Definiție Stereo 70](https://epsg.io/3844.proj4) | Segment între punctele 9 și 32, 412,0 m și azimut aproximativ 22,8° spre nord-est. Terenul descris în memoriu are 53.719 m² înainte de alipire. | Ridicată pentru distanța dintre puncte. Medie pentru direcția laturii. Punctele nu sunt capetele măsurate ale parcului. Suprafața acestei parcele nu se extrapolează la întregul complex. |
| Incintă de filmare | Grila proiectului și [planul organizatorului](https://nibiru.net/harta), 2026 | 520 × 400 m, 208.000 m² de platou. Include spații de tranziție între zone. | Estimare. Latura de 400 m este cu circa 3% mai mică decât segmentul de control din est. Lățimea și centrul sunt ipoteze, fără toleranță de măsurare demonstrată. |
| Portalul Mareelor | Recuzită originală, ambele variante | 23 de arce pe un soclu de 21 × 47 m | Invenție deliberată pentru studiul de lumină. Ascuns inițial. Se activează din Decor sau prin cadrul Portal. |
| Sezonul următor | [Anunț Beach, Please!](https://beach-please.ro/), [NIBIRU](https://nibiru.net/) | Beach, Please! 7–11 iulie 2027, NIBIRU 24 iunie–5 septembrie 2027, cu Galaxia, Nebula X, Rock Days, K-Pop Days, Stardust și Retrograde anunțate la Arena | Calendarul anunțat nu furnizează o nouă amprentă măsurată. Nicio geometrie viitoare nu a fost introdusă în decorul 2026. |

## Cum am verificat unghiul

Am citit două perechi numerice din inventarul Stereo 70. În ordinea est, nord în metri, 9 are (792816.731, 280511.729), iar 32 are (792674.222, 280124.896). Diferențele dau o lungime de aproximativ 412,25 m în grila proiectată. Conversia Proj4js 2.19.10, MIT, cu definiția EPSG:3844 de mai sus, produce aproximativ (127,03 est, 392,12 nord) și (−32,67 est, 12,31 nord) față de reperul din link. Folosim local 80.270 m pe grad de longitudine și 111.110 pe grad de latitudine. Segmentul rezultat în planul local are 412,02 m. [Transformarea](geo.js) plasează convențional mijlocul laturii estice a platoului la mijlocul segmentului. Centrul estimat al platoului se află astfel în jur de 43,96454° N și 28,64323° E. Precizia zecimalelor reproduce calculul, fără să exprime precizia amplasării. Variațiile de datum, alegerea reperelor, geometria schematică și lipsa unei ridicări a incintei limitează reconstrucția.

## Observații directe din filmări

Am vizionat prin flux public secvențe de pe paginile oficiale [Acasă](https://nibiru.net/) și [Despre](https://nibiru.net/despre). Timpii rotunjiți indică ferestre de control, nu data captării. Organizatorul nu datează individual fiecare cadru. Sunt indicii vizuale pentru sezonul 2026 cu încredere medie. Nicio filmare originală a operatorului, imagine, sunet, textură, marcă grafică sau secvență extrasă nu este inclusă în produs.

| Clip găzduit de organizator | Timp aproximativ | Indiciu vizual folosit |
|---|---|---|
| [Survol](https://cdn.nibiru.net/media/nibiru/events/homepage/site_clip_3_web_1.mp4) | 00–06 s și 09–15 s | Piațetă și ax pietonal larg, volume comerciale joase, corturi, arbori tineri și terenuri albastre, apoi planete și roată spre capătul dinspre câmp. |
| [Arena](https://cdn.nibiru.net/media/nibiru/events/homepage/NIBIRU_ARENAf_compressed.mp4) | 04–06 s și 08–10 s | Contrastul dintre zonele nocturne. Discul luminos central și ecranele laterale în trepte. |
| [Divertisment](https://cdn.nibiru.net/assets/about/divertisment.mp4) | 00–06 s, 08–10 s, 18–23 s | Leagăne suspendate pe turn, contur LED, roată la distanță, scenă dreptunghiulară, apoi disc și aripi de ecrane. |

Niciunul dintre aceste cadre nu este suficient pentru triangulație metrică. Atribuirea exactă a anului, ocluziile, montajul și distorsiunea obiectivului sunt surse de eroare. Nu am colectat identități sau traiectorii reale. Paginile și clipurile rămân sub drepturile titularilor. S-au folosit numai observații factuale, realizând geometriile independent. Nicio licență de redistribuire a acestor active nu este presupusă.

## Confruntarea cu filmări din cele două perioade

[Fișa de lectură a celor opt filmări](sectors/evidence/NOTES.md) identifică separat 15 momente de festival și 19 de parc, cu legături temporale, proveniență și limite. „F” și „P” trimit la seriile din fișă. Am folosit comparații vizuale ale volumelor și vecinătăților. În afara segmentului de control și a eșantioanelor de țărm, toate cotele de mai jos sunt **dimensiuni alese în model**. Ele permit montajul în metri. Niciuna nu provine din recunoașterea persoanelor.

| Sector și ediție | Sursă și apreciere | Transpunere și incertitudine |
|---|---|---|
| [Litoral](sectors/terrain/NOTES.md) · ambele | WorldCover v200, Sentinel-2B din 10 iulie 2026, F1 și P1. Direcție bine susținută, nivel mediu pentru mal | La Z = 0 apa începe la X ≈ 525 m, cu incertitudine de zeci de metri sau mai mult. Faleza de 7 m, locuințele dintre parc și apă, parcelele și stațiunea sunt scenografie. |
| [Perimetru](sectors/edge/NOTES.md) și camping · ambele | Planul 2D și P1. Încredere medie în alăturări pentru parc, scăzută pentru configurația din iulie | Parcarea de 430 × 132 m a trecut la vest de calea ferată, pivot (−399, −35). Campingul de 410 × 142 m ocupă nordul. Șapte portaluri, formele, ocuparea și contururile sunt estimări. |
| [Scena principală](sectors/main/NOTES.md) · festival | F1, F2. Încredere ridicată pentru tipurile de volume și contrastul dintre soluri | Fațadă de 142 × 30,5 m cu cadre în trepte, triunghi suspendat, pasarelă, regie, panouri și turnuri. Două suprafețe minerale și culoar central. Rond pe gazon la (−88, 5), cu alei oblice. Configurația LED este originală. |
| [Arena și scena dinspre litoral](sectors/arena/NOTES.md) · ambele | P1, F3, F4 și clipurile organizatorului. Încredere ridicată pentru disc, medie pentru vecinătăți | Arena are podium de 96 × 29 m, disc de 28,90 m, două insule verzi și o structură joasă pe ax. Scena mică are podium de 46 × 16 m. Asocierea acestei scene cu Essence în iulie rămâne ipoteză. |
| [Promenadă](sectors/street/NOTES.md) · ambele | P1, P2, prezentarea NIBIRU. Încredere medie în lungimea de ordinul a 200 m și tipurile de clădiri | Alei de 12 și 13 m, 18 standuri de 12–22 m, terase, galerii și fațade joase. Toate firmele sunt inventate. |
| [Jocuri și atracții](sectors/rides/NOTES.md) · ambele | F3, P1, P2 și planul 2D. Încredere medie în vecinătăți | Roată de circa 40 m și 24 de cabine, tobogane lângă cupola albă, pendul, carusel și pavilioane. Înălțimea anunțată pentru 2027 nu confirmă cota din 2026. |
| [Muzeul Planetelor](sectors/rides/park.js) · parc | P1 la 02:38 și 03:01, planul 2D. Prezența planetelor este bine susținută | Nouă globuri cu raze între 2,85 și 12 m, de o parte și de alta a aleii. Același rond ca în iulie. Cortul circular din ilustrație rămâne ascuns inițial deoarece data instalării este incertă. |
| [Spații comune](commons.js) și [pavilioane](details.js) · ambele | Survolul organizatorului, P1 la 00:53 și 03:05, F1 și F3. Încredere medie pentru existență, scăzută pentru amplasament | Două terenuri de 10 × 20 m și unul de 15 × 28 m, două cupole ajurate, cinema în aer liber, iluminat, arbori și legături pavate. Selecția sporturilor și cotele sunt interpretări. |
| [Figurație](sectors/crowd/NOTES.md) · ambele | Generare sintetică, fără măsurarea mulțimii | 0–15.568 figuri în varianta de festival și 0–3.368 în parc, cu sămânța studioului. Centrul rondului, insulele verzi și regia sunt ocolite. Nicio concluzie despre capacitatea reală. |
| [Lumină](light.js), [efecte](effects.js) și [cameră](paths.js) · ambele | Interpretare proprie, ritm și culoare inspirate de contrastul observat în filmări | Soare reglabil față de grila rotită, umbre, ceață, iluminare de seară și reflexii aproximative. Fără efemeride sau reproducerea unui spectacol. |

### Atribuire pentru țărm

Zanaga și colab., [ESA WorldCover 10 m 2021 v200](https://doi.org/10.5281/zenodo.7254221), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. Contains modified Copernicus Sentinel data (2026). Au fost generalizate limitele claselor de apă, cu prelungire artistică spre orizont. [Nota terenului](sectors/terrain/NOTES.md) conține cele cinci secțiuni, sursa Sentinel și licențele. Nu sunt incluse rastere.
