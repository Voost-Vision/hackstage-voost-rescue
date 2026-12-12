# Proba iPhone cu două alerte

Pe Mac Mini, în copia temporară cu directoarele `ios/` și `web/` alăturate, rulează din rădăcina copiei comanda de mai jos. Alege un director de rezultate care încă nu există.

```sh
/usr/bin/python3 ios/UITests/run.py rezultat
```

Scriptul adaugă ținta de test și o include în schema Voost numai în copia temporară a proiectului Xcode. Creează un iPhone 17 cu iOS 27.2 și rulează un singur test, fără execuții paralele. La terminarea comenzii Xcode, inclusiv în caz de eșec, oprește și șterge simulatorul creat folosind identificatorul întors de `simctl create`. Proiectul de test și fișierele de compilare se șterg la ieșirea din script.

Deschide `rezultat/Voost.xcresult` în Xcode pentru detaliile probei. La succes găsești rezumatul în `rezultat/summary.json` și 32 de capturi în `rezultat/captures/`. Testul folosește comenzile și textele expuse prin interfața de accesibilitate. În panou verifică poziția fiecărei stări între titlurile secțiunilor. În **Orbită** verifică telefonul, marcajul de simulare, titlul stării și, separat, primirea și preluarea. Pentru fiecare pas verifică și absența mesajului opus.

- 01–04. Alege **Simulare locală** și lasă releul oprit. În **Orbită** pe A ține apăsat **SOS** cel puțin două secunde. Pe B alege **Trimite în doi pași**, apasă **Renunță**, apoi repetă și confirmă cu **Trimite alerta SOS**. Ambele alerte folosesc același reper fictiv. Pe fiecare telefon apare **Aștept confirmarea**. Dispeceratul are zero cazuri.
- 05–07. Pornește releul. Ambele telefoane arată **Alertă primită**. Oprește releul și preia doar cazul A. Ambele telefoane trebuie să arate în continuare primirea confirmată și preluarea neconfirmată.
- 08–10. Repornește releul. În `08-reconectare-orbita-A` trebuie să apară **Alertă preluată**, iar în `08-reconectare-orbita-B` doar **Alertă primită**. Dispeceratul păstrează două cazuri, unul preluat. Stările se păstrează în ambele interfețe după închiderea și redeschiderea aplicației.
- 11–14. Confirmă **Șterge** în dialogul nativ. Revii la alegerea rolului. O nouă simulare începe cu ambele formulare și zero cazuri. Trimite din nou A și B direct din panou. Cu releul oprit, ambele livrări rămân neconfirmate și dispeceratul rămâne gol.

La fiecare vizită în Orbită, **Înapoi la probă** readuce panoul aceleiași runde. Capturile cu `orbita` în nume arată cele două moduri de trimitere și ambele telefoane la pașii 03, 05, 07, 08 și 10. Păstrează reconectarea în intervalul de 120 de secunde de la trimiterea lui A.

Aplicația și pagina din WKWebView rulează în iOS Simulator. Participanții, dispeceratul, releul și întreruperea sunt simulate pe un singur ecran. Proba nu măsoară latențe radio și nu verifică Bluetooth, ruta IP sau telefoane fizice.

## Verificare Orbită pe Mac Mini din 12 decembrie 2026

Cu aplicația și pagina de la `22f7290`, Xcode 27.2 și iPhone 17 simulat cu iOS 27.2, XCUITest a trecut o probă, fără eșecuri sau omisiuni. Am verificat exportul celor 32 de capturi. [Cele două telefoane în pauză și la reconectare](../../docs/probe-ble/ios-orbita.png) sunt arătate în ordine A, B, apoi A, B. În pauză ambele afișează numai primirea. La reconectare, doar A afișează preluarea. Dispeceratul păstrează exact două cazuri.

La această primă rulare WebKit expunea **Trimite în doi pași** cu tipul `Other`. Testul folosea eticheta, iar după apăsarea lungă SOS a fost necesară o a doua atingere pentru revenirea la panou.

### După corecția din Orbită

Pe același Mac Mini, Xcode 27.2 și iPhone 17 virtual cu iOS 27.2 am rulat aplicația și pagina de la `8b2de6b` cu [testul strict](VoostUITests.swift). Testul cere tipul `Button` cu eticheta exactă **Trimite în doi pași** și execută o singură atingere pe **Înapoi la probă**. XCUITest a trecut în 145,325 s, fără eșecuri sau omisiuni. Am verificat exportul a 32 de capturi și absența mesajului de repetare a atingerii din jurnal. Ambele telefoane simulate au confirmat primirea, numai A a confirmat preluarea după reconectare. La stație au rămas două cazuri. Am repetat cu succes și probele Swift pentru centrală, releu și IP. Nu am testat VoiceOver sau iPhone fizic. Întărirea probei și verificările pe Mac au folosit OpenAI Codex (GPT-6.3 Astra) și aceleași instrumente Apple ca mai jos.

## Verificări locale pentru Orbită din 12 decembrie 2026

Pe Linux, analiza sintactică a [testului Swift](VoostUITests.swift) a trecut în modul Swift 5. Cu un export fictiv, [scriptul](run.py) a acceptat 32 de capturi și a respins 31. Cele șase teste din `node --test tests/mesh.test.cjs` și [proba Node cu fragmente Swift](../Tests/exercise.cjs) au trecut. La reconectare, numai A a primit confirmarea preluării. Au rămas două cazuri.

O probă temporară în Chrome cu atingere simulată, pagina locală și un substitut pentru gestionarul de mesaje WebKit a verificat trimiterea din Orbită, pauza, reconectarea, reîncărcarea, resetarea și trimiterea din panou. După reconectare și reîncărcare, A afișa preluarea, B doar primirea.

## Rezultat Xcode din 12 decembrie 2026 pentru versiunea fără Orbită

Pe Mac Mini, testul a trecut pe iPhone 17 în simulatorul iOS 27.2 pentru sursele aplicației și paginii comune de la `dd2e34e` și `91378e4`. Pentru acea versiune s-au verificat un test trecut, zero eșecuri, zero omisiuni și 18 capturi.

Prima încercare de automatizare a depășit cele 120 de secunde disponibile pentru reconectare din cauza derulărilor repetate. Aplicația a afișat expirarea pe ambele telefoane. Am ajustat derularea în test și am lăsat timp pentru afișarea completă a tranzițiilor înainte de capturi.

## Surse și contribuții

Test și script create în acest repo cu OpenAI Codex (GPT-6.3 Astra), după scenariul din [ghidul iPhone](../README.md), [interfața iOS](../Voost/VoostApp.swift) și [pagina comună](../../web/app.js) de la `dd2e34e`. Date fictive generate în aplicație. Instrumente Apple din Xcode 27.2, inclusiv XCTest, XCUIAutomation, Simulator, simctl și xcresulttool, sub acordul Xcode și Apple SDKs. Scriptul folosește plutil din macOS și biblioteca standard Python 3.9.6 (licența PSF). Fără pachete externe.

Extensia testului, verificarea exportului și documentația au fost scrise cu OpenAI Codex (GPT-6.3 Astra) după [panou](../../web/app.js), [Orbită](../../web/orbit.js) și [pagina comună](../../web/index.html) din acest proiect la `19cda99`. Pentru verificările locale am folosit [Swift 6.1.2 pentru Ubuntu 24.04](https://www.swift.org/install/linux/tarball/) (Apache 2.0 cu excepția Swift Runtime Library), Node.js 26.14.0 (MIT), Python 3.12.3 (PSF), [utilitarul local de simulare](../../tests/ui/chrome.mjs) și Google Chrome 158.0.8127.107 (licența Google Chrome). Datele de probă sunt fictive. Extensia nu adaugă dependențe aplicației.
