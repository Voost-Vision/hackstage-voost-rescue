# Când poate stația să regăsească tableta de capăt?

**Simulare offline pe `9c898dca03a0fd1b72b509ef40dcf8e20bc4dc0f`.** Au trecut 90 de verificări, inclusiv două care arată o limită. Când Android continuă să raporteze drept conectate ambele aparate dispărute, capătul poate păstra starea veche. În probă, stația și tableta s-au reînregistrat singure după ce Android a corectat lista.

În proba fizică raportată de Radu, T1 pe Android 7.1.1 avea modul avion cu Bluetooth pornit, neschimbat de 25 de minute. Mac și T2 căutau capătul de peste 17 minute. Pe T1, ultima eliberare de ramură nu a fost urmată de o deconectare a stației. Repornirea serviciului T1 a produs trei evenimente de conectare în aceeași milisecundă, fără înregistrări și fără redescoperirea capătului de către Mac. Cauza radio rămâne necunoscută. Nu avem o citire a listei Android din acel moment.

## Cum repeți proba

Din rădăcina proiectului, pe Linux cu JDK 17, Node.js cu Web Crypto și un compilator C11, rulează [scriptul](run.sh).

```bash
chain/tests/root-loss/run.sh
```

Fiecare rundă pornește într-o JVM nouă. Scriptul șterge fișierele temporare la ieșire. Proba cere implicit revenirea autonomă în cel mult 120 s simulate după restabilirea condițiilor de funcționare. Variabila veche `ROOT_LOSS_STRICT=1` nu mai este necesară. Pentru comparația inițială, la commitul de probe `68faee54130bbbeddad0e3e07cdb4522d62eb678` peste produsul `a6b4d30`, comanda cu acea variabilă a trecut 12 din 22 de runde. În 10 runde, capătul rămânea invizibil la 120 s.

## Ce verificăm

[Proba](root-loss.cjs) conectează A și B la tableta L, L la M, M la capătul R și stația Mac simulată D la R. Telefoanele folosesc API 33 simulat. Toate tabletele folosesc întâi API 25, apoi API 33. Fiecare dintre cele 21 de situații A/B se repetă cu preluarea exclusivă a lui A și apoi a lui B pe fiecare versiune.

- În **56 de runde**, [radioul simulat](RootRadio.java) retrage anunțul, pierde serverul GATT și închide legăturile. Variem durata, disponibilitatea adaptorului, evenimentele primite la R, plecarea prealabilă a clienților și disponibilitatea separată a serverului și anunțării. Ambele aparate trebuie să redescopere serviciul și ruta, iar toți cei cinci clienți să se înregistreze o singură dată după revenire. Trei conexiuni suplimentare fără abonare nu rezervă roluri.
- În **20 de runde**, pierdem anunțul cu serverul încă disponibil. Verificăm schimbul A/B în timp ce Android nu oferă anunțarea, plecarea unei singure legături, o cerere de anunț respinsă și o confirmare întârziată după expirarea încercării. Legătura rămasă își păstrează înregistrarea. Un răspuns întârziat nu retrage anunțul următor.
- În **8 runde**, păstrăm traseul complet în repaus sau injectăm liste temporar goale și excepții la citirea lor. Verificăm continuitatea după 300 s și după 25 de minute de repaus în runda fără defect. Nu apar pierderi de legătură, reporniri ale anunțului ori reînregistrări.
- În **6 verificări suplimentare**, câte trei pe versiune, acoperim pornirea cu anunțarea indisponibilă și clienți niciodată vizibili în lista sistemului, oprirea explicită cu un răspuns întârziat și limita listei înghețate.

În toate cele **84 de runde A/B**, operatorul a preluat un singur caz după ce ambele telefoane au primit confirmarea primirii. Am retrimis explicit aceleași alerte după restabilirea traseului, cu reluare dacă expirase fereastra telefonului. Au rămas aceleași două cazuri și ore de primire. Numai telefonul ales a autentificat preluarea. Serviciul aplicației a rămas pornit. Proba nu măsoară ritmul automat de retrimitere al interfeței.

Am repetat verificările într-o copie temporară a proiectului la `92b6f8c`, cu cele două surse ale releului și probele de aici. Cu dublurile comune actualizate pentru `GATT_SERVER` și `getConnectedDevices` au trecut din nou cele 90 de verificări, plus 288 de probe de topologie, 13 de server și 16 de reconectare în regim strict. Pentru rularea izolată pe baza inițială, generatorul local completează API-urile lipsă doar în dublurile temporare ale acestei probe.

## Rezultate la capăt

Timpii sunt în **ms simulate de la disponibilitatea completă a radioului**. Măsurăm anunțul, apoi înregistrarea stației și a tabletei vecine după abonare și scriere GATT acceptată. Aceleași valori s-au obținut pentru ambele alegeri ale operatorului. Aceste intervale depind de ceasul și întârzierile simulatorului.

| Întrerupere impusă la R | Anunț | Mac | M pe API 25 | M pe API 33 |
| --- | ---: | ---: | ---: | ---: |
| OFF 400 ms între verificări | 4 602 | 4 613 | 5 963 | 5 213 |
| OFF 400 ms peste o verificare | 1 802 | 1 813 | 3 163 | 2 413 |
| OFF 400 ms fără deconectări locale | 8 602 | 8 613 | 9 963 | 9 213 |
| Serviciu pierdut 15 100 ms cu adaptor ON, inclusiv fără deconectări locale | 1 902 | 1 913 | 3 263 | 2 513 |
| OFF 2 800 ms, anunțare indisponibilă încă 400 ms | 1 802 | 1 813 | 3 163 | 2 413 |

## Cum intervine releul și unde se oprește

[Releul](../../../android/src/BleRelay.java) verifică adaptorul și disponibilitatea anunțării la intervale de 2 s. Dacă Android întoarce temporar `null` pentru anunțare, reîncearcă. La prima pornire, un refuz explicit `ADVERTISE_FAILED_FEATURE_UNSUPPORTED` rămâne o eroare de compatibilitate. Încercările de anunțare au propriile obiecte de răspuns. Un răspuns expirat aparține numai încercării vechi.

[Protocolul](../../../android/src/BleRelayProtocol.java) distinge conexiunile, abonările și rolurile înregistrate. Lista `BluetoothManager.getConnectedDevices(BluetoothProfile.GATT_SERVER)` privește întregul sistem. Releul caută în ea doar abonații săi. După ce lista a inclus un abonat, trei citiri consecutive fără el eliberează local rolul și rutele sale. O scriere acceptată de la acel client, reapariția în listă sau o eroare de citire întrerup numărătoarea. Releul nu inventează un cod de deconectare GATT și nu adaugă identificatori ori conținut în jurnal.

Când dispare ultimul rol, releul lasă trei verificări pentru reconectare. Dacă nu mai are abonați, reface serverul și anunțul. Cât timp așteaptă fără abonați, reînnoiește serviciul la 15 verificări. Dacă mai are abonați și lipsesc roluri, după 15 verificări de repaus reînnoiește doar anunțul. Releul nu resetează Bluetooth și nu trimite mesaje suplimentare clienților.

**Limite de verificat pe aparate**

- În cele două probe cu lista înghețată, ambele legături au dispărut fără evenimente la R. Adaptorul a rămas pornit și Android a continuat să raporteze aparatele în listă. Timp de 120 s după revenirea radioului, clienții au căutat, iar R a rămas la starea veche. După corectarea listei, traseul s-a refăcut fără intervenție în aplicație. O listă care nu a arătat niciodată abonatul sau o citire imposibilă nu dovedește plecarea lui. În sens invers, trei omisiuni eronate succesive după observarea unui abonat pot elibera o legătură încă validă.
- Disponibilitatea obiectului de anunțare nu garantează emisia în aer. Dacă lipsesc semnalele de eroare, un traseu complet în repaus își păstrează legăturile. Pe un traseu incomplet, scrierile continue pot amâna reînnoirea periodică a anunțului. O confirmare a pornirii anunțului nu demonstrează redescoperirea de către Mac.
- Rămân de repetat pe T1, T2 și Mac pierderea reală, revenirea și repausul prelungit, inclusiv cu ecranul stins. Trebuie verificate separat redescoperirea, înregistrările, confirmările pe ambele telefoane și consumul.

## Surse și contribuții

[ChainService](../../src/ChainService.java) în modul `ROOT_BLE`, [BleRelay](../../../android/src/BleRelay.java), [Central](../../../android/src/Central.java), [DeskWire](../../../network/mac/radio/DeskWire.h) și [Mesh.Phone și Mesh.Desk](../../../web/mesh.js) rulează din proiect. [Generatorul](doubles.cjs) adaptează numai copii temporare ale dublurilor [topology](../topology/README.md) și [recovery](../recovery/README.md). Lista simulată pornește de la conexiunile radioului, independent de evenimentele livrate releului. CoreBluetooth, întârzierile, pierderile și operatorul sunt simulate.

OpenAI Codex (GPT-6.3 Astra) a scris în proiect modificările releului, probele, datele fictive și raportul pentru cerința lui Radu. Fără biblioteci sau date externe adăugate. Unelte locale fără redistribuire · Android SDK Platform 33 și Build Tools 34.0.0 (Android SDK License Agreement), Node.js 26.14.0 (MIT și licențele incluse), OpenSSL 3.5.9 (Apache-2.0), Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception), GCC 13.3.0 (GPLv3+ și GCC Runtime Library Exception unde se aplică), GNU Bash 5.2.21 și coreutils 9.4 (GPLv3+).
