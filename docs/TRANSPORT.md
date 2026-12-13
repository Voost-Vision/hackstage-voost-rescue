# Cum circulă o alertă și ce confirmă răspunsul

În [Mesh](../web/mesh.js), `Phone` creează alerta, `Desk` o înregistrează, iar `Desk.take(id, slot)` consemnează [acțiunea operatorului](adr/0001-primire-si-preluare.md). Participantul și stația împart codul de exercițiu. Releul vede ruta și pachetul criptat. Pe Bluetooth Low Energy (BLE) și pe IP, telefonul afișează numai starea pe care o poate verifica în răspunsul stației.

## De la trimitere la preluare

1. Telefonul salvează o alertă cu un identificator aleator de 16 octeți. [Pagina](../web/app.js) încearcă imediat, apoi la intervale de 1,5 s și la refacerea legăturii, în limita a 120 s. Refolosește același pachet pe căile permise pentru acel tip de alertă.
2. `Desk.receive(slot, packet)` autentifică și validează cererea. Cheia unui caz este perechea **(slot, identificator)**. Două persoane la același reper au cazuri diferite. O copie găsește cazul existent. Stația salvează un caz nou înainte de a răspunde. Dacă salvarea eșuează, nu emite confirmarea.
3. La fiecare apel valid, `Desk.receive` generează un răspuns autentificat cu starea curentă. După primire, telefonul repetă cererea pentru a afla dacă operatorul a preluat cazul. În pauza legăturii, pe telefon rămâne ultima stare confirmată.
4. `Phone.confirm(packet, authenticated)` verifică autenticitatea, sensul, slotul, identificatorul curent și indicatorii de stare. Păstrează prima oră locală a fiecărei confirmări. Dacă primul răspuns indică deja preluarea, înregistrează ambele la aceeași oră. O primire întârziată nu anulează preluarea.
5. Preluarea confirmată, oprirea manuală sau expirarea opresc repetarea SOS-ului inițial. După preluare mai poate fi în curs [o singură completare cu poziția](#un-punct-după-sos). Oprirea nu retrage cazul. Un răspuns valid ajuns totuși la `Phone.confirm` poate completa starea și după oprire. Reluarea deschide alte 120 s cu pachetul și ora inițială păstrate.

## Formatul comun pentru BLE și IP

Stația generează câte un cod de 16 cifre. Prima cifră este 1 pentru A sau 2 pentru B, ultima este de control. Codul rămâne la terminale. Din el se derivă cheia AES-GCM de 256 de biți prin PBKDF2 cu SHA-256, 210.000 de iterații și saltul UTF-8 `voost/exercitiu/1`.

Un pachet are 64 de caractere ASCII Base64, `^[A-Za-z0-9+/]{62}==$`. Cei 46 de octeți decodați conțin IV aleator de 12 octeți, 18 octeți cifrați și eticheta de autentificare de 16 octeți. Pentru reperele simulate, datele suplimentare autentificate sunt `v1/alert/{slot}` la dus și `v1/reply/{slot}` la întors, în UTF-8. Slotul este 0 sau 1.

| Conținut după decriptare | Octeții 0–15 | Octetul 16 | Octetul 17 |
| --- | --- | --- | --- |
| Cerere | Identificator | Reper, profil și partea inferioară a lui X | Motiv, restul lui X și Y |
| Răspuns | Același identificator | 1 pentru primire | 0 până la preluare, apoi 1 |

În cerere, biții 0–1 ai fiecărui octet final indică reperul, respectiv motivul. În octetul 16, biții 2–3 aleg profilul și 4–7 conțin cei patru biți inferiori ai lui X. În octetul 17, bitul 2 completează X și biții 3–7 conțin Y. Profilul 0 cere X și Y zero, doar reperul. Celelalte trei profiluri fixează precizia și vechimea la trimitere. Grila fictivă are 32 × 32 de celule, pas de 2 m și reperul la (16, 16). Nu se citește GPS.

### Cerere cu poziție opțională pe Bluetooth

Participantul individual Android folosește [`sendGeo`](../tests/geo-packet/README.md) când ruta IP este oprită. Cu permisiunea Android deja acordată, telefonul încearcă să obțină un punct în timpul apăsării pe [**SOS**](adr/0005-un-singur-sos.md). Dacă permisiunea lipsește, telefonul o cere după trimitere. Un punct WGS84 are precizia estimată în metri și vechimea în milisecunde, de cel mult 30 s la citire. Mesajul pleacă la încheierea gestului chiar dacă poziția sau permisiunea întârzie. Reluarea, inclusiv după redeschidere, păstrează pachetul inițial și traseul exclusiv BLE.

Această variantă folosește `v1/geo/{slot}` la dus, același răspuns `v1/reply/{slot}` la întors și tot 64 de caractere pe sens. Identificatorul de 16 octeți se derivă din materialul aleator al cererii. Actualizează stația înaintea telefonului. O stație care recunoaște doar reperele ignoră [cererea geografică](../tests/geo-packet/README.md) chiar când lipsește punctul. O stație care acceptă deja cererea geografică, dar nu cunoaște completarea, primește SOS-ul și poate confirma preluarea. Releele transportă aceleași fragmente cifrate.

Starea salvată pe telefon păstrează pachetul cifrat și faptul că exista o poziție. [Jurnalul](../tests/trial-log/README.md) nu include poziția. În dispecerat poziția primită rămâne lizibilă în cazul local până la resetare. [Harta offline](../network/mac/README.md) nu face interogări geografice externe.

### Un punct după SOS

Doar un SOS nou, trimis de participant fără punct, permite [căutarea unui singur punct](adr/0004-sos-cu-locatie.md). Telefonul are 30 s de la SOS pentru a obține permisiunea Android, a citi poziția și a o cripta. Dacă a pregătit pachetul la timp, îl poate expedia până la [120 s de la același SOS](adr/0006-punctul-la-reconectare.md). La oprirea căutării sau a trimiterii punctului, la retragerea permisiunii, oprirea localizării, ieșirea din prim-plan ori reluarea alertei, telefonul renunță definitiv la completare. Un mesaj deja predat radioului poate fi în tranzit.

1. Telefonul pregătește [un singur pachet suplimentar](../tests/late-fix/README.md), cu o cheie separată și identificatorul cazului inclus în datele autentificate. Așteaptă confirmarea primirii SOS-ului înainte să trimită acest pachet.
2. Până la preluare, încercările alternează cu SOS-ul inițial. După preluare se mai poate trimite doar completarea. Telefonul are cel mult 30 de încercări disponibile simultan și poate recupera câte una la fiecare 1,5 s de la SOS, până la cel mult 109 expedieri în total. Păstrează pachetul suplimentar criptat doar în memorie și îl șterge și la confirmarea punctului.
3. Stația acceptă un punct doar pe cazul primit din acel slot, dacă lipsește poziția și au trecut mai puțin de 120 s de la primirea locală. Întârzierea la obținerea punctului, declarată de telefon, trebuie să fie sub 30 s. Păstrează numărul, momentul primirii și preluarea. O copie identică poate primi din nou răspunsul. Ceasurile celor două aparate pot diferi.
4. Răspunsul de tip 2 conține amprenta de 16 octeți a pachetului suplimentar și starea preluării. Numai acest răspuns poate confirma poziția ulterioară pe telefon. Amprenta și orele permit verificarea unui răspuns întârziat și după redeschidere. Operatorul vede **Poziție după SOS** și întârzierea la obținerea punctului pe telefon, separat de vechimea estimării.

O stație din versiunea anterioară poate refuza prima completare după 30 s de la **primirea locală** a SOS-ului. Actualizează și stația pentru a acoperi cazul în care SOS-ul a ajuns imediat, apoi legătura a lipsit mai mult de 30 s. [Probele de compatibilitate](../tests/late-fix/README.md) verifică separat stațiile care ignoră completările.

## Roluri și legătura cu aplicația

[Pagina locală](../web/index.html) folosește Web Crypto și stocare locală. [Android](../android/src/MainActivity.java) și [iOS](../ios/Voost/VoostApp.swift) expun `window.Voost` înainte de încărcare. Răspunsurile radio sosesc asincron. Pentru [localizare pe Android](../tests/phone-fix/README.md#contract-pentru-pagina-ambalată), pagina citește sincron numai punctul deja disponibil. În browser, fără această interfață, pagina pornește simularea cu pachete în memorie.

| `configure(role)` | Rol și efect |
| --- | --- |
| `-1` | Oprește clientul terminalului. Pagina îl folosește și la alegerea rolului sau în simulare. Retransmiterea se controlează separat. |
| `0`, `1` | Participant A, respectiv B. Portul propriu coincide cu slotul. Configurarea singură nu pornește căutarea. |
| `2` | Dispecerat BLE. Primește cereri de pe ambele sloturi și răspunde pe slotul primit. |
| `3` | Ecranul de releu. Pornirea cere acord. Nu se înregistrează un port 3 pe radio. |
| `4` | Android grupează porturile 0, 1 și 2 pe o legătură pentru proba cu două dispozitive sau măsurare. Fără IP direct. `Voost.ios = true` ascunde ambele opțiuni. |

- `setActive(slot, enabled, until)` controlează numai participantul separat, după `configure`. La trimitere, reluare sau restaurarea unei încercări active, pagina transmite `true` și termenul absolut în milisecunde de la epoca Unix. După preluare rămâne activă numai fereastra unei eventuale completări pe BLE. Când nu mai are nimic de trimis sau de așteptat, pagina transmite `false, 0`. Clientul BLE și ruta IP directă se închid în fundal. La revenire se pot redeschide pentru mesajul inițial dacă termenul acestuia nu a trecut.
- În Android, pentru proba de distanță, `configureProbe(enabled, stamp)` cere rolul 4 sau închiderea lui. `stamp` este un întreg pozitiv nou la fiecare configurare. Aplicația adaugă aceeași valoare ca ultim argument la `meshFrame`, `meshLink` și `meshSignal`. În acest mod pagina acceptă doar evenimentele sesiunii curente cu radioul activ. Astfel, o legătură veche nu poate valida pornirea unei noi căutări. Alte moduri și implementările anterioare pot omite acest argument.
- `sendLateFix(slot, token, packet)` este apelul Android pentru punctul ulterior. Pagina verifică acordul cu `isSosFixActive`. Android verifică sesiunea, permisiunea, localizarea și termenul atât la primirea apelului, cât și înainte să predea pachetul clientului BLE. Pe o punte anterioară pagina poate folosi `send` după verificarea acordului.
- `send(port, slot, packet)` pleacă de la portul participantului ori de la 2. Gazda livrează un pachet complet prin `window.meshFrame(port, slot, packet, via)`, cu portul destinației și `via` egal cu `ble` sau `ip`. Simularea locală omite sursa.
- `setRelay(boolean)` permite sau oprește retransmiterea, inclusiv pe un participant voluntar. `setRoute(endpoint)` configurează adresa de bază pentru participant și releu. Șirul gol dezactivează IP. Resetarea oprește retransmiterea și șterge adresa și runda locală. Istoricul măsurătorilor se șterge separat.
- `window.meshLink(mask, count, status)` descrie clientul, iar `window.meshRelay(enabled, mask, count, state)` descrie releul. Masca folosește câte un bit pentru porturile 0–2. Contorul este local. Stările BLE sunt `dial`, `listen`, `ready`, `retry`, `disabled`, `permission` și `unsupported`. `window.meshNetwork(state)` raportează separat `off`, `configured`, `invalid`, `ready` sau `retry`. `window.meshSignal(dbm)` oferă o citire RSSI opțională pentru măsurarea Android.

### Cum află clientul BLE că traseul a răspuns

Rezultatul boolean din `Phone.confirm` indică o schimbare de stare. Separat, în fereastra activă, funcția apelează `authenticated` și pentru o primire validă repetată. Numai pentru un răspuns BLE al participantului separat, pe aceeași sesiune și legătură, pagina apelează `Voost.confirmed(slot, packet)` cu pachetul exact. Un răspuns IP poate actualiza ecranul fără a valida legătura BLE.

Clientul compară pachetul cu răspunsurile recente ale legăturii curente. Schimbarea releului se face între pachete, la repetarea unei cereri. [Android](../android/CENTRAL.md) reține până la opt răspunsuri și poate căuta o alternativă după 7 s fără confirmare. În modul automat al participantului exclusiv BLE din 0.6, fiecare răspuns autentic oprește căutarea și amână o nouă căutare cu 12 s. Dacă răspunsurile dispar dar legătura rămâne deschisă, clientul poate încerca o altă ramură în timpul retransmiterilor. Pentru un participant cu adresă IP sau cu lungimea impusă se păstrează ruta confirmată până la deconectare. [iOS](../ios/Tests/RELEE.md) reține până la trei răspunsuri, poate căuta după 6 s de trimiteri repetate și amână căutarea cu 12 s la validare. Această selecție nu se aplică stației sau rolului grupat.

În modul automat, pe participantul Android, alternarea SOS-ului cu poziția nu repornește măsurarea duratei fără răspuns. Un intermediar nu poate citi conținutul. El urmărește separat două serii de retransmiteri pe fiecare canal. Vezi [probele de recuperare la pierderea notificărilor](../chain/tests/central-resume/README.md).

## Cadre BLE

| GATT | UUID |
| --- | --- |
| Serviciu anunțat | `63c31e00-0b15-4f20-99e9-2b473c4e6300` |
| Scriere cu răspuns | `63c31e01-0b15-4f20-99e9-2b473c4e6300` |
| Notificări cu CCCD standard | `63c31e02-0b15-4f20-99e9-2b473c4e6300` |

Clientul se abonează, apoi scrie `[0xF0, port]`. Un singur client ocupă un port. UUID-ul identifică serviciul, fără a autentifica aparatul. La reconectare se reiau abonarea și înregistrarea. O scriere GATT reușită confirmă numai schimbul cu releul.

Un pachet trece în patru fragmente consecutive de câte 18 octeți. Fiecare conține `[antet, index]` și următoarele 16 caractere ASCII. Indicii sunt 0, 1, 2, 3. Indexul 0 reîncepe asamblarea. O discontinuitate sau deconectarea anulează mesajul incomplet. Clientul scrie pe rând cu răspuns, iar releul trimite notificări la destinație. Cozile sunt limitate și mesajele se pot pierde.

- **Porturi separate** · Antetul este slotul. Cererea circulă de la slot la 2, răspunsul de la 2 la slot. [Releul iOS](../ios/Relay/RelayRouter.swift) acceptă numai înregistrările 0–2.
- **Porturi grupate** · [Releul Android](../android/src/BleRelayProtocol.java) acceptă `[0xF0, 4]` când toate trei sunt libere. Bitul 0 păstrează slotul. Bitul 1 este 0 spre stație și 1 spre participant. [Clientul grupat](../android/src/CentralChannel.java) primește prin notificări și cererea, și răspunsul. Nu face livrare directă între rolurile de pe același aparat.

## Lanțul fix de tablete Android

[Voost · Lanț](../chain/README.md) folosește una până la trei tablete, câte una pe nivel. Primul serviciu este cel obișnuit. La nivelurile 2 și 3 se schimbă primul grup al UUID-ului în `63c31e12`, respectiv `63c31e13`. Fiecare [tabletă intermediară](../chain/src/ChainService.java) se înregistrează cu 4 la următoarea, păstrează portul sursă și deschide intrarea locală după `ready`. La pierderea ieșirii BLE retrage intrarea. La revenire o recreează și ignoră evenimentele vechi. Ordinea este configurată manual.

- **Măsoară** · Ultima tabletă întoarce cadrul către portul destinației. În proba grupată stația de pe telefon generează confirmarea, care parcurge la rândul ei întregul lanț. Cu trei tablete sunt [12 traversări BLE](../chain/tests/protocol/README.md) pentru cerere și răspuns împreună. [Măsurarea automată](../web/range.js) trimite cel mult o dată pe probă, cu termen de 10 s inclusiv așteptarea legăturii. Verifică doar primirea, fără operator.
- **USB sau Rețea** · Ultima tabletă trimite doar cererile prin IP la o stație separată. Răspunsul stației revine pe lanț la slotul de origine.

## Traseu automat până la Mac

În modul **Automat** fiecare tabletă poate fi capătul, indiferent de eticheta T1–T3. Un singur capăt oferă ieșirea către operator prin **Mac BLE**. Celelalte două caută **Dispecerat**. Un intermediar publică o cale după acceptarea de către vecin și o retrage la pierderea ieșirii. [Alegerea vecinului](../chain/tests/auto-central/README.md) exclude buclele detectabile și limitează traseul la trei tablete. [Returul](../chain/tests/auto-server/README.md) folosește ramura pe care a venit cererea completă a slotului. La mutarea participantului, eliberarea întârziată a ramurii vechi poate întârzia răspunsul.

Numai pentru o probă dirijată, `setTrialDepth(3)` pe Android filtrează intrările anunțate la trei POS-uri. `setTrialDepth(0)` restabilește selecția automată. Aceste valori nu schimbă mesajul participantului și nu certifică traseul parcurs de un anumit mesaj.

[Operatorul pe Mac](../network/mac/README.md) folosește CoreBluetooth pentru alertele de exercițiu. Portul 8788 pe adresa locală servește ferestrele de pe același calculator. În modul `--bluetooth --mentor`, Chrome arată harta sau lista, iar WebKit păstrează singura stație. La preluare, [FastBLE](../network/fast/README.md) încearcă un răspuns imediat pe conexiunea curentă. Retransmiterea telefonului poate recupera un răspuns pierdut. Fără o nouă legătură și o încercare activă, confirmarea se poate opri la stație.

## Stația pe calculator

[Consola comună](../network/README.md) are un singur `Desk` pentru BLE și IP. Portul local 8788 servește interfața. Portul 8787 pentru clienți ascultă implicit pe `127.0.0.1`, cu opțiune pentru o rețea privată. Pe [Android](../android/NETWORK.md) și [iOS](../ios/Network/README.md), participantul poate încerca IP în paralel cu BLE. Dacă releul are o adresă configurată, trimite și el cererea prin IP și întoarce răspunsul prin BLE pe slotul solicitantului.

- `POST /v1/alert/0` sau `POST /v1/alert/1` primește `Content-Type: text/plain`, `Content-Length: 64` și exact pachetul, fără linie nouă. `202` cu corp gol cere o nouă încercare. La `200`, telefonul verifică pachetul de răspuns cu `Phone.confirm`.
- [Serviciul HTTP](../network/server.py) păstrează în memorie până la 32 de pachete distincte pe slot. După 150 s de inactivitate intrarea expiră la următorul acces. [Fila operatorului](../network/desk.js) preia cererile prin `POST /v1/desk` și actualizează răspunsurile la preluare. Un răspuns pregătit poate circula și cu fila închisă. Cazurile noi cer fila activă.
- [Consola exclusiv BLE](../desktop/README.md) servește local fișierele pe 8765. Alertele trec prin Web Bluetooth. Fiecare consolă are propriile coduri și cazuri, lizibile în stocarea locală. Folosește o singură consolă și doar date fictive.

[Proba comună A/B](../tests/OFFLINE.md) · [Rezultate pe aparate](PROBE.md) · [Ce rămâne simulat](ROADMAP.md)
