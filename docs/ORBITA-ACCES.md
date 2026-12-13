# Orbită · cum trimit și cum revin la probă?

Deschide [pagina locală](../web/index.html) în Chrome și alege **Deschide Orbită · A**. În aplicație, alege mai întâi **Simulare locală**. Verifică marcajele **Exercițiu** și **Simulare**. Folosește doar repere fictive. Exercițiul nu contactează serviciile de urgență.

- **Ține apăsat SOS timp de 2 secunde.** Dacă ridici degetul sau îl glisezi în afara cadranului înainte de termen, trimiterea se anulează. După două secunde de apăsare continuă, telefonul încearcă să trimită alerta. Poți ridica degetul când apare **Aștept confirmarea**.
- **Trimite în doi pași** deschide un dialog cu detaliile alertei. Selecția inițială este **Renunță**. Doar **Trimite alerta SOS** confirmă trimiterea din dialog.
- **Din tastatură**, folosește Tab sau Shift+Tab pentru deplasare și Enter sau Spațiu pentru activare. Pe SOS, activarea din tastatură deschide același dialog. Escape închide dialogul și readuce selecția pe butonul de pornire.
- **Înapoi la probă** readuce panoul aceleiași runde dintr-o singură atingere. Încercarea continuă. Pentru a șterge runda, apasă **Resetare** și confirmă ștergerea.

## Un singur buton pe Android prin Bluetooth

În modul **Participant** cu **Doar Bluetooth**, ține apăsat **SOS** două secunde. Pentru trimitere cu tastatura, apasă Enter pe același buton, apoi alege **Trimite SOS** sau **Renunță**. Android poate cere permisiunea de localizare. Ține aplicația în prim-plan. Telefonul poate căuta un punct în primele 30 s și îl poate trimite pe același caz până la două minute de la SOS. Poți opri separat căutarea sau trimiterea poziției.

Pe [Motorola, în cazurile #48 și #49](PROBE.md#un-singur-sos-pe-motorola-și-poziția-pe-mac), am folosit Enter pentru deschidere și o atingere pe **Trimite SOS** pentru confirmare. Utilizarea cu TalkBack rămâne de verificat.

## Proba cu două alerte în simulare

1. Lasă releul oprit. Pe A, întrerupe o apăsare SOS, așteaptă peste două secunde și verifică dacă poți încă trimite. Ține apoi SOS apăsat până apare **Aștept confirmarea**. Ridică degetul și atinge o singură dată **Înapoi la probă**.
2. Pe B, alege același reper. Deschide **Trimite în doi pași**, renunță, apoi repetă și confirmă. Ambele telefoane așteaptă confirmarea. Dispeceratul are zero cazuri.
3. Pornește releul. Când vezi primirea pe ambele telefoane, oprește releul și preia doar cazul A. În Orbită, fiecare telefon arată **Alertă primită** și **Preluare neconfirmată**.
4. Repornește releul. A arată **Alertă preluată**, B rămâne la **Alertă primită**. Panoul arată **2 cazuri · 1 preluat**. Preluarea confirmă acțiunea operatorului. Sosirea unei echipe rămâne neconfirmată.

## Verificări locale din 12 decembrie 2026

Din rădăcina proiectului, prima comandă rulează [probele Orbită](../tests/ui/orbit.test.mjs). A doua le include în suita pentru interfață și mesaje.

```sh
node --test tests/ui/orbit.test.mjs
node --test tests/mesh.test.cjs tests/ui/*.test.mjs
```

Au trecut toate cele 27 de teste pe Linux. Probele noi verifică butonul nativ și eticheta exactă, dialogul, revenirea selecției, anularea atingerii și rezultatul A/B de mai sus. La ridicarea degetului după SOS, versiunea inițială din Chrome producea și un clic pe lista de confirmări. După corecție, lista nu a mai primit acel clic. Am simulat separat lipsa clicului generat de browser la prima atingere pe **Înapoi la probă**. Panoul s-a deschis o singură dată.

Am făcut și verificări separate de suita de mai sus, prin Chrome DevTools Protocol.

- În arborele de accesibilitate Chrome a apărut un singur buton cu numele exact **Trimite în doi pași**. Am verificat cu taste simulate deschiderea dialogului, Escape, **Renunță**, confirmarea explicită și întoarcerea la panou.
- Cu [puntea JavaScript din aplicația iOS](../ios/Voost/VoostApp.swift) și un substitut pentru gestionarul WebKit, am ținut SOS 2,5 s la 320 × 640, 390 × 852 și 402 × 874 px. La 1,8 s formularul era încă disponibil. În toate cele trei probe, o singură atingere obișnuită pe **Înapoi la probă** a readus panoul.

[Proba Node de pornire](../ios/Tests/exercise.cjs) a trecut cu DOM simulat și un transport temporar care întoarce pachetul primit. Aici nu s-a executat codul Swift. Toate telefoanele, atingerile, releul și întreruperile au fost simulate pe calculator. Nu am verificat VoiceOver, WKWebView, Bluetooth, IP sau dispozitive fizice.

**Verificat după integrare pe Mac Mini.** [Proba iPhone](../ios/UITests/README.md) a trecut pe iPhone 17 simulat, iOS 27.2, cu pagina și aplicația de la `8b2de6b`. În WKWebView am cerut tipul `Button` și eticheta exactă **Trimite în doi pași**. După SOS am atins **Înapoi la probă** o singură dată. Panoul s-a deschis din prima, iar jurnalul nu conține `Orbită · repet atingerea`. Am verificat 32 de capturi exportate. VoiceOver și comportamentul pe iPhone fizic rămân de verificat.

## Surse și contribuții

OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect corecțiile din [Orbită](../web/orbit.js) și [stiluri](../web/orbit.css), cele două probe suplimentare și ghidul. Punctul de plecare a fost versiunea `bb1c137`, cu observațiile [probei iOS](../ios/UITests/README.md), [panoul comun](../web/app.js), [utilitarul Chrome](../tests/ui/chrome.mjs) și datele fictive din [simulator](../web/mesh.js).

Am folosit local Node.js 26.14.0 (MIT, cu licențele componentelor incluse) și Google Chrome 158.0.8127.107 (licența Google Chrome). Aceste instrumente nu se redistribuie. Produsul nu are dependențe noi.
