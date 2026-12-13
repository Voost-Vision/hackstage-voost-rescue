# Exercițiu BLE cu Mac și Motorola

Mac-ul joacă A, B și dispeceratul. Motorola trebuie să întoarcă fiecare dintre cele cinci cadre. Ține deschis pe Motorola numai releul de laborator [ro.voost.blehop](../ble-hop/README.md) din `d0f6aeb`, în prim-plan, cu „releu activ”. Lasă un singur releu de laborator în apropiere. Cablul USB poate rămâne pe Motorola. Cadrele circulă exclusiv prin BLE.

Pe Mac, din acest director, în sesiunea grafică a utilizatorului, cu Bluetooth pornit, rulează

```bash
./build.sh
node run.mjs 20000 A B
```

Permite Bluetooth în dialogul macOS pentru **Voost Hop Lab**. Prima măsurare include așteptarea acordului. Repetă comanda după ce ai acordat accesul. Aplicația separată are semnătură locală ad hoc, fără identitate de dezvoltator. Nu modifică stația activă sau permisiunile sistemului.

- Prima alegere pornește la rece prin scanare și înregistrare. Următoarele folosesc aceeași legătură, cu alte chei și alte cazuri. Poți da 1–8 alegeri, de exemplu `node run.mjs 20000 B A` sau `node run.mjs 20000 A`. Operatorul automat așteaptă minimum 300 ms după ambele primiri și preia cazul ales.
- Cu A așteaptă **2 cazuri, 2 primiri, 1 preluare**. A vede „Alertă preluată”, B vede „Alertă primită”. Cu B verifică invers. Pe Motorola verifică **+5 intrări și +5 retururi** pe rundă fără pierderi. UUID-ul identifică serviciul, fără să autentifice fizic Motorola.
- Pentru control, oprește releul și rulează `node run.mjs 5000 A` cu permisiunea deja acordată. La expirarea scanării așteaptă „releu neobservat”, 0 cazuri și ambele terminale fără confirmare. O permisiune refuzată apare separat.
- Primul argument limitează fiecare rundă la 1000–120000 ms, inclusiv conectarea la rece. Prima eroare oprește seria. Aplicația rezervă până la 400 ms suplimentare pentru RSSI după o rundă completă. Lansatorul limitează așteptarea totală la suma acestor intervale plus 10 s. Codul de ieșire este 0 la succes, 1 la probă incompletă, 2 pentru argumente, lansare sau observație lipsă. Aplicația închide legătura la final.

## Citirea jurnalului

Pe stdout și în `build/run-…/result.jsonl` (director privat, fișier 0600) apare câte un obiect numeric pentru fiecare rundă începută și încheiată. Explicațiile merg pe stderr. Nu înregistrăm nume, adrese radio, identificatori de caz, chei, conținut sau ore calendaristice.

- `warm` este 0 la rece și 1 la cald. `pick` este 0 pentru A și 1 pentru B. `result` și `phase` pornesc de la 0, în ordinea din [cititorul jurnalului](report.mjs). `result=1` cu `phase=1` înseamnă expirare în scanare.
- Momentele în ms vin de pe același ceas monoton, de la începutul rundei. −1 înseamnă eveniment neobservat. `link_ms` marchează înregistrarea (0 la cald), `sentA_ms` și `sentB_ms` prima scriere a fiecărui SOS, `deskA_ms` și `deskB_ms` sosirile la stație. Scade `sentA_ms` din `receiptA_ms` pentru durata până la confirmarea primirii A. La fel pentru B.
- `action_ms` marchează preluarea la stație, `reaction_ms` pauza de la ultima primire confirmată. Numai unul dintre `takenA_ms`, `takenB_ms` poate confirma preluarea. `return_ms` măsoară timpul de la acțiune până la acea confirmare. `observed_ms` include și observațiile incomplete.
- `writes` numără răspunsurile GATT la fragmente, `returns` cadrele distincte primite integral. `rejected` numără erori de asamblare și cadre respinse, `duplicates` copii valide. `rssi_scan` și `rssi_link` sunt eșantioane în dBm, 127 dacă lipsesc. `mask` este masca de capabilități declarată de releu. Nu măsurăm PHY negociat sau distanță.

## Proveniență și probe

Cerințe de la Radu. OpenAI Codex (GPT-6.3 Astra) a scris aici terminalul, scenariile fictive, testele și ghidul. Contractul provine din [laboratorul Android](../ble-hop/PROBE.md) la `d0f6aeb` și [transportul proiectului](../../docs/TRANSPORT.md). Folosim numai UUID-urile laboratorului, rolul grupat și AES-256-GCM cu material aleator în memorie per participant și rundă, reper 1, motiv 2. Acceptăm doar returul identic al întregului pachet emis, inclusiv ruta, nonce-ul și eticheta. Fără coduri de stație, localizare sau date reale.

Pe Linux, din copia completă a proiectului, `./test.sh` verifică sintaxa scripturilor, [jurnalul numeric](tests/report.mjs) și [logica C](tests/check.c), inclusiv returul din altă rundă, fragmentele alterate și notificarea înaintea răspunsului la scriere. [Proba JVM](tests/RelayProbe.java) conectează același nucleu C la [Relay](../ble-hop/src/Relay.java) prin [dublurile GATT](../ble-hop/tests/doubles.cjs) ale proiectului, API 37 simulat. Au trecut patru runde complete și 40 cu pierderi (A și B, câte 0–19 fragmente livrate din 20). Testele folosesc pachete fictive fixe.

Pe [Mac și Motorola](../../docs/PROBA-RELEE-BLE.md#ce-am-măsurat-pe-masă) am verificat compilarea, acordul Bluetooth, schimbul prin radio și preluarea selectivă în 18 runde. Cu releul oprit au expirat ambele încercări, fără cazuri. Cele două încercări cu același Mac simultan la ambele capete ale traseului au expirat la conectare. Participanții sunt roluri logice pe Mac. Acoperirea într-o mulțime rămâne de măsurat.

Țintă macOS 12+, Apple Swift 6.0.3 în modul Swift 5 și Apple Clang 16, AppKit, Foundation, CoreBluetooth și CryptoKit din SDK-ul Apple (licența Apple), Node.js 24 (MIT și licențele componentelor incluse). Fără pachete externe. Instrumente Linux folosite local — GCC 13.3.0 (GPLv3+ și excepția GCC Runtime Library), Bash 5.2.21, GNU sed 4.9 și coreutils 9.4 (GPLv3+), Node.js 26.14.0, Eclipse Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception).
