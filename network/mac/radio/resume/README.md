# Cum revine stația dacă lipsește un eveniment Bluetooth?

**Simulare locală pe Linux, 12 decembrie 2026.** În cele 12 runde cu două telefoane au rămas două cazuri. Ambele telefoane au primit confirmarea primirii. După pauză, numai telefonul ales a primit confirmarea preluării. Am repetat fiecare situație alegând pe rând A și B.

## Ce s-a schimbat pe Mac

Pe versiunea `32ee679`, [stația](../DeskRadio.m) nu programa niciun control la pornirea managerului sau în așteptarea unui mesaj pe o legătură înregistrată. [Proba C](probe.c) verifică faptul că termenele inițiale sunt zero și că nici temporizările anterioare nu mai pot produce o tranziție. Fără un alt eveniment, stația putea rămâne la „Pornire Bluetooth” sau „Conectat” după pierderea legăturii.

- La pornire sau la schimbarea stării managerului, stația recitește starea locală după 8 s. Dacă Bluetooth a devenit disponibil fără să anunțe, începe căutarea. Dacă starea rămâne necunoscută sau în resetare, stația reface managerul după pauza obișnuită de 1 s. Cu Bluetooth oprit, acces refuzat sau funcție indisponibilă, așteaptă și recitește starea fără să repornească managerul.
- **După 10 s de la ultima scriere GATT confirmată**, dacă dispozitivul sau abonarea la notificări nu mai apar active, stația reia conectarea. Dacă ambele apar active, verifică portul repetând o singură dată înregistrarea existentă `F0 02`. Nu generează o alertă. Un răspuns normal înlocuiește proba și pornește un interval nou după ultimul fragment confirmat.
- Controlul se face între răspunsuri. În timpul lui, stația păstrează abonarea, fragmentele primite și coada de până la opt răspunsuri. Un succes permite scrierea de la primul fragment. Un refuz, o eroare sau 8 s fără confirmarea scrierii declanșează reconectarea. Nu se repetă scrierea eșuată. Datele legăturii vechi sunt eliminate. Cazurile rămân la dispecerat.
- După suspendare, controlul se execută când firul principal poate procesa din nou temporizarea. Nu există un termen garantat de la trezirea sistemului. O verificare expirată dintr-o etapă anterioară nu pornește alta.

## Verificarea într-o pauză de prezentare

Urmărește în jurnalul local `Voost BLE` perechile `idle_check` și `port_ok`. A doua linie arată că s-a confirmat scrierea la capătul BLE. Citește `elapsed_ms` pe acea linie pentru durata operației. Următoarea verificare este programată după încă 10 s fără răspunsuri de trimis. `port_ok` poate apărea și după verificarea unui fragment refuzat. `deadline_ms=0` indică absența unui termen pentru operație. Controlul periodic este separat.

Urmărește `port_check_failed` sau `check_port->retry reason=timeout` pentru eșec. `power_timeout` indică o stare tranzitorie blocată, iar `link_lost` o pierdere observată local. Așteaptă o nouă înregistrare înainte de a conta din nou pe legătură.

**Compatibilitate cu T1.** În [releul](../../../../android/src/BleRelay.java) de la `32ee679`, fiecare scriere reușită repornește contorul de 30 s pentru reînnoirea anunțului. În acea versiune, o probă la 10 s poate amâna reînnoirea pe toată durata pauzei. Verifică separat dacă versiunea T1 folosită separă activitatea portului de reînnoirea anunțului.

**Limita observată în sală.** [Căutarea](../README.md) expira deja după 15 s fără rădăcină validă. Cât timp T1 nu este vizibilă cu un anunț eligibil, Mac-ul continuă să caute. Un port care răspunde nu demonstrează că notificările ajung sau că telefonul a primit confirmarea. Aceste probe nu stabilesc cauza [întreruperii de la 19:02](../../../../docs/PROBE.md#alegerea-automată-și-proba-fără-răspuns).

## Repetă proba

Din rădăcina proiectului, cu Node.js, un compilator C11 și JDK 17 în `JAVA_HOME` sau `PATH`, rulează prima comandă pentru cele 13 probe noi. Celelalte două rulează separat 39 și 16 probe existente. Repetă comanda pentru o rundă nouă cu date fictive.

```sh
node --test network/mac/radio/resume/resume.test.cjs
node --test network/mac/radio/tests/radio.test.cjs tests/mesh.test.cjs tests/BleRelay.test.cjs chain/tests/protocol/chain.test.cjs network/fast/fast.test.cjs
RECOVERY_STRICT=1 bash chain/tests/recovery/run.sh
```

[Proba C](probe.c) compilează direct funcțiile C din [DeskRadio.m](../DeskRadio.m), [DeskRecovery.h](../DeskRecovery.h) și [DeskWire.h](../DeskWire.h). Am simulat 50 de verificări reușite cu răspuns după 100 ms. La **8 min 30 s** am întrerupt legătura păstrând ambii indicatori locali activi. La 515 s a început următoarea verificare. La 523 s a expirat și a declanșat reconectarea. Odată cu reapariția rădăcinii, la 548,7 s stația era din nou înregistrată. Au urmat încă 50 de verificări reușite. Am ales durata pauzei după observația raportată de echipă. Defectul injectat este o ipoteză.

Am mai verificat 60 de răspunsuri începute cu 1 ms înaintea controlului, o suspendare simulată de o oră, oprirea, temporizări vechi, o notificare împărțită în timpul controlului, coada plină și diferența față de verificarea unui fragment refuzat. Toate scenariile C au trecut și cu AddressSanitizer și UndefinedBehaviorSanitizer.

[Proba A/B](resume.test.cjs) generează mesajele criptate cu [Mesh](../../../../web/mesh.js). [Port](Port.java) reproduce schimbul pe [protocolul Android](../../../../android/src/BleRelayProtocol.java) cu [Frame](../../../../android/src/Frame.java). Compară cererile livrate cu cele folosite de dispecerat și trimite către telefoane răspunsurile reconstruite din scrierile C. În runda sănătoasă, verifică 50 de înregistrări repetate fără generarea vreunui mesaj și încă una în timpul notificărilor către stație. Verifică și o confirmare pe slot greșit, o primire întârziată și păstrarea identităților și orelor cazurilor.

Pe ceasul simulat trimitem la 0, stația primește la 100 ms, ambele telefoane confirmă primirea la 200 ms, iar operatorul alege la 700 ms. La defect, revenirea include lipsa evenimentului de pornire, o căutare goală de 15 s, respingerea unui descendent și apariția rădăcinii. Reîncercarea telefoanelor este impusă de scenariu. Duratele includ pauzele impuse.

| Situație | De la alegere la preluarea văzută pe telefonul ales |
| --- | ---: |
| Legătură sănătoasă, răspunsuri în coadă în timpul controlului | 9,7 s |
| Legătură pierdută fără eveniment de deconectare | 35,3 s |
| Manager blocat în resetare | 43,3 s |
| Port refuzat sau eroare de transport | 35,4 s |
| Verificarea portului fără răspuns | 43,3 s |

Cele 55 de probe existente au trecut. [Proba strictă cu trei relee](../../../../chain/tests/recovery/README.md) folosește o dublură a Mac-ului. Ea verifică separat 22 de reveniri automate și patru reluări după expirare.

## Ce rămâne de probat

Am verificat sintaxa Objective-C cu libclang și declarații locale de test. Nu am compilat cu SDK-ul Apple și nu am executat CoreBluetooth, Dispatch, WebKit sau repausul real. Pe aparate, repetă [proba A/B](../README.md#probă-pe-aparate) întâi cu stația în repaus și T1 activă, apoi cu T1 absentă la trezire și readusă ulterior. Urmărește înregistrarea, numărul cazurilor și ambele telefoane. Notează separat întârzierile și absența confirmării. Verifică și dacă T1 își reînnoiește anunțul în timpul controalelor.

## Surse și contribuții

Sursele de bază sunt cele din acest proiect la `32ee679cefb60b7c6b7bc85fe38ea8600750803a`, indicate mai sus. OpenAI Codex (GPT-6.3 Astra) a scris modificarea, probele și ghidul la cererea echipei. Fără date sau biblioteci externe adăugate. Foundation, CoreBluetooth și Dispatch pentru macOS 13+ sunt componente Apple sub licența Xcode și a SDK-urilor Apple.

Pe Linux am folosit GCC 13.3.0 (GPLv3+ și GCC Runtime Library Exception unde se aplică), glibc 2.39 (LGPL-2.1+), libclang 18.1.3 (Apache-2.0 cu excepții LLVM), Python 3.12.3 (PSF License Version 2), Node.js 26.14.0 (MIT și licențele componentelor incluse), OpenSSL 3.5.9 (Apache-2.0) și Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception). Instrumentele rămân instalate local.
