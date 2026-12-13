# Hartă SOS pe MacBook · exercițiu prin Bluetooth

Operatorul vede în Chrome alertele de exercițiu primite prin Bluetooth. Harta arată un singur punct primit de la participant, cu precizia estimată. **Poziție după SOS** indică o completare ulterioară și întârzierea, fiindcă persoana s-a putut deplasa. Exercițiul nu contactează serviciile de urgență.

## Pregătirea hărții

În [probele cu Motorola și Sunmi](../../docs/PROBE.md#un-singur-sos-pe-motorola-și-poziția-pe-mac) am verificat punctul pe harta locală atât înainte, cât și după preluarea cazului.

Actualizează întâi stația, inclusiv serviciul local, consola și paginile din Chrome. O stație care știe numai repere ignoră cererea geografică. O stație care recunoaște deja punctul de la SOS, dar nu cunoaște completarea, poate prelua alerta și ignoră punctul ulterior. Vezi [compatibilitatea](../../docs/TRANSPORT.md#un-punct-după-sos).

Pregătește o singură dată harta din rădăcina proiectului. Descărcarea inițială necesită internet.

```sh
python3 -B network/mac/maps/prepare.py
```

[Utilitarul](maps/prepare.py) descarcă OpenLayers și extrasul vectorial România de la Geofabrik. Scrie în `build/offline-map/` străzile pentru București și împrejurimi. Poți pregăti alt dreptunghi inclus în extras cu `--bounds VEST SUD EST NORD` în grade sau toată țara cu `--all`. Cu fișierele deja descărcate folosește `--source CALE.mbtiles --ol CALE.tgz`. Pentru o altă pregătire folosește `--output` cu un director nou. Pe calculatorul de prezentare păstrează pachetul complet în `build/offline-map/` înainte de a porni serviciul.

În timpul exercițiului, [serviciul](maps/atlas.py) livrează străzi, stiluri și biblioteci numai de pe Mac. Nu trimite coordonatele la un furnizor. Fără pachet sau în afara zonei lui, citește coordonatele din fișă. La selectarea unui caz fără punct, harta revine la vederea de ansamblu, fără marcaj sau mesaj despre absența poziției. Centrul hărții nu indică locul participantului.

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

Păstrează aplicația nativă și serviciul Python pornite. Verifică **Bluetooth · Releu conectat** în Chrome. În caz de ezitare, **Listă** deschide aceeași rundă la `/chrome#bluetooth`, iar **Hartă SOS** revine la plan. Nu deschide o altă consolă de operator. Închiderea sau reîncărcarea hărții nu șterge cazurile. Dacă vezi **Stație indisponibilă**, așteaptă restabilirea afișării și verifică numărul cazului. Dacă apare **Preluare neconfirmată**, consultă starea înainte de a apăsa din nou. Comanda poate fi deja înregistrată.

### Configurare opțională pe bancul USB

Pentru o rundă fără cazuri deschise, `--participant-a` se poate adăuga la comanda nativă de demonstrație. [Utilitarul](participant.py) cere exact perechea autorizată din [proba USB](../../tests/devices/chain/README.md), Motorola edge 50 ultra și o Sunmi V2, plus ADB în PATH. Pe Motorola selectează câmpul gol al codului din formularul **Participant**. Codul A trece local prin intrarea standard. Utilitarul verifică formularul, introduce valoarea și apasă **Continuă**. Nu pornește o alertă. Pe un telefon deja pregătit omite opțiunea și păstrează runda.

## Demonstrație de un minut

1. Lângă Mac alege pe o singură Sunmi **Automat → Capăt → Mac BLE**. Pe celelalte alege **Automat → Releu → Dispecerat**. Pornește releele și semnalul luminos. Etichetele T1–T3 sunt pentru identificare. [Pregătirea tabletelor](../../chain/README.md) explică permisiunile. Scoate cablurile dacă dorești să arăți funcționarea pe baterie.
2. Pe telefon verifică **Bluetooth** și **Traseu Bluetooth · Automat**. Pe Android ține apăsat **SOS** două secunde. Dacă Android cere permisiunea, permite localizarea în timpul utilizării. Telefonul include automat poziția disponibilă. Pe tabletele traversate, verde înseamnă mesaj și albastru răspuns. Citirea unei culori confirmă doar evenimentul local.
3. Verifică noul număr de caz pe hartă și **Alertă primită** pe telefon. Selectează cazul după număr când apar mai multe în același loc. Poți prelua cazul imediat. Dacă poziția întârzie, telefonul o caută cel mult 30 s. Ține aplicația deschisă pe telefon pentru ca [punctul pregătit](../../docs/adr/0006-punctul-la-reconectare.md) să poată fi trimis până la două minute de la SOS. Punctul poate apărea pe aceeași fișă chiar după preluare. Cercul arată precizia estimată. Vechimea punctului la citire și întârzierea față de SOS sunt durate diferite. Telefonul nu transmite un traseu.
4. Apasă **Preiau cazul** pentru numărul dorit. Verifică **Alertă preluată** pe telefon. Cronometrul de pe Mac măsoară reacția operatorului. Duratele de pe telefon includ răspunsul de întoarcere.
5. Pentru următoarea demonstrație apasă pe telefon **Altă probă**. Dacă ai primit doar prima confirmare, **Înapoi la SOS** oprește încercarea pe telefon și păstrează cazul pe Mac. Înainte de o nouă trimitere, **Vezi alerta anterioară** permite revenirea la ea. Nu ai nevoie de o nouă înscriere la fiecare SOS.

Pentru verificarea A/B, trimite două alerte din același loc, de pe telefoane cu coduri diferite. După ambele primiri întrerupe legătura. Preia numai A. La revenire, verifică preluarea pe A, doar primirea pe B și exact două cazuri noi pe Mac. Repetă cu B ales. La sfârșitul exercițiului, dacă dorești ștergerea întregii runde, folosește **Resetare** în fereastra nativă și confirmă. Alege **Schimbă stația sau rolul** pe telefoane și reconfigurează-le în privat.

## Legătura și limitele ei

- [Aplicația Mac](Operator.m) folosește [CoreBluetooth](radio/README.md) pentru ultimul segment. WebKit păstrează cazurile, inclusiv coordonatele primite, și înscrierile în stocarea locală până la resetare. Protejează ecranul și profilul Mac. Alertele se validează în [Mesh](../../web/mesh.js). [Răspunsul imediat](../fast/README.md) după preluare completează reîncercările telefonului. Acceptarea în coada Mac nu garantează livrarea.
- [Serviciul local](screen.py) transmite [hărții](board.js) și [listei](screen.js) fișele afișate, starea radioului și numărul cazurilor. În sens invers acceptă o singură comandă de preluare în așteptare, pentru o fișă deschisă, timp de 1,5 s. După două secunde fără stare nouă, serviciul refuză comenzile. În Chrome verifică revenirea stării după orice avertisment. Cât timp aplicația nativă e disponibilă, o preluare poate fi înregistrată chiar dacă legătura cu releul este întreruptă.
- [Harta și lista](continuity/README.md) abandonează un schimb după 1,4 s și reiau citirea. Nicio preluare nu se repetă automat. O publicare poate conține cel mult 4.096 de fișe și cel mult 1 MiB cu tot cu texte și poziții. La prima limită depășită afișarea nu mai primește runda. Cazurile rămân la stație. Dacă modulul de hartă lipsește, poți citi punctul primit din fișă și poți prelua cazul.
- Dacă pagina WebKit se închide sau nu mai răspunde, [aplicația nativă](relaunch/README.md) încearcă să o redeschidă în același profil. Păstrează serviciul Python pornit pe aceeași adresă. Verifică numărul de cazuri și legătura după revenire.
- Codurile rămân în pagina privată WebKit, ascunse în modul mentor. Chrome primește doar datele fișelor de exercițiu și identificatori temporari ai comenzilor. Folosește un calculator de încredere. Serviciul local nu separă utilizatorii aceluiași calculator.
- La pierderea legăturii, stația caută din nou capătul. Cât timp telefonul încearcă, permite-i să retransmită. După expirarea celor 120 s, **Reia aceeași alertă** păstrează identitatea cazului. Un reper vizibil pe Mac nu dovedește că a ajuns confirmarea înapoi la participant.
- [Probele fizice](../../docs/PROBE.md#dispecerat-mac-prin-bluetooth) și [probele de stabilitate simulate](stability/README.md) au limite diferite. Numărul de POS-uri traversate se verifică prin jurnale corelate. O hartă de exercițiu nu arată traseul radio.

## Verificare și surse

Din rădăcina proiectului, pe Linux, `./tests/run.sh --browser` include [serviciul](../test_network.py), [interfața reală și ambele alegeri A/B](../test_browser.cjs) cu transport simulat, [protocolul C](radio/tests/radio.test.cjs), [revenirea pe Android simulat](../../chain/tests/recovery/README.md), [verificările din repaus](radio/resume/README.md), [reluarea paginii](relaunch/README.md) și [recepția a două alerte după 1.000 de cazuri](continuity/README.md).

Radu a descris rolurile, culorile și folosirea poziției de la SOS. OpenAI Codex (GPT-6.3 Astra) a scris în proiect integrarea macOS, pregătirea și serviciul hărții, [stilul stradal](maps/streets.js), interfețele, testele și documentația. Probele automate folosesc puncte sintetice.

- Date © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. Extras [Geofabrik România](https://download.geofabrik.de/europe/romania.html), [Shortbread 1.0](https://shortbread-tiles.org/schema/1.0/), MBTiles vectorial cu zoom maxim 14. Descărcarea din 12 decembrie 2026 a avut SHA-256 `2b1341a35bc0842ef7e4c3bba9401f8f736effc545df6fac2a0a03450e991307`. Furnizorul actualizează extrasul. Scriptul păstrează geometriile din zona selectată și metadatele sursei. Baza extrasă rămâne sub ODbL 1.0.
- [OpenLayers](https://openlayers.org/) 10.11.0, licență BSD-2-Clause. [Arhiva npm](https://registry.npmjs.org/ol/-/ol-10.11.0.tgz) este verificată prin SHA-256. JavaScript, CSS și textul licenței se păstrează local. Pachetul se pregătește separat de sursele Git.

Pe Mac au fost folosite Apple Clang 16.0.0, macOS SDK 15.2, Cocoa, WebKit și CoreBluetooth (licența Xcode și a SDK-urilor Apple), Python 3.9.6 (PSF License Version 2), Google Chrome 158.0.8127.108 (licența Google Chrome) și, pentru control USB, Android Platform Tools 37.0.3 (Android SDK License). Pe Linux, [inventarul probelor](../../tests/OFFLINE.md#surse-și-contribuții) acoperă inclusiv Python 3.12.3, Node.js 26.14.0 și Google Chrome 158.0.8127.107. Instrumentele rămân instalate local.
