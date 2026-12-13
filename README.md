# Voost Rescue Mesh

**Voost Vision** · HACKSTAGE 2026 · Live & Festivals

**Cum ceri ajutor la un festival fără să-ți lași prietenul singur?**

Lângă scenă, prietenului tău i se face rău. În zgomotul mulțimii, nimeni nu te aude strigând. Telefonul nu are semnal mobil.

Cu **Voost Rescue Mesh**, ții apăsat **SOS** două secunde. Telefoanele voluntarilor din mulțime pot duce alerta prin Bluetooth până la dispeceratul festivalului, fără internet. Pe telefon afli mai întâi că mesajul a ajuns, apoi că un operator a preluat cazul.

**[Descarcă versiunea stabilă (.zip)](https://github.com/Voost-Vision/hackstage-voost-rescue/releases/download/hackstage-2026/Voost-Rescue-Mesh-stabil.zip)** · [Film de prezentare](#film-de-prezentare) · [Simulare 3D în browser](https://voost-rescue-studio.ioan-cristian427.workers.dev/festival#sos) · [Probe pe aparate reale](#ce-am-verificat-pe-aparate-reale) · [Voost X · cod public](https://github.com/Voost-Vision/hackstage-voost-x-alex)

**Dacă nu poți folosi telefonul**, poți ridica brațele în X deasupra capului. **Voost X**, al doilea prototip al echipei, folosește AI pentru a semnala personalului unde și când apare gestul în imaginile camerelor, fără recunoaștere facială.

<p align="center">
  <img src="docs/juriu/sos.png" width="32%" alt="Telefonul A la Arcul de Mentă. Butonul SOS se ține apăsat două secunde.">
  <img src="docs/juriu/primita.png" width="32%" alt="Alertă primită. Dispeceratul a primit mesajul, iar preluarea încă nu este confirmată.">
  <img src="docs/juriu/preluata.png" width="32%" alt="Alertă preluată. Telefonul A a primit și confirmarea operatorului.">
</p>

*Același telefon în trei momente ale simulării locale.*

> **Prototip de exercițiu.** Aplicația nu contactează 112. Preluarea confirmă că un operator și-a asumat cazul. Sosirea unei echipe rămâne neconfirmată.

## Film de prezentare

[![Cadru din filmul Voost Rescue Mesh. Confirmarea preluării se întoarce prin mulțime.](docs/juriu/film-prezentare.jpg)](https://github.com/Voost-Vision/hackstage-voost-rescue/releases/download/hackstage-2026/Voost-Rescue-Mesh-60s.mp4)

[Descarcă filmul „Rămân cu tine” (.mp4)](https://github.com/Voost-Vision/hackstage-voost-rescue/releases/download/hackstage-2026/Voost-Rescue-Mesh-60s.mp4) · 60 s · Subtitrat în română

## Cum ajunge un SOS prin mulțime

- **Participantul** ține apăsat [**SOS** două secunde](docs/adr/0005-un-singur-sos.md). Pe Android, prin Bluetooth, alerta pleacă imediat, cu poziția disponibilă dacă există permisiune. Dacă lipsește punctul, telefonul cere permisiunea când e nevoie și poate căuta un singur punct în primele 30 de secunde.
- **Voluntarul** își poate activa telefonul ca releu. Acesta transmite mesajul criptat mai departe, fără să afișeze motivul sau poziția. Organizatorul poate instala și relee proprii.
- **Operatorul** vede cazuri distincte chiar când două persoane trimit din același loc. Poate prelua orice caz imediat. [Harta offline](network/mac/README.md) arată punctul primit și precizia estimată. Un punct obținut mai târziu apare ca **Poziție după SOS**, cu întârzierea, fiindcă persoana s-a putut deplasa.

Dacă legătura se întrerupe, telefonul păstrează [ultima stare confirmată](docs/adr/0001-primire-si-preluare.md) și reîncearcă până la 120 de secunde de la SOS. **Fără confirmare** înseamnă că încă nu știm dacă mesajul a ajuns. Butonul **Reia aceeași alertă** păstrează același caz.

Ține aplicația deschisă. Dacă poziția a apărut după SOS, telefonul poate trimite [același punct la reconectare](docs/adr/0006-punctul-la-reconectare.md), până la două minute de la SOS. Verifică separat în **Jurnal SOS** dacă dispeceratul l-a confirmat. Poți apăsa **Oprește trimiterea poziției** fără să oprești alerta.

<details>
<summary>Vezi pe harta operatorului cum apar două alerte din același punct</summary>

![Dispeceratul cu două cazuri suprapuse pe hartă. A este preluat, B așteaptă în continuare.](docs/juriu/dispecerat.png)

[Probă în Chrome](network/test_browser.cjs) cu alerte și coordonate fictive pe harta offline din București. Date © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), prin Geofabrik.

</details>

## Două alerte, o singură preluare

[Intră în festivalul 3D](https://voost-rescue-studio.ioan-cristian427.workers.dev/festival#sos) și joacă rolul operatorului într-un browser cu WebGL 2.

1. Apasă **SOS în mulțime** de două ori. Așteaptă să vezi **Alertă primită** pe ambele telefoane.
2. Selectează **SOS A**, oprește **Releu** și apasă **Preiau cazul A**. Tu ai preluat cazul, dar niciun telefon nu a aflat încă.
3. Pornește din nou **Releu**. Pe A apare **Alertă preluată**. Pe B rămâne **Alertă primită**. La dispecerat sunt tot două cazuri.

[![Simularea 3D a festivalului. Traseul alertei A trece prin mulțime până la cortul medical M1. Operatorul poate prelua cazul.](docs/juriu/festival.jpg)](https://voost-rescue-studio.ioan-cristian427.workers.dev/festival#sos)

*În [modelul 3D](festival/exercitiu/README.md), publicul, corturile și incidentele sunt fictive. Traseul ilustrează schimbul de mesaje. Distanțele și timpii din model nu estimează acoperirea Bluetooth.*

## Ce am verificat pe aparate reale

| Probe din 12–13 decembrie 2026 | Rezultate observate |
| --- | --- |
| [Trei alerte de pe Motorola cu poziția pe Mac](docs/PROBE.md#trei-alerte-de-pe-motorola-cu-poziția-pe-mac) | La #53 poziția a sosit în SOS. La #52 și #54, punctul a completat aceeași fișă după preluare. La #54 telefonul a confirmat primirea după **2,379 s**, preluarea după **2,832 s** și poziția după **3,733 s**. |
| [Un singur SOS pe Motorola și poziția pe Mac](docs/PROBE.md#un-singur-sos-pe-motorola-și-poziția-pe-mac) | La #47 și #50 telefonul a inclus punctul direct. La #48 și #49 a completat aceeași fișă. La #49 telefonul a confirmat preluarea după **3,638 s** și punctul după **4,239 s**. |
| [Confirmarea pe Motorola](docs/PROBE.md#două-relee-automate-și-confirmarea-pe-motorola) | În cazul nr. 20, telefonul a afișat primirea după **2,8 s** și preluarea după **6,3 s** de la SOS. Al doilea timp include reacția operatorului. Mesajul a plecat fără locație. |
| [Poziție reală la SOS](docs/PROBE.md#contactul-cu-stația-și-primul-sos-cu-poziție-reală--12-decembrie-2026) | În cazul nr. 17, dispeceratul a primit punctul de pe Motorola, cu o precizie estimată de telefon de **±8 m**. Harta stradală a fost disponibilă local. Telefonul a confirmat și preluarea. |
| [Motorola → trei relee Sunmi → MacBook](docs/PROBE.md#traseu-impus-și-retur-demonstrat) | În cazul nr. 3, telefonul a confirmat primirea după **3,4 s** și preluarea după **294,1 s** de la trimitere. Al doilea timp include pauza, reacția operatorului și reluarea. |
| [Mod avion, Wi-Fi oprit, Bluetooth reactivat](docs/PROBE.md#modul-avion-pe-participant-și-la-capăt) | În cazul nr. 7, cu aceste setări pe Motorola și pe ultimul releu, primirea s-a confirmat în **2,1 s**. Operatorul nu a preluat cazul în cele 120 s de observație. |
| [Două dispozitive, un singur caz preluat](docs/PROBE.md#două-alerte-de-pe-două-aparate-o-singură-preluare-pe-calculator) | A a transmis prin Bluetooth către B. B a trimis ambele alerte la calculator prin HTTP pe USB. După reconectare, [A a primit preluarea](docs/probe-ble/after-A.png), [B doar primirea](docs/probe-ble/final-B.png). [Stația a păstrat două cazuri](docs/probe-ble/station.png). |

Într-o [probă fără răspuns](docs/PROBE.md#alegerea-automată-și-proba-fără-răspuns), ultima tabletă indica o conexiune, deși Mac-ul căuta releul. În [altă probă](docs/PROBE.md#t2-regăsește-traseul-și-trece-de-la-doi-pași-la-unul), un releu a găsit o rută după repornirea manuală a Bluetooth. La următoarea întrerupere a trecut singur de la doi pași la unul. Acoperirea într-o mulțime reală rămâne de măsurat. Pe iPhone am verificat fluxul [în simulator](docs/PROBE.md#ios-în-simulator).

În [probele cu T3 la capăt](docs/PROBE.md#schimbarea-capătului-de-la-t1-la-t3), operatorul a preluat cazurile #21–#24. Participantul a confirmat preluarea pe telefon la #21. După #24, stația a pierdut legătura pentru aproximativ 96 de secunde. Remedierile ulterioare au fost testate în simulare și necesită o nouă probă radio.

În [probele #39–#46](docs/PROBE.md#poziția-în-cazurile-3946), stația a primit toate cele opt alerte. Doar prima conținea o poziție. Versiunea folosită atunci cerea o acțiune separată înainte de fiecare SOS și nu putea completa cazul după trimitere. Nu știm de ce a lipsit punctul la fiecare încercare. În cele patru probe ulterioare cu [localizare automată](tests/late-fix/README.md), Motorola avea deja permisiunea precisă. Am verificat [primele dialoguri de permisiune](tests/phone-fix/README.md#probe-în-emulatorul-android) în emulator. Disponibilitatea și precizia poziției depind de telefon și de locul în care se află.

În [exercițiul cu rolurile inversate](docs/PROBA-RELEE-BLE.md), o Sunmi a trimis două alerte fictive prin Motorola. În șapte dintre cele opt runde cu Motorola activ am urmărit toate cele cinci mesaje până la Mac și înapoi. O deconectare a oprit o rundă înainte de trimitere. Numai participantul ales a primit confirmarea preluării. A, B și operatorul au fost roluri pe aceeași Sunmi, iar Mac a întors mesajele prin Bluetooth. Aplicațiile de laborator permit și alegerea automată a traseului. Verificăm în jurnale dacă mesajele au trecut prin fiecare releu sau au găsit o scurtătură. [La circa 24 m în sală](docs/PROBA-RELEE-BLE.md#ce-s-a-întâmplat-în-sală-cu-motorola-pe-baterie), cu un singur releu, a reușit o rundă din cinci de la zero și una din două pe legătura deschisă. Aceste probe nu stabilesc o rază sigură.

[În patru emulatoare Android](docs/PROBE.md#un-punct-obținut-la-timp-ajunge-după-reconectare) am ținut releul oprit peste 40 de secunde de la SOS. În două runde, toate cele patru puncte pregătite la timp au primit confirmare după 53–55 de secunde. Numai telefonul ales a primit preluarea. Într-o rundă separată, B a oprit trimiterea poziției și a primit în continuare preluarea. În alte două runde, [am permis localizarea abia după ce ambele alerte ajunseseră la dispecerat](docs/PROBE.md#permisiunea-acordată-în-pauză). Cele patru poziții s-au confirmat după reconectare, la 72–90 de secunde de la SOS. Radioul și pozițiile erau simulate.

Pentru un [prim pilot](docs/FEZABILITATE-FESTIVAL.md) propunem o zonă delimitată, cu participanți înscriși, relee Android verificate de organizator și un operator la stație. Am măsura câte alerte ajung și câte răspunsuri se întorc după întreruperi.

## Încearcă offline într-un minut

Descarcă [arhiva completă a versiunii stabile](https://github.com/Voost-Vision/hackstage-voost-rescue/releases/download/hackstage-2026/Voost-Rescue-Mesh-stabil.zip), dezarhiveaz-o și deschide `web/index.html` în Chrome. Arhiva include sursele și ghidurile de la predarea HACKSTAGE (`f86714c`), filmul și pagina `demonstratie/Festival-3D-offline.html` pentru Chrome cu WebGL 2. Pentru proba de mai jos ajunge să deschizi pagina 2D.

1. Lasă releul oprit. Alege **Deschide Orbită · A**, ține apăsat **SOS** două secunde și apasă **Înapoi la probă**. La același reper, apasă **Trimite alerta B**.
2. Apasă **Pornește releul**. După ambele confirmări de primire, apasă **Oprește releul**, apoi **Preiau cazul A**.
3. Repornește releul. Verifică preluarea numai pe A și **2 cazuri · 1 preluat** la dispecerat. Apasă **Resetare**, confirmă și repetă alegând B.

[Ghid pentru telefoane și stație](docs/DEMO.md) · [Android](android/README.md) · [iOS](ios/README.md) · [Protocolul alertelor](docs/TRANSPORT.md) · [Teste automate](tests/OFFLINE.md) · [Ce mai avem de verificat](docs/ROADMAP.md)

## Echipa, sursele și contribuțiile AI

**Responsabil de proiect** — Radu

Echipa a stabilit scenariul și deciziile de produs. Radu a condus probele din sală și a operat dispeceratul. OpenAI Codex (GPT-6.3 Astra) a contribuit la cod, interfețe, simulări, teste, configurarea aparatelor, probele autorizate prin USB, analiza jurnalelor, documentație, grafică, animație și muzică. OpenAI Codex (GPT-6.2 Sol) a adăugat [reconectarea Mac la capătul cunoscut și probele aferente](network/mac/radio/README.md), a verificat ghidurile, materialele de prezentare și accesul la fișierele proiectului și a reprodus în simulare [întârzierea confirmărilor când alternează alerta și punctul ulterior](chain/tests/central-resume/README.md) și [întreruperea localizării la primul dialog Bluetooth](tests/phone-fix/README.md). Capturile provin din simulatorul aplicației, din proba hărții și din exercițiul 3D al proiectului.

<details>
<summary>Biblioteci, date, licențe și contribuții pe componente</summary>

- [Terminalele Mesh](web/mesh.js) folosesc Web Crypto. Datele simulatorului sunt fictive. Pentru proba de teren, Codex a implementat [citirea unei poziții Android în prim-plan](tests/phone-fix/README.md), [pachetul geografic](tests/geo-packet/README.md), [probele pe traseu](chain/tests/geo-route/README.md), [jurnalul local](tests/trial-log/README.md) și afișarea offline. Poziția vine numai de la telefonul participantului și rămâne la stație până la resetare.
- Codex a verificat [primele dialoguri de permisiune și revenirea paginii](tests/phone-fix/README.md#probe-în-emulatorul-android) folosind Android Emulator 37.3.10, imaginea Android 13 API 33 x86_64 revizia 2 și Platform Tools 37.0.3, sub licența Android SDK. Pozițiile din emulator sunt fictive. Aceste instrumente rămân separate de aplicație.
- Codex a implementat [revenirea pe primul releu cu acord unic](chain/tests/t1-recovery/README.md), [verificările stației](network/mac/radio/resume/README.md) și [refacerea legăturii Android](chain/tests/central-resume/README.md).
- Pentru [proba cu patru dispozitive virtuale](docs/PROBE.md#revenirea-releului-și-poziția-în-emulator), GPT-6.3 Astra a implementat aici [recuperarea poziției Android](tests/phone-fix/README.md), [reîncercarea scrierilor Bluetooth](android/CENTRAL.md#un-refuz-temporar-și-două-alerte), [trimiterea punctului la reconectare](tests/late-flow/README.md) și [alegerea releului după preluare](android/CENTRAL.md#când-mai-lipsește-doar-confirmarea-poziției). A folosit Android Emulator 37.3.10, Platform Tools 37.0.3 și imaginile Android x86_64 API 33 și 36, revizia 2 (licența Android SDK). Pentru citirea locală a ecranelor simulate a folosit Python 3.12.3 (PSF), [Pillow 10.2.0](https://pypi.org/project/pillow/10.2.0/) (HPND), [Tesseract 5.3.4](https://github.com/tesseract-ocr/tesseract) și [modelul românesc tessdata_fast 4.1.0](https://github.com/tesseract-ocr/tessdata_fast) (Apache-2.0). Pozițiile sunt fictive. Instrumentele de test rămân pe calculator.
- Pentru [exercițiul BLE cu roluri inversate](docs/PROBA-RELEE-BLE.md), GPT-6.3 Astra a creat [terminalul Android](lab/ble-hop/README.md), [releele fixe și automate](lab/ble-route/README.md), [terminalul Mac](lab/ble-mac/README.md), [ecoul Mac](lab/ble-mac-end/README.md), [verificarea traseului](lab/ble-verify/README.md) și [simularea cu vecini mobili](chain/tests/moving-relays/README.md). GPT-6.2 Sol a inventariat rolurile și măsurătorile din acest proiect. Radu a amplasat aparatele. Codex a rulat probele și a extras [rezultatele](docs/probe-ble/) din jurnale. Aplicațiile folosesc alerte fictive, clasele de transport din proiect, Android SDK 33 și 36 și Apple SDK macOS 15.2 cu CoreBluetooth. [Ghidul](docs/PROBA-RELEE-BLE.md#surse-și-limite) indică sursele, licențele și limitele măsurătorilor.
- [Orbită](docs/ORBITA-ACCES.md#surse-și-contribuții), [clientul Android](android/CENTRAL.md#surse-și-contribuții), [releul BLE](android/BLE.md#surse-și-contribuții), [lanțul Sunmi](chain/README.md) și [aplicația iOS](ios/README.md#surse-și-contribuții) folosesc API-urile browserului, Android SDK 33 și Apple SDK pentru iOS 16+.
- [Stația Mac și harta](network/mac/README.md#verificare-și-surse) au fost implementate în proiect cu OpenAI Codex (GPT-6.3 Astra), inclusiv stilul stradal, serviciul de afișare și testele. Harta locală folosește [OpenLayers 10.11.0](https://openlayers.org/) (BSD-2-Clause) și date © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL 1.0), extrasul România [Geofabrik](https://download.geofabrik.de/europe/romania.html) în format Shortbread 1.0. Au folosit Apple Clang 16.0.0, macOS SDK 15.2, Cocoa, WebKit și CoreBluetooth (licența Apple), Python 3.9.6 (PSF License Version 2) și Chrome 158.0.8127.108 (licența Google Chrome). [Capturile fizice și rezultatele](docs/PROBE.md#dispecerat-mac-prin-bluetooth) provin din exercițiile echipei.
- [Stația IP](network/README.md#surse-și-contribuții) a fost testată cu biblioteca standard Python 3.12.3 (PSF License Version 2) și OpenSSL 3.0.13 (Apache-2.0) pentru TLS. Vezi și [consola exclusiv BLE](desktop/README.md#surse-și-contribuții), [laboratorul de mulțime](lab/README.md#limite-și-surse), [fișa de teren](hall/README.md#surse-și-contribuții) și [instrumentele de test](tests/OFFLINE.md#surse-și-contribuții).
- Propunerile pentru [participant](concepts/mobile/README.md#surse-și-limite) și [operator](concepts/operator/README.md#surse-și-contribuții), [recepția SOS](concepts/sos/receptie/README.md#surse-și-contribuții), [galeria](presentation/kit/README.md#surse-și-contribuții), [prezentarea live](presentation/live/README.md#proveniență-și-contribuții), [filmul probei fizice](film/proba/SURSE.md), [Atlas](film/atlas/README.md#surse-versiuni-licențe-și-contribuții), [Cinema](film/cinema/README.md#proveniență-și-contribuții) și [Cinema cu Orbită](film/cinema/orbita/README.md#surse-licențe-și-ai) au inventare separate.
- Pentru prezentarea PDF, OpenAI Codex (GPT-6.3 Astra) a folosit [capturile simulărilor](docs/juriu/), [sigla](presentation/kit/voost.svg) și [jurnalul probelor](docs/PROBE.md) din acest proiect. Pagina a fost exportată în Google Chrome 158.0.8127.107 (licența Google Chrome). Codul QR pentru exercițiul 3D a fost generat cu [Segno 1.6.6](https://github.com/heuer/segno/) (BSD-3-Clause). Aceste instrumente rămân pe calculatorul de lucru.
- [Materialele filmului „Rămân cu tine”](film/multime/README.md#surse-și-contribuții) includ animație și muzică realizate cu OpenAI Codex, voci sintetice și efecte ElevenLabs. Cadrele sunt simulate.
- [Atlasul CAD](cad/README.md#surse-licențe-și-contribuții) folosește datele [documentațiilor publice](cad/project/README.md), hărțile ilustrate, OpenStreetMap și Copernicus. Include analize și reconstrucții realizate în proiect cu OpenAI Codex, Open CASCADE, ezdxf și Three.js. [Studioul CAD și suprapunerea](cad/publicare/README.md) folosesc aceeași geometrie, regia din acest depozit și fundaluri opționale de la furnizori.
- [Studioul 3D](festival/README.md#origine-licențe-și-ai) folosește Three.js 0.180.0 (MIT). [Sursele decorului](festival/SURSE.md) includ observații din filmări publice, ESA WorldCover 2021 v200 (CC BY 4.0), Copernicus Sentinel și repere OpenStreetMap (ODbL 1.0).
- [Metoda de măsurare](bench/README.md) separă reacția operatorului de confirmarea afișată pe telefon. Codex a generat evaluatorul și testele sale cu biblioteca standard Python și exemple fictive create pentru exercițiu.

</details>
