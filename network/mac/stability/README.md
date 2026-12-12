# Ce primește B după ce A închide legătura?

**Exercițiu cu date fictive, simulat pe Linux.** După ce operatorul preia doar A, telefonul A primește preluarea și se oprește. B păstrează primirea și poate primi alt răspuns prin aceeași stație. La alegerea lui B se inversează rolurile.

## Repetă proba locală

Rulează din rădăcina proiectului. Fiecare comandă pornește de la zero și șterge copia temporară la ieșire. Prima comandă cere doar Bash și un compilator C11 cu AddressSanitizer și UndefinedBehaviorSanitizer. Simularea completă cere și commitul local `aae69318d8724ba20b236616c2522350737be835`, Git, tar, patch, Node.js cu Web Crypto și JDK 17 cu JNI. Poți indica JDK prin `JAVA_HOME`.

```bash
network/mac/stability/replay.sh --queue
network/mac/stability/replay.sh --baseline
network/mac/stability/replay.sh
network/mac/stability/replay.sh --fail-write
network/mac/stability/replay.sh --fail-check
```

Pentru cele două alegeri ale operatorului după o singură întrerupere între tableta din mijloc și capăt, rulează `network/mac/stability/replay.sh --test-name-pattern='^MR '`.

[Proba C](queue.c) verifică 512 combinații între cele două sloturi, cele opt poziții de început ale cozii, cele patru fragmente și 0–7 răspunsuri în așteptare. Compară fiecare fragment următor cu răspunsul propriu, păstrează o cerere parțială în sens invers și testează încă 16 refuzuri cu un singur răspuns în coadă.

[Simularea](replay.sh) extrage numai în directorul temporar proba de recuperare și versiunea inițială a [cozii](../radio/DeskWire.h). În afara seriei de referință, folosește coada curentă și [adaptează dublura Mac](simulation.patch) pentru a transmite rezultatul fiecărei scrieri către aceeași funcție C folosită de [stație](../radio/DeskRadio.m). Fiecare serie include două telefoane, trei relee, o stație, întreruperi, expirări și reluări. Urmărim încă 3,2 s simulate după confirmarea preluării și cerem un răspuns autentificat pe celălalt telefon.

## Rezultate din 12 decembrie 2026

| Serie | Refuzuri după plecarea telefonului | Deconectări ale stației după preluare | Probe A/B trecute |
| --- | ---: | ---: | ---: |
| `--baseline` cu comportamentul inițial | 6 | 6/16 | 16/16 |
| Verificarea portului pe legătura activă | 6 | 0/16 | 16/16 |
| `--fail-write` cu eroare de transport injectată la refuz | 6 | 6/16 | 16/16 |
| `--fail-check` cu verificarea portului refuzată | 6 | 6/16 | 16/16 |

În cele două serii cu defecte, simulăm eroarea la primirea rezultatului în stație. Cerem reconectarea la fiecare eroare și un răspuns nou după reconectare. În toate seriile au rămas două cazuri și o singură preluare, văzută numai pe telefonul ales. Au reușit 22/22 reveniri automate și 4/4 reluări manuale după expirarea celor 120 s în fiecare serie.

În cele șase runde afectate, stația a primit alertele după 2,9 s și ambele telefoane au confirmat primirea după 3 s de la trimitere. Operatorul a ales un caz după încă 0,1 s. Preluarea a ajuns la telefon după 21 s de la alegere, inclusiv pauza de traseu. Copia a fost refuzată la 24,2 s de la trimitere pe fragmentul 1 pentru A sau 0 pentru B. Toți timpii provin din ceasul simulat cu observații la 100 ms.

## De ce verificăm portul

[Releul](../../../android/src/BleRelay.java) poate răspunde cu statutul ATT 6 când a dispărut ruta, dar codul singur nu identifică motivul. Numai pentru o scriere a unui răspuns în curs, pe o legătură activă cu notificări, stația tratează special `CBATTErrorRequestNotSupported` din `CBATTErrorDomain`. Repetă o singură dată înregistrarea `F0 02` pe aceeași legătură. [Protocolul](../../../android/src/BleRelayProtocol.java) acceptă repetarea aceluiași rol și anulează asamblarea incompletă.

Cât durează verificarea, răspunsul refuzat ocupă în continuare primul loc. Dacă portul răspunde, stația elimină numai acel răspuns și începe următorul de la fragmentul zero. Orice eroare la înregistrare sau verificare, altă eroare de scriere ori expirarea termenului de 8 s declanșează recuperarea legăturii. Doar [Mesh](../../../web/mesh.js) validează o confirmare pe telefon.

**Limite.** Simularea execută codul C, Java și Mesh și transmite statutul ATT direct către codul C. Nu execută `DeskRadio.m`, temporizările CoreBluetooth sau conversia în `NSError`. Sintaxa Objective-C a fost verificată cu declarații locale de test. Rămân de verificat compilarea cu SDK-ul Apple, domeniul și codul raportat pe Mac, ordinea evenimentelor și continuitatea pe aparate. Dacă sistemul raportează altă eroare, stația reia conectarea. Nu deducem o rată de fiabilitate pe teren.

## Surse, licențe și contribuții AI

- Codul de bază al exercițiului provine din acest proiect la `c6e95162c5c23390032dded8b1f796da65d11c04`. Folosim sursele locale [Android](../../../android/src/), [ChainService](../../../chain/src/ChainService.java), [dublurile GATT](../../../chain/tests/topology/), Mesh și proba de recuperare indicată mai sus. Nu am inclus biblioteci sau date externe.
- Foundation, CoreBluetooth și Dispatch sunt componente Apple pentru macOS 13+, sub licența Xcode și SDK-urilor Apple. Verificarea locală de sintaxă a folosit Python 3.12.3 (PSF License Version 2) și libclang 18.1.3 (Apache-2.0 cu excepții LLVM).
- Instrumentele de probă au fost GCC 13.3.0 (GPLv3+ și GCC Runtime Library Exception unde se aplică), Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception), Node.js 26.14.0 (MIT și licențele componentelor incluse) cu OpenSSL 3.5.9 (Apache-2.0), Git 2.43.0 (GPLv2), GNU Bash 5.2.21, coreutils 9.4, tar 1.35, diffutils 3.10 și patch 2.7.6 (GPLv3+). Nu redistribuim instrumentele.
- La cererea lui Radu, OpenAI Codex (GPT-6.3 Astra) a scris modificarea stației, proba cozii, adaptarea simulării și acest ghid și a rulat probele locale.
