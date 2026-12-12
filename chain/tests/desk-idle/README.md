# Mai ajung două alerte după 25 de minute de repaus?

**Simulare offline pe Linux, 12 decembrie 2026.** În 28 din 28 de runde cu releul din `7ed3d58`, clientul Android din `42f06fe` și stația Mac din `772600e`, ambele alerte au ajuns. Dispeceratul a păstrat două cazuri cu aceiași identificatori și aceleași ore de primire. Numai telefonul ales a primit vestea preluării. Am repetat fiecare situație alegând A și apoi B, cu tablete simulate pe API 25 și 33.

## Cum se repetă

Din rădăcina proiectului, cu JDK 17, Node.js cu Web Crypto și un compilator C11, rulează prima comandă pentru toate rundele sau a doua pentru o singură pierdere de anunț. A treia folosește versiunea integrată local `07ec89f`, care a trecut aceleași 28 de runde cu aceleași durate simulate. Toate commiturile indicate trebuie să existe local.

```bash
chain/tests/desk-idle/run.sh --base 32ee679 --relay 7ed3d58 --central 42f06fe --mac 772600e
chain/tests/desk-idle/run.sh --base 32ee679 --relay 7ed3d58 --central 42f06fe --mac 772600e --test-name-pattern='25 · fade · doar B'
chain/tests/desk-idle/run.sh --base 07ec89f
```

[Scriptul](run.sh) caută JDK în `JAVA_HOME`, implicit în `~/.local/opt/jdk-17.0.21+9`, apoi pe `PATH`. Afișează pentru fiecare sursă de produs versiunea și identificatorul Git al conținutului. `--base` fixează sursele produsului. Poți înlocui separat `BleRelay.java`, `Central.java`, cele trei surse Mac sau `ChainService.java` cu `--relay`, `--central`, `--mac` sau `--service`. Fără opțiuni folosește copia de lucru, care trebuie să includă controlul Mac la 10 s. Dacă lipsește, indică `--mac 772600e`. Dublurile și testele rămân cele din copia de lucru. Fiecare rundă pornește într-o JVM nouă, cu coduri fictive noi. Scriptul elimină fișierele temporare la ieșire. Pentru resetare repetă comanda.

## Ce verificăm

Telefoanele A și B, ambele pe API 33 simulat, văd numai releul L. L transmite prin M la capătul R. Stația D vede numai R. În primele 25 de minute, D face o înregistrare inițială și 149 de verificări `F0 02` pe aceeași legătură. Fiecare pornește la 10 s după ultima scriere confirmată, cu 2 ms simulați pentru operație. Verificăm absența cadrelor, a luminilor, a creșterii contoarelor, a confirmărilor și a cazurilor în repaus.

Ambele telefoane trimit din același loc fictiv. După ambele confirmări de primire, întrerupem D–R. Operatorul preia un singur caz după 100 ms de întrerupere. Telefoanele păstrează doar primirea. Restabilim legătura după încă 12,5 s, cu excepția rundei `resume`. Cerem răspunsuri autentificate pe ambele telefoane și încă un răspuns pe telefonul rămas activ după preluarea celuilalt. La final, oprim și acel client, așteptăm 4 s pentru actualizarea contoarelor și observăm încă 45 s de repaus cu cel puțin patru verificări. Fiecare semnal verde sau albastru trebuie să corespundă unui cadru complet.

### Durate simulate

Tabelul arată secundele de la trimitere până la apariția ambelor cazuri și până la confirmarea primirii pe ambele telefoane. Unde diferă, prima valoare este pentru API 25 și a doua pentru API 33. Ultimele două coloane au repere proprii. Operatorul a ales la 0,2 s după primirea la stație, iar în `slow` la 0,6 s.

| Situație | Cazuri la D | Primire pe A și B | Operator → preluare pe telefon | Revenire sau reluare → preluare |
| --- | ---: | ---: | ---: | ---: |
| `idle` · toate legăturile active | 0,1 | 0,2 | 13,4 | 0,9 |
| `absent` · M–R întreruptă la 8 s, anunț R pierdut la 9 s, M revine la SOS | 4,9 / 3,4 | 5,0 / 3,5 | 13,1 | 0,6 |
| `fade` · M pierde legătura și poate căuta din nou chiar la SOS, când dispare anunțul R | 33,4 / 31,9 | 33,5 / 32,0 | 13,1 | 0,6 |
| `slow` · confirmarea controlului întârzie 500 ms, ambele răspunsuri intră în coada stației | 0,1 | 0,6 | 13,0 | 0,5 |
| `silent` · control fără răspuns, notificări pierdute, expirare după 8 s și o nouă căutare după 1 s | 9,1 | 9,2 | 13,4 | 0,9 |
| `resume` · expiră încercările, apoi ambele telefoane reiau aceleași alerte | 0,1 | 0,2 | 724,1 | 0,4 |
| `profile` · lista de conexiuni de pe R omite D de la 8 s până la SOS, scrierile continuă | 0,1 | 0,2 | 13,4 | 0,9 |

În `resume`, D revine la 120 s de la trimitere. Pe telefoane nu a sosit preluarea până la expirarea încercărilor. Stația rămâne activă încă 604 s, dintre care 600 s observate după stabilizarea contoarelor. În acest interval, contactele periodice nu produc alerte sau confirmări. La reluarea manuală pe ambele telefoane, doar cel ales află preluarea.

## Poate contactul cu stația să amâne reînnoirea anunțului?

În `absent` și `fade`, retragem anunțul din radioul simulat fără să informăm serviciul. D rămâne conectată. R așteaptă un releu și trebuie să poată fi descoperit din nou. M poate reveni doar după ce vede un anunț activ. Verificăm intervale de cel mult 32 s între reînnoiri cât lipsește M, cu 2 s toleranță peste cele 30 s ale releului.

Pe `1ea3319`, cu reînregistrarea la 10 s, în `absent` au trecut 1 491 s înainte de SOS fără un anunț nou. În ambele situații au urmat 120 s după SOS fără un anunț nou, fără cazuri la stație și fără confirmări pe telefoane. În cele opt runde martor am suspendat doar programarea controlului în dublura Mac. **Toate opt au recuperat ambele alerte**. Cu releul din `7ed3d58` și controale active, intervalul maxim dintre reînnoiri a fost 30 s în `absent`. În `fade`, anunțul a reapărut la 28 001 ms de la pierdere.

| BleRelay | Central | Rezultat | Ce s-a întâmplat în rundele eșuate |
| --- | --- | ---: | --- |
| `32ee679` | `32ee679` | 16/28 | 8 expirări și 4 runde cu deconectarea stației în `profile` |
| `1ea3319` | `42f06fe` | 16/28 | Aceleași 8 expirări și 4 runde cu deconectare |
| `096f02c` | `42f06fe` | 24/28 | 4 runde cu deconectare în `profile` |
| `7ed3d58` · același releu ca în `fba07aa` | `42f06fe` | 28/28 | Nicio deconectare neașteptată în repaus |

În toate variantele vechi, prima deconectare din `profile` a apărut la 20 016 ms. Proba continuă până la verificarea ambelor telefoane. Ambele alerte s-au recuperat în acele runde, cu preluarea corectă. Eșecul semnalează pierderea legăturii în repaus. Primele trei comenzi de mai jos reproduc eșecurile și ies cu codul 1. Ultima rulează martorul.

```bash
chain/tests/desk-idle/run.sh --base 32ee679 --mac 772600e
chain/tests/desk-idle/run.sh --base 32ee679 --relay 1ea3319 --central 42f06fe --mac 772600e
chain/tests/desk-idle/run.sh --base 32ee679 --relay 096f02c --central 42f06fe --mac 772600e
DESK_IDLE_CONTROL=1 chain/tests/desk-idle/run.sh --base 32ee679 --relay 1ea3319 --central 42f06fe --mac 772600e
```

## Surse, limite și contribuții

- [Scenariile](idle.cjs) rulează [Mesh.Phone și Mesh.Desk](../../../web/mesh.js) cu Web Crypto. Gazda simulată repetă la 1,5 s și la reconectare, cu fereastra de 120 s. Măsurăm terminalele la sfârșitul pasului de 100 ms și evenimentele GATT pe același ceas virtual.
- Pe trei tablete rulează [ChainService](../../src/ChainService.java) și [clasele Android](../../../android/src/) din proiect, inclusiv `BleRelay`, `BleRelayProtocol`, `Central`, `CentralChannel`, `RelayChoice`, `Frame` și `Radio`. [Adaptările](doubles.cjs) instrumentează doar copii temporare ale dublurilor [topology](../topology/README.md) și [recovery](../recovery/README.md). Pentru lumină observăm apelurile `Observer.traffic` folosite de [ChainActivity](../../src/ChainActivity.java). Pentru contoare observăm `Observer.report`.
- [Puntea JNI](desk.c) folosește [wire.c](../recovery/wire.c) și compilează funcțiile C din [DeskRadio.m](../../../network/mac/radio/DeskRadio.m), [DeskWire.h](../../../network/mac/radio/DeskWire.h) și [DeskRecovery.h](../../../network/mac/radio/DeskRecovery.h). Acestea stabilesc termenele, verificarea portului, filtrarea rădăcinii, reasamblarea și coada. [Mac.java](Mac.java) simulează CoreBluetooth, callbackurile, programarea și reconectarea. Nu executăm partea Objective-C, aplicația macOS, interfața Android sau ecranele fizice.
- Traseul este unic, cu semnal impus, evenimente serializate și întârzieri sintetice. Duratele descriu doar simularea. Rămân de verificat pe aparate vizibilitatea anunțului, revenirea după suspendarea reală, luminile, consumul și confirmările pe ambele telefoane. Proba nu identifică motivul unei întreruperi din sală.

La cererea echipei coordonate de Radu, OpenAI Codex (GPT-6.3 Astra) a scris în proiect aceste teste, adaptoare, date fictive și ghidul și a rulat simulările. Fără date sau biblioteci externe noi. Unelte locale fără redistribuire · Node.js 26.14.0 (MIT și licențele incluse), OpenSSL 3.5.9 (Apache-2.0), Eclipse Temurin OpenJDK 17.0.21+9 cu JNI și Java 8 (GPLv2 cu Classpath Exception), GCC 13.3.0 (GPLv3+ și GCC Runtime Library Exception unde se aplică), glibc 2.39 (LGPL-2.1+), GNU Bash 5.2.21, coreutils 9.4 și grep 3.11 (GPLv3+), Git 2.43.0 (GPLv2).
