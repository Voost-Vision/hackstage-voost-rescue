# Voost Rescue Mesh · Beach, Please!

**EXERCIȚIU · SIMULARE 3D**. Propunere de film pentru prezentarea lui Radu. Se deschide local, fără server. [Filmul MP4](../build/voost-beach-please.mp4) are sunet stereo. [Playerul](index.html) permite reluarea demonstrației direct de la una dintre cele șase scene. Păstrează structura directoarelor pentru player. MP4-ul se poate reda și singur.

[Poster](poster.jpg) · [Planșă de selecție](../build/voost-beach-please-cadre.html) · [Planșă JPG](../build/voost-beach-please-cadre.jpg) · [Verificări pe fișierul final](../build/voost-beach-please.json)

## Ce urmărește publicul

| Moment | Acțiune și rezultat |
| --- | --- |
| 0–6 s | Camera survolează festivalul și coboară peste spectatorii din fața scenei principale. |
| 6–14 s | La Arcul de Mentă, A ține apăsat SOS două secunde. La Scena Licurici, B alege trimiterea în doi pași. Fără releu, ambele telefoane afișează „Aștept confirmarea”. |
| 14–23 s | Un necunoscut activează voluntar releul Bluetooth. Telefonul retransmite mesajele criptate fără asociere Bluetooth și fără să le poată citi. Arcurile aurii urmăresc cele două alerte. |
| 23–28 s | Dispeceratul vede două cazuri. Confirmările de primire se întorc prin releu, marcate în albastru. Abia la 28 s ambele telefoane afișează „Alertă primită”. |
| 28–36 s | Releul se oprește. Operatorul apasă „Preiau cazul A” la 34 s. Telefonul A nu a aflat încă. Când legătura revine, telefoanele repetă aceleași alerte, iar dispeceratul răspunde cu starea curentă. |
| 36–44 s | A afișează „Alertă preluată”. B păstrează „Alertă primită”. Preluarea confirmă acțiunea operatorului. Mesajul nu confirmă sosirea unei echipe. |

## Ce a rulat efectiv

[Generatorul capturilor](ui.mjs) deschide patru contexte Chrome izolate cu rețeaua oprită, pentru A, B, releu și dispecerat. Fiecare încarcă pagina locală a produsului. Aplicația creează coduri efemere de exercițiu, criptează alertele, înregistrează cazurile, verifică răspunsurile și actualizează interfața. Codurile nu intră în film sau în raport. Am decupat panoul dispeceratului înainte de zona codurilor. Am folosit ceasuri fictive, repere inventate și capturi la secundele din montaj. Indicatorul circular de apăsare și accentele de atingere se animă separat peste capturi.

Transportul este controlat de script. Puntea locală simulează legăturile radio. Scriptul transmite pachetele între capete și comandă explicit întreruperea și revenirea. Ecranul de releu afișează pornirea înaintea transferurilor. Nu am activat Bluetooth, stație IP sau GPS. Proba nu rulează transportul nativ și nu verifică distanțe, disponibilitatea unui releu, raza radio ori timpi de livrare în mulțime. Proba pornește cu telefoanele configurate pentru exercițiu. Configurarea participantului cu un cod de la dispecerat este separată de asocierea Bluetooth.

[Raportul stărilor](../build/orbita/events.json) păstrează numai stări, numere de confirmări, totaluri și pozițiile butoanelor pe ecrane. La 23 s sunt două cazuri la dispecerat și zero confirmări pe telefoane. La 34 s există o singură preluare, dar pe fiecare telefon se vede încă o singură confirmare. După reconectare, un răspuns pentru A este oferit și lui B în probă. B îl ignoră. O confirmare veche de primire nu inversează preluarea lui A. Cele două cazuri rămân distincte, fără duplicate.

## Regie și limite ale hărții

[Camera](camera.mjs) folosește nouă mișcări și poziții 3D locale. [Filmarea](plates.mjs) încarcă sectoarele procedurale, figurația, animațiile și luminile studioului. Folosește codul sursă al sectoarelor, inclusiv reviziile de la scenă, roată și Arenă. Un adaptor de compilare în memorie expune imaginea camerei pentru montaj. [Telefoanele și consola](devices.js) au carcase modelate în Three.js și ecrane texturate cu capturile. [Traseele](routes.js) sunt curbe proiectate prin camera decorului și desenate deasupra mulțimii. [Montajul](cut.js) adaugă titlurile și marcajele după efectele de lumină.

Reconstrucția Beach, Please! este un decor estimativ. Publicul, locurile celor două alerte, poziția releului și plasarea dispeceratului în zona pupitrelor sunt ficțiuni de regie. Nicio poziție din film nu indică un incident, o persoană sau un dispecerat real. Arcurile arată ordinea mesajelor. Filmul nu este o hartă de acoperire sau de orientare și nu atestă un parteneriat cu festivalul. Nu sunt incluse filmări, înregistrări muzicale sau imagini extrase de la organizatori.

## Reproducere pe HP Forge

Din directorul părinte `film/cinema`, în copia acestui proiect cu cele două revizii Git disponibile și pachetele din lockfile în cache-ul npm local, rulează

```bash
./orbita/render --stills
./orbita/render
```

Prima comandă se oprește la cele 28 de imagini de control din `build/orbita/frames/`. A doua reface filmul integral și probele. [Pregătirea](prepare) extrage prin Git numai directoarele necesare, sub `build/orbita/`, apoi rulează instalarea locală offline cu scripturile npm dezactivate. Nu sunt necesare un server sau modificări în aplicație. [Captura](capture) și [compoziția](compose) folosesc un ecran virtual Xvfb cu TCP dezactivat, prioritate redusă și afinitate la cinci procesoare logice. [Codarea](encode) produce H.264 și AAC cu index la începutul fișierului. Fișierele video și intermediarele rămân în `build/`, ignorat de Git. Rezultatul vizual poate varia cu rasterizatorul, fonturile și versiunile de Chrome și FFmpeg.

## Verificarea exportului din 12 decembrie 2026

[Controlul MP4](check.py) a decodat toate cele 1.056 de cadre. Filmul are 44,000 s, H.264 High, 1920 × 1080, 24 fps, BT.709, YUV 4:2:0, sunet AAC-LC stereo la 48 kHz și 80.737.689 de octeți. Ambele piste încep la zero. SHA-256 al MP4-ului local este `5cf566b5ecb98e775d649757c59f35dead6ef201d943b420ed1eeb489bc32ca8`.

- Marcajele de exercițiu și de simulare radio au avut corelațiile minime 0,9994 și 0,9996 față de șablon. Toate cadrele consecutive diferă. Posterul folosește cadrul 116, de la 4,83 s.
- În 48 de cadre între 12 și 14 s ambele indicatoare sunt în așteptare. În 96 de cadre între 28 și 32 s ambele indică primirea. În 96 de cadre între 36 și 40 s doar A indică preluarea. Proba compară culorile pictogramelor din export cu stările din aplicație. Textele și traseele au fost inspectate vizual pe imagini selectate.
- Corelația audio cu mixul original este 0,9996 pe ambele canale la decalaj zero. În primele 300 ms de la 28 și 36 s, canalul stâng depășește dreapta cu 12,8 și 16,3 dB. Proba este numerică, fără audiție pe echipamentul de prezentare.
- [Controlul de redare](playback.mjs) a trecut în Chrome local, fără rețea, pentru cele șase capitole și pentru selecția cadrelor la lățimi de 390 și 728 de pixeli.
- Cele șase teste ale mesajelor și cele trei teste de interfață Orbită din revizia filmată au trecut. Am repetat scenariul și pe revizia de integrare `8b2de6b9cc514e411fea0ec9e478e4ae8e1a8e50`, cu un total de 11 teste trecute. Raportul stărilor a rămas identic octet cu octet. În 20 dintre cele 26 de capturi fișierele au fost identice. În celelalte șase, diferențele s-au limitat la inelul animat de așteptare.

## Surse, licențe și AI

- Radu a cerut integrarea hărții create în același proiect. Decorul este fixat la `6508d1054ba6dc8d86a5200db9070c71ec517dd9`, directorul `festival/`. [Descrierea](../build/orbita/festival/README.md), [inventarul surselor](../build/orbita/festival/SURSE.md) și [nota despre teren](../build/orbita/festival/sectors/terrain/NOTES.md) se extrag odată cu el. Sursele, interpretările artistice și contribuțiile AI ale fiecărui sector sunt documentate acolo.
- Interfața Orbită, simbolul Voost din antet, dispeceratul, rolul de releu, logica de mesaje și testele provin din `web/` și `tests/` la `bb1c137a8d0ab1f6c98a4e075e325e760084613b` din același proiect. [Codul aplicației](../build/orbita/web/app.js) și [logica mesajelor](../build/orbita/web/mesh.js) se extrag fără editare.
- [Afterglow](../sound/README.md), muzică și efecte originale sintetizate în proiect, commit `3acf55614867dd18c25ea6eb13120c9946bfc16e`. Coloana sonoră se păstrează din primele două filme. La 28 s, ambele telefoane confirmă primirea. Mixul pune accentul pe A, în stânga.
- OpenAI Codex, GPT-6.3 Astra, a creat în acest director regia, recuzita digitală, traseele, integrarea interfeței, textele, instrumentele de randare și verificarea. Toate alertele și ceasurile sunt sintetice. Fondul geografic stilizat al decorului conține limite de apă generalizate din [ESA WorldCover 2021 v200](https://doi.org/10.5281/zenodo.7254221), © ESA WorldCover project 2021, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. Contains modified Copernicus Sentinel data (2026). Două repere de fundal provin prin Mapcarta de la [© contributorii OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL 1.0.
- [Three.js](https://www.npmjs.com/package/three/v/0.180.0) 0.180.0 și [esbuild](https://www.npmjs.com/package/esbuild/v/0.25.11) 0.25.11 sunt MIT. [Playwright Core](https://www.npmjs.com/package/playwright-core/v/1.56.1) 1.56.1 este Apache-2.0. Pachetul de festival mai instalează validatorul glTF 2.0.0-dev.3.10, Apache-2.0, neutilizat în film.
- Instrumente locale folosite fără redistribuirea executabilelor sau fonturilor. Node.js 26.14.0, MIT cu notificări suplimentare, Google Chrome 158 în condițiile Google, Xvfb 21.1.12 și Mesa llvmpipe 25.2.8 cu licențele permisive ale componentelor X.Org și Mesa, DejaVu Sans 2.37 cu licența DejaVu, Liberation Sans 2.1.5 sub SIL OFL 1.1. [Inventarul comun](../README.md) include sursele și versiunile Python, NumPy, Pillow, FFmpeg și x264.
