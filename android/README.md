# Voost · Exercițiu pe Android

Pentru [proba de un minut](#probă-de-un-minut-după-configurare), deschide **Voost · Exercițiu**, alege **Simulare locală** și lasă releul oprit. Dacă ai deja o rundă, folosește **Resetare** și confirmă **Șterge**. Pe calculator poți deschide direct [pagina comună](../web/index.html) în Chrome. În browser pornește numai simularea.

Folosește alerte fictive. Exercițiul nu contactează serviciile de urgență. [Primirea și preluarea](../docs/adr/0001-primire-si-preluare.md) sunt confirmări diferite. Niciuna nu promite sosirea unei echipe.

## Ce poți arăta

| Alegere | Unde rulează rolurile | Ce transport folosești |
| --- | --- | --- |
| **Simulare locală** | A, B, releul și dispeceratul pe un ecran | Transport simulat, fără radio sau stație IP. În antet apare **Simulare**. |
| **Probă cu două dispozitive** | A, B și dispeceratul pe primul Android, **Releu** pe al doilea | O singură legătură Bluetooth Low Energy (BLE) reală. Alerta și confirmarea trec fiecare prin celălalt aparat. |
| **Participant**, **Releu**, **Dispecerat** | Câte un aparat pentru A, B, releu și dispecerat | BLE fără asociere. Pentru o stație pe calculator există și [ruta IP opțională](NETWORK.md). |
| **Măsoară distanța BLE** | Participantul și stația de probă pe același Android, cu [un releu](../docs/RAZA.md) sau [un lanț pregătit separat](../docs/RAZA-LANT.md) | Se cronometrează confirmarea primirii. Fără operator. Introduci distanța manual. [RSSI](../docs/RAZA-SEMNAL.md) arată semnalul primei legături. |

## Instalare din surse

Din rădăcina proiectului, pe Linux cu Bash, JDK 17, Android SDK Platform 33, Build Tools 34.0.0, OpenSSL, `zip` și `sha256sum`, rulează

```sh
android/build.sh
```

[Scriptul](build.sh) folosește `JAVA_HOME` și `ANDROID_HOME` sau `ANDROID_SDK_ROOT`. Implicit caută în `~/.local/opt/jdk-17.0.21+9` și `~/.local/opt/android-sdk`. Poți selecta versiunile prin `ANDROID_API` și `BUILD_TOOLS`. [Semnarea de exercițiu](sign-demo.sh) creează și refolosește cheia locală din `.data/`. Păstreaz-o privată. Scriptul verifică semnătura și afișează permisiunile și SHA-256.

Cu un singur dispozitiv de test autorizat prin USB și cu Platform Tools în `PATH`, instalează APK-ul prin `adb install -r build/android/voost.apk`. Pentru actualizare folosește aceeași semnătură. Deschide **Voost · Exercițiu** (`ro.voost.mesh`).

[WebView](src/MainActivity.java) încarcă local cele zece resurse din [web/](../web/) — `index.html`, `style.css`, `mesh.js`, `orbit.css`, `orbit.js`, `range.css`, `range.js`, `sos-fix.js`, `trial-log.js` și `app.js`. Dacă pagina nu pornește, verifică versiunea Android System WebView, disponibilitatea Web Crypto și spațiul pentru stocarea locală.

## Pregătirea probei Bluetooth

- [APK-ul](AndroidManifest.xml) permite instalarea de la API 23. În această aplicație, [clientul BLE](src/Central.java) pentru participant, dispecerat, roluri grupate și măsurare necesită **Android 12 sau ulterior** (API 31+). Un aparat mai vechi poate fi releu dacă permite anunțuri BLE conectabile.
- Pornește Bluetooth, fără asociere. Acordă acces la dispozitivele din apropiere când apare cererea. Pentru releu, de la API 33 aplicația cere și acces la notificări. Ține participanții și dispeceratul în prim-plan. Clientul unui participant separat caută releul în timpul încercării active.
- Pentru a izola traseul, alege **Doar Bluetooth** în **Stație prin Wi-Fi sau internet** pe fiecare aparat cu adresă salvată. Oprește celelalte retransmiteri din zonă. Pe aparatul voluntarului alege **Releu** și lasă-l oprit până la probă. [Releul](BLE.md) nu are nevoie de coduri.
- Pentru roluri grupate, alege **Probă cu două dispozitive** pe primul telefon. Codurile se generează automat.
- Pentru roluri separate, alege **Dispecerat** la stație. Pe fiecare telefon alege **Participant**, introdu doar codul propriu de 16 cifre din **Coduri de participant** și apasă **Continuă**.

## Mai multe demonstrații la aceeași stație

În [probele pe Motorola și MacBook](../docs/PROBE.md#un-singur-sos-pe-motorola-și-poziția-pe-mac) am verificat atât poziția inclusă la trimitere, cât și completarea fișei după preluare.

Cu un participant înscris, aplicația deschide direct SOS. Lasă **Traseu Bluetooth · Automat** la baza ecranului. Începând cu versiunea 0.6, cu IP dezactivat, [telefonul](CENTRAL.md) compară semnalul și numărul de POS-uri anunțate. Pentru [stația Mac](../network/mac/README.md), lasă o singură Sunmi în rolul **Capăt → Mac BLE**. Dacă folosești modul avion, verifică separat Bluetooth după activare. Nu este necesară pornirea Wi-Fi.

- Actualizează întâi stația, apoi telefonul. În rolul **Participant**, exclusiv pe Bluetooth, ține apăsat **SOS** două secunde. Cu tastatura, apasă Enter pe același buton și alege **Trimite SOS** sau **Renunță**.
- Dacă ai permis localizarea, telefonul caută poziția din timpul apăsării. La prima folosire, Android poate cere întâi acces la dispozitivele din apropiere, apoi la locație. Accesul la dispozitive este necesar pentru transmisia Bluetooth. Poți permite localizarea precisă sau aproximativă în timpul utilizării. Refuzul localizării lasă alerta în curs.
- Dacă se pierde legătura, păstrează aplicația deschisă și apropie-te de un releu dacă poți. Telefonul reîncearcă automat. După **Alertă primită**, dacă punctul e pregătit și legătura revine înainte de 120 s de la SOS, [telefonul încearcă să trimită punctul imediat](../tests/late-flow/README.md). Dacă expiră cele 120 s de încercări pentru alertă, folosește **Reia aceeași alertă** pentru a verifica același caz.
- Ține aplicația în prim-plan. Dacă poziția întârzie, [telefonul o caută cel mult 30 s de la SOS](../tests/phone-fix/README.md). Poate trimite punctul deja pregătit până la două minute de la SOS, inclusiv după preluare. Verifică separat confirmarea punctului în **Jurnal SOS**. **Oprește localizarea** închide căutarea. Dacă punctul este deja pregătit, **Oprește trimiterea poziției** închide doar încercările acelui punct. În ambele situații, alerta rămâne activă. Trecerea în fundal închide definitiv completarea. Un punct deja trimis poate ajunge în continuare. Reluarea alertei păstrează traseul Bluetooth și nu cere alt punct.
- [Jurnalul local](../tests/trial-log/README.md) păstrează până la 20 de probe din sesiune, fără coordonate. La actualizarea aplicației sau la închiderea WebView poți pierde istoricul sesiunii. La [actualizarea pe Motorola](../docs/PROBE.md#un-singur-sos-pe-motorola-și-poziția-pe-mac) a reapărut doar ultima probă, iar pe Mac s-au păstrat toate cazurile. După oprirea încercării poți apăsa **Înapoi la SOS** și când lipsește confirmarea.
- Dacă Android închide procesul care afișează pagina, aplicația încearcă o dată să o redeschidă automat pe Android 8 sau ulterior. La o nouă întrerupere, apasă **Redeschide pagina**. Verifică ultima stare salvată. Căutarea poziției se încheie la întrerupere. Pentru aceeași cerere de ajutor folosește **Reia aceeași alertă** când apare.
- După **Alertă preluată**, așteaptă încheierea localizării dacă vrei să verifici și punctul. **Altă probă** închide căutarea și te readuce la SOS. Numai un nou gest deliberat trimite alerta următoare.
- La **Alertă primită**, **Înapoi la SOS** oprește încercările pentru acea alertă pe telefon. Cazul rămâne pe Mac. Pentru a afla dacă a fost preluat, alege **Vezi alerta anterioară**, apoi **Reia aceeași alertă**. Revenirea la ecranul SOS nu retrage mesajul.
- Deschide opțiunile de traseu și alege **Test cu exact 3 POS-uri** numai pentru o probă controlată. Poți alege **Revino la automat** înainte de prima încercare sau după o oprire. Pentru o alertă nouă pregătită prin butoanele de mai sus revine selecția automată.
- **Schimbă stația sau rolul** cere confirmare, șterge înscrierea și impune o nouă configurare. Păstrează stația în timpul demonstrației.

## Probă de un minut după configurare

La **Participant** se deschide direct [Orbită](../web/orbit.js). Din panoul comun folosește **Deschide Orbită · A** sau **Deschide Orbită · B** și revino prin **Înapoi la probă**. Este aceeași alertă ca în panou.

1. Lasă releul oprit. Pentru o demonstrație cu date fictive, alege simularea sau proba grupată. Poți schimba reperul și motivul prin **Modifică**. Păstrează **Arcul de Mentă** pe ambele telefoane. Cu doi participanți individuali pe BLE, fiecare Android cu permisiune poate transmite o poziție reală.
2. Pe A și B ține apăsat **SOS** două secunde. În simulare sau în proba grupată poți folosi pe B și **Trimite în doi pași**, apoi **Trimite alerta SOS**. Verifică **Aștept confirmarea** pe ambele și zero cazuri la dispecerat.
3. Apasă **Pornește releul** pe aparatul separat sau în panoul simulării. Așteaptă două cazuri și **Alertă primită** pe ambele telefoane. Apasă **Oprește releul** și așteaptă întreruperea. La dispecerat apasă doar **Preiau cazul A**. Ambele telefoane trebuie să arate încă numai primirea.
4. Repornește releul. Verifică **Alertă preluată** pe A, **Alertă primită** pe B și **2 cazuri · 1 preluat** la dispecerat. În panou, stările corespunzătoare sunt **Preluare confirmată** și **Primire confirmată**.

**Fără răspuns.** Cu releul oprit, apasă **Oprește încercarea** sau lasă să treacă 120 s. Dacă lipsește primirea, Orbită arată **Fără confirmare**. Notează durata. **Reia aceeași alertă** păstrează identificatorul și ora inițială. Oprirea nu retrage un caz deja primit. Notează separat timpii până la cele două confirmări și reacția operatorului. Pentru comparații între aparate folosește un singur observator sau un ceas comun verificat.

**Rundă nouă.** Dacă ai deschis Orbită din panou, revino prin **Înapoi la probă**. Apasă **Resetare** sau **Schimbă stația sau rolul** și confirmă ștergerea pe fiecare aparat. Se oprește retransmiterea și se șterg local runda și adresa IP. Redistribuie codurile noi pentru rolurile separate. Istoricul măsurătorilor se șterge separat, prin **Șterge istoricul**.

## Limitele probelor

[Jurnalul probelor](../docs/PROBE.md) descrie montaje fizice diferite.

- Pe Motorola cu roluri grupate și un releu Sunmi V2 (`91378e4`), alertele și răspunsurile au circulat prin BLE fără asociere. Numai A a confirmat preluarea.
- Cu participanți pe două aparate (`fe19b40`), alerta lui A a ajuns la B prin BLE. B a trimis ambele alerte la calculator prin HTTP pe USB. Numai A a confirmat preluarea.
- Cu trei tablete Sunmi și roluri grupate pe Motorola, prima rundă s-a oprit după primiri. În două runde ulterioare consemnate în `59355da`, operatorul a ales doar A într-o rundă și doar B în cealaltă, cu primul releu oprit. După reconectare, numai participantul ales a confirmat preluarea în fiecare rundă.

În probele cu un singur releu, rețeaua celulară a telefonului a rămas activă. Rămân de verificat patru roluri pe aparate distincte exclusiv prin BLE, preluarea după pierderea releului din mijloc și acoperirea în mulțime.

Pe sursele `afa59dd` am compilat local APK-ul și am comparat cele opt resurse cu originalele. Au trecut cele 18 [probe locale](../tests/OFFLINE.md) de mai jos, cu Node.js, Web Crypto și Chrome. Ele verifică inclusiv oprirea, reluarea, preluarea selectivă în ambele variante și resetarea, cu transport simulat.

```sh
node --test --test-concurrency=1 tests/ui/simulator.test.mjs tests/ui/orbit.test.mjs tests/ui/range.test.mjs
```

## Surse și contribuții

OpenAI Codex a redactat ghidul pe baza codului, a probelor și a datelor fictive din acest proiect. [Terminalele](../web/mesh.js) și [interfața](../web/app.js) folosesc API-urile WebView și Android. Pentru versiunile și licențele instrumentelor folosite vezi [clientul BLE](CENTRAL.md), [releul](BLE.md) și [probele interfeței](../tests/OFFLINE.md). Fără biblioteci sau date externe adăugate.
