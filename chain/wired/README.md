# Două tablete pe cabluri la un al doilea laptop

**Exercițiu local.** Releele 2 și 3 rămân pe două cabluri USB la un laptop Windows. Legătura de la calculatorul de lucru la laptop poate trece printr-o rețea privată. ADB rămâne local pe fiecare calculator. Alerta și confirmările circulă separat, prin Bluetooth. Cititorul transmite numai jurnalele aplicației Lanț, la cerere. Nu controlează ecranul sau setările și nu instalează APK-uri.

## Pe laptopul cu 2 și 3

1. Proprietarul verifică [fișierul de citire](read.py), căile, executabilele și acordul pentru această probă. Folosește o copie locală a scriptului alături de `adb.exe` din Android SDK Platform-Tools. Păstrează scriptul și interpretorul într-un director în care numai proprietarul sau administratorul poate scrie. Rulează Python 3.9+ cu `-I -B`.
2. Cu ambele tablete de test autorizate individual pe USB, Android trebuie să raporteze două V2 în starea `device`. Verifică pozițiile 2 și 3 din 3 pe ecrane. La rulare locală, `python.exe -I -B .\read.py` afișează numai rezultatul verificării. Sunt necesare jurnale neîntrerupte și roluri constante. Dacă instrumentele Windows nu confirmă conexiunile USB prin `devices -l` sau `get-devpath`, folosește colectorul local pe o stație compatibilă.
3. Doar cu acordul proprietarului se folosește un acces OpenSSH temporar separat cu comandă fixă pentru acest script, limitat la calculatorul de lucru din rețeaua privată. Fără terminal, redirecționări, agent, shell interactiv sau alte comenzi. Celelalte conturi și chei rămân neatinse. Verifică local amprenta gazdei. Nu transfera chei private. Orice comandă cerută de client sau argument suplimentar duce la refuz.
4. După exercițiu, proprietarul retrage accesul temporar și șterge copia scriptului. Scriptul refuză porniri de la **13 decembrie 2026, 10:00 la București** (08:00 UTC), după ceasul laptopului. Expirarea nu retrage singură cheia.

## Pe stația de lucru

[Cititorul local](receive.py) primește fluxul binar standard de la comanda autorizată. De exemplu, cu un alias SSH pregătit în prealabil pentru o singură identitate dedicată, server verificat și termen de conectare limitat, în Bash pe Linux se poate rula

```bash
set -o pipefail
timeout 65s ssh -T -a -x -n -o BatchMode=yes -o IdentitiesOnly=yes \
    -o StrictHostKeyChecking=yes -o ClearAllForwardings=yes \
    -o ControlPath=none -o ConnectTimeout=8 proba-lant | python3 -B chain/wired/receive.py
```

Dacă există deja o [captură de pe 1](../collect/README.md) din aceeași probă, adaugă `--t1 build/chain/r1.jsonl` la comanda Python, cu calea reală a capturii. Pentru o reluare sintetică folosește `--simulare`. Un cod de ieșire nenul al oricărei etape cere verificare. Rezultatul este un director privat nou în `build/chain/wired/`, cu fișierele validate și [raportul offline](../report/README.md). Dacă lipsește T1 raportul indică acest lucru. Păstrează fișierele local și șterge directorul seriei când ai terminat.

Formatul în ordine este `VLOG1 N L H` și LF, urmat de exact L octeți JSONL pentru fiecare dintre N=2,3. H este SHA-256 în hexazecimal. Limitele de dimensiune, antetele, întregul jurnal v1, poziția din fiecare rând și sfârșitul fluxului sunt verificate înainte de salvare. SHA-256 verifică integritatea datelor. Identitatea serverului se verifică prin SSH. Două citiri pornesc concurent. Ele nu sincronizează ceasurile și nu dovedesc livrarea alertei. Întreruperile și schimbarea rolurilor pot face perechea imposibil de exportat. Pentru un istoric mixt folosește [colectorul pe cablu](../collect/README.md).

## Verificare și surse

```sh
python3 -B -m unittest discover -s chain/wired -v
node --test tests/mesh.test.cjs chain/tests/protocol/chain.test.cjs chain/tests/service/service.test.cjs
```

Opt teste proprii folosesc ADB și fluxuri SSH simulate. Două citiri se așteaptă reciproc înainte de finalizare. Separat am folosit în memorie două capturi USB anterioare de pe tablete reale (362 și 4 rânduri), alături de 3588 de rânduri de pe 1. Raportul marcat ca simulare a citit trei surse fără avertismente. Capturile nu sunt simultane. Conexiunea SSH către laptop și două porturi USB Windows active rămân de verificat cu proprietarul. Proba comună locală A/B a trecut cu transport simulat.

OpenAI Codex a scris în proiect scripturile, testele, datele sintetice și documentația la cererea lui Radu. Fără biblioteci Python terțe. CPython 3.12.3 și biblioteca standard sub PSF License Version 2. Pentru transport se folosesc instalări locale separate de [Android SDK Platform-Tools](https://developer.android.com/tools/adb) (Android SDK License) și [OpenSSH](https://www.openssh.com/manual.html) (licențe BSD și cele incluse în distribuție). Nu se redistribuie instrumentele. Documentația pentru cititorul JSONL și raportul folosit este în directoarele proiectului indicate mai sus.
