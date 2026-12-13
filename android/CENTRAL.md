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

- În pachetul `ro.voost.mesh`, gazda creează `new Central(context, role, events)` și apelează `start()`. Pentru participant pornește clientul numai când încercarea este activă. Apelează `close()` la oprire, expirare, schimbare de rol sau ieșire din prim-plan. După preluare, gazda păstrează o completare activă cel mult 30 s de la SOS pentru căutare. Pentru [punctul deja pregătit](../docs/adr/0006-punctul-la-reconectare.md), păstrează sesiunea până la confirmarea punctului sau cel mult 120 s de la SOS. Altfel închide imediat. La reluare sau la o nouă alertă creează o instanță nouă. Clientul începe scanarea la `start()`, deci gazda trebuie să cunoască starea încercării înainte de primul `send(port, slot, packet)`.
- Gazda trimite evenimentele `Radio.Events` către pagina activă pe firul interfeței. `dial` acoperă căutarea inițială, conectarea și abonarea. Clientul activează local notificările, așteaptă scrierea CCCD, apoi înregistrează rolul. După răspunsul GATT emite `status(1 << role, 0, "ready")` sau masca 7 pentru rolul grupat. Căutarea în paralel cu o legătură funcțională nu schimbă masca. La schimbarea releului emite `dial` cu mască zero înainte de noul `ready`.
- `packet(port, slot, packet)` livrează pachetele complete, valide ca format și destinație. Terminalele din [mesh.js](../web/mesh.js) verifică autenticitatea și identificatorul alertei. Numai ele stabilesc primirea și preluarea.
- Gazda apelează **`session.confirmed(int slot, String packet)`** cu răspunsul BLE exact, după autentificarea pentru alerta curentă și verificarea sesiunii. Include și o primire autentică repetată după reconectare, chiar dacă starea afișată a rămas aceeași. Nu folosește un răspuns IP, simpla sosire a unei notificări sau un rezultat de scriere. Clientul acceptă semnalul numai pentru slotul propriu și unul dintre ultimele opt răspunsuri complete ale cererii pe această legătură. Metoda ajută doar la alegerea rutei. Fără acest apel, un client cu mai multe relee poate continua să le încerce după primire.
- `disabled` și `retry` duc la o nouă încercare. Pentru `permission`, gazda poate reporni clientul după acordarea accesului. `unsupported` indică versiunea, rolul sau suportul BLE incompatibil.

Fiecare operație GATT și scanarea inițială au câte 12 secunde la dispoziție. La reconectare, dacă apare un releu încercat fără răspuns, clientul așteaptă până la 2 secunde să apară altul înainte să îl refolosească. Toate instanțele clientului din proces lasă cel puțin 7 secunde între pornirile scanării și cel puțin 30 de secunde după `SCAN_FAILED_SCANNING_TOO_FREQUENTLY`. Aceste intervale sunt alegeri ale prototipului. Clientul scrie câte un fragment cu răspuns și păstrează cel mult opt pachete, inclusiv cel în curs. Pachetele oferite înainte de conectare sau peste limită se pierd. Deconectarea șterge coada și fragmentele primite parțial.

## Când Android refuză temporar o scriere

Pe API 33+, pentru A sau B, numai rezultatul **sincron** `ERROR_GATT_WRITE_REQUEST_BUSY` (201) amână scrierea pe legătura deschisă. Android a refuzat pornirea operației. Telefonul încearcă aceiași octeți după 50, apoi 100, apoi 200 ms, cel mult 350 ms de pauze programate în total. Aceste intervale limitează costul pentru un refuz persistent. Sunt alegeri de prototip. Regula acoperă abonarea și reabonarea la notificări, înregistrarea și fiecare fragment de SOS sau de poziție.

În pauză rămâne rezervată o singură scriere. Clientul ignoră callbackurile de scriere în acel interval, păstrează ordinea cozii și termenul inițial de 12 s. Odată ce Android acceptă operația, clientul așteaptă callbackul. O eroare în callback, inclusiv cu valoarea 201, lipsa callbackului până la termen, al patrulea refuz temporar ori pierderea legăturii duc la reconectare. Închiderea anulează operația amânată. La noul `ready`, gazda decide ce mai este de trimis pentru alerta activă. O întrerupere poate lăsa incertă livrarea ultimului cadru. Numai răspunsul autentificat al stației confirmă primirea, preluarea sau salvarea punctului.

Refuzurile definitive, permisiunile lipsă, rezultatele booleene de pe API 31–32, dispeceratul, rolul grupat și legăturile dintre relee își păstrează tratamentul anterior. Formatul pe fir și parametrii radio rămân aceiași.

## Prima conectare și revenirea după oprirea releului

**Înainte de primul `ready`**, ambele telefoane pornesc imediat. Dacă descoperirea serviciilor eșuează înainte de obținerea caracteristicii de scriere, A și B pot repeta încercările în același ritm. La **prima rescanare** cauzată de un astfel de eșec, B adaugă o singură secundă peste termenul cel mai târziu dintre 1,5 s de la eșec și 7 s de la pornirea scanării. Următoarele încercări folosesc pauzele obișnuite. B plătește acea secundă și când este singur.

O secundă este jumătate din așteptarea pentru un releu recunoscut. Dacă ambele telefoane văd același tip de ofertă, B încearcă mai târziu. Dacă doar A recunoaște releul, B poate încerca mai devreme. Ambele situații pot separa descoperirile începute aproape simultan. O singură decalare poate fi insuficientă dacă întârzierile reale o absorb sau dacă telefoanele se sincronizează din nou.

**După înregistrare**, numai la al doilea asemenea eșec de la ultimul `ready`, B programează scanarea după 3 s în loc de 1,5 s. Limita comună de scanare poate absorbi o parte sau tot acest decalaj. Revenirea directă și ritmul lui A rămân neschimbate.

În ambele situații, o alternativă recentă are prioritate după 250 ms. Limitele comune de scanare se aplică în continuare. Calculul folosește doar starea sesiunii și timpul scurs, inclusiv când Android schimbă identificatorul releului. Telefonul nu știe dacă există alt participant sau dacă două încercări chiar se suprapun.

## Verificare din rădăcina proiectului

```sh
android/build.sh --java-only
node --test tests/RelayChoice.test.cjs tests/Central.test.cjs tests/BleRelay.test.cjs tests/mesh.test.cjs
node --test chain/tests/auto-central/auto.test.cjs
node --test tests/ble-stability/stability.test.cjs
bash tests/ble-stability/route.sh
chain/tests/central-resume/run.sh --test-name-pattern=' · geo '
RECOVERY_STRICT=1 bash chain/tests/recovery/run.sh "$PWD/tests/android-point-routes/routes.cjs"
```

Prima comandă compilează clientul cu SDK 33 și Java 8 și rulează probele de cadre și roluri grupate. [Proba cu mai multe relee](../tests/RelayChoice.test.cjs) rulează [clientul Java](src/Central.java) cu [ceas și radio simulate](../tests/RelayChoiceAndroid.cjs). [Scenariile Java](../tests/RelayChoiceTest.java) conduc apelurile GATT pentru variantele API 31 și 33, folosind protocolul releului din proiect. Gazda este simulată. Telefoanele și dispeceratul folosesc terminalele din proiect.

Primul releu acceptă toate scrierile, dar nu transmite la stație. La retransmiteri din 1,5 în 1,5 secunde, după 7,5 secunde apare și al doilea releu. La 9 secunde pe ceasul simulat, clientul inițial din `310ee3a` rămânea pe primul. Clientul cu selecție încearcă al doilea releu. Cele două cereri ajung la același dispecerat și ambele telefoane primesc confirmarea primirii. După retransmiteri operatorul preia doar A. A vede preluarea, B rămâne cu primirea, iar dispeceratul are două cazuri. [Proba comună](../tests/Central.test.cjs) verifică separat preluarea în pauza legăturii și revenirea pe ambele telefoane.

[Proba cu poziție după SOS](../chain/tests/central-resume/README.md#poziția-după-sos) simulează pierderea notificărilor după primire. Pe legătura participantului, preluarea cu punct s-a confirmat la 13,7 s de la SOS, la fel ca fără punct. Doar răspunsul autentificat pentru completare confirmă salvarea poziției. Rezultatul presupune că reabonarea repară returul.

### Când mai lipsește doar confirmarea poziției

După preluare, o stație mai veche poate continua să ignore punctul. Dacă telefonul repetă doar completarea, clientul ține minte până la opt relee încercate în sesiunea curentă. Poate încerca un releu nou. Când legătura se pierde sau reapare pachetul SOS, clientul permite din nou încercările pe traseele cunoscute.

În [proba cu două relee staționare](../chain/tests/central-resume/README.md#când-stația-răspunde-numai-la-sos), cu stația care ignoră poziția, clientul din `462cf1a` a schimbat releul de opt ori în 120 s. Cu `01bc4cb` a trecut o singură dată de la L la R, la 36,1 s. Punctul a rămas neconfirmat. Când stația a acceptat completarea prin R și am pierdut primul răspuns, dovada a ajuns la 37,7 s.

În [cele șase probe suplimentare](../tests/android-point-routes/routes.cjs), am pierdut din nou primul răspuns pentru punct. Confirmarea a sosit la 69,2 s printr-un releu nou, la 76,7 s prin L după dispariția lui R și la 87,2 s când a revenit R cu aceeași identitate. Am repetat fiecare probă cu A ales, apoi cu B. Celălalt telefon a primit doar confirmarea primirii. Toți timpii sunt simulați de la SOS. Numărul schimbărilor poate crește dacă apar sau dispar relee.

### Un refuz temporar și două alerte

[Proba GATT](../tests/ble-stability/Stability.java) injectează câte un 201 la abonare, înregistrare sau unul dintre cele opt fragmente ale celor două cadre. În `41aa2cd`, telefonul a închis legătura în **10 din 10** cazuri. În `a840f0d`, a închis-o în **0 din 10**. După corecție, fiecare probă a avut 11 apeluri, 10 scrieri acceptate, o singură scanare și 50 ms de pauză. Proba mai verifică refuzul persistent, excepțiile, o deconectare în pauză, un callback vechi, revenirea pe același releu sau pe altul și verdictul gazdei în timpul unei scrieri amânate. După trei refuzuri urmate de o scriere acceptată fără callback, clientul a abandonat legătura la 12 s de la primul apel.

[Proba A/B](../tests/ble-stability/route.cjs) pornește simultan două telefoane API 33 prin trei relee API 25 spre un Mac simulat. A și B au cazuri distincte. Fiecare scenariu rulează o dată cu preluarea lui A și o dată cu preluarea lui B. La `ready` și apoi la 1,5 s cât timp există legătură, gazda simulată cere cadrul următor de la terminal. Numai telefonul ales adaugă un punct fictiv după primire. Operatorul preia la 2 s după ambele primiri. Dacă lipsește orice răspuns pentru ales, folosește momentul primirii la stație.

Tabelul arată **secunde simulate de la SOS**, la pas de 50 ms, pentru telefonul ales. Săgeata indică schimbarea de la `41aa2cd` la `a840f0d`. O singură valoare înseamnă rezultat identic. Returul se măsoară de la acțiunea operatorului. Liniuța indică lipsa evenimentului până la 120 s. Rezultatele au fost aceleași la schimbarea telefonului ales.

| Probă | SOS la stație | Primire pe telefon | Operator | Preluare pe telefon | Retur | Punct la stație | Dovada punctului |
|---|---:|---:|---:|---:|---:|---:|---:|
| Fără întrerupere | 3,00 | 3,05 | 5,05 | 6,05 | 1,00 | 4,50 | 4,55 |
| 201 la înregistrare | 9,10 → 3,05 | 9,15 → 3,10 | 11,15 → 5,10 | 12,15 → 6,10 | 1,00 | 10,60 → 4,55 | 10,65 → 4,60 |
| 201 la al treilea fragment SOS | 9,10 → 3,05 | 9,15 → 3,10 | 11,15 → 5,10 | 12,15 → 6,05 | 1,00 → 0,95 | 10,60 → 4,50 | 10,65 → 4,55 |
| 201 la al treilea fragment de poziție | 3,00 | 3,05 | 5,05 | 7,30 → 6,05 | 2,25 → 1,00 | 8,75 → 4,55 | 8,80 → 4,60 |
| Alternare cu prima dovadă pierdută și 201 la retransmiterea punctului | 3,00 | 3,05 | 5,05 | 6,05 | 1,00 | 4,50 | 9,25 → 7,60 |
| Legătura cu primul releu întreruptă timp de 3 s după primire | 3,00 | 3,05 | 5,05 | 7,30 | 2,25 | 7,25 | 7,30 |
| Notificările revin la reabonare | 3,00 | 3,05 | 5,05 | 16,55 | 11,50 | 4,50 | 16,55 |
| Retur pierdut pe primul releu, ultimul devine accesibil direct | 3,00 | 3,05 | 5,05 | 18,10 | 13,05 | 4,50 | 18,10 |
| Stația tace după primire | 3,00 | 3,05 | 5,05 | – | – | 4,50 | – |
| Stația tace de la început | 3,00 | – | 5,00 | – | – | – | – |

În cele opt runde cu 201 au dispărut toate cele opt deconectări. În proba de alternare stația a primit exact SOS, poziție, SOS, poziție, în această ordine. La stație au rămas două cazuri. Când răspunsul a ajuns, numai telefonul ales a afișat preluarea. Celălalt a continuat să primească răspunsuri pentru propriul SOS. Fără răspuns, încercarea s-a oprit la 120 s.

### Repornire cu două telefoane

[Modelul de redescoperire](../tests/ble-stability/Discovery.java) folosește telefoane API 36 și relee API 33 simulate, fără poziție. După ambele primiri la 1,55 s oprește primul releu. Operatorul preia la 3,55 s și releul repornește la 4,55 s. Modelul presupune că descoperirile începute la mai puțin de 100 ms distanță pot întoarce după 5 s succes fără serviciul necesar. Aceste intervale sunt date sintetice ale probei. Am repetat scenariul cu același obiect Bluetooth și cu unul nou la repornire.

| Condiția simulată | Preluare în `41aa2cd` | Preluare în `a840f0d` |
|---|---:|---:|
| Serviciul apare la prima încercare | 8,05 s | 8,05 s |
| Lipsește o singură dată | 16,55 s | 16,55 s |
| Lipsește la suprapunere, același identificator | absentă la 120 s | numai A la 25,05 s sau numai B la 26,55 s |
| Lipsește la suprapunere, identificator schimbat | absentă la 120 s | numai A la 25,05 s sau numai B la 26,55 s |
| Lipsește permanent | absentă la 120 s | absentă la 120 s |

În modelul cu suprapunere, ambele telefoane au reluat descoperirea la 7,798 și 16,304 s. În versiunea inițială au rămas sincronizate la toate cele 14 încercări. Cu decalajul, a treia descoperire a început la 24,810 s pentru A și 26,310 s pentru B. În `f8b97f4`, condiția bazată pe ultimul obiect Bluetooth înregistrat rata schimbarea identificatorului. Proba cu două identificatoare noi verifică separat și respectarea intervalului dintre scanări.

**Limite.** Coordonatorul a raportat pe emulatoare, după repornire, expirări GATT la circa 5 s, erori de ordine a răspunsurilor și redescoperiri fără abonare. Într-o rundă cu `f8b97f4`, B a reluat scanarea după 1,5 s și ambele telefoane au revenit în aceeași secundă, la schimbarea identificatorului virtual. Acea revenire nu poate fi atribuită decalajului. Simularea verifică politica aplicației. Nu reproduce stiva ATT din emulator, nu stabilește cauza erorilor și nu măsoară efectul radio pe Motorola, Sunmi sau Mac.

Pentru comparație, comenzile următoare înlocuiesc doar sursa lui `Central` în directorul temporar de compilare. Din cele 30 de runde A/B, `41aa2cd` a trecut 18 și `a840f0d` a trecut 30. Cele 12 eșecuri inițiale provin din cele opt deconectări la refuz temporar și cele patru runde cu suprapunere. La versiunile care reproduc problema, comenzile se încheie cu erori de test.

```sh
BLE_CENTRAL_REF=41aa2cd node --test --test-name-pattern='ocupat o dată' tests/ble-stability/stability.test.cjs
BLE_CENTRAL_REF=41aa2cd bash tests/ble-stability/route.sh --test-skip-pattern=' · cold '
BLE_CENTRAL_REF=f8b97f4 bash tests/ble-stability/route.sh --test-name-pattern=rotated
```

### Două SOS-uri la prima conectare, cu poziții pregătite

[Proba JVM](../tests/ble-stability/ColdField.java) pornește un singur releu și dispeceratul Android, ambele API 33 simulate. Dispeceratul este deja înregistrat când A și B, API 36 simulate, trimit SOS la momentul zero. Telefoanele pornesc fără legătură anterioară. [Gazda simulată](../tests/ble-stability/route.cjs) pregătește puncte fictive distincte la 2,30 s pe A și 2,00 s pe B. Cere un cadru la înregistrare și apoi la fiecare 1,5 s. Punctul poate pleca numai după confirmarea primirii. Operatorul preia un singur caz la 2 s după ultima confirmare de primire. Repetăm fiecare probă cu cealaltă alegere.

**Ipoteza de concurență.** În [model](../tests/ble-stability/Discovery.java), două descoperiri începute la mai puțin de 500 ms distanță întorc după 5 s succes fără serviciul necesar. O descoperire izolată reușește după 500 ms. Variem ordinea de pornire și schimbăm, pentru unul sau ambele telefoane, obiectul Bluetooth prezentat la scanare. Serverul rămâne același. Intervalele sunt sintetice. Proba măsoară reacția clientului pe un singur ceas virtual. Nu stabilește cauza erorilor ATT și nu măsoară radioul, senzorii, dialogurile Android sau timpul real din WebView.

Din cele **10 runde cu suprapunere**, ambele SOS-uri și ambele puncte s-au confirmat în primele 30 s în **2 runde cu `9f93dc9`**, **10 cu `c87e328`** și **10 cu `73c179e`**. În cele opt eșecuri inițiale, dispeceratul nu avea niciun caz la 120 s. Dacă doar B primea un identificator nou, încercările se separau deja în versiunea inițială. În acel scenariu, primirea pe B a venit la 7,65 s, 10,65 s și respectiv 8,65 s. În fiecare rundă reușită au rămas exact două cazuri cu câte un punct. Numai telefonul ales a confirmat preluarea. Celălalt a mai primit un răspuns pentru propriul SOS.

Tabelul arată **secunde simulate de la SOS**, la pas de 50 ms, cu prima descoperire a lui B la 210 ms după A. Perechile sunt în ordinea A / B. La preluare și retur, valorile provin din cele două alegeri separate. Returul începe la acțiunea operatorului.

| Condiție | SOS la stație | Primire pe telefon | Punct la stație | Dovada punctului | Operator | Preluare pe telefon | Retur |
|---|---:|---:|---:|---:|---:|---:|---:|
| Fără erori, toate cele trei versiuni | 0,60 / 0,80 | 0,65 / 0,85 | 3,60 / 2,30 | 3,65 / 2,35 | 2,85 | 3,65 / 3,85 | 0,80 / 1,00 |
| Suprapunere, același identificator, `c87e328` | 9,60 / 12,80 | 9,65 / 12,85 | 11,10 / 14,30 | 11,15 / 14,35 | 14,85 | 15,65 / 15,85 | 0,80 / 1,00 |
| Suprapunere, același identificator, `73c179e` | 9,60 / 10,80 | 9,65 / 10,85 | 11,10 / 12,30 | 11,15 / 12,35 | 12,85 | 14,15 / 13,85 | 1,30 / 1,00 |
| Suprapunere, identificator nou la ambele, `73c179e` | 7,60 / 8,80 | 7,65 / 8,85 | 9,10 / 10,30 | 9,15 / 10,35 | 10,85 | 12,15 / 11,85 | 1,30 / 1,00 |
| Serviciul lipsește la încercările pornite în primele 30 s, `73c179e` | 35,10 / 36,30 | 35,15 / 36,35 | – | – | 38,35 | 39,65 / 39,35 | 1,30 / 1,00 |

Cu același identificator, descoperirile din `9f93dc9` au început la 6 / 216 ms, apoi la 9 006 / 9 216 ms. A doua pereche a început la 9 006 / 12 216 ms în `c87e328` și la 9 006 / 10 216 ms în `73c179e`. Dacă serviciul a lipsit 30 s, punctele au expirat și au ajuns numai SOS-urile. Dacă a lipsit permanent, la 120 s toate cele trei versiuni aveau zero cazuri și zero confirmări.

**B singur.** Am forțat separat zero, una sau trei descoperiri eșuate de câte 5 s, cu același releu. În `c87e328`, B a așteptat 3 s în plus pentru fiecare eșec. După trei eșecuri, pauzele suplimentare au costat 9 s și punctul a expirat înainte de primire. În `73c179e`, costul cumulat a fost **1 s**. Au rămas 0,85 s între dovada punctului și termenul de 30 s. Operatorul a preluat cazul la 29,65 s și B a aflat la 30,65 s. Returul a durat 1 s în toate cele trei versiuni. Valorile sunt în secunde simulate de la SOS.

| Eșecuri | Eveniment pe B | `9f93dc9` | `c87e328` | `73c179e` |
|---|---|---:|---:|---:|
| Zero | Primire / dovada punctului | 0,65 / 2,15 | 0,65 / 2,15 | 0,65 / 2,15 |
| Unul | Primire / dovada punctului | 9,65 / 11,15 | 12,65 / 14,15 | 10,65 / 12,15 |
| Trei | Primire / dovada punctului | 26,65 / 28,15 | 35,65 / expirat | 27,65 / 29,15 |
| Trei | Preluare pe telefon | 29,65 | 38,65 | 30,65 |

Cele 19 probe la rece includ și porniri simultane, B primul cu 210 ms, expirarea punctelor, lipsa permanentă a serviciului și B singur. Fiecare rundă rulează într-o JVM nouă. Pentru comparație, `BLE_MESH_REF` fixează în directorul temporar terminalele și termenul de 30 s din `9f93dc9`. Fără această opțiune, proba folosește terminalele curente. Obiectivul de 30 s rămâne fix chiar dacă telefonul permite trimiterea mai târziu. Proba cu indisponibilitate de 30 s verifică separat termenul comunicat de telefon după pregătirea punctului.

Prima comandă reproduce opt eșecuri. A doua reproduce pierderea punctului după trei eșecuri pe B singur. A treia trece toate cele 19 probe. [Probele GATT](../tests/ble-stability/Stability.java) verifică separat erori rapide, lipsa callbackului, prioritatea alternativei, limitele de scanare și închiderea în pauză.

```sh
BLE_MESH_REF=9f93dc9 BLE_CENTRAL_REF=9f93dc9 bash tests/ble-stability/route.sh --test-name-pattern=' · cold '
BLE_MESH_REF=9f93dc9 BLE_CENTRAL_REF=c87e328 bash tests/ble-stability/route.sh --test-name-pattern=' · cold '
BLE_MESH_REF=9f93dc9 BLE_CENTRAL_REF=73c179e bash tests/ble-stability/route.sh --test-name-pattern=' · cold '
node --test --test-name-pattern='pornire la rece' tests/ble-stability/stability.test.cjs
```

**De verificat fizic după integrarea gazdei.** Cu Bluetooth activ și locația oprită, porniți un releu fără legătură cu stația. Trimiteți alertele fictive de pe A și B. După conectarea ambelor telefoane, porniți al doilea releu cu legătură la stație. Verificați primirea pe ambele telefoane, apoi opriți releele și preluați numai A. Reporniți releul cu legătură în timpul încercării. Verificați separat A, B și numărul de cazuri. Repetați cu preluarea lui B. Încercați ambele variante pe API 31–32 și 33+. Simularea nu măsoară latența, distanța sau fiabilitatea radio.

## Surse și contribuții

OpenAI Codex a scris clientul inițial în acest proiect pe baza contractului, a claselor `Frame` și `Radio.Events` și a terminalelor locale din `6038f73`. Pentru selecția releului, OpenAI Codex a modificat clientul din `310ee3a` și a scris aici politica de selecție, simularea Android, probele și actualizarea documentului. Probele folosesc `BleRelayProtocol`, `CentralChannel` și `web/mesh.js` din același proiect. Datele sunt fictive. Nu s-au adăugat biblioteci sau date externe.

Interfețele Android au fost verificate în `android.jar` din Android SDK Platform 33 revizia 3 (Android SDK License). Instrumentele locale folosite sunt OpenJDK Temurin 17.0.21+9 cu `--release 8` (GPLv2 cu Classpath Exception), Android Build Tools 34.0.0 cu D8 8.2.2-dev pentru DEX la API minim 23 (Android SDK License) și Node.js 26.14.0 (MIT și licențele componentelor incluse).

Pentru stabilitatea participantului, OpenAI Codex (GPT-6.3 Astra) a modificat aici clientul din `41aa2cd` și a scris [probele](../tests/ble-stability/) și documentația. Valoarea 201 a fost verificată cu `javap -constants` în SDK 33 de mai sus. Constanta locală permite și compilarea cu dublurile Android care expun doar o parte dintre coduri. Simularea folosește codul local din [central-resume](../chain/tests/central-resume/), [recovery](../chain/tests/recovery/), [topology](../chain/tests/topology/), [ChainService](../chain/src/ChainService.java), [DeskWire.h](../network/mac/radio/DeskWire.h) prin JNI și [mesh.js](../web/mesh.js). Gazda, Android, CoreBluetooth, ceasul, erorile și datele de poziție sunt simulate. Nu s-au adăugat dependențe în aplicație. Instrumentele suplimentare de test au fost GNU Bash 5.2.21 și GNU sed 4.9 (GPLv3+), GCC 13.3.0 (GPLv3+ cu GCC Runtime Library Exception unde se aplică) și OpenSSL 3.5.9 inclus în Node.js (Apache-2.0).

Pentru pornirea la rece, OpenAI Codex (GPT-6.3 Astra) a modificat clientul din `9f93dc9`, a scris simularea cu dispecerat Android, a extins probele GATT și a documentat comparația. [Scriptul local](../tests/ble-stability/route.sh) adaptează în directorul temporar gazda [Unit](../chain/tests/recovery/Unit.java) și dublura [BluetoothDevice](../chain/tests/topology/radio/BluetoothDevice.java). Pe acest traseu rulează `Central` și la dispecerat. Pozițiile și erorile sunt fictive. Am folosit aceleași instrumente locale de compilare și testare, fără date sau biblioteci externe noi.
