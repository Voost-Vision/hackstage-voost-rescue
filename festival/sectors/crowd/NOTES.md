# Figuranți pentru decorul NIBIRU 2026

Exercițiu · Reconstrucție 3D. Toate persoanele, gesturile și traseele sunt fictive. Numărul de figuranți este o alegere de compoziție, fără legătură cu prezența reală, capacitatea locului sau acoperirea radio.

## Surse și contribuții

Pentru cadrul de la ora 19:00, culorile de seară, aspectul figuranților și comportamentul lor sunt interpretări artistice. Sectorul primește lumina prin parametrul `night` al studioului. Nu stabilește ora, poziția soarelui sau condițiile meteo. Revizia pornită din `c4b0c36` folosește exclusiv codul acestui sector, contractul local și cele două dreptunghiuri comunicate pentru parc. Nu am consultat filmări, imagini sau date despre persoane. Nu am copiat, măsurat ori urmărit oameni.

| Sursă | Ediție și utilizare | Origine și limite |
| --- | --- | --- |
| [Contractul de sector](../../CONTRACT.md), grila din `8fb65e9` și precizarea din `47b0244` | Festival și parc de vară 2026 | Incinte, culoare și scară convenționale. Amplasamente estimate pentru decor. |
| [Harta Nibiru](https://nibiru.net/harta), [Despre Nibiru](https://nibiru.net/despre), [Beach, Please!](https://beach-please.ro/about) | Repere istorice din contract | Versiunea anterioară consemnează HTTP 403 și spații rezervate la integrare pentru rond, cele două insule și regia joasă a Arenei. Niciun material al organizatorilor nu a fost preluat. |
| Cerința de decor din 12 decembrie 2026 | Numai parc | Limitele aleii la Z = −107 și ale fâșiei de lângă promenadă sunt indicații de compoziție în grila locală. Nu am verificat obstacolele din alte sectoare. |
| [Three.js 0.180.0 din npm](https://www.npmjs.com/package/three/v/0.180.0) | Ambele ediții | MIT, © 2010–2025 three.js authors. Arhiva locală a fost verificată prin SHA-512 față de fișierul de blocare al dependențelor. Licența MIT este inclusă în pachet. |
| OpenAI Codex, în acest sector | Ambele ediții | A creat codul, formele, paleta, animațiile, datele sintetice, testele și notițele. În această revizie a modificat modelele, mersul, umbrele, siluetele și amplasarea suplimentară din parc. Fără date, modele, texturi sau cod din alte proiecte. |
| Node.js 26.14.0 | Probe locale | Instrument de testare cu modulele standard `node:test`, `node:assert/strict` și `node:crypto`. Nicio dependență nouă în produs. |

## Amplasare

Axele X și Z sunt cele ale grilei locale, în metri. Calibrarea geografică se face la nivelul ansamblului. Tălpile și umbrele pornesc la Y = 0,04 m. Înălțimea de referință este de circa 1,77 m, cu variații de până la 10%. La fiecare zonă glisorul selectează proporțional primele persoane din aceeași distribuție. La zero dispare întreaga mulțime. Cele 13 grupuri editabile își păstrează cheile, ordinea și pozițiile. Completările din parc urmează poziția, rotația și vizibilitatea grupurilor de care aparțin.

| Grup | X | Z | Figuri în proba cu `rng() = 0.354` |
| --- | --- | --- | ---: |
| Scena principală, exclusiv la festival | −222…−58 | −30…126 | 12.200 |
| Arenă | 17…91 | 78…143 | 2.350 |
| Scena centrală | 177…214 | −125…−107 | 320 |
| Promenadă lungă (X) | −25…235 | −35…−23 | 421 |
| Promenadă transversală (Z) | 37…50 | −152…49 | 294 |
| Eclipse | 222,5…235,5 | −91,75…−82,25 | 65 |
| Pergolă | −96…−88 | −148…−138 | 35 |
| Berărie | −237…−218 | −124,5…−119,5 | 39 |
| Piațetă | 141…149 | 0,9…9,9 | 33 |
| Curțile de nord | −55…129 | −149…−137 | 191 |
| Piața de jocuri | 218,25…230,25 | 116…152 | 46 |
| Parcurs gonflabil | 152,5…203,5 | 147,5…156,5 | 142 |
| Cinema | 129,8…141,8 | 13…23 | 70 |
| Aleea de vară, numai în parc, legată de curțile de nord | −54…−9 | −111…−103 | 53 |
| Prieteni, numai în parc, legați de promenada lungă | −33…−28 | −48…−38 | 7 |

În fața scenei principale rămân libere culoarul X −147…−133 și consola X −153…−127, Z 42…60. Pe promenadă două fluxuri în sensuri opuse ocolesc capetele pe semicercuri. Traseele transversale se întorc înainte de intersecție. Numărul de pietoni depinde de sămânța primită. Distanțele dintre centre nu împiedică orice atingere a brațelor. Mutările manuale pot scoate un grup din zona lui.

Pe aleea de vară, pietonii parcurg în ambele sensuri două circuite cu raze de 1,05 și 2,60 m, fără perechi oprite pe margini. La capătul promenadei se văd două cercuri de conversație de trei și patru persoane. Toate aceste valori sunt estimări artistice.

## Mișcare și niveluri de detaliu

- În prim-plan, fiecare dintre cele 30 de modele are 700–828 de triunghiuri și opt posturi. Croielile, dungile, bretelele, borsetele, rucsacurile, ochelarii, coafurile și șepcile sunt construite din geometrie. Brățările și fermoarele au accente luminoase. Apusul adaugă o tentă caldă. Mișcarea privirii, flexia brațelor și transferul greutății diferă după postură și ritm.
- La mers, între două sprijiniri ale aceluiași picior sunt 1,28–1,44 m la scara 1. Vitezele convenționale sunt 1,09 și 1,36 m/s. La sprijin, talpa compensează avansul pe segmentul drept. În balans se ridică întâi călcâiul. Flexia genunchiului se calculează în plan vertical, cu segmente estimate la 42 cm. Sub fiecare pantof apare o umbră care se restrânge la ridicare. Rămân posibile mici alunecări laterale și în curbe, suprapuneri de haine sau atingeri între vecini.
- Timpul absolut permite pauza la același cadru și derularea în ambele sensuri. Se animă geometric cel mult 40 de corpuri în `high` și 16 în `low`. La distanță, atlasul local folosește aceleași modele în opt direcții și șase elevații, cu patru posturi pentru fiecare pieton. Conturul primește culoarea vecină sub pixelii transparenți. Atlasul RGBA de 1.536 × 3.072 pixeli ocupă 18 MiB înainte de mipmap-uri. Umbra comună a tălpilor este o pată moale.
- La înălțimea ochilor se păstrează silueta mai departe decât din aer. În plan foarte larg rămân două triunghiuri pe persoană, cu nuanțe pentru încălțăminte, umeri și cap, fără textură sau umbră separată. Trecerea între niveluri și schimbarea discretă a unghiului pot fi vizibile, mai ales la zoom. Toate ramurile dinamice și geometriile lor folosesc `userData.noExport` pentru excluderea din GLB.

## Probe numerice proprii

Cu Three.js disponibil local, din directorul sectorului se rulează `nice -n 18 taskset -c 7 node --test test.mjs` pe HP Forge. Cele 11 teste au trecut cu Node.js 26.14.0. Cu `rng() = 0.354` la densitate maximă rezultă 16.206 figuranți la festival și 4.066 în parc. Studioul folosește altă sămânță.

- Pentru inventarul anterior, am calculat în `c4b0c36` amprenta SHA-256 a cheilor, pivoților, pozițiilor, orientărilor și circuitelor, la șase zecimale. Testul verifică aceeași amprentă în ordinea inițială.
- Probele verifică limitele grupurilor, distanțele dintre centre, culoarele libere, ambele sensuri, densitatea până la zero, ascunderea, mutarea, rotația, schimbarea ediției, camera întoarsă, trecerea zi–noapte, pauza și derularea. Pentru completările din parc am verificat trei semințe și 241 de momente pe sămânță.
- Am verificat geometria celor 240 de posturi și marginile tuturor celor 2.304 proiecții. În fiecare pereche de posturi consecutive există cel puțin o talpă cu vârfuri la Y local zero pe tot parcursul interpolării. Pentru un pieton pe alee, în cinci momente ale aceluiași sprijin, deplasarea longitudinală a centrului tălpii și abaterea umbrei față de acesta au rămas sub 0,00001 m în calcul. Pentru o siluetă la 34 m, am verificat proiecția punctului de sprijin la opt elevații, inclusiv de o parte și de alta a două praguri din atlas.

La 3,43 s, `night = 0.45`, densitate maximă, cameră 16:9 cu unghi vertical 54°, probele numără geometriile vizibile și triunghiurile declarate prin `drawRange`. Fiecare geometrie are un singur material. Valorile sunt estimări pentru sectorul izolat.

| Ediție și poziție XYZ în metri | Apeluri high / low | Triunghiuri high / low |
| --- | ---: | ---: |
| Festival (0, 550, 60) | 13 / 13 | 32.412 / 32.412 |
| Festival (−106, 8, 134) | 9 / 9 | 55.644 / 31.506 |
| Festival (−140, 38, 158) | 8 / 8 | 31.950 / 22.518 |
| Parc (0, 550, 60) | 14 / 14 | 8.132 / 8.132 |
| Parc (−53, 1,64, −107) | 15 / 13 | 21.462 / 9.352 |
| Parc (−30,5, 2, −36) | 7 / 6 | 5.934 / 5.828 |

Probele nu includ randare GPU, evaluare vizuală la ora 19:00, ritm de cadre, export efectiv în GLB, verificare în editorul complet sau proba pe două telefoane. Nu s-au folosit date radio.
