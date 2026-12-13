# Dispecerat prin Bluetooth pe macOS 13+

[DeskRadio](DeskRadio.m) este clientul CoreBluetooth al stației de exercițiu. Ultimul salt, între Sunmi și Mac, folosește BLE. Modulul nu deschide conexiuni IP, nu folosește USB și nu cere asociere. Folosește numai alerte fictive.

## Dacă stația continuă să caute

După deconectarea unui capăt înregistrat, stația așteaptă **1 s** și încearcă o dată să se conecteze la același periferic cunoscut de CoreBluetooth. Această încercare nu așteaptă un nou rezultat al scanării. Controlerul BLE are în continuare nevoie de un periferic disponibil pentru conectare. După conectare, stația descoperă din nou serviciul și caracteristicile și verifică prin GATT ruta exactă din anunțul anterior. Pentru verificare folosește temporar rolul grupat. Îl eliberează prin dezabonare, se abonează din nou și afișează **Conectat** numai după succesul înregistrării `F0 02`. T1 poate raporta pentru scurt timp rolurile de participant ale legăturii grupate. Stația nu schimbă pachete de alertă în această etapă.

Dacă perifericul nu mai este cunoscut, ruta s-a schimbat sau încercarea eșuează, stația revine la căutarea obișnuită. După **15 s fără rădăcină validă**, oprește căutarea, așteaptă **1 s** și pornește un nou manager Bluetooth. Anunțurile respinse nu prelungesc intervalul. Când găsește rădăcina, stația anulează termenul căutării. După 10 s de repaus pe o legătură înregistrată, verifică portul. La refuz, eroare sau după 8 s fără răspuns, reia conectarea. [Probele de repaus](resume/README.md) descriu și efectul asupra anunțurilor tabletei.

Urmărește liniile `Voost BLE` din ieșirea locală de eroare (`stderr`) a gazdei, de exemplu în consola Xcode. Modulul scrie ora locală, etapele, motivul și duratele. Omite identificatorii, datele cazurilor, pachetele și descrierile de eroare ale sistemului.

| Ce vezi | Ce a observat Mac-ul |
| --- | --- |
| `disconnected` / `disconnect_error` | Deconectare raportată fără / cu eroare. |
| `scan_empty` / `scan_no_root` | Niciun anunț furnizat de CoreBluetooth / numai anunțuri neeligibile. |
| `restart`, apoi `powered_on` | A început o nouă încercare, apoi o nouă căutare. |
| `root_found`, apoi `registered` | A găsit un capăt eligibil, apoi a primit confirmarea înregistrării. |
| `known_root_retry`, `route_verified`, apoi `registered` | A regăsit perifericul în CoreBluetooth, ruta a răspuns și portul de dispecerat s-a înregistrat. |
| `idle_check`, apoi `port_ok` | Stația și-a verificat portul după o pauză. Nu s-a transmis o alertă. |
| `timeout` | A expirat etapa din stânga săgeții, de exemplu `connect` sau `check_port`. |

`elapsed_ms` măsoară etapa încheiată. `online_ms` sau `offline_ms` măsoară intervalul continuu cu sau fără legătură înregistrată până la acel moment. La `registered`, citește `offline_ms` pentru durata întregii așteptări, inclusiv reîncercările. Duratele folosesc un ceas monoton. `deadline_ms` este termenul programat pentru etapa următoare, cu zero când nu există termen. Aceste observații nu stabilesc cauza unei întreruperi.

## Integrare în aplicația Mac

Compilează `DeskRadio.m` cu Clang și ARC, împreună cu gazda. Păstrează [DeskRadio.h](DeskRadio.h), [DeskWire.h](DeskWire.h) și [DeskRecovery.h](DeskRecovery.h) lângă el. La legare adaugă `-framework Cocoa -framework CoreBluetooth`. În `Info.plist` explică accesul la Bluetooth prin `NSBluetoothAlwaysUsageDescription`. Pentru verificarea sursei, din rădăcina proiectului pe Mac, rulează

```sh
xcrun --sdk macosx clang -mmacosx-version-min=13.0 -fobjc-arc -fblocks \
  -Wall -Wextra -Werror -fsyntax-only network/mac/radio/DeskRadio.m
```

- Creează și păstrează o instanță `VSTDeskRadio` cu `initWithStatus:packet:`. Toate apelurile și ambele blocuri se execută pe firul principal. Blocurile sunt copiate. Folosește o referință slabă la gazdă dacă aceasta păstrează instanța.
- `start` pornește căutarea. **Conectat** apare numai după abonarea la notificări și răspunsul GATT reușit la înregistrarea `F0 02`. Această stare descrie legătura cu Sunmi. Primirea și preluarea alertei se confirmă separat în Mesh.
- Transmite fiecare pereche `(slot, packet)` către dispecerat pentru autentificare, păstrarea cazului și generarea răspunsului. Trimite răspunsul valid pe același slot prin `sendSlot:packet:`. Fiecare repetare ajunge la gazdă, astfel încât răspunsul să poată reflecta o preluare nouă.
- `YES` înseamnă acceptarea în coada de maximum opt răspunsuri, inclusiv cel în curs. `NO` indică lipsa înregistrării, un slot sau pachet invalid ori coada plină. Așteaptă următoarea cerere dacă legătura cade. Ignoră și rezultatele asincrone ale gazdei dintr-o sesiune încheiată.
- `stop` oprește căutarea și legătura, invalidează temporizările și golește coada și asamblarea. La resetarea exercițiului, oprește radioul înainte să schimbi codurile. `start` poate fi apelat din nou.

## Ce capăt acceptă

Într-o singură descoperire conectabilă trebuie să apară atât serviciul `63c31e00-0b15-4f20-99e9-2b473c4e6300` (`LEVELS[0]`), cât și exact un UUID de rută `56524D72-xxxx-xxxx-0000-000000000000`. Cele opt cifre `x` formează un marcaj nenul. După `VRM` sunt cinci octeți utili, tipul `72` hexazecimal și marcajul rădăcinii. Orice descendent, ecoul `71`, o rută ambiguă sau serviciul simplu sunt respinse. Scanarea se oprește la primul capăt valid. Stația folosește o singură legătură.

**Limita identificării.** Anunțul indică rolul și adâncimea. Un dispozitiv care anunță aceleași valori poate trece filtrul. Inclusiv rădăcinile automate cu ieșire IP sau USB de la versiunea `3430259` folosesc același tip. În probă pornește un singur capăt de dispecerat, cu ieșire BLE către portul 2. Sunmi trebuie să trimită spre acest port și cererile venite de pe o ramură grupată, apoi să accepte răspunsurile de la stație.

Se folosește [protocolul existent](../../../docs/TRANSPORT.md#cadre-ble). Un răspuns are patru scrieri de câte 18 octeți. Fiecare așteaptă confirmarea celei anterioare. O notificare cu index zero începe un pachet nou. Schimbarea slotului în curs, un fragment lipsă sau formatul greșit anulează asamblarea. La deconectare, invalidarea serviciului, eroare GATT sau depășirea termenului (12 s la conectare, 8 s pentru fiecare operație GATT), clientul aruncă datele legăturii și reîncearcă după o secundă. Dacă Bluetooth este oprit, așteaptă repornirea.

## Probe locale

Proba `known` din `node --test network/mac/radio/resume/resume.test.cjs` simulează deconectarea la 3,3 s după înregistrare și reconectarea fără un nou rezultat al scanării. Verifică ruta exactă în protocolul Android existent, păstrează două cazuri și livrează preluarea numai pe telefonul ales. În simulare, primirea apare la 200 ms pe ambele telefoane, iar preluarea la 1,7 s după alegerea făcută în pauză, atât pentru A, cât și pentru B. Pentru radio fizic rămân de măsurat disponibilitatea perifericului, reconectarea și timpii.

Pentru reluare și A/B rulează `node --test network/mac/radio/tests/radio.test.cjs` din rădăcina proiectului. Pe Linux, cele șase teste au trecut pe `62e6c49`. [Proba de reluare](tests/recovery.c) execută logica C de temporizare și diagnostic cu evenimente simulate. Verifică 20 de căutări goale consecutive, oprirea, dezactivarea Bluetooth și expirările întârziate. În proba A/B lungă, după o căutare goală și una cu un descendent, rădăcina apare cu 1 ms înaintea expirării. Ambele telefoane păstrează doar primirea până la revenire. Rezultatele din tabel se aplică și revenirii rapide.

Din rădăcina proiectului, cu Node.js, un compilator C11 și JDK 17 pentru proba comună, rulează

```sh
node --test network/mac/radio/tests/radio.test.cjs tests/mesh.test.cjs chain/tests/protocol/chain.test.cjs
```

La 12 decembrie 2026, pe Linux, au trecut toate cele 25 de teste pe `4fe2a44`. [Proba C](tests/wire.c) folosește direct codul din `DeskWire.h` pentru filtrarea rutelor, ordinea fragmentelor, limitele cozii și întreruperi. [Proba Node](tests/radio.test.cjs) trece cererile și răspunsurile criptate ale [terminalelor Mesh](../../../web/mesh.js) prin același cod C, cu fragmente GATT simulate. Verifică și o copie, un răspuns pe alt slot și o primire întârziată. [Proba comună](../../../chain/tests/protocol/README.md) simulează separat unul până la trei relee cu protocolul Android.

| Preluare în pauză | În pauză pe A și B | A după reluare | B după reluare | La stație |
| --- | --- | --- | --- | --- |
| Doar A | Doar primire | Preluată | Primită | 2 cazuri, 1 preluat |
| Doar B | Doar primire | Primită | Preluată | 2 cazuri, 1 preluat |

Am verificat ambele probe C cu AddressSanitizer și UndefinedBehaviorSanitizer. Simularea nu execută `DeskRadio.m` sau temporizările Dispatch. Pe Linux, libclang a verificat sintaxa Objective-C cu declarații locale de test. Rămân de verificat compilarea cu SDK-ul Apple, apelurile CoreBluetooth, autorizarea, transportul fizic, timpii și revenirea pe aparate.

## Probă pe aparate

1. Dezactivează Wi-Fi, datele mobile și celelalte rute. Scoate cablurile de date. Lasă Bluetooth activ. Cu un releu simplu, ecou sau intermediar în apropiere, stația trebuie să rămână în căutare.
2. Pornește capătul BLE și permite accesul la Bluetooth pe Mac. Verifică dacă macOS vede împreună serviciul din anunț și ruta din răspunsul la scanare. Dacă vede numai serviciul, stația continuă căutarea.
3. Trimite de pe A și B din același loc. În rolul individual Android prin BLE, fiecare telefon cu permisiune poate transmite propria poziție reală. După confirmarea primirii pe ambele telefoane, oprește capătul, preia doar A și verifică ambele telefoane. Așteaptă două expirări ale căutării, repornește capătul și urmărește `registered`. Compară cu tabelul. Repetă după resetare cu B. Notează separat timpul până la primire și până la preluare pe fiecare telefon, inclusiv încercările fără răspuns.
4. Oprește radioul stației în cursul unei reconectări. Verifică dacă rămâne oprit până la o nouă pornire.

## Surse și contribuții

- Contractul proiectului, [ChainService](../../../chain/src/ChainService.java), [BleRelay](../../../android/src/BleRelay.java), [BleRelayProtocol](../../../android/src/BleRelayProtocol.java) și [Frame](../../../android/src/Frame.java) de la `3430259` stabilesc anunțul, porturile și formatul.
- Documentația Apple pentru [CBCentralManager](https://developer.apple.com/documentation/corebluetooth/cbcentralmanager), [CBPeripheral](https://developer.apple.com/documentation/corebluetooth/cbperipheral), [CBPeripheralDelegate](https://developer.apple.com/documentation/corebluetooth/cbperipheraldelegate) și [permisiunea Bluetooth](https://developer.apple.com/documentation/bundleresources/information-property-list/nsbluetoothalwaysusagedescription). Foundation, CoreBluetooth și Dispatch sunt componente Apple pentru macOS 13+, sub licența Apple pentru Xcode și SDK-urile Apple. Fără biblioteci externe incluse.
- Verificări locale cu GCC 13.3.0 (GPLv3+ și excepția GCC Runtime Library pentru runtime), libclang 18.1.3 (Apache-2.0 cu excepții LLVM), Node.js 26.14.0 (MIT și licențele componentelor incluse) și Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception).
- Reluarea și diagnosticul pornesc de la codul local `a6b4d30`. Folosesc ceasurile și ieșirea standard de eroare ale sistemului. Simularea pe Linux a folosit glibc 2.39 (LGPL-2.1+) și versiunile GCC, libclang și Node.js de mai sus. Nicio dependență nouă.
- OpenAI Codex (GPT-6.3 Astra) a scris transportul, reluarea, diagnosticul, probele noi și această documentație la cererea echipei. Testele folosesc date fictive generate în proiect.
- OpenAI Codex (GPT-6.2 Sol) a implementat reconectarea la perifericul cunoscut pe baza înregistrării grupate existente din `BleRelayProtocol.java` la `ed4b05b` și a adăugat proba A/B și verificările de rută. Nu a adăugat date sau biblioteci externe.
