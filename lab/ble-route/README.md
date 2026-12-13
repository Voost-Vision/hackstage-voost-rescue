# Voost Lab · Relee BLE

**Exercițiu cu date fictive, fără 112.** Pe un aparat rulează terminalul grupat din [ble-hop](../ble-hop/). Acolo sunt participanții A și B și stația de măsură. Instalează **Voost Lab · Relee** pe încă unul, două sau trei aparate Android. Fiecare mesaj merge prin Bluetooth până la ultimul releu și se întoarce, inclusiv fiecare confirmare emisă de stație.

## Pregătire

Pe Linux, din rădăcina proiectului, setează `JAVA_HOME` la JDK 17 și `ANDROID_HOME` la directorul SDK care conține `platforms` și `build-tools`. Pentru Android 16 alege explicit **36**. Ambele variante păstrează **minimul API 25** și pachetul `ro.voost.lab.route`.

| Variantă | Comandă | APK nesemnat |
| --- | --- | --- |
| Android 16 · compilare și țintă 36 | `ANDROID_API=36 BUILD_TOOLS=36.0.0 lab/ble-route/build.sh` | `lab/ble-route/out/voost-ble-route-api36-unsigned.apk` |
| Android 13 · compilare și țintă 33 | `ANDROID_API=33 BUILD_TOOLS=34.0.0 lab/ble-route/build.sh` | `lab/ble-route/out/voost-ble-route-unsigned.apk` |

Fără variabile de versiune, [configurația comună](../ble-hop/sdk.sh) caută mai întâi platforma 36 și AAPT2 din Build Tools 36.0.0, apoi varianta 33. Folosește `ANDROID_HOME`, în lipsa lui `ANDROID_SDK_ROOT`, apoi `$HOME/.local/opt/android-sdk`. O versiune cerută explicit și absentă oprește compilarea. [Scriptul](build.sh) verifică alinierea și cele trei niveluri API din APK, apoi afișează numele și SHA-256. Instalarea necesită exemplarul semnat separat pentru laborator. Pe același aparat se instalează o singură variantă a releului.

- Pachetul `ro.voost.lab.route` poate fi instalat alături de celelalte aplicații. Folosește o singură probă în zonă. Oprește releul simplu **din laborator** pe durata probei cu lanț. Acesta are aceeași intrare pentru terminal. Stația și releele demonstrației au servicii diferite.
- Pornește Bluetooth și ține aplicația în prim-plan pe fiecare releu. Acceptă permisiunile la **Pornește releul**. Android 12+ cere acces la dispozitivele din apropiere. Android 7.1–11 cere permisiunea de locație și poate cere Locația sistemului pentru scanare. Capătul doar emite anunțuri și răspunde prin GATT. Aplicația nu citește coordonate.
- Intermediarii trebuie să poată scana, să se lege la vecin și să publice simultan un serviciu GATT conectabil. Capătul trebuie să suporte anunțuri BLE. Păstrează ecranele deschise. **Oprește releul** sau ieșirea din ecran încheie sesiunea și eliberează legăturile aplicației. O nouă pornire resetează contoarele. Bluetooth rămâne pornit.

**Control vizual pe Android 16.** Încearcă la 480 × 960 px, 240 dpi și navigare cu trei butoane. Verifică ora sistemului, titlul și starea. Deschide pe rând listele **Rol**, **Număr propriu** și **Total relee**. Derulează până la ultima explicație. Butonul **Pornește releul** trebuie să rămână accesibil deasupra barei de navigare. Pornește proba, citește contoarele și apasă **Oprește releul**. Repetă în ambele orientări peisaj, la revenirea în portret și cu navigare prin gesturi.

## O rundă A/B

Alege același **Total relee** peste tot, între 1 și 3. Fiecare număr de la 1 la total apare o singură dată. Alege una dintre variante.

| Mod | Cu trei relee | Ce verifici |
| --- | --- | --- |
| Ordine fixă | R1 lângă terminal, R2 Motorola, R3 Sunmi. Alege **Ordine fixă** pe toate. Pornește R3, R2, R1. | Numai R1 anunță intrarea. R2 și R3 au UUID-uri proprii pentru fiecare nivel și total. Un releu intermediar deschide intrarea după înregistrarea la nivelul următor. |
| Automat | De exemplu, R2 **Automat · capăt**, R1 și R3 **Automat · releu**. Așază-le și pornește-le în orice ordine. | Un releu caută o cale validă spre capăt. Terminalul poate găsi orice releu cu drum, inclusiv capătul. Urmărește **Ultima intrare de la terminal** pe aparatul care a primit efectiv cadrul. |

Cu un singur releu alege **Ordine fixă** sau **Automat · capăt**. La două relee fixe, R2 este capătul. Dacă pornești întâi intermediarii, aceștia așteaptă și reiau scanarea.

1. Pe terminalul de laborator apasă **Trimite SOS A și B · la rece**. Așteaptă **Alertă primită** pentru ambii. Apasă **Preiau A**. Verifică două cazuri, **Alertă preluată** numai pe A și **Alertă primită** pe B. Repetă cu **Preiau B**.
2. În modul fix cu trei relee oprește R2. După dispariția intrării R1, încearcă o nouă rundă la rece. Chiar dacă R3 se află lângă terminal, confirmările trebuie să lipsească. Repornește R2, așteaptă refacerea legăturilor și începe o rundă nouă.
3. Repetă în modul automat după ce schimbi ordinea fizică. Dacă au fost folosite mai puține relee decât totalul, consemnează scurtătura. Pentru o nouă alegere la terminal pornește o rundă la rece. O legătură deja deschisă poate rămâne pe același traseu.

Măsoară separat în metri fiecare segment parcurs și notează poziția aparatelor. RSSI este o mostră de semnal. Pentru timpi folosește ceasul monoton al terminalului. De la SOS până la primirea confirmată pe A calculează `receiptA_ms - sent_ms`. Separă `reaction_ms` de `return_ms`, timpul de la acțiunea operatorului la confirmarea preluării. Păstrează și rundele expirate cu durata observată. Nu calcula diferențe între ceasurile aparatelor.

## Cum compari prioritatea între două relee

1. Alege un intermediar, de exemplu R2 din lanțul fix R1 → R2 → R3. Lasă **Cere prioritate mare spre următorul releu** debifată pentru prima rundă. R2 lasă Android să gestioneze conexiunea, fără să ceară o anumită prioritate.
2. Oprește releele și salvează jurnalele. Pentru runda următoare bifează opțiunea numai pe R2 înainte de **Pornește releul**. R2 cere prioritate mare la conectarea spre R3 și la fiecare reconectare. Legătura R1 → R2 și setarea terminalului rămân independente. Pe ultimul releu fix și pe **Automat · capăt**, caseta se debifează și devine indisponibilă.
3. Păstrează aceleași aparate, poziții și setări la terminal. Repetă perechea de runde pentru **Preiau A** și **Preiau B**, apoi în ordine automată. În modul automat cererea se aplică vecinului ales la fiecare conectare. Compară separat traseele efectiv parcurse. De exemplu, pe scurtătura R3 → R2, setarea lui R1 nu a influențat direct niciun cadru.

Android poate refuza cererea. Releul continuă imediat descoperirea serviciilor și schimbul de mesaje. Chiar și o cerere admisă lasă intervalul efectiv necunoscut. Opțiunea nu selectează un PHY și nu garantează latența sau distanța.

## Comenzi ADB prin cablu

Pe fiecare aparat, cu un singur dispozitiv USB autorizat conectat, exemplul pornește R2 din trei în mod fix. Poți scoate cablul după pornire. Datele exercițiului circulă numai prin BLE.

```sh
adb -d shell am start -W -n ro.voost.lab.route/.MainActivity
adb -d shell content call --uri content://ro.voost.lab.route.logs --method start --arg fixed:2:3
```

Argumentul `rol:număr:total` păstrează comportamentul normal, inclusiv după o rundă cu prioritate mare. Poți adăuga `:normal` sau `:high`. Pentru proba automată folosește `auto:3:3`, `auto:1:3`, `end:2:3` pe aparatele respective. Capătul ignoră `:high`. Un sufix necunoscut produce `BAD_PLAN`.

| Aparat la o nouă pornire | Normal, fără cerere | Cere prioritate mare |
| --- | --- | --- |
| R2 fix spre R3 | `--arg fixed:2:3` sau `--arg fixed:2:3:normal` | `--arg fixed:2:3:high` |
| R3 automat spre vecinul ales | `--arg auto:3:3` sau `--arg auto:3:3:normal` | `--arg auto:3:3:high` |

`STARTED` indică pornirea, `PERMISSION` așteaptă acordul Android, `NO_UI` cere readucerea aplicației în față, `BUSY` cere oprirea rundei precedente. Permisiunile de rulare sunt `BLUETOOTH_CONNECT`, `BLUETOOTH_ADVERTISE` și, pentru intermediari, `BLUETOOTH_SCAN` pe API 31+, respectiv doar `ACCESS_FINE_LOCATION` pentru scanare pe API 25–30. Scanarea modernă declară `neverForLocation`.

După probă, oprește și exportă separat pe fiecare telefon. Alege un fișier nou pentru fiecare export. Dacă lipsește evenimentul `stop`, repetă citirea după terminarea scrierilor locale.

```sh
adb -d shell content call --uri content://ro.voost.lab.route.logs --method stop
mkdir -p lab/ble-route/out
adb -d exec-out content read --uri content://ro.voost.lab.route.logs/events > lab/ble-route/out/r2-runda1.jsonl
```

## Dovada traseului

Pe intermediar, `app/priority normal` sau `app/priority high` indică alegerea la pornire. Pentru `high`, după fiecare `out/connect ok` caută `out/priority request_high`, apoi un al doilea rând `out/priority` cu răspunsul local al API-ului Android.

| Cod | Ce știm |
| --- | --- |
| `accepted` | Android a admis cererea. Schimbarea parametrilor radio rămâne neconfirmată. |
| `rejected` | Apelul a întors `false`. |
| `unavailable` | Apelul a eșuat sau funcția lipsește. Permisiunile necesare transportului rămân obligatorii. |

Aceste rânduri au `ms=-1`, `ref` gol și `port=slot=-1`. Ele păstrează ordinea locală fără să reseteze reperul de timp al etapelor GATT. Într-un export mai vechi fără aceste rânduri, alegerea nu este documentată. [Verificatorul de trasee](../ble-verify/README.md) acceptă ambele formate. Dacă o legătură cade în timpul schimbului, salvează proba ca întreruptă chiar dacă ulterior ajunge preluarea. Pentru a verifica un traseu continuu pornește câte o sesiune nouă pe fiecare releu și trimite o singură pereche A/B.

Într-o simulare accelerată cu toate releele în același proces, coada comună de scriere a pierdut rânduri. În probele cu scrierile încheiate între runde, exporturile au fost complete. Pe telefon urmărește **Rânduri ratate**, verifică secvența `seq` și repetă runda dacă lipsesc rânduri.

În export alege sesiunea după `session`, `mode`, `node`, `size` și ordinea locală `seq`. Compară aceeași referință `ref` pe toate releele, primele 16 cifre hexazecimale SHA-256 ale pachetului Base64 ASCII. Sloturile 0 și 1 sunt A și B. La `receive`, portul 2 indică un mesaj de la stație.

- `app/route path_312` indică o cale disponibilă. `in/receive entry_312` arată intrarea efectivă a unui cadru de la terminal pe R3, spre R1 și R2. Pentru aceeași referință caută `via_12` pe R1 și `via_2` pe R2. `shortcut_32` din trei indică intrarea pe traseul mai scurt R3 → R2. Confirmă și returul înainte de a raporta o traversare completă.
- Pe fiecare intermediar verifică `in/receive`, `out/send`, `out/write`, `out/reply`, `in/return` și `in/notify`. La capăt verifică `in/receive`, `in/return` și `in/notify`. `return` înseamnă acceptarea în coadă. `notify` consemnează succesul local al ultimei notificări. Verificarea se încheie pe terminal.
- Într-o rundă completă fără repetări caută cinci referințe distincte pe traseul folosit, câte una pentru fiecare SOS, cele două primiri și unica preluare. Un cadru înseamnă patru fragmente la dus și patru la întors pe fiecare legătură. Un jurnal incomplet lasă traversarea neconfirmată.
- Jurnalul privat, două fișiere de circa 4 MiB cu rotație, păstrează timpi, bateria, referințe și evenimente tehnice. Nu conține mesajele, coordonate sau adrese radio. Exportul și comenzile sunt rezervate shell-ului Android cu permisiunea `DUMP`. Setările rămân în memorie. Pentru ștergerea definitivă folosește setările Android ale **Voost Lab · Relee** după export.

## Verificări, limite și surse

`ANDROID_API=36 lab/ble-route/test.sh` compilează APK-ul și verifică izolarea. Pentru cealaltă variantă folosește `ANDROID_API=33 lab/ble-route/test.sh` cu SDK-ul corespunzător. Am verificat local ambele variante. În fiecare configurație au trecut 48 de scenarii A/B cu [terminalele proiectului](../../web/mesh.js) și releele pe JVM, cu API 25, 36 și 37 simulate. Acoperă 1–3 relee, pornire dinspre terminal și dinspre capăt, ordine diferită, scurtături, întrerupere, o nouă pornire și refuzul confirmării celuilalt participant.

Cu [Trial.java](../ble-hop/src/Trial.java) din aceeași copie au trecut încă [108 scenarii](tests/TrialProbe.java) pe fiecare variantă. În ambele moduri și pentru fiecare alegere A sau B, terminalul trimite ambele alerte înainte de primul retur. Pe trei relee am verificat comanda veche, `:normal`, acceptarea, refuzul, excepția de permisiune la apelul opțional și metoda absentă. Pe două relee am întrerupt legătura după primiri și am reconectat aceleași instanțe înainte de preluare. [Proba](tests/RouteTest.java) verifică o singură cerere pe fiecare conexiune aleasă, inclusiv la evenimente duplicate sau întârziate. Capătul nu cere prioritate. Doar participantul ales vede preluarea.

Am verificat în manifestele împachetate nivelurile API, pachetul, activitatea, permisiunile și protecția furnizorului de jurnale. Selecția automată și cea explicită au produs local aceeași amprentă pentru fiecare variantă. [Proba JVM din ble-hop](../ble-hop/tests/Probe.java) simulează marginile sistemului la rotire și solicitarea de pictograme închise pe fond deschis în [cadrul comun](../ble-hop/src/LabScreen.java). Aceasta nu redă ecranul releului.

Probele JVM simulează callbackurile Android și înlocuiesc scrierea jurnalului cu observații în memorie. Separat, în [proba fizică Sunmi → Motorola → Mac](../../docs/PROBA-RELEE-BLE.md#ce-am-măsurat-pe-masă), am verificat Motorola ca intermediar cu versiunea `d79ad51`, la prioritate obișnuită spre Mac. În seria cu varianta `cc64407` am verificat și cererea de prioritate mare pe a doua legătură. Am urmărit în jurnale toate cele cinci cadre din fiecare rundă completă. Nu se folosește stația demonstrației. Anunțurile și etichetele de laborator nu autentifică aparatele.

OpenAI Codex (GPT-6.3 Astra) a scris în acest repo adaptorul, interfața, comenzile locale, testele și ghidul la cererea lui Radu. Datele sunt fictive. Pentru radio, [sources.sh](sources.sh) preia la compilare clasele indicate din [transportul Android](../../android/src/) și [jurnalul lanțului](../../chain/src/TraceLog.java) din baza `81f7f41`. [radio.patch](radio.patch) se aplică numai copiei temporare. Separă serviciile, adaugă citirea capabilităților înainte de abonare și identifică intrarea de la terminal. Anunțul conectabil folosește `db714d70-4c12-4aa9-bcd1-60ce441a0de7`, scrierea cu răspuns și citirea folosesc prefixul `db714d71`, notificările `db714d72`. Pe automat, răspunsul de scanare folosește prefixul `db714e71`. Doar între relee automate, înregistrarea include și traseul anunțat. Terminalul trimite `F0 04`.

Pentru Android 16, OpenAI Codex (GPT-6.3 Astra) a adaptat compilarea, ecranul, probele și ghidul pornind de la `bdb1f51`. Configurația SDK și `LabScreen.java` sunt comune cu [ble-hop](../ble-hop/README.md#probe-surse-și-limite). La compilare, [sources.sh](sources.sh) schimbă pachetul cadrului în copia temporară. Am consultat interfețele publice din SDK-urile locale (`android.jar`, `android-stubs-src.jar` pentru API 36) și opțiunile afișate de `aapt2 link -h`.

Pornind de la `ccecf64`, OpenAI Codex (GPT-6.3 Astra) a adăugat opțiunea de prioritate, comenzile, jurnalizarea, probele și ghidul. [Releul](src/Relay.java) folosește `BluetoothGatt.requestConnectionPriority` din Android SDK. [Adaptarea jurnalului](trace.patch) se aplică exclusiv copiei temporare din acest laborator. Verificarea suplimentară a folosit [verificatorul proiectului](../ble-verify/verify.py), exporturi simulate și Python 3.12.3 (PSF License Version 2).

Testele combină [simulatorul clientului](../../tests/RelayChoiceAndroid.cjs) și [simulatorul serverului](../../chain/tests/auto-server/Android25.cjs) din același proiect. Nu adaugă biblioteci externe. Instrumente locale folosite, fără redistribuire, sunt Android SDK Platform 33 revizia 3 și 36 revizia 2, Build Tools 34.0.0 și 36.0.0 (Android SDK License), Temurin 17.0.21+9 (GPLv2 cu Classpath Exception), Node.js 26.14.0 (MIT și licențele componentelor incluse), GNU Bash 5.2.21, patch 2.7.6, sed 4.9, grep 3.11 și coreutils 9.4 (GPLv3+), Info-ZIP Zip 3.0 și UnZip 6.00 (Info-ZIP License).
