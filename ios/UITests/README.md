# Proba iPhone cu două alerte

Pe Mac Mini, în copia temporară cu directoarele `ios/` și `web/` alăturate, rulează din rădăcina copiei comanda de mai jos. Alege un director de rezultate care încă nu există.

```sh
/usr/bin/python3 ios/UITests/run.py rezultat
```

Scriptul adaugă ținta de test și o include în schema Voost numai în copia temporară a proiectului Xcode. Creează un iPhone 17 cu iOS 27.2 și rulează un singur test, fără execuții paralele. La terminarea comenzii Xcode, inclusiv în caz de eșec, oprește și șterge simulatorul creat folosind identificatorul întors de `simctl create`. Proiectul de test și fișierele de compilare se șterg la ieșirea din script.

Deschide `rezultat/Voost.xcresult` în Xcode pentru detaliile probei. La succes găsești și capturile exportate în `rezultat/captures/`. Testul folosește doar comenzile și textele expuse de aplicație prin interfața de accesibilitate. Verifică poziția fiecărei confirmări în secțiunea telefonului respectiv. Capturile numerotate arată momentele următoare.

- 01–04. La pornire alegi **Simulare locală**. A și B trimit din același loc fictiv, fără releu. Dispeceratul are zero cazuri.
- 05–07. După pornirea releului ambele telefoane confirmă primirea. Cu releul oprit, operatorul preia doar A. Ambele telefoane afișează în continuare doar primirea.
- 08–10. La reconectare, A confirmă preluarea, B doar primirea. Dispeceratul păstrează două cazuri, unul preluat. Stările se păstrează la închiderea și redeschiderea aplicației.
- 11–13. Confirmi **Șterge** în dialogul nativ. Revii la alegerea rolului, iar o nouă simulare începe cu ambele formulare și zero cazuri.

Aplicația și pagina din WKWebView rulează în iOS Simulator. Participanții, dispeceratul, releul și întreruperea sunt simulate pe un singur ecran. Proba nu măsoară latențe radio și nu verifică Bluetooth sau telefoane fizice.

## Rezultat din 12 decembrie 2026

Pe Mac Mini, testul a trecut pe iPhone 17 în simulatorul iOS 27.2 pentru sursele aplicației și paginii comune de la `dd2e34e` și `91378e4`. La fiecare probă cu versiunea finală a testului am verificat un test trecut, zero eșecuri, zero omisiuni și 18 capturi. Rezumatul Xcode se salvează în `rezultat/summary.json`.

Prima încercare de automatizare a depășit cele 120 de secunde disponibile pentru reconectare din cauza derulărilor repetate. Aplicația a afișat expirarea pe ambele telefoane. Am ajustat derularea în test și am lăsat timp pentru afișarea completă a tranzițiilor înainte de capturi.

## Surse și contribuții

Test și script create în acest repo cu OpenAI Codex (GPT-6.3 Astra), după scenariul din [ghidul iPhone](../README.md), [interfața iOS](../Voost/VoostApp.swift) și [pagina comună](../../web/app.js) de la `dd2e34e`. Date fictive generate în aplicație. Instrumente Apple din Xcode 27.2, inclusiv XCTest, XCUIAutomation, Simulator, simctl și xcresulttool, sub acordul Xcode și Apple SDKs. Scriptul folosește plutil din macOS și biblioteca standard Python 3.9.6 (licența PSF). Fără pachete externe.
