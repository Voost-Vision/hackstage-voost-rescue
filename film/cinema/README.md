# Voost Rescue Mesh · A ajuns alerta mea?

## Beach, Please! · filmul cu interfața Orbită

[Film MP4, 44 s](build/voost-beach-please.mp4) · [Player local cu șase capitole](orbita/index.html) · [Poster](orbita/poster.jpg) · [12 cadre interactive](build/voost-beach-please-cadre.html)

Propunerea nouă folosește reconstrucția 3D a festivalului din proiect și capturi ale aplicației Voost Rescue Mesh. Două persoane trimit alerte. Dispeceratul le primește pe ambele, apoi operatorul preia doar cazul A în timp ce releul este oprit. La reconectare, doar telefonul A afișează preluarea. [Scenariu, surse și reproducere](orbita/README.md).

## Primele două variante · Festival și Nocturn

Două propuneri de film pentru prezentarea lui Radu. Fiecare durează 44 s și poartă permanent marcajul „EXERCIȚIU · SIMULARE 3D”. Deschide unul dintre MP4-uri într-un player local cu sunet stereo. Textul și pictogramele spun aceeași poveste și cu sunetul oprit.

| Propunere | Ce vezi | Fișier local după export |
| --- | --- | --- |
| Festival | O coborâre peste public, scena în coral și auriu, apoi camera urmărește lumina până la dispecerat | [Filmul principal](build/voost-festival.mp4) |
| Nocturn | Întrebarea participantei deschide filmul. Camera vine din lateral, scena are lumină rece, iar traseul alertei se vede de sus | [Filmul alternativ](build/voost-nocturn.mp4) |

[Posterul](poster.jpg) este un cadru din Festival la 1,625 s. [Planșa interactivă](build/cadre.html) permite schimbarea variantei la același moment. Se deschide local, fără server. Cele două filme folosesc aceeași coloană sonoră și aceeași cronologie.

## Ce arată primele două variante

| Secunde | Moment |
| --- | --- |
| 0–10 | La festival, o participantă de la Arcul de Safir nu are semnal mobil. Apasă „Trimite alerta”. |
| 10–14 | Alerta A așteaptă. Nu există un releu disponibil și nicio confirmare de primire. |
| 14–24 | Telefonul unui necunoscut transmite alerta prin Bluetooth, fără asociere. Ecranul lui nu arată conținutul cazului. Lumina trece la releu la 20 s și la dispecerat la 23 s. |
| 24–32 | Operatorul vede două alerte distincte de la același reper. La 28 s, telefonul A confirmă doar primirea. |
| 32–40 | La 34 s, operatorul apasă „Preia A”. Ambele telefoane afișează mai întâi doar primirea. La 36 s, preluarea apare pe A, în stânga. B rămâne la primire. |
| 40–44 | Primirea și preluarea se confirmă separat. |

Toate personajele, alertele, scena și reperul sunt fictive. Imaginile sunt propuneri grafice. Traseul luminos reprezintă ordinea transmiterii. Distanțele și timpii sunt alegeri de regie. Preluarea confirmă acțiunea operatorului. Filmul nu atestă sosirea unei echipe, raza radio ori funcționarea pe dispozitive fizice. Nu se contactează servicii de urgență.

## Reproducerea primelor două variante pe HP Forge

Din directorul `film/cinema/` din această copie, rulează în ordine. Fiecare comandă de randare compilează sursele, regenerează ecranele, le verifică și sintetizează muzica. Fișierele mari rămân în `build/`, ignorat de Git.

```bash
./render film
nice -n 15 python3 verify.py
./render nocturne
nice -n 15 python3 verify.py nocturne
python3 gallery.py
```

Pentru cadre individuale, rulează `./compile`, apoi `nice -n 10 python3 stills.py 960 7 11 19 23 27 30 34.7 38`. Pentru Nocturn, pune `VOOST_NOCTURNE=1` înaintea comenzii de cadre. Rezultatele se scriu în `build/f<T>.jpg`. `./render rushes` produce o probă mută de 6 s, iar `./render draft` generează un montaj de lucru la 960 × 540. Folosește o singură comandă de randare odată, fiindcă variantele împart temporarele.

- [Planurile și timpii](shots.h), [festivalul](festival.h), [personajele și telefoanele](people.h), [releul](signal.h) și [dispeceratul](desk.h) descriu scena procedurală. [Titlurile](artwork.py) se pot modifica independent de [grafica ecranelor](glass/README.md).
- [Motorul](movie.cpp) folosește [geometrie 3D instanțiată](shapes.h), [cameră în perspectivă](camera.h), [lumini și postprocesare](lights.h) și [funcții de sistem EGL/GLES](gpu.h). Fasciculele de lumină sunt suprafețe aditive stilizate. Proiecția, ocluzia, reflexiile stilizate, profunzimea de câmp și halourile se calculează la fiecare cadru. Mișcarea este determinată de indicele cadrului.
- [Partitura Afterglow](sound/README.md) folosește 120 BPM. În mixul stereo, cele două semnale ale telefonului A sunt în stânga. Muzica se aude pe ambele canale.
- [Exportul](render) rulează local la prioritate redusă. Randarea folosește grafica integrată Intel UHD 630 prin EGL fără fereastră. FFmpeg folosește trei fire de codare, unul pentru anticipare și unul pentru filtrare. Festival se calculează la 2560 × 1440 și se reduce cu Lanczos. Nocturn se calculează direct la 1920 × 1080. Versiunile driverelor și codorului pot modifica pixelii sau octeții filmului.

## Probe și limite

[Verificarea exportului](verify.py) citește fluxurile cu ffprobe, decodează întregul MP4 și verifică durata, formatul, variația între cadre, poziția marcajului prin corelație cu șablonul, corespondența audio cu WAV-ul și nivelurile stereo în primele 300 ms ale fiecărei confirmări. Scrie rapoarte JSON și câte 12 imagini într-o planșă pentru [Festival](build/voost-festival-cadre.jpg) și [Nocturn](build/voost-nocturn-cadre.jpg). Verificarea pentru Festival extrage și posterul. În ambele MP4-uri, scriptul verifică și culoarea pictogramelor de pe telefoane la 35,5 și 36,5 s. Doar A trece de la primire la preluare. Am inspectat separat cadre cu mișcarea mâinii, drumul luminos, apăsarea butonului A și ambele ecrane după preluare.

[Proba ecranelor](glass/check.py) compară cele două panouri ale dispeceratului. B rămâne identic pixel cu pixel în texturile sursă. Pe telefoane, numai A primește a doua bifă. Separat, din acest director, `node --test ../../tests/mesh.test.cjs` verifică simulatorul local din baza de produs `f969aa0`. Cele cinci teste au trecut, inclusiv preluarea selectivă după o întrerupere. Filmul se redă după o cronologie prestabilită. Nu s-au folosit telefoane reale, rețea Bluetooth, dispozitive de redare externe sau o probă în sală.

### Rezultatele exporturilor locale din 12 decembrie 2026

Am decodat ambele fișiere până la capăt. Fiecare conține 1.056 de cadre progresive la 24 fps în H.264 High, 1920 × 1080, YUV 4:2:0 BT.709 și AAC stereo la 48 kHz. Durata fiecărei piste este 44,000 s, cu început la zero. În ambele filme, corelația pe fiecare canal cu WAV-ul sursă a fost 0,9996 la decalaj zero. În primele 300 ms ale semnalelor de la 28 și 36 s, canalul stâng al mixului a depășit dreapta cu 12,8 și 16,3 dB. Proba audio este numerică. Nu am ascultat sunetul prin sistemul de prezentare.

| MP4 | Corelație minimă a marcajului în toate cadrele | SHA-256 al exportului |
| --- | --- | --- |
| Festival | 0,984 | `2e14579ebf84b583865f30468a6a8104825860f518e5f945a082ad8a6ce8de71` |
| Nocturn | 0,992 | `916af2d2dacbf13b342d8103e4b0c23b56ce5abe38dc8a3d002613bbbf974e4e` |

Corelația compară zona literelor cu marcajul de referință după redimensionare la 480 × 270. Am verificat lizibilitatea și vizual, pe cadre selectate. Variația dintre cadre consecutive include și granulația imaginii.

## Proveniență și contribuții

Radu a stabilit cerințele și scenariul. Distincția dintre [primire și preluare](../../docs/adr/0001-primire-si-preluare.md) și [alerta fără semnal](../../docs/adr/0002-alerta-fara-semnal.md) urmează deciziile din proiect. OpenAI Codex, GPT-6.3 Astra, a creat aici, în timpul concursului, regia, motorul, modelele, animația, textele, instrumentele de export și probele. Două sesiuni Codex au creat separat ecranele și simbolul (`052b859`), respectiv muzica și efectele (`3acf556`). Sursele sunt în acest director. Nu s-au importat imagini, personaje, melodii, mostre audio, coordonate sau date ale unor persoane.

Instrumentele și bibliotecile provin din instalarea locală. Nu redistribuim executabilele sau fișierele fonturilor.

| Componentă și sursă | Versiune locală | Licență |
| --- | --- | --- |
| [GCC / G++](https://gcc.gnu.org/) și libstdc++ | 13.3.0, runtime 14.2.0 | GPL-3.0-or-later, cu GCC Runtime Library Exception pentru bibliotecă |
| [libglvnd](https://gitlab.freedesktop.org/glvnd/libglvnd) pentru EGL și GLES, [Mesa](https://www.mesa3d.org/) | 1.7.0 și 25.2.8 | MIT pentru bibliotecile de bază, notificări suplimentare în pachetele sistemului |
| [Python](https://www.python.org/), [Pillow](https://python-pillow.org/), [NumPy](https://numpy.org/) | 3.12.3, 10.2.0, 1.26.4 | PSF-2.0, HPND, BSD-3-Clause |
| [Liberation Sans](https://github.com/liberationfonts), Regular și Bold | 2.1.5 | SIL OFL 1.1 |
| [FFmpeg și ffprobe](https://ffmpeg.org/), [x264](https://www.videolan.org/developers/x264.html) | 6.1.1-3ubuntu5, 0.164.3108 | GPL-2.0-or-later pentru configurația locală cu x264 |
| [Node.js](https://nodejs.org/), numai pentru proba simulatorului existent | 26.14.0 | MIT, cu notificările dependențelor incluse |
