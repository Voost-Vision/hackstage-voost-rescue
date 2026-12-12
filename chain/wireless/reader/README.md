# Diagnostic de pe laptop printr-un singur Motorola

După proba de exercițiu, lasă tabletele la locul lor. Folosește un laptop Linux sau macOS cu Python 3.9+, `adb` în `PATH` și un director local privat care acceptă legături fizice între fișiere. Conectează prin USB un singur Motorola Edge 50 Ultra autorizat pentru test. Telefonul trebuie să aibă furnizorul de jurnale Voost configurat pentru tabletele respective.

Din rădăcina proiectului, alege o comandă.

```sh
python3 -B chain/wireless/reader/read.py       # toate trei în paralel
python3 -B chain/wireless/reader/read.py 1 3   # numai T1 și T3
python3 -B chain/wireless/reader/read.py 2     # numai T2
```

Deschide direct în browser **`build/chain/wireless/s1/raport.html`** pentru prima serie. Fiecare rulare cu date valide rezervă un director liber (`s1`, `s2` etc.). Terminalul indică seria și fișierele salvate. Poți alege alt director de bază cu `--dir ./build/chain/sala`. Raportul funcționează offline. Păstrează-l local împreună cu `t1.jsonl`, `t2.jsonl` și `t3.jsonl` din acea serie. Directorul seriei este privat (0700), iar fișierele sunt accesibile proprietarului (0600).

## Dacă lipsește o captură

La **Serie parțială**, terminalul și secțiunea **Surse** arată pozițiile care lipsesc. Raportul include numai capturile salvate acum. Verifică legătura indicată și repetă comanda pentru o serie nouă. Dacă vrei cele trei capturi împreună, repetă fără argumente. Nicio rulare nu completează golurile cu fișiere vechi.

| Cod de ieșire | Rezultat |
| --- | --- |
| 0 | Toate capturile cerute și raportul sunt salvate. |
| 1 | Eșec parțial sau total. Capturile deja scrise se păstrează. Fără capturi valide nu apare un raport. |
| 2 | Argumente invalide. Folosește poziții distincte din 1, 2 și 3. |
| 130 | Întrerupere de la tastatură. |

În **Trasee**, urmărește ultima etapă observată. În **Jurnal**, caută întreruperea și reluarea legăturii. Un `return` la T1 arată că răspunsul a intrat în coadă. Pentru [proba cu două alerte](../../README.md), trimite A și B, așteaptă primirea pentru ambele și întrerupe legătura. Operatorul preia doar A. După reconectare, verifică pe ambele telefoane că A vede și preluarea, iar B păstrează doar primirea. Raportul nu vede conținutul răspunsurilor sau ecranele participanților.

## Ce verifică cititorul

- Din `adb devices -l`, cere o singură intrare `device` cu `usb:` explicit, `model:motorola_edge_50_ultra` și identificator neambiguu. Identificatorul apare temporar în argumentele proceselor ADB locale. Cititorul nu îl tipărește și nu îl arhivează. Modelul declarat de ADB nu autentifică aparatul.
- Pentru fiecare poziție N selectată, lansează o cerere nouă `adb -s SERIAL exec-out content read --uri content://ro.voost.hub.logs/events/N`. [Transportul USB](../../collect/usb.py) folosește serverul ADB local și o limită de 30 s pe comandă. Transferul de pe tablete este în sarcina furnizorului de pe Motorola.
- Cere exact antetul ASCII `VLOG1 N L H` terminat cu un LF, apoi exact L octeți, între 1 și `MAX_EXPORT`. Verifică lungimea zecimală și SHA-256 în hexazecimal cu litere mici pe octeții originali. Validează fiecare rând cu [TraceLog v1](../../collect/trace_v1.py) și cere ca ultimul să indice N. Salvează JSONL normalizat, fără antet. Istoricul poate cuprinde sesiuni mai vechi în alte poziții.
- Fiecare comandă cere capturi noi. Formatul nu permite verificarea independentă a vechimii datelor de la furnizor. Două citiri pot cuprinde aceleași evenimente. Nu aduna rapoartele și nu scădea timpi de pe tablete diferite.

## Verificare și proveniență

```sh
python3 -B -m unittest discover -s chain/wireless/reader -v
```

Testele folosesc exclusiv ADB simulat și jurnale fictive create aici. Simulatorul așteaptă pornirea tuturor citirilor selectate înainte să livreze primul răspuns. Probele acoperă selecția USB, datele invalide, eșecurile izolate, citirile repetate, permisiunile și raportul. În `test_ab_after_reconnect`, cele trei relee, operatorul și livrarea după coada T1 sunt simulate. Ambele telefoane afișează primirea, iar după reconectare numai A afișează preluarea. Opțiunea `--simulare` marchează HTML-ul pentru date fictive și continuă să execute `adb`. Numai testele înlocuiesc ADB.

Verificat pe Linux cu CPython 3.12.3 și biblioteca standard (PSF License Version 2), inclusiv analiza sintaxei pentru Python 3.9. Rularea pe Python 3.9, Motorola și tabletele fizice, transferul Wi-Fi și comportamentul radio rămân de verificat. La utilizarea fizică, `adb` se instalează separat din Android SDK Platform-Tools (Android SDK License pentru distribuția Google). Testele nu folosesc o versiune reală de Platform-Tools.

Radu a cerut diagnosticul în paralel. Contractul VLOG1 provine din cerința de integrare a proiectului. Codul folosește [colectorul](../../collect/collect.py), [raportul offline](../../report/README.md) și schema [TraceLog](../../src/TraceLog.java) din versiunea locală `ad6636c`. OpenAI Codex a scris cititorul, simulatorul ADB, datele de probă, testele și ghidul în acest proiect. Fără biblioteci Python terțe, date externe sau unelte redistribuite.
