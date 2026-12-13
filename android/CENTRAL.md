# Terminal Android prin BLE

Telefoanele A și B folosesc rolurile 0 și 1. Dispeceratul folosește 2. Pentru proba grupată, rolul 4 reunește cele trei terminale pe aceeași legătură. Fiecare client caută în prim-plan serviciul din [contract](../docs/TRANSPORT.md). UUID-ul identifică serviciul, fără a autentifica releul.

## Cum încearcă participantul alt releu

1. În **Participant → Bluetooth → Automat**, începând cu 0.6, telefonul caută o cale de dispecerat prin una până la trei tablete. Compară ofertele timp de cel mult 180 ms de la prima alternativă nouă. Un capăt direct la cel puțin −65 dBm poate declanșa alegerea imediat. Pentru același istoric de încercări, compară RSSI după o penalizare de 12 dB pentru fiecare tabletă în plus. Preferă drumul scurt la egalitate. Păstrează ca rezervă și relee mai vechi fără anunț de traseu. Elimină ecourile, traseele ambigue și buclele explicite. Abonarea, înregistrarea și scrierile GATT reușite dovedesc doar comunicarea cu releul.
2. La o retransmitere a aceleiași cereri după cel puțin 7 secunde de la primul pachet, dacă lipsește un răspuns autentificat, clientul caută până la 3 secunde un alt releu. Păstrează legătura și continuă să scrie în acest timp. Dacă nu găsește alt releu, caută din nou după cel puțin 15 secunde, doar la o retransmitere.
3. Clientul ignoră anunțurile releului curent. Preferă un releu nou. Dacă apar numai alternative încercate fără răspuns, o alege pe cea încercată cel mai demult. Folosește un rezultat cel mult 6 secunde de la observare. Schimbă legătura la începutul unui pachet repetat, inclusiv din coadă. La noul `ready`, pagina retransmite aceeași cerere dacă mai este activă.
4. O confirmare autentică pe legătura curentă anulează schimbarea. Telefonul continuă retransmiterea pentru a afla dacă operatorul a preluat cazul. În modul automat, fiecare răspuns autentic, inclusiv o primire repetată, amână următoarea căutare cu 12 s. Dacă răspunsurile dispar, o retransmitere după aceste 12 s poate declanșa căutarea chiar și cu legătura inițială încă deschisă.

În modul automat, o sesiune de participant deservește o singură alertă. După primire, [terminalul Mesh](../tests/late-fix/README.md) poate alterna SOS-ul cu un singur pachet de poziție. Pe aceeași legătură, clientul folosește primul cadru drept reper comun pentru alegerea releului și reabonarea la notificări. Transmite fiecare cadru original din coadă. La 12 s de retransmiteri fără confirmare autentică încearcă o reabonare între cadre. O pauză de peste 6 s reia măsurarea pentru reabonare. Schimbarea legăturii șterge reperul și răspunsurile în așteptarea verificării.

Gazda activează alegerea automată prin `requireDeskPath(0)` înainte de pornire pentru un participant fără adresă IP. Cu `requireDeskPath(3)`, testul supravegheat acceptă numai o rută anunțată prin trei POS-uri. Pe o tabletă, **Prin releu** cere un vecin care anunță două POS-uri până la stație. Aceste restricții pot exclude singura cale disponibilă. Dispeceratul, rolul grupat și participantul cu rută IP păstrează selecția anterioară. După o confirmare aceasta nu caută o altă cale pentru aceeași cerere cât timp legătura rămâne deschisă.

Nu se cere asociere sau poziția participantului. Clientul compară obiectele Bluetooth furnizate de Android. Pentru o sesiune automată reține în memorie cel mult opt alternative recente, opt încercări fără răspuns, legătura curentă și candidatul ales. Le uită la închidere. [Semnalul legăturii active](RSSI.md) și RSSI-ul de la descoperire sunt observații separate. Scorul este o alegere de prototip. Nu măsoară latența până la stație și nu garantează drumul cel mai rapid.

## Contractul cu gazda

Pe Android 12 sau mai nou (API 31+) gazda solicită pentru client `BLUETOOTH_SCAN` cu `android:usesPermissionFlags="neverForLocation"` și `BLUETOOTH_CONNECT`. Gazda controlează permisiunile și durata sesiunii.

- În pachetul `ro.voost.mesh`, gazda creează `new Central(context, role, events)` și apelează `start()`. Pentru participant pornește clientul numai când încercarea este activă. Apelează `close()` la oprire, expirare, schimbare de rol sau ieșire din prim-plan. După preluare, dacă mai există o completare activă, gazda poate păstra sesiunea până la dovada punctului sau cel mult 30 s de la SOS. Altfel închide imediat. La reluare sau la o nouă alertă creează o instanță nouă. Clientul începe scanarea la `start()`, deci gazda trebuie să cunoască starea încercării înainte de primul `send(port, slot, packet)`.
- Gazda trimite evenimentele `Radio.Events` către pagina activă pe firul interfeței. `dial` acoperă căutarea inițială, conectarea și abonarea. Clientul activează local notificările, așteaptă scrierea CCCD, apoi înregistrează rolul. După răspunsul GATT emite `status(1 << role, 0, "ready")` sau masca 7 pentru rolul grupat. Căutarea în paralel cu o legătură funcțională nu schimbă masca. La schimbarea releului emite `dial` cu mască zero înainte de noul `ready`.
- `packet(port, slot, packet)` livrează pachetele complete, valide ca format și destinație. Terminalele din [mesh.js](../web/mesh.js) verifică autenticitatea și identificatorul alertei. Numai ele stabilesc primirea și preluarea.
- Gazda apelează **`session.confirmed(int slot, String packet)`** cu răspunsul BLE exact, după autentificarea pentru alerta curentă și verificarea sesiunii. Include și o primire autentică repetată după reconectare, chiar dacă starea afișată a rămas aceeași. Nu folosește un răspuns IP, simpla sosire a unei notificări sau un rezultat de scriere. Clientul acceptă semnalul numai pentru slotul propriu și unul dintre ultimele opt răspunsuri complete ale cererii pe această legătură. Metoda ajută doar la alegerea rutei. Fără acest apel, un client cu mai multe relee poate continua să le încerce după primire.
- `disabled` și `retry` duc la o nouă încercare. Pentru `permission`, gazda poate reporni clientul după acordarea accesului. `unsupported` indică versiunea, rolul sau suportul BLE incompatibil.

Fiecare operație GATT și scanarea inițială au câte 12 secunde la dispoziție. La reconectare, dacă apare un releu încercat fără răspuns, clientul așteaptă până la 2 secunde să apară altul înainte să îl refolosească. Toate instanțele clientului din proces lasă cel puțin 7 secunde între pornirile scanării și cel puțin 30 de secunde după `SCAN_FAILED_SCANNING_TOO_FREQUENTLY`. Aceste intervale sunt alegeri ale prototipului. Clientul scrie câte un fragment cu răspuns și păstrează cel mult opt pachete, inclusiv cel în curs. Pachetele oferite înainte de conectare sau peste limită se pierd. Deconectarea șterge coada și fragmentele primite parțial.

## Verificare din rădăcina proiectului

```sh
android/build.sh --java-only
node --test tests/RelayChoice.test.cjs tests/Central.test.cjs tests/BleRelay.test.cjs tests/mesh.test.cjs
node --test chain/tests/auto-central/auto.test.cjs
chain/tests/central-resume/run.sh --test-name-pattern=' · geo '
RECOVERY_STRICT=1 bash chain/tests/recovery/run.sh
```

Prima comandă compilează clientul cu SDK 33 și Java 8 și rulează probele de cadre și roluri grupate. [Proba cu mai multe relee](../tests/RelayChoice.test.cjs) rulează [clientul Java](src/Central.java) cu [ceas și radio simulate](../tests/RelayChoiceAndroid.cjs). [Scenariile Java](../tests/RelayChoiceTest.java) conduc apelurile GATT pentru variantele API 31 și 33, folosind protocolul releului din proiect. Gazda este simulată. Telefoanele și dispeceratul folosesc terminalele din proiect.

Primul releu acceptă toate scrierile, dar nu transmite la stație. La retransmiteri din 1,5 în 1,5 secunde, după 7,5 secunde apare și al doilea releu. La 9 secunde pe ceasul simulat, clientul inițial din `310ee3a` rămânea pe primul. Clientul cu selecție încearcă al doilea releu. Cele două cereri ajung la același dispecerat și ambele telefoane primesc confirmarea primirii. După retransmiteri operatorul preia doar A. A vede preluarea, B rămâne cu primirea, iar dispeceratul are două cazuri. [Proba comună](../tests/Central.test.cjs) verifică separat preluarea în pauza legăturii și revenirea pe ambele telefoane.

[Proba cu poziție după SOS](../chain/tests/central-resume/README.md#poziția-după-sos) simulează pierderea notificărilor după primire. Pe legătura participantului, preluarea cu punct s-a confirmat la 13,7 s de la SOS, la fel ca fără punct. Doar răspunsul autentificat pentru completare confirmă salvarea poziției. Rezultatul presupune că reabonarea repară returul.

**De verificat fizic după integrarea gazdei.** Cu Bluetooth activ și locația oprită, porniți un releu fără legătură cu stația. Trimiteți alertele fictive de pe A și B. După conectarea ambelor telefoane, porniți al doilea releu cu legătură la stație. Verificați primirea pe ambele telefoane, apoi opriți releele și preluați numai A. Reporniți releul cu legătură în timpul încercării. Verificați separat A, B și numărul de cazuri. Repetați pe API 31–32 și 33+. Simularea nu măsoară latența, distanța sau fiabilitatea radio.

## Surse și contribuții

OpenAI Codex a scris clientul inițial în acest proiect pe baza contractului, a claselor `Frame` și `Radio.Events` și a terminalelor locale din `6038f73`. Pentru selecția releului, OpenAI Codex a modificat clientul din `310ee3a` și a scris aici politica de selecție, simularea Android, probele și actualizarea documentului. Probele folosesc `BleRelayProtocol`, `CentralChannel` și `web/mesh.js` din același proiect. Datele sunt fictive. Nu s-au adăugat biblioteci sau date externe.

Interfețele Android au fost verificate în `android.jar` din Android SDK Platform 33 revizia 3 (Android SDK License). Instrumentele locale folosite sunt OpenJDK Temurin 17.0.21+9 cu `--release 8` (GPLv2 cu Classpath Exception), Android Build Tools 34.0.0 cu D8 8.2.2-dev pentru DEX la API minim 23 (Android SDK License) și Node.js 26.14.0 (MIT și licențele componentelor incluse).
