# Atracții · Beach, Please! și NIBIRU 2026

**Exercițiu de reconstrucție.** Modelul este la scara 1:1 în grila studioului. Folosește-l pentru a compara volumele decorului. Amplasarea reală și dimensiunile fizice rămân incerte. Modelul nu servește orientării, proiectării instalațiilor sau verificării siguranței.

Funcția [`build(s)`](__init__.py) adaugă **25 de grupuri selectabile și 798 de solide**. Ordinea este X, Z, înălțime în metri, cu zero la sol. Rotațiile cutiilor sunt în grade de la +X spre +Z. Pentru interiorul sălii VR ascunde grupul `rides-cupola`. La roată, jantele, cabinele și peronul se pot inspecta separat.

Toate grupurile sunt comune celor două ediții. `photo` indică un reper vizual identificat în comparațiile proiectului. `estimate` marchează o interpretare de decor. În ambele cazuri, transferul detaliilor din parcul de vară la festivalul din 8–12 iulie este o ipoteză.

## Cote și comparație cu studioul

Am verificat sursele pe ramura locală `creative/nibiru`, revizia `80249dff7d42b421816ab55eea1adeca0953dea9`. Căile din tabel sunt relative la `festival/` din acea revizie. Aceasta include recalibrarea roții din `e55873a` și revizuirea Hype Play din `f9ec9b1`.

| Reper CAD | Cote și elemente păstrate | Fișiere din studio |
| --- | --- | --- |
| [Roată](wheel.py) | Butuc CAD (−152,516, −47,244, 13,152). Raza suspensiilor 10,81858 m. Două jante și trei inele interioare pe fiecare față, la 19,5%, 34% și 64% din rază. 20 de cabine octogonale cu lățime maximă 1,64248 m. Vârful jantei la 24,04028 m. | `CONTRACT.md`, `analiza/repere.json`, `sectors/rides/index.js`, `wheel.js`, `COMPARATIE.md` A–D |
| [Pendul](machines.py) | Ax la (−166, −137), cotă 19 m. Braț de 15,5 m cu articulație la 59% din lungime. Patru bănci cu câte patru spătare individuale și gol central. | `sectors/rides/machines.js`, `COMPARATIE.md` C, E–G |
| [Carusel](machines.py) | Centru (−113, −129), catarg de 35 m. Coroană la 18 m, 10 brațe la raza 5,45 m, cu vârfurile la 21,1 m. Zece perechi de scaune, suspensii nominale de 7,3 m, înclinare calculată de 34,62°. | `sectors/rides/machines.js`, `COMPARATIE.md` B, E, H |
| [Pistă și piațete](machines.py) | Pistă de 33 × 21 m la (−119, −171,3), cu 12 vehicule pe două elipse. Cinci standuri la nord, opt umbrele cu mese pe terasele roții, jardiniere. Trei pavaje la 0,025 m. | `sectors/rides/index.js`, `geometry.js`, `machines.js`, `plazas.js`, `NOTES.md` |
| [Hype Play](playground.py) | Parcurs de 68 × 16 m la (180, 136), două intrări, șase tuburi la capăt, obstacole și chioșc. Două incinte de rodeo la (214, 100) și (214, 111). Turn la (200, 111), coroană la 14,015 m. Șapte umbrare și patru insule triunghiulare. | `playground.js`, `sectors/hype/NOTES.md` A, B, 03, 07, 10 și V |
| [Rampe](slides.py) | Șapte plecări între X 145,5 și 193,12 m. Trei rampe late, patru culoare cu paliere la 7,25 și 4,12 m, două canale cu saltele și canalul cu cupă la (191,35, 85). Terasă cu două panouri albe și streașină laterală. | `playground.js`, `sectors/hype/NOTES.md` A, 04, 06 și 09 |
| [Cupolă VR](vr.py) | Centru (233, 83), diametru 18,2 m, vârf la 9,748 m. Portic, grilă, opt aparate, două perechi de fotolii. Alături sunt [patru tobogane roz](slides.py) cu pas de 2,6 m, între Z 69 și 93 m. | `details.js` doar ansamblul „Tobogane și cupolă albă”, `OBSERVATII.md` la Hype Play |

**Scara roții.** Poziția XYZ din survol este (−152,516, 13,152, −47,244). Am aplicat factorul uniform 13,152 / 21,7 la raza de atelier de 17,85 m, cabine și stație. Diametrul între suspensii este 21,63716 m. În poziția inițială, baza cabinei inferioare este la 0,51517 m, cu 0,01515 m deasupra peronului. Acesta este un gol geometric din model. Poziția provine din patru perspective ale aceleiași filmări. Scara presupune dimensiuni de 10 × 20 m pentru terenurile folosite ca etalon. Raza nu are măsurătoare fizică independentă.

**Simplificări.** Instalațiile sunt statice în poziția de la începutul secvenței. Am păstrat numărul de locuri, cu montanți pliați la cabine, șezut comun la fiecare bancă și plăci orizontale la leagăne. Jantele sunt circulare. Acoperișurile și cupola sunt în trepte. Rampele folosesc segmente drepte între secțiuni, iar cupa are inele și nervuri. Am redus prizele, repetițiile de obstacole, cablurile, mobilierul, pânzele și grafica. Vitrajul este opac. Lipsesc mișcarea, luminile, persoanele și texturile.

Motorul de integrare acceptă suplimentar `panel` pentru foile înclinate și `sphere` pentru obstacolele rotunde. Cu interfața de bază (`box`, `cylinder`, `beam`, `prism`, `hoop`), rămân muchiile rampelor, nervurile și cilindri de același gabarit în locul sferelor. Ambele variante păstrează inventarul numeric. Piesele sunt corpuri separate, cu îmbinări care se pot suprapune. Nu calcula consumuri de material din suma volumelor.

## Verificare

Din rădăcina proiectului, cu Python 3.12, rulează prima comandă pentru cele nouă probe cu [dublul scenei](test_rides.py). A doua comandă compară [centrul axului CAD](check_studio.py) cu datele dintr-o revizie Git disponibilă local.

```sh
python3 -B -m unittest -v cad.rides.test_rides
python3 -B -m cad.rides.check_studio creative/nibiru
```

La 12 decembrie 2026 au trecut verificările de dimensiune, contur simplu, culoare, identificatori, încadrare, scară, repetiție și profile, inclusiv respingerea unei bare de lungime zero, a unui poligon autointersectat și a unui tor invalid. Am folosit amprenta revizuită a roții X [−166, −139], Z [−57, −37] din `sectors/rides/rides.test.mjs`.

| Cadru din survol, 1080 × 1080 | Centrul CAD reproiectat, px | Abatere față de citirea din proiect, px |
| --- | --- | ---: |
| 144 | 352,84 / 26,30 | 4,566 |
| 198 | 504,98 / 23,91 | 5,081 |
| 372 | 1036,99 / 75,79 | 2,002 |

Aceste trei cadre nu au intrat în calculul inițial al centrului. Rezultatele reproduse din `analiza/repere.py`, `repere.json`, `masuratori.json` și `extindere.json` verifică proiecția internă. Ele nu dau o eroare în metri pentru teren sau pentru celelalte atracții.

Cu motorul local `cad/atlas-2026` la `7c54c31` am exportat temporar doar sectorul și am reimportat STEP. Toate cele 798 de solide au trecut controlul de validitate Open CASCADE, iar diferența maximă între limitele ansamblului a fost sub 0,001 mm. Nu am verificat ansamblul complet sau DXF. În simularea separată din `lab/`, ambele telefoane au primit confirmarea primirii. După reconectare, numai telefonul ales a primit confirmarea preluării, pe rând A și B. Fără telefoane fizice sau radio.

## Origine, licențe și contribuții

- OpenAI Codex (GPT-6.3 Astra) a realizat aici geometria CAD, interpretarea cotelor, dublurile, verificările și documentația. Datele sunt repere și observații interne ale acestui proiect. `sectors/rides/COMPARATIE.md`, `sectors/hype/NOTES.md` și `analiza/inventar.json` identifică imaginile și clipurile NIBIRU publice folosite în studio, inclusiv versiunile prin SHA-256. Drepturile rămân la titulari. Niciun fișier media, model furnizat de organizator sau material din alt proiect nu intră în sector.
- Modulul și testele cu dublu folosesc biblioteca standard CPython 3.12.3, PSF License Version 2. Pentru comparația opțională am folosit Git 2.43.0 (GPL-2.0), iar pentru simularea alertelor Node.js 26.14.0 (MIT și licențele componentelor incluse). Studioul sursă folosește Three.js 0.180.0 (MIT).
- Proba STEP a folosit mediul comun de integrare cu cadquery-ocp-novtk și cadquery-ocp-proxy 8.0.1.1.0 (Apache-2.0), Open CASCADE 8.0.1 (LGPL-2.1 cu excepția OCCT), Shapely 2.2.0 (BSD-3-Clause), GEOS 3.14.1 (LGPL-2.1) și NumPy 2.5.5 (BSD-3-Clause și licențele componentelor incluse). Aceste pachete sunt externe modulului.
