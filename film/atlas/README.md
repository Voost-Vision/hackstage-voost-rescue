# Voost Rescue Mesh · Atlas

**Propunere de film tehnic. EXERCIȚIU · SIMULARE 3D.** La Scena Licurici, A nu are semnal mobil. Un telefon cu releul activ transmite alerta A prin Bluetooth Low Energy (BLE). B trimite o altă alertă prin IP la același dispecerat. Operatorul preia numai A.

## Pentru prezentare

- [Pachetul de prezentare](build/atlas-prezentare.zip) include filmul, posterul, planșa și macheta HTML. Extrage cele patru fișiere înainte de folosire.
- [Filmul](build/voost-atlas.mp4) durează 30 s. Include sunetul stereo original. Se poate urmări și fără sunet.
- [Posterul](poster.jpg) arată cele două trasee din machetă. [Planșa cu nouă cadre](build/atlas-cadre.png) este extrasă din filmul codificat.
- [Macheta interactivă](build/atlas.html) se deschide direct în browser, fără conexiune, server sau instalare. Trage imaginea sau folosește săgețile pentru rotire. Apropierea se reglează prin butoane, rotiță sau tastele + și −. Alege un moment, apoi **Ansamblu** pentru toate dispozitivele sau **Reîncadrare** pentru detaliu. După ultimul moment, **Reia exercițiul** revine la început.
- [Pista WAV](build/score.wav) este disponibilă separat. Macheta HTML este silențioasă. Conține geometria, texturile și șapte stări ale poveștii. Necesită WebGL 2 și decomprimare gzip prin DecompressionStream.

Fișierele din `build/` sunt locale și ignorate de Git. Pe altă copie de lucru pot fi regenerate cu comenzile de mai jos. Macheta HTML se poate deschide singură. Pentru proiecția filmului este suficient MP4-ul.

## Ce arată filmul

| Moment de montaj | Observație |
| --- | --- |
| 0–7 s | A încearcă să trimită fără legătură directă. Ecranul arată că lipsește confirmarea. |
| 7–13 s | Un releu pornește. Celălalt rămâne oprit. Traseul albastru duce A la dispecerat, fără să dezvăluie mesajul pe releu. |
| 13–16 s | Traseul portocaliu duce B prin IP. Consola are două cazuri distincte, la același reper fictiv. |
| 16–19,5 s | A și B primesc separat confirmarea primirii. |
| 19,5–23,5 s | Operatorul apasă „Preiau A” la 21,5 s. Până se întoarce răspunsul, ambele telefoane indică doar primirea. |
| 23,5–30 s | La 24,2 s apare preluarea pe A. B rămâne la primire. Preluarea nu confirmă sosirea ajutorului. |

Timpii descriu montajul. Macheta nu măsoară latența, distanța sau acoperirea la festival. Sunt două căi distincte către aceeași consolă. Releul BLE nu este o punte BLE–IP. Telefoanele, interfețele, operatorul și transportul sunt simulate. Ecranele sunt o propunere grafică pentru film.

## Reproducere pe HP Forge

Din directorul acestui ghid, cu unelte deja instalate și aproximativ 3,5 GB liberi pentru materialele intermediare, rulează

```sh
nice -n 12 python3 make.py
```

Pentru a reface numai o parte, poți separa pașii.

```sh
nice -n 12 python3 make.py prep poster orbit
nice -n 12 python3 make.py frames encode verify
nice -n 12 node --test ../../tests/mesh.test.cjs
```

`prep` rulează [proba cu două alerte](story.cjs), desenează ecranele, compilează randorul și sintetizează și verifică sunetul. `frames` folosește trei procese de randare CPU cu eșantionare dublă pe fiecare axă. `encode` aplică titlurile și marcajul permanent înainte de codare. `orbit` exportă aceeași machetă pentru explorare. `verify` verifică filmul și HTML-ul și produce [raportul](build/raport.json), [metadatele ffprobe](build/ffprobe.json), [stările telefoanelor](build/states.json) și cadrele de inspecție. Nu se deschid porturi. Se poate relua doar codarea cât timp există cadrele brute din `build/rgb/`.

## Probe și limite

[Proba proprie](story.cjs) folosește două instanțe Mesh.Phone, un singur Station și modulul Mesh.Desk din versiunea locală `f969aa0775bab7f1c2aef934559643260b6e408c`. Apelurile în memorie simulează trecerea pachetelor prin BLE și coada IP. Ceasul de montaj este controlat local. Codurile temporare rămân în memorie. Fișierele generate conțin doar stări și repere fictive.

Proba verifică absența unei confirmări înainte ca pachetul să ajungă la dispecerat, răspunsurile separate, respingerea pe B a confirmării pentru A, intervalul dintre preluare și confirmarea ei, repetarea cererii și un răspuns vechi. Au rămas două cazuri. A a confirmat primirea și preluarea, B numai primirea. Cele cinci teste existente din [mesh.test.cjs](../../tests/mesh.test.cjs) au trecut separat. Nu am folosit senzori, poziții reale, telefoane fizice, servicii de urgență, HTTP sau radio în această probă.

În MP4-ul local din 12 decembrie 2026, ffprobe a raportat 30,000 s pe ambele piste, 900 de cadre H.264 High, 1440 × 810, 30 cadre/s, format YUV 4:2:0 și sunet AAC-LC stereo la 48 kHz. Am decodat integral filmul și am comparat zona interioară a marcajului în toate cele 900 de cadre cu modelul tipografic. Eroarea absolută medie maximă a fost 1,318 niveluri de luminanță din 255. Am comparat și 19 cadre complete cu randările originale. Vârful pistei decodate a fost −1,81 dBFS. Atacul sonor al apăsării se află la cadrul 645. SHA-256 pentru MP4-ul verificat este `3f3d8c68830cd9b07c544f2b0791e830ec6b50fc316c855de8dd608e2e9449cb`.

În browser am verificat imaginea machetei la lățimi între 390 și 1.000 px, cele șapte selecții, zoomul, rotirea de la tastatură, pasul următor și reluarea. Pe o mașină fără WebGL 2 rămân disponibile filmul și posterul. Redarea pe sistemul de proiecție și audiția în sală nu au fost testate.

## Surse, versiuni, licențe și contribuții

Radu a stabilit cerințele și limitele. Reperele și sensul stărilor provin din [scenariul proiectului](../../docs/PROMPT.md), [glosar](../../GLOSSARY.md), [deciziile de produs](../../docs/adr/), [contractul BLE](../../docs/TRANSPORT.md), [consola comună](../../network/README.md), [mesh.js](../../web/mesh.js) și [desk.js](../../network/desk.js). Scena Licurici și alertele A și B sunt fictive. Nu am folosit modele, imagini, înregistrări, mostre muzicale sau seturi de date externe.

OpenAI Codex (Astra 6.3) a creat aici scenariul vizual, simbolul, textele, interfețele, modelele procedurale, randorul CPU, camerele, montajul, exportul WebGL și probele. Două sesiuni Codex distincte au creat [scena de concert, corturile și steagurile](festival/README.md) în commitul `c3ca84e` și [muzica, sinteza și probele audio](audio/README.md) în `95ea131`. Istoricul păstrează ambele contribuții prin merge. Acest director nu adaugă o licență separată produsului.

Uneltele și resursele folosite local provin din instalarea de pe HP Forge. Executabilele, bibliotecile și fișierele de font nu se redistribuie aici.

| Sursă locală | Versiune și licență | Utilizare |
| --- | --- | --- |
| GCC / G++ din Ubuntu și biblioteca standard C++ | GCC 13.3.0, GPL-3.0-or-later, libstdc++ cu GCC Runtime Library Exception | Compilarea C++17 |
| Node.js | 26.14.0, MIT cu licențele componentelor incluse | Scenariu și teste |
| CPython, biblioteca standard | 3.12.3, PSF License Version 2 | Montaj, export și verificări |
| Pillow din Ubuntu, python3-pil | 10.2.0, licența permisivă PIL/HPND | Texturi, litere și imagini |
| DejaVu Sans și DejaVu Sans Bold din fonts-dejavu-core | 2.37, Bitstream Vera, completări DejaVu în domeniul public | Litere rasterizate |
| NumPy din Ubuntu, python3-numpy | 1.26.4, BSD-3-Clause | Muzică și analiza sunetului |
| FFmpeg și ffprobe din Ubuntu | 6.1.1, compilare GPL-2.0-or-later | Codare, decodare, AAC și inspecție |
| x264 din Ubuntu, libx264-164 | 0.164.3108+git31e19f9, GPL-2.0-or-later | H.264 |
| Browserul local Chrome și motorul de previzualizare T3 | Chrome 158.0.8127.107, condițiile Google Chrome și licențele componentelor Chromium | Inspecție locală. Nu sunt incluse în material. |

[Geometria](geometry.h), [modelele](models.h), [randorul](render.h), [regia](atlas.cpp), [ecranele](printwork.py), [titlurile](titles.py), [geometria pentru WebGL](orbit.h), [exportul HTML](explore.py), [interfața offline](explore.in.html), [producția](make.py) și [verificările](verify.py) sunt sursele de lucru.
