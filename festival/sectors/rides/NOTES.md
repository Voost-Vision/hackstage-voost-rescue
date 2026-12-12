# Instalații și jocuri · Exercițiu · Reconstrucție 3D

Propunere de decor filmabil pentru 2026. Unitatea este metrul. Coordonatele sunt locale, în convenția X est, Y sus, Z sud din [contract](../../CONTRACT.md). Toate amplasamentele și mișcările sunt estimări scenografice. Decorul nu servește orientării și nu reprezintă o măsurare a acoperirii radio.

## Surse și limite

Consultare publică la 12 decembrie 2026. Paginile se pot schimba. Informațiile de mai jos delimitează ce susțin sursele. Dimensiunile, culorile și detaliile construcțiilor din model sunt alegeri pentru filmare.

| Sursă | Ediție | Observație folosită | Limită |
| --- | --- | --- | --- |
| [Harta organizatorului](https://nibiru.net/harta), planșa oficială 2026 v2 | Parc 2026 | Grup de instalații în nord, zonă de jocuri în sud-est, muzeu și cort pe suprafața verde din sud-vest | Ilustrație publică privită ca reper vizual. Am aplicat limitele și centrul roții din contract. |
| [Descrierea parcului](https://nibiru.net/despre) și [prezentarea festivalului](https://beach-please.ro/about) | Context 2026 și pagini actualizate pentru 2027 | Contextul întregului amplasament | Separarea festivalului din 8–12 iulie 2026 de parcul de vară urmează contractul. Prezența acelorași instalații în ambele variante e o convenție de montaj. |
| [Anunțul din 2026](https://nibiru.net/article/nibiru-opens-july-16-and-announces-the-start-of-summer-2026-experiences), [Parcul de distracții](https://nibiru.net/location/parc-de-distractii) și [jocuri](https://nibiru.net/location/hype-play) | Parc 2026 | Atmosfera nocturnă și oferta de jocuri pentru familii | Alegerea standurilor, mașinuțelor, ceștilor și traseelor lor este ilustrativă. |
| [Constanța Financiară, 30 iunie 2026](https://constantafinanciara.ro/nibiru-deschide-pe-16-iulie-promenada-din-costinesti/) | Anunț de deschidere 2026 | Roată panoramică, pendul, Fly Tour și mașinuțe electrice anunțate | Anunțul nu dovedește programul de funcționare în timpul festivalului. Caruselul cu leagăne este o propunere proprie. |
| [Muzeul Planetelor](https://nibiru.net/location/muzeul-planetelor) și [harta](https://nibiru.net/harta) | Parc 2026 | Expoziție cu planete iluminate individual și cort circular pe hartă | Soarele și cele opt planete mărginesc o alee oblică după [survolul P1](../evidence/NOTES.md). Texturile, amplasarea exactă și inelele sunt interpretări libere. Raporturile și vitezele nu sunt astronomice. |
| [Promenada organizatorului](https://nibiru.net/promenada) | 2027, numai pentru documentare | Prezentarea anunță o roată de 40 m | Nu am confirmat înălțimea și numărul cabinelor din 2026. Modelul nu conține o ediție 2027. |

## Cadre și dimensiuni propuse

- În ambele ediții, roata este la (−141, −71) în planul X, Z. Ax la Y = 21,4 m, rază până la suspensii de 18,15 m, vârf fizic de aproximativ 39,8 m și 24 de cabine. O rotație durează 144 s. Pentru un prim-plan de peron, camera la (−132, 1,7, −59) privește spre (−141, 4, −71). Se văd treptele, montanții geamurilor, mânerele, buloanele și benzile luminoase.
- În nord, pendulul are axul la 19 m și brațul de 15,5 m. Caruselul are 16 scaune, suspensii de 7,3 m și înclinare calculată pentru rotație uniformă. Pe pista de 33 × 21 m, 12 mașinuțe parcurg două elipse. În sud-est, opt cești se rotesc între două pavilioane. Mișcările sunt prescrise, fără simularea impacturilor.
- Numai în varianta `park`, grupul de globuri are centrul la (−140, 23), cu raze între 2,85 și 8,5 m. Cortul la (−181, 134) are streașina de 71,6 m în diametru și catargul de circa 32,6 m. La integrare cortul a devenit opțional și inițial ascuns, întrucât apare numai în ilustrația consultată. Cu el activ, un cadru la (−110, 39, −42) către (−142, 4, 50) surprinde ambele instalații. Pajiștea, muzeul și cortul dispar împreună în `festival`.
- Cele nouă grupuri editabile au pivotul la sol. Pozițiile implicite respectă zonele rezervate. După o mutare manuală, editorul trebuie să verifice din nou distanțele. Efectele folosesc materiale luminoase și pete transparente fără scriere în adâncime, excluse din export prin `noExport`. Cadrele depind de lumina globală și tratamentul de culoare al integratorului.

## Probă locală

Cu Three.js instalat în proiect, din acest director rulează `node --test rides.test.mjs`. Șase teste verifică edițiile, luminile, repetarea unei secvențe după derulare înapoi, verticalitatea cabinelor la fiecare 0,5 s pe o tură, amprentele la opt momente, bugetul de geometrie și păstrarea modificărilor editorului.

| Ediție | Triunghiuri, maxim observat | Apeluri de desenare estimate, maxim observat |
| --- | ---: | ---: |
| Festival | 65 980 | 51 |
| Parc | 76 608 | 66 |

Grilă de 5 248 poziții per ediție, pas de 6 m la Y = 5 m, timp 12 s, noapte și calitate înaltă. Testul numără geometria vizibilă după selecția detaliilor, inclusiv instanțele, înainte de eliminarea obiectelor din afara cadrului. Maximele sunt independente. Numără o trecere de culoare, fără umbre sau postprocesare. Nu măsoară durata cadrului.

Am inspectat local opt cadre mici de 560 × 322 px în WebGL, cu lumină de probă, zi și noapte, în ambele ediții. Verificarea acoperă sectorul izolat. Compoziția celorlalte sectoare, exportul GLB, filmarea finală și proba de confirmare selectivă pe telefoane rămân neverificate aici.

## Proveniență și licențe

- OpenAI Codex a scris în acest sector codul, geometria, texturile procedurale, datele sintetice, testele și notițele. Referințele publice au fost consultate pentru fapte și aspect general. Nu sunt incluse hărți, fotografii, active, cod sau modele ale organizatorilor. Fără date personale sau acces la rețea la vizionare.
- Singura bibliotecă a sectorului este [Three.js 0.180.0](https://www.npmjs.com/package/three/v/0.180.0), licență [MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE), declarată deja în proiect. Testele folosesc modulele standard din Node.js 26.14.0. Chrome 158 a servit exclusiv la verificarea vizuală locală.
