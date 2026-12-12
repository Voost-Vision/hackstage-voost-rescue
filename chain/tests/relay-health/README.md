# Când se poate reface intrarea BLE fără să pierdem stația?

**Simulare locală pe Linux, versiunea `fba07aaa1b33752847f6ae85c03f3df679a71f17`.** Au trecut 64 de runde A/B și proba directă de contact. În 8 dintre aceste runde, capătul a rămas blocat toate cele 8 min 30 s cu lista Android înghețată. Verificarea urmărește explicit această limită. După corectarea listei, serviciul s-a refăcut și numai telefonul ales a primit confirmarea preluării.

Radu a raportat pe T1 cu Android 7.1.1 că stația apărea încă la `desk_ready` după 8 min 30 s, deși Mac căuta. Lipsea deconectarea locală, iar apelurile către BluetoothManager continuau la 2 s. Valorile întoarse atunci rămân necunoscute. Repornirea aplicației de Mac nu a ajutat. Oprirea și repornirea manuală a Bluetooth pe T1 au readus legătura. Separat, după reinstalarea 0.11 s-au văzut conexiuni fără înregistrări și inițializări la circa 30 s. [Probele de teren](../../../docs/PROBE.md#dispecerat-mac-prin-bluetooth) și ipotezele de mai jos nu stabilesc cauza fizică.

## Cum se repetă

Din rădăcina proiectului, cu un JDK 17, Node.js cu Web Crypto și un compilator C11, rulează prima comandă. A doua selectează o singură rundă. [Scriptul](run.sh) pornește câte o JVM pentru fiecare rundă și șterge clasele și dublurile temporare la ieșire.

```bash
chain/tests/relay-health/run.sh
chain/tests/relay-health/run.sh --test-name-pattern='API 25 · anunț .*doar B'
```

[Proba](health.cjs) trimite două alerte fictive de pe A și B prin tabletele L, M și capătul R la stația D. După primire, operatorul preia un singur caz. Aplicăm defectul, apoi retrimitem explicit aceleași alerte, cu reluare dacă a expirat fereastra. Fiecare dintre cele 16 scenarii se repetă pe tablete cu API 25 și 33 simulate, o dată cu preluarea lui A și o dată cu preluarea lui B. În toate cele 64 de runde, ambele telefoane au primit confirmarea primirii în 200 ms simulate, cele două cazuri și orele inițiale au rămas aceleași și numai telefonul ales a autentificat preluarea. Serviciul aplicației de pe R a rămas pornit.

Proba inițială `c475a2b`, cu produsul de la `32ee679cefb60b7c6b7bc85fe38ea8600750803a`, trecea 8 din 40 de runde. Treceau stația singură după 25 min și revenirea cu un răspuns întârziat al vechiului server. Am adăugat apoi verificarea periodică a portului, intervalul de 510 s și [proba directă](ContactProbe.java). În scenariul cu cereri succesive am separat revenirea radioului de revenirea stației. În trei scenarii așteptăm 14 s înainte de defect, pentru ca protecția ultimei scrieri a stației să expire.

## Ipoteze și rezultate separate

- **Ambele legături pierdute fără deconectări locale, lista înghețată.** Timp de 510 s, toate cele 255 de citiri la 2 s au întors D și M, adaptorul a rămas pornit, iar ambele aparate căutau. R a păstrat starea veche. Același rezultat a apărut și după cinci reînregistrări anterioare la 10 s. Cele 50 de verificări programate în timpul pierderii nu au avut cum să se trimită din stația deja deconectată. În cele 4 runde martor cu traseu sănătos în repaus, R a avut aceleași observații locale și a păstrat ambele legături. Tăcerea singură nu justifică închiderea serverului.
- **Anunț retras cu GATT funcțional.** Cu M plecată și D verificând portul la 10 s, R a reînnoit o dată anunțul în 50 s. M a revenit fără redeschiderea GATT și fără pierderea lui D. În sens invers, la dispariția lui D din listă fără deconectare, cu M încă în listă, R a reînnoit imediat anunțul la eliberarea rolului. Cererile ulterioare la 1,5 s nu au împiedicat întoarcerea lui D.
- **Listă negativă în contradicție cu traficul.** Stația singură a rămas înregistrată când a lipsit 40 s din listă și a scris la 10 s, inclusiv în intervalul până la prima verificare. Separat, au trecut opt notificări succesive și cazul cu primul fragment confirmat după 4,5 s. O notificare în curs își păstrează termenul de 5 s. Succesul întrerupe șirul omisiunilor. Cu lista indisponibilă, stația singură a rezistat 25 min fără reînregistrare.
- **Listă corectă după pierderea serviciului imediat după o verificare a stației.** S-a redeschis serverul o singură dată. D și M s-au înregistrat din nou. Protecția după fiecare scriere validă de la stația locală amână eliberarea bazată pe listă timp de șase verificări la 2 s. Deconectarea explicită se aplică imediat. În proba separată [root-loss](../root-loss/README.md), la o întrerupere de 400 ms fără deconectări locale pe API 25, anunțul a revenit în 14 602 ms simulate de la restabilire, față de 8 602 ms în rezultatul anterior documentat acolo.
- **Conexiuni fără rol.** Conectările brute la fiecare 2 s au putut prelungi o singură dată intervalul de descoperire. În altă rundă o abonare abandonată a rămas în lista înghețată după pierderea serverului. La expirare, R a refăcut serviciul în lipsa oricărui rol și a unei notificări în curs. O abonare nouă primește timp pentru înregistrare.
- **Revenire după oprirea externă a adaptorului.** Am injectat separat lipsa evenimentului de conectare, confirmarea dublă a adăugării serviciului, confirmarea cu serviciu nul și răspunsul vechi sosit după 16 s. În lipsa evenimentului de conectare, se poate reconstitui abonarea numai dintr-o cerere validă de activare CCCD cu răspuns. Înregistrarea rolului rămâne obligatorie. Răspunsul duplicat este ignorat. Serviciul nul sau expirarea deschiderii determină reîncercarea.

## Contract și limite

[Releul](../../../android/src/BleRelay.java) apelează `Events.deskContact()` pe firul BLE, numai cu `deskHere`, după ce Android a acceptat răspunsul GATT și după raportarea rolurilor. Contează prima înregistrare DESK, repetarea ei și fiecare fragment valid scris de stație. Scrierile altor clienți, refuzurile, răspunsul nelivrat și notificările către stație nu produc acest eveniment. Metoda implicită este goală. [ChainService](../../src/ChainService.java) din versiunea verificată nu o consumă încă.

În [dublura Mac](faults.cjs) verificarea folosește înregistrarea existentă `F0 02` numai între cadre. Răspunsurile sosite în timpul verificării așteaptă confirmarea ei. O verificare care ar întrerupe un cadru este omisă. Reînregistrarea dovedește contact recent și lasă termenul anunțului să avanseze. Protocolul nu garantează scrieri periodice. Traficul normal poate în continuare amâna reînnoirea periodică. Releul nu repornește Bluetooth.

O listă care nu a inclus niciodată abonatul sau o citire eșuată nu dovedesc plecarea. În sens invers, trei omisiuni eronate succesive după observarea unui client pot elibera o legătură validă în lipsa unei dovezi recente de contact și după expirarea protecției. O înregistrare repetată nu dovedește că anunțul se vede în aer sau că alt client poate intra. Unele dubluri încheie proba la prima operație imposibilă, de exemplu la descoperirea unei tablete fără server. Nu s-au folosit aparate, Mac-ul real, rețeaua sau evaluatorul. Timpii includ pauzele impuse în simulare și retrimiterea explicită. Rămân de măsurat pe aparate redescoperirea, înregistrarea, confirmările pe ambele telefoane și consumul.

## Alte verificări și surse

Au trecut 90 de probe de pierdere a capătului, 16 de recuperare în regim strict, 29 de server și protocol, 288 de topologie și cele trei probe Java din scriptul de compilare. Compilarea Java 8 și DEX a trecut pentru chain de la API 24 și android de la API 23.

Am repetat cele 64 de runde și proba directă cu [Central.java](../../../android/src/Central.java) de la `7be5481` pe ramura locală de integrare. La compilare am folosit o copie temporară a acelui singur fișier. Au trecut din nou toate. Dublura Mac a rămas aceeași.

```bash
chain/tests/root-loss/run.sh
RECOVERY_STRICT=1 chain/tests/recovery/run.sh
node --test chain/tests/auto-server/server.test.cjs chain/tests/protocol/chain.test.cjs tests/BleRelay.test.cjs
node --test chain/tests/topology/topology.test.cjs
chain/tests/auto-server/compile.sh
```

Simulatorul folosește dublurile locale [root-loss](../root-loss/README.md), [topology](../topology/README.md), [recovery](../recovery/README.md) și [Android25](../auto-server/Android25.cjs), coada C [DeskWire](../../../network/mac/radio/DeskWire.h), [Mesh](../../../web/mesh.js) și sursele Java din proiect. CoreBluetooth, evenimentele Android și timpul sunt simulate. Modificările dublurilor se aplică doar în directorul temporar.

OpenAI Codex (GPT-6.3 Astra) a scris în proiect modificările din BleRelay, probele, datele sintetice și documentația pentru cerința lui Radu. Fără biblioteci sau date externe adăugate. Unelte locale fără redistribuire · Android SDK Platform 33 revizia 3 și Build Tools 34.0.0 (Android SDK License Agreement), Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception), Node.js 26.14.0 (MIT și licențele incluse), OpenSSL 3.5.9 (Apache-2.0), GCC 13.3.0 (GPLv3+ și GCC Runtime Library Exception unde se aplică), GNU Bash 5.2.21 și coreutils 9.4 (GPLv3+).
