# Decorul Voost Rescue Mesh · surse și incertitudini

**Exercițiu · Reconstrucție 3D**. Propunere pentru film. Nu este hartă oficială, ghid de orientare, plan de incidente sau simulare radio. Cercetare la 12 decembrie 2026. Absența unei confirmări aici nu exclude alte anunțuri.

## Matricea ansamblului

| Reper | Ediție și sursă publică | Observație | Încredere și transpunere |
|---|---|---|---|
| Calendar | [Beach, Please!](https://beach-please.ro/about), [program 2026](https://www.infomusic.ro/2026/07/beach-please-2026-program-scene-ore/) | Festival 8–12 iulie 2026 | Ridicată pentru date. Nu certifică amplasarea fiecărei scene. |
| Parc | [Descriere](https://nibiru.net/despre), [planul ilustrat cu vederi 2D și 3D](https://nibiru.net/harta) și [prezentare](https://nibiru.net/) | Parc între calea ferată și strada dinspre litoral, arenă la sudul zonei de promenadă, roată spre calea ferată, scene, berărie, sport, atracții și planete | Ridicată pentru existența zonelor. Medie pentru vecinătăți. Planul ilustrat nu are o scară topografică verificată. Pozițiile exacte sunt interpretări. |
| Referință WGS84 | [Acces public NIBIRU](https://nibiru.net/cum-ajungi), destinația din [legătura indicată acolo](https://maps.app.goo.gl/naiGK9dFFoncGNcJ6) | 43,9618116° N, 28,645624° E, reper public de acces | Ridicată pentru destinația linkului. Este originea calculelor locale, fără pretenția de centru sau poartă măsurată. |
| Direcție și dimensiune | [Memoriul Arhi-Tem, martie 2026, pp. 14–15](https://www.ziuaconstanta.ro/images/stories/2026/03/31/nibiru-real-estate-srl-lidl-memoriu.pdf), imobil 114172. [Definiție Stereo 70](https://epsg.io/3844.proj4) | Segment între punctele 9 și 32, 412,0 m și azimut aproximativ 22,8° spre nord-est. Terenul descris în memoriu are 53.719 m² înainte de alipire. | Ridicată pentru distanța dintre puncte. Medie pentru direcția laturii. Punctele nu sunt capetele măsurate ale parcului. Suprafața acestei parcele nu se extrapolează la întregul complex. |
| Incintă de filmare | Grila proiectului și [planul organizatorului](https://nibiru.net/harta), 2026 | 520 × 400 m, 208.000 m² de platou. Include spații de tranziție între zone. | Estimare. Latura de 400 m este cu circa 3% mai mică decât segmentul de control din est. Lățimea și centrul sunt ipoteze, fără toleranță de măsurare demonstrată. |
| Portalul Mareelor | Recuzită originală, ambele variante | 23 de arce pe un soclu de 21 × 47 m | Invenție deliberată pentru studiul de lumină. Ascuns inițial. Se activează din Decor sau prin cadrul Portal. |
| Sezonul următor | [Anunț Beach, Please!](https://beach-please.ro/), [NIBIRU](https://nibiru.net/) | Beach, Please! 7–11 iulie 2027, NIBIRU 2027 anunțat separat | Calendarul anunțat nu furnizează o nouă amprentă măsurată. Nicio geometrie viitoare nu a fost introdusă în decorul 2026. |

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
