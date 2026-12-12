# Voost Rescue Mesh pentru iPhone

Pentru [proba de un minut](#probă-de-un-minut-în-orbită) pe un singur ecran, deschide **Voost Rescue** și alege **Simulare locală**. Antetul arată **Simulare**. Participanții A și B, releul și dispeceratul sunt în aceeași pagină, fără Bluetooth sau stație IP. Folosește numai date fictive. Exercițiul nu contactează serviciile de urgență.

## Pornire

1. Pe un Mac cu Xcode și SDK pentru iOS 16 sau ulterior, deschide [Voost.xcodeproj](Voost.xcodeproj) și selectează schema **Voost**. Păstrează dosarele `ios/` și [web/](../web/) alăturate. Ținta include deja releul și clientul IP. La compilare, Xcode copiază dosarul comun în aplicație.
2. Verifică toate cele zece resurse cerute de [aplicație](Voost/VoostApp.swift) — `index.html`, `style.css`, `mesh.js`, `orbit.css`, `orbit.js`, `range.css`, `range.js`, `sos-fix.js`, `trial-log.js` și `app.js`. Sunt necesare inclusiv fișierele de măsurare. Citirea punctului real la SOS este disponibilă în aplicația Android. Pachetul iOS include interfața comună, fără acces nativ la poziție. Meniul iOS ascunde **Măsoară distanța BLE** și **Probă cu două dispozitive**. În [proba grupată Android](../android/README.md), un singur client cu trei roluri comunică prin radio cu un releu extern.
3. Pentru proba fără radio alege un simulator iPhone. Pentru un iPhone fizic cu iOS 16 sau ulterior selectează echipa în **Signing & Capabilities**. Dacă este necesar, schimbă identificatorul implicit `ro.voost.rescuemesh` cu unul disponibil echipei. Selectează destinația și apasă **Run**.

## Probă de un minut în Orbită

1. Lasă releul oprit în panou. Apasă **Deschide Orbită · A**. Prin **Modifică** poți alege reperul fictiv, motivul și poziția de probă. Precizia și vechimea sunt presetate, fără GPS. Păstrează **Arcul de Mentă**. Ține apăsat **SOS** două secunde și verifică **Aștept confirmarea**.
2. Apasă **Înapoi la probă**, apoi **Deschide Orbită · B**. La același reper alege **Trimite în doi pași**. Verifică detaliile și apasă **Trimite alerta SOS**. Cu **Renunță** revii fără să trimiți. Întoarce-te în panou. Ambele livrări sunt neconfirmate și dispeceratul are zero cazuri.
3. Apasă **Pornește releul**. Așteaptă două cazuri și **Primire confirmată** pe A și B. Apasă **Oprește releul**, apoi **Preiau cazul A** la dispecerat. Verifică separat cele două ecrane Orbită. Ambele trebuie să arate **Alertă primită** și preluare neconfirmată.
4. Repornește releul din panou. În Orbită, A trebuie să arate **Alertă preluată**, iar B doar **Alertă primită**. Panoul arată **2 cazuri · 1 preluat**. [Orbită](../web/orbit.js) și panoul prezintă aceeași alertă. [Preluarea](../docs/adr/0001-primire-si-preluare.md) nu dovedește sosirea ajutorului.

**Fără răspuns.** Cu releul oprit, apasă **Oprește încercarea** sau așteaptă expirarea după 120 s. Dacă lipsește primirea, Orbită arată **Fără confirmare**. Notează durata. **Reia aceeași alertă** păstrează identificatorul și ora inițială. Un caz primit rămâne la dispecerat. Notează separat cele două confirmări de pe fiecare telefon și reacția operatorului. Pentru comparații între aparate folosește un singur observator sau un reper de timp comun.

**Resetare.** În simulare, ieși din Orbită prin **Înapoi la probă**. Apasă **Resetare** și confirmă **Șterge**. Revii la **Alege rolul**. Resetarea închide legăturile aplicației, oprește retransmiterea și șterge datele rundei și adresa IP numai de pe acest dispozitiv. La redeschidere fără resetare, codurile și starea rundei se păstrează local. Resetează separat toate terminalele și redistribuie codurile noi.

## Probă Bluetooth cu dispozitive separate

Exercițiul prin Bluetooth Low Energy (BLE) rămâne de verificat pe iPhone fizic. Pentru două alerte folosește două telefoane de participant, un dispecerat și un singur releu compatibil cu [contractul BLE](../docs/TRANSPORT.md), pe Android sau iPhone.

1. Pornește Bluetooth fără asociere. Pentru a izola legătura radio, alege **Doar Bluetooth** în **Stație prin Wi-Fi sau internet** pe fiecare aparat cu adresă salvată. Oprește celelalte retransmiteri din zonă.
2. Alege **Dispecerat** la stație. Pe fiecare telefon de participant alege **Participant**, introdu doar propriul cod de 16 cifre din **Coduri de participant** și apasă **Continuă**. Se deschide direct Orbită. Acordă acces la Bluetooth când apare cererea. După un refuz, **Acordă acces** deschide setările aplicației.
3. Pe aparatul voluntarului alege **Releu**, fără coduri. Repetă proba de mai sus, folosind **Pornește releul** și **Oprește releul** pe acest aparat. Verifică **Alertă primită** în Orbită pe fiecare telefon. Așteaptă întreruperea legăturii înainte de preluare. **Conectat la releu** indică numai legătura locală. Ține participanții și dispeceratul în prim-plan, cu ecranele deblocate.

### Ce se întâmplă cu legătura

- [Clientul BLE](Voost/RelayCentral.swift) al participantului este activ în timpul încercării. După 6 s de trimiteri repetate fără răspuns autentificat, poate [căuta alt releu](Tests/RELEE.md). Un răspuns BLE valid amână căutarea. Coada de cel mult trei pachete se golește la deconectare. La trecerea în fundal clientul se închide. La revenire poate relua căutarea dacă încercarea mai este activă. Pagina decide când repetă alerta.
- [Releul](Relay/README.md) poate fi activat și prin **Permite retransmiterea** în lista de roluri sau sub Orbită. Oprește-l prin **Oprește retransmiterea**. Acordul se păstrează. iOS poate restaura serviciul, dar descoperirea cu ecranul blocat depinde de sistem și de client. Pentru conexiuni cu Android sau calculatorul pregătește legătura în prim-plan. După închiderea forțată, redeschide aplicația.
- Dacă folosești [stația pe calculator](../network/README.md), ia codurile din consola ei. Pe participant sau pe releu, la **Stație prin Wi-Fi sau internet**, introdu adresa pentru telefoane, de exemplu `http://192.168.10.8:8787` cu IP-ul privat al calculatorului. Apasă **Salvează adresa**. [Ruta IP](Network/README.md) se încearcă în paralel, inclusiv pentru alerte retransmise. iOS poate cere acces la rețeaua locală ori poate bloca HTTP. Păstrează verificările certificatelor. Un răspuns IP singur nu confirmă primirea.

## Verificări și limite

Rulează comenzile din rădăcina proiectului. Pentru a verifica terminalele și stația locală fără Swift, folosește Node.js cu Web Crypto și Python 3.

```sh
node --test tests/mesh.test.cjs
node ios/Network/Tests/exercise.cjs --server-only
```

Pe sursele `afa59dd` au trecut cele șase teste Mesh și proba HTTP pe loopback cu Node.js în locul clientului Swift. Au rămas două cazuri. A și B au confirmat primirea, iar după reconectare numai A a confirmat preluarea. Aceste comenzi nu rulează aplicația iOS.

### Probe cu Swift

Cu Swift 6 în modul Swift 5, `plutil`, Node.js și Python 3, rulează

```sh
ios/Tests/run.sh
ios/Relay/Tests/run.sh
ios/Network/Tests/run.sh
```

- Probele anterioare pe Linux cu Swift 6.1.2 și Node.js 26.14.0 au verificat sintaxa Swift, fișierele plist și proiectul, înregistrarea, scrierile succesive, ordinea fragmentelor, pachete invalide, pierderea unui fragment și deconectarea. Pe Linux, primul script simulează CoreBluetooth pentru permisiuni, abonare, eroarea de scriere și schimbarea rolului. Ținta aplicației exclude fișierele de test.
- Cu pagina comună de la `adb9399`, testul de pornire a verificat rolurile și porturile A, B și dispecerat într-un DOM simulat. Acest test se omite când lipsește `web/app.js`. [Proba cu terminalele](Tests/exercise.cjs) folosește [mesh.js](../web/mesh.js) și [Channel.swift](Voost/Channel.swift), cu ceas, WebKit și transport simulate. Pe A s-a confirmat preluarea, pe B doar primirea. Al doilea script folosește un substitut CoreBluetooth pentru releu. Al treilea verifică ruta IP prin HTTP pe loopback.

### Aplicația în iOS Simulator

Pe Mac cu Xcode, [compilarea](Tests/build-ios.sh) fără semnare compară toate cele zece resurse din aplicație cu sursele comune. Pentru [testul XCUITest](UITests/README.md) folosește Xcode 27.2 cu simulator iPhone 17, iOS 27.2 și un nume de director de rezultate care încă nu există.

```sh
ios/Tests/build-ios.sh
/usr/bin/python3 ios/UITests/run.py rezultat
```

Pe Mac Mini, [proba din `fe19b40`](../docs/PROBE.md#ios-în-simulator) a verificat WKWebView, Web Crypto, redeschiderea și resetarea, cu 18 capturi. [Proba Orbită din `22f7290`](UITests/README.md) a trecut cu 32 de capturi. [În pauză și la reconectare](../docs/probe-ble/ios-orbita.png) se văd ambele stări. După apăsarea lungă SOS, testul a trebuit să repete o dată atingerea pe **Înapoi la probă**. Transportul a fost simulat în ambele probe. Pe iPhone fizic rămân de verificat gesturile, permisiunile, radioul, fundalul, descoperirea între platforme și accesul la rețeaua organizatorului. Timpii simulatorului nu măsoară latența sau acoperirea BLE.

## Surse și contribuții

Implementare și teste originale create în acest repo cu OpenAI Codex (GPT-6.3 Astra), după [contractul proiectului](../docs/TRANSPORT.md) de la `6038f73`. Pagina comună din `web/` a fost verificată în cod la `adb9399`. OpenAI Codex a actualizat ghidul pe baza surselor și probelor din proiect. Sunt folosite numai date fictive generate la testare.

Aplicația folosește Swift, Foundation, SwiftUI, UIKit, WebKit și CoreBluetooth din SDK Apple, cu țintă minimă iOS 16, sub acordul Xcode și Apple SDKs. Fără pachete externe. Documentația publică Apple consultată pentru semnăturile API include [WKWebView](https://developer.apple.com/documentation/webkit/wkwebview), [WKNavigationDelegate](https://developer.apple.com/documentation/webkit/wknavigationdelegate), [WKUIDelegate](https://developer.apple.com/documentation/webkit/wkuidelegate), [CBCentralManager](https://developer.apple.com/documentation/corebluetooth/cbcentralmanager) și [CBPeripheral](https://developer.apple.com/documentation/corebluetooth/cbperipheral). Pentru testele locale am folosit [Swift 6.1.2 pentru Ubuntu 24.04](https://www.swift.org/install/linux/tarball/) (Apache 2.0 cu excepția Swift Runtime Library) și modulele standard [Node.js](https://nodejs.org/) 26.14.0 (MIT). Aceste instrumente de test nu sunt incluse în aplicație.
