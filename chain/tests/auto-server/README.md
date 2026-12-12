# Intrare BLE automată cu mai multe ramuri

**Simulare locală pentru Android 7.1.1, API 25.** Un telefon cu rol grupat și un releu se pot conecta la aceeași intrare. După reconectare, A și B schimbă ramurile. În ambele runde simulate rămân două cazuri, iar preluarea ajunge numai la telefonul ales.

## Reproducere

Din rădăcina proiectului, cu Node.js cu Web Crypto și JDK 17, rulează prima comandă. A doua cere și Android SDK 33 cu Build Tools 34.0.0. A treia repetă probele existente din proiect.

```sh
node --test chain/tests/auto-server/server.test.cjs
chain/tests/auto-server/compile.sh
node --test tests/{mesh,BleRelay,Central,RelayChoice}.test.cjs chain/tests/protocol/chain.test.cjs chain/tests/service/service.test.cjs
```

[Compilarea](compile.sh) caută JDK în `JAVA_HOME` și SDK în `ANDROID_HOME` sau `ANDROID_SDK_ROOT`, cu aceleași valori implicite ca [aplicația de lanț](../../build.sh). Compilează sursele celor două aplicații pentru Java 8 și DEX, cu API minim 24 la lanț și 23 la aplicația de exercițiu. Rulează și probele Java `Frames`, `Combined` și `BleRelayTest`. Clasele temporare și fișierele DEX se șterg la ieșire. Pentru o rundă nouă repetă comenzile. Nu se semnează, instalează sau publică aplicații.

Pe codul de produs din `b092f6d` au trecut 7 probe noi, ambele compilări Java și DEX, cele 3 probe Java și 49 de teste existente. [Probele noi](server.test.cjs) verifică pachetele de anunț, înregistrarea, fragmentele intercalate, coliziunile pe un slot, cozile pline, o scriere fără răspuns GATT livrat, expirarea unei notificări și reconectările. În rundele A/B, dispeceratul preia doar A, apoi doar B, cât timp ambele legături sunt întrerupte. Ambele telefoane păstrează primirea în pauză. La revenire repetă aceleași cereri în ordine inversă, iar proba verifică destinația fiecărui fragment și starea fiecărui telefon.

## Contract pentru gazdă și clientul central

- În `ro.voost.mesh`, gazda creează `new BleRelay(context, events, serviceId, path)` pentru o ramură gata. [BleRelay](../../../android/src/BleRelay.java) copiază calea opacă și verifică lungimea de 5, 9 sau 13 octeți. Gazda validează conținutul, inclusiv numerele nenule consecutive, fără goluri. La pierderea rutei închide intrarea. Pentru o cale nouă creează o instanță nouă. Constructorii existenți și `path == null` păstrează anunțul simplu și rolurile exclusive.
- Pachetul principal conține UUID-ul serviciului GATT primit în `serviceId`. Răspunsul de scanare conține un singur UUID de 128 biți, construit cu `addServiceUuid`. În ordinea big-endian a celor două cuvinte din `java.util.UUID`, întâi cel mai semnificativ, octeții sunt `56 52 4d` (VRM), calea neschimbată, apoi zerouri până la 16 octeți. Ambele pachete omit numele. UUID-ul de rută nu adaugă un al doilea serviciu GATT.
- După abonarea la notificări, clientul obișnuit scrie cu răspuns `[0xf0, port]`, cu portul 0, 1, 2 sau 4. Releul scrie `[0xf0, 4] + path`, cu exact calea părintelui, fără prefixul VRM sau completarea UUID-ului. De exemplu, calea `01 80 00 00 02` dă UUID-ul `56524d01-8000-0002-0000-000000000000` și înregistrarea `f0 04 01 80 00 00 02`.
- Serverul automat refuză scrierile înainte de pornirea anunțului. Înregistrarea extinsă cere o cale identică de 5 sau 9 octeți. La 13 octeți rămân disponibile terminalele obișnuite. După o încercare cu altă cale, clientul nou poate prezenta calea corectă. Trecerea la formatul scurt necesită dezabonare și reabonare. O înregistrare validă se poate repeta. Masca 7 indică inclusiv o legătură grupată fără trafic.
- În [protocol](../../../android/src/BleRelayProtocol.java), prima cerere completă care trece verificarea `Frame.data` fixează ramura slotului A sau B. Înregistrarea grupată, fragmentele incomplete, un format invalid și răspunsurile de la dispecerat nu ocupă sloturi. O ramură poate avea ambele sloturi. O a doua ramură poate primi un slot numai după ce devine liber. Porturile individuale rămân unice.
- `incoming(fromPort, frame)` păstrează direcția. Pentru un răspuns al stației, gazda apelează `send(frame.slot, frame)`. Pentru ecou apelează `send(frame.destination(fromPort), frame)`. Către `DESK`, o cerere grupată se întoarce la legătura grupată de origine, iar o cerere individuală merge la dispeceratul individual. Un răspuns BLE este acceptat doar de pe legătura corespunzătoare acelui dispecerat. Fără o rută cunoscută, `send` întoarce `false`.
- Există cel mult opt cadre în coadă pe dispozitiv, inclusiv cel în curs. Notificările se trimit pe rând. Dezabonarea sau deconectarea eliberează sloturile deținute și elimină cadrele lor din coadă. La reconectare e nevoie de o nouă cerere. O finalizare întârziată a notificării vechi nu avansează cadrul nou. Dacă lipsește complet finalizarea timp de 5 s, serverul repornește și toate legăturile se refac.

## Plecarea unui participant

În versiunea de laborator 0.5 un telefon își poate schimba releul cât timp ambele ramuri rămân conectate la capăt. Când vechiul releu observă plecarea telefonului, trimite către părintele său un singur mesaj `[0xf1, slot]` cu răspuns GATT. Acest mesaj este permis între relee cu înregistrare extinsă. Un părinte eliberează doar un slot deținut de acea ramură, curăță coada locală de retur pentru el și transmite mai departe aceeași eliberare. Repetarea nu are efect asupra noii ramuri. Un telefon obișnuit rămâne compatibil cu înregistrarea scurtă.

Clientul termină cadrul în curs, scoate cererile încă nepornite pentru telefonul plecat și păstrează ordinea celorlalte. Sunt rezervate cel mult două locuri de control, independente de cele opt cadre. Un control refuzat la scriere închide legătura. Releul caută apoi o cale disponibilă. Până la observarea plecării și sosirea mesajului, o cerere pe altă ramură poate fi refuzată. Terminalul unei alerte active reîncearcă, iar măsurarea unei singure probe poate expira. Nu promitem mutare fără întrerupere.

Probele de serviciu, client și server verifică o coadă plină, finalizarea veche, păstrarea răspunsului celuilalt telefon, altă cerere pe slotul eliberat, două ramuri active și A/B în ambele variante. Sunt probe software cu Android și evenimente GATT simulate, adăugate în acest proiect de OpenAI Codex cu aceleași unelte și licențe.

## Limite și surse

[ServerProbe](ServerProbe.java) rulează clasele de produs cu [dubluri Android](Android25.cjs), [CentralChannel](../../../android/src/CentralChannel.java) și [Frame](../../../android/src/Frame.java). [Mesh.Phone și Mesh.Desk](../../../web/mesh.js) generează și autentifică pachetele de exercițiu. Proba construiește înregistrarea extinsă în clientul simulat. Conexiunile Motorola și releu, evenimentele GATT, timpul de așteptare și acțiunea operatorului sunt simulate. Rămân de verificat pe aparate recepția ambelor UUID-uri de către scaner, conexiunile simultane, revenirea și comportamentul în repaus. Aceste clase oferă intrarea BLE. Alegerea părintelui și activarea modului în gazdă se integrează separat.

Calea anunțată este publică. Compararea ei detectează o schimbare de octeți. Două anunțuri cu aceeași cale sunt indistincte. Releul nu are chei și nu poate autentifica o cerere cu format corect. Observă deconectarea vecinului direct. O pierdere mai departe pe ramură poate rămâne invizibilă până când ajunge semnalul de eliberare sau se închide legătura. La schimbarea proprietarului unui slot, un răspuns care sosește abia după noua cerere poate fi rutat doar după slotul curent. Terminalul verifică identitatea cazului și autenticitatea conform [contractului de transport](../../../docs/TRANSPORT.md).

OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect modificările de server, dublurile, probele, datele fictive și documentul, pe baza cerințelor lui Radu și a surselor locale indicate mai sus. Nu s-au importat biblioteci, cod sau date externe. Instrumentele locale au fost Node.js 26.14.0 (MIT și licențele componentelor incluse), Eclipse Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception), Android SDK Platform 33 revizia 3 și Build Tools 34.0.0 (Android SDK License), GNU Bash 5.2.21 și GNU coreutils 9.4 (GPLv3 sau ulterior).
