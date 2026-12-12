# Voost Rescue Mesh pentru iPhone

Aplicația oferă rolurile **Participant**, **Releu** și **Dispecerat** prin Bluetooth Low Energy (BLE). Pentru exercițiul pe un singur ecran alege **Simulare locală**. Folosește numai date fictive. Exercițiul nu contactează serviciile de urgență.

## Pornire

1. Pe un Mac cu Xcode și SDK pentru iOS 16 sau ulterior, deschide [Voost.xcodeproj](Voost.xcodeproj) și selectează schema **Voost**. Păstrează dosarele `ios/` și `web/` unul lângă altul. Proiectul copiază dosarul comun în aplicație la compilare. Verifică să existe `web/index.html`, `web/style.css`, `web/mesh.js` și `web/app.js` în aceeași copie a proiectului.
2. Pentru un iPhone fizic cu iOS 16 sau ulterior, selectează echipa în **Signing & Capabilities**. Dacă este necesar, schimbă identificatorul implicit `ro.voost.rescuemesh` cu unul disponibil echipei. Selectează telefonul și apasă **Run**. Pentru proba fără radio poți selecta un simulator iPhone.
3. Pentru trimitere și operare, ține aplicațiile deschise și telefoanele deblocate. Alege **Dispecerat** pe un dispozitiv. Pe fiecare iPhone participant alege **Participant** și introdu propriul cod de 16 cifre afișat la dispecerat. Acordă acces la Bluetooth. După un refuz, **Acordă acces** deschide setările aplicației.
4. Pentru început folosește un singur releu Android sau iPhone care anunță serviciul din [contractul BLE](../docs/TRANSPORT.md). Nu introduce coduri pe releu. Conectarea la releu indică doar starea legăturii radio. Urmărește separat primirea și preluarea pe telefon.

5. Pentru retransmitere cu acord, folosește **Permite retransmiterea** în ecranul cu roluri sau ca participant. Pe ecranul dedicat poți folosi **Pornește releul**. Oprește prin butonul corespunzător. Opțiunea este salvată pe telefon. [Serviciul de releu](Relay/README.md) poate fi restaurat de iOS, dar descoperirea cu ecranul blocat depinde de sistem și de client. Pentru conexiuni cu Android și laptop pregătește legătura în prim-plan.
6. Dacă organizatorul a configurat [stația pe calculator](../network/README.md), introdu adresa la **Stație prin Wi-Fi sau internet** pe participant sau pe releu, apoi **Salvează adresa**. [Ruta IP](Network/README.md) se încearcă în paralel, inclusiv pentru alerte primite de releu prin BLE. Pentru proba exclusiv prin radio apasă **Doar Bluetooth** pe toate dispozitivele. iOS poate cere acces la rețeaua locală. Nu dezactiva verificările certificatelor.

**Resetare** cere confirmare, oprește releul, șterge datele rundei de pe acel dispozitiv și închide legătura. Pentru o rundă nouă resetează fiecare terminal și redistribuie codurile noi de la dispecerat. Codurile și starea exercițiului sunt păstrate local de pagina comună. Nu folosi informații reale.

## Probă de un minut după configurare

Cu două telefoane de participant, un dispecerat și un releu separat, urmărește următorul scenariu. Îl poți repeta și în **Simulare locală**, fără Bluetooth.

1. Lasă releul oprit. Trimite alertele A și B de la același reper fictiv. Ambele telefoane ar trebui să indice livrare neconfirmată.
2. Pornește releul. Așteaptă două cazuri la dispecerat și confirmarea primirii pe ambele telefoane.
3. Oprește releul și așteaptă întreruperea conexiunilor. Preia numai cazul A. Niciun telefon nu ar trebui să indice încă preluarea.
4. Repornește releul. Verifică preluarea doar pe A, primirea fără preluare pe B și exact două cazuri la dispecerat. Preluarea nu dovedește sosirea ajutorului.

Pentru proba fără răspuns, ține releul oprit și apasă **Oprește încercarea**. Notează durata afișată. **Reia aceeași alertă** păstrează identificatorul. Înregistrează separat timpii de pe fiecare telefon și reacția operatorului. Pentru a compara dispozitive folosește un singur observator sau un reper de timp comun.

## Verificări și limite

Din rădăcina proiectului, rulează `ios/Tests/run.sh` cu Swift, Node.js cu Web Crypto și `plutil`. Pe Mac cu Xcode, `ios/Tests/build-ios.sh` compilează fără semnare pentru simulator și compară cele patru resurse din aplicație cu sursele comune.

- Pe Linux am rulat testele cu Swift 6.1.2 în modul Swift 5 și Node.js 26.14.0. Am verificat sintaxa Swift, fișierele plist și proiectul, înregistrarea, scrierile succesive, ordinea fragmentelor, pachete invalide, pierderea unui fragment și deconectarea. Am simulat CoreBluetooth pentru a testa permisiunile, abonarea, o eroare de scriere și schimbarea rolului. Xcode exclude toate fișierele de test.
- Cu pagina comună de la `adb9399`, testul de pornire a verificat rolurile oferite și configurarea porturilor A, B și dispecerat într-un DOM simulat. Acest test se omite când lipsește `web/app.js`.
- Testul cu [mesh.js](../web/mesh.js) și [Channel.swift](Voost/Channel.swift) a produs două cazuri, primire pentru A și B, preluare numai pentru A la revenire. Ceasul, interfața WebKit, releul și legăturile sunt simulate. Nu s-au măsurat latențe radio sau acoperire.
- Pe Mac Mini cu Xcode 27.2, am compilat ținta iOS pentru simulator inclusiv cu releu și rută IP. [Proba interfeței](UITests/README.md) a verificat WKWebView, Web Crypto, stocarea după redeschidere și resetarea cu transport simulat. Pentru proba Swift de transport rulează `ios/Network/Tests/run.sh` și `ios/Relay/Tests/run.sh`. Prima folosește HTTP pe loopback, a doua folosește un substitut CoreBluetooth. Pe iPhone fizic rămân de probat permisiunile, radioul, fundalul, descoperirea între platforme și accesul la rețeaua organizatorului.
- Clientul iOS caută primul releu care anunță serviciul. În fundal închide conexiunea, iar la revenire caută din nou. Coada permite cel mult trei pachete și se golește la deconectare. Pagina decide când repetă alerta. Componenta periferică pentru retransmitere este separată de client. Închiderea forțată a aplicației poate întrerupe retransmiterea până la redeschidere.

## Surse și contribuții

Implementare și teste originale create în acest repo cu OpenAI Codex (GPT-6.3 Astra), după [contractul proiectului](../docs/TRANSPORT.md) de la `6038f73`. Pagina comună din `web/` a fost verificată în cod la `adb9399`. Sunt folosite numai date fictive generate la testare.

Aplicația folosește Swift, Foundation, SwiftUI, UIKit, WebKit și CoreBluetooth din SDK Apple, cu țintă minimă iOS 16, sub acordul Xcode și Apple SDKs. Fără pachete externe. Documentația publică Apple consultată pentru semnăturile API include [WKWebView](https://developer.apple.com/documentation/webkit/wkwebview), [WKNavigationDelegate](https://developer.apple.com/documentation/webkit/wknavigationdelegate), [WKUIDelegate](https://developer.apple.com/documentation/webkit/wkuidelegate), [CBCentralManager](https://developer.apple.com/documentation/corebluetooth/cbcentralmanager) și [CBPeripheral](https://developer.apple.com/documentation/corebluetooth/cbperipheral). Pentru testele locale am folosit [Swift 6.1.2 pentru Ubuntu 24.04](https://www.swift.org/install/linux/tarball/) (Apache 2.0 cu excepția Swift Runtime Library) și modulele standard [Node.js](https://nodejs.org/) 26.14.0 (MIT). Aceste instrumente de test nu sunt incluse în aplicație.
