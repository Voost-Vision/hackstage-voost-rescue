# Hartă SOS pe MacBook · exercițiu prin Bluetooth

Un operator vede în Chrome alertele primite prin Bluetooth și preia cazul ales. Folosește numai repere și poziții fictive. Exercițiul nu contactează serviciile de urgență.

## Pornește stația

Pe Mac, din rădăcina proiectului, cu instrumentele de dezvoltare Apple, Python 3 și Google Chrome instalate local, deschide două terminale. În primul, compilează o dată aplicația și pornește serviciul de afișare.

```sh
bash network/mac/build.sh
python3 -B network/mac/screen.py
```

[Compilarea](build.sh) creează un pachet nou, semnat local. La următoarea pornire rulează doar comanda Python. Pentru o altă compilare indică drept argument un nume nou terminat în `.app`. Serviciul folosește doar `127.0.0.1:8788`, pe același calculator. Oprește întâi orice altă stație care ocupă acel port. Acest mod nu deschide portul 8787 pentru alerte IP.

La **prima configurare** pornește în al doilea terminal aplicația cu `--bluetooth`. Permite accesul la Bluetooth și arată în privat fiecărui participant numai codul său de exercițiu. În Voost alege **Participant**, introdu codul pe telefon și apasă **Continuă**. Alege **Doar Bluetooth** dacă există deja o adresă IP. Închide fereastra privată după configurare și înaintea primului SOS.

```sh
"build/mac/Voost Dispecerat.app/Contents/MacOS/Operator" --bluetooth
```

Pentru **demonstrație**, pe același cont și cu același pachet, pornește o singură dată stația cu `--mentor` și deschide harta. Dacă stația rulează deja în acest mod, execută doar ultima linie.

```sh
"build/mac/Voost Dispecerat.app/Contents/MacOS/Operator" --bluetooth --mentor &
open -a "Google Chrome" 'http://127.0.0.1:8788/harta#bluetooth'
```

Păstrează aplicația nativă și serviciul Python pornite. Verifică **Bluetooth · Releu conectat** în Chrome. În caz de ezitare, **Listă** deschide aceeași rundă la `/chrome#bluetooth`, iar **Hartă SOS** revine la plan. Nu deschide o altă consolă de operator. Închiderea sau reîncărcarea hărții nu șterge cazurile.

### Configurare opțională pe bancul USB

Pentru o rundă fără cazuri deschise, `--participant-a` se poate adăuga la comanda nativă de demonstrație. [Utilitarul](participant.py) cere exact perechea autorizată din [proba USB](../../tests/devices/chain/README.md), Motorola edge 50 ultra și o Sunmi V2, plus ADB în PATH. Pe Motorola selectează câmpul gol al codului din formularul **Participant**. Codul A trece local prin intrarea standard. Utilitarul verifică formularul, introduce valoarea și apasă **Continuă**. Nu pornește o alertă. Pe un telefon deja pregătit omite opțiunea și păstrează runda.

## Demonstrație de un minut

1. Lângă Mac alege pe o singură Sunmi **Automat → Capăt → Mac BLE**. Pe celelalte alege **Automat → Releu → Dispecerat**. Pornește releele și semnalul luminos. Etichetele T1–T3 sunt pentru identificare. [Pregătirea tabletelor](../../chain/README.md) explică permisiunile. Scoate cablurile dacă dorești să arăți funcționarea pe baterie.
2. Pe telefon verifică **Bluetooth** și **Traseu Bluetooth · Automat**. Ține apăsat **SOS** două secunde. Pe tabletele traversate, verde înseamnă mesaj și albastru răspuns. Citirea unei culori confirmă doar evenimentul local.
3. Verifică noul număr de caz pe hartă și **Alertă primită** pe telefon. Selectează cazul după număr când apar mai multe în același loc. **Mărește zona** păstrează punctul. Planul fixează poziția fictivă transmisă odată cu SOS-ul și indică incertitudinea. Când există doar reperul, marcajul scrie **REPER**. Stația nu primește o poziție GPS sau deplasarea ulterioară.
4. Apasă **Preiau cazul** pentru numărul dorit. Verifică **Alertă preluată** pe telefon. Cronometrul de pe Mac măsoară reacția operatorului. Duratele de pe telefon includ răspunsul de întoarcere.
5. Pentru următoarea demonstrație apasă pe telefon **Altă probă**. Dacă ai primit doar prima confirmare, **Înapoi la SOS** oprește încercarea pe telefon și păstrează cazul pe Mac. Înainte de o nouă trimitere, **Vezi alerta anterioară** permite revenirea la ea. Nu ai nevoie de o nouă înscriere la fiecare SOS.

Pentru verificarea A/B, trimite două alerte din același loc, de pe telefoane cu coduri diferite. După ambele primiri întrerupe legătura. Preia numai A. La revenire, verifică preluarea pe A, doar primirea pe B și exact două cazuri noi pe Mac. Repetă cu B ales. La sfârșitul exercițiului, dacă dorești ștergerea întregii runde, folosește **Resetare** în fereastra nativă și confirmă. Alege **Schimbă stația sau rolul** pe telefoane și reconfigurează-le în privat.

## Legătura și limitele ei

- [Aplicația Mac](Operator.m) folosește [CoreBluetooth](radio/README.md) pentru ultimul segment. WebKit păstrează cazurile și înscrierile în stocarea locală. Alertele se validează în [Mesh](../../web/mesh.js). [Răspunsul imediat](../fast/README.md) după preluare completează reîncercările telefonului. Acceptarea în coada Mac nu garantează livrarea.
- [Serviciul local](screen.py) transmite [hărții](board.js) și [listei](screen.js) fișele afișate, starea radioului și numărul cazurilor. În sens invers acceptă o singură comandă de preluare în așteptare, pentru o fișă deschisă, timp de 1,5 s. După două secunde fără stare nouă, serviciul refuză comenzile. În Chrome verifică revenirea stării după orice avertisment. Cât timp aplicația nativă e disponibilă, o preluare poate fi înregistrată chiar dacă legătura cu releul este întreruptă.
- Codurile rămân în pagina privată WebKit, ascunse în modul mentor. Chrome primește doar datele fișelor de exercițiu și identificatori temporari ai comenzilor. Folosește un calculator de încredere. Serviciul local nu separă utilizatorii aceluiași calculator.
- La pierderea legăturii, stația caută din nou capătul. Cât timp telefonul încearcă, permite-i să retransmită. După expirarea celor 120 s, **Reia aceeași alertă** păstrează identitatea cazului. Un reper vizibil pe Mac nu dovedește că a ajuns confirmarea înapoi la participant.
- [Probele fizice](../../docs/PROBE.md#dispecerat-mac-prin-bluetooth) și [probele de stabilitate simulate](stability/README.md) au limite diferite. Numărul de POS-uri traversate se verifică prin jurnale corelate. O hartă de exercițiu nu arată traseul radio.

## Verificare și surse

Din rădăcina proiectului, pe Linux, `./tests/run.sh --browser` include [serviciul](../test_network.py), [interfața reală și ambele alegeri A/B](../test_browser.cjs) cu transport simulat, [protocolul C](radio/tests/radio.test.cjs) și [revenirea pe Android simulat](../../chain/tests/recovery/README.md).

Radu a descris rolurile, culorile și folosirea hărții. OpenAI Codex (GPT-6.3 Astra) a scris în proiect integrarea macOS, serviciul de afișare, harta SVG, grila de exercițiu, interfețele, testele și documentația. Pozițiile se obțin din valorile fictive din Mesh. Fără hărți, fonturi, date geografice sau biblioteci descărcate.

Pe Mac au fost folosite Apple Clang 16.0.0, macOS SDK 15.2, Cocoa, WebKit și CoreBluetooth (licența Xcode și a SDK-urilor Apple), Python 3.9.6 (PSF License Version 2), Google Chrome 158.0.8127.108 (licența Google Chrome) și, pentru control USB, Android Platform Tools 37.0.3 (Android SDK License). Pe Linux, [inventarul probelor](../../tests/OFFLINE.md#surse-și-contribuții) acoperă inclusiv Python 3.12.3, Node.js 26.14.0 și Google Chrome 158.0.8127.107. Instrumentele rămân instalate local.
