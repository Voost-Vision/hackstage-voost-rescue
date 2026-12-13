# Poate porni un SOS de pe Sunmi, cu Motorola ca releu?

**Exercițiu izolat, cu date fictive.** Pentru două aparate folosim [Voost · Probă BLE](../lab/ble-hop/README.md). Pe o singură Sunmi V2 rulează doi participanți logici, A și B, și dispeceratul de probă. Motorola trebuie să întoarcă fiecare pachet prin Bluetooth. Nu se citesc coordonate, nu se folosește stația Mac și nu se contactează 112. Versiunea de teren păstrează [butonul unic SOS](adr/0005-un-singur-sos.md).

## Ce testăm

Bluetooth LE folosește banda de 2,4 GHz. Modurile de transmisie au efecte diferite.

| Mod | Ce putem verifica |
| --- | --- |
| LE 1M | Legătura de bază. Pe Sunmi cu Android 7.1, API 25, Android nu expune alegerea PHY. Citim modul de transmisie și recepție pe celălalt aparat când permite această operație. |
| LE 2M | Timpul de emisie pentru date poate scădea. Durata unei alerte include și scanarea, conectarea, scrierile GATT, notificările și cozile. |
| LE Coded | Codarea suplimentară ajută recepția unui semnal slab. Debitul fizic scade la 500 kbit/s pentru S2 sau 125 kbit/s pentru S8. Indicația Android „Coded” lasă varianta S2 sau S8 necunoscută. Ambele aparate trebuie să accepte acest mod. |
| Prioritate mare a conexiunii | Comparăm duratele și pierderile cu setarea implicită pe aceleași aparate. Acceptarea cererii de către Android lasă intervalul efectiv de conexiune necunoscut. |

Scanarea rapidă și anunțurile frecvente ajută la descoperire. În proba obișnuită, preferința pentru un PHY se trimite după conectare. Dacă aparatele nu se descoperă la distanța aleasă, schimbarea ulterioară a PHY nu poate ajuta prima legătură.

## Probă de un minut cu două aparate

1. Folosește o Sunmi distinctă de capătul demonstrației. Deschide **Voost · Probă BLE** pe Sunmi și pe Motorola. Ține aplicațiile deschise și lasă Bluetooth pornit. Android 7.1 cere Locația sistemului și permisiunea de locație pentru scanarea BLE. Pe Motorola acceptă permisiunea pentru dispozitivele din apropiere.
2. Pe Motorola apasă **Pornește releul**. Pe Sunmi apasă **Trimite SOS A și B · la rece**. După cele două primiri apasă **Preiau A**. Verifică **2 cazuri**, **Alertă preluată** la A și **Alertă primită** la B.
3. Pe Sunmi apasă **Repetă pe legătura deschisă** și alege B. Acum numai B trebuie să confirme preluarea. După cele două runde reușite, ambele contoare de pe Motorola trebuie să fi crescut cu zece.
4. Oprește proba pe Motorola și începe o nouă rundă la rece pe Sunmi. Fără alt releu de laborator așteaptă expirarea cu zero cazuri. Apasă **Oprește proba și radioul** pe ambele. Comanda eliberează conexiunile aplicației. Bluetooth rămâne disponibil pe aparat.

În fiecare rundă, stația poate deschide un caz numai după întoarcerea cererii prin releu. Două SOS-uri, cele două confirmări de primire și confirmarea preluării dau cinci pachete distincte. Fiecare face dus și întors, în câte patru fragmente pe sens și pe legătură. Confirmările se verifică separat, cu chei de exercițiu noi la fiecare rundă. USB permite instalarea, comenzile și citirea rezultatelor. Aplicațiile de laborator nu trimit mesaje prin USB sau IP.

## Cu mai multe relee și numai două porturi USB

Pe Sunmi rămâne terminalul grupat. Pornește [Voost Lab · Relee](../lab/ble-route/README.md) pe celelalte aparate. Pe Motorola oprește întâi releul simplu de laborator. El ar oferi terminalului o scurtătură. Conectează aparatele pe rând pentru instalare. După pornire poți lăsa releele pe baterie, cu aplicația în prim-plan, apoi le reconectezi pe rând pentru export.

- **Ordine fixă.** Pentru două legături alege Motorola la poziția 1 și o a doua Sunmi la poziția 2. Pornește întâi poziția 2. Pentru trei legături pornește 3, 2, 1. Verifică dispariția intrării când oprești releul din mijloc și întoarcerea ei după repornire. Repetă cu alerte noi.
- **Automat.** Alege un singur capăt și numere diferite pentru fiecare aparat. Schimbă pe rând ordinea de pornire și amplasarea. Începe o rundă la rece pentru o selecție nouă. Un terminal care vede direct capătul poate sări peste intermediari.
- **Dovada trecerii.** Pentru fiecare rundă pornește o sesiune nouă pe fiecare releu și păstrează [exporturile separate](../lab/ble-route/README.md#dovada-traseului). Urmărește cele cinci pachete de la intrarea efectivă până la capăt și înapoi. O cale anunțată, o conexiune deschisă sau un răspuns văzut izolat pe altă ramură nu demonstrează traversarea ei.

## Ce am măsurat pe masă

**Sunmi V2 → Motorola edge 50 ultra.** Am folosit Android API 25 și 37, cu același APK de laborator din `d0f6aeb`. Pe Motorola am citit LE 1M în ambele sensuri. Pe Sunmi mai funcționa în fundal un releu al demonstrației, cu alt serviciu BLE. Distanța exactă pe masă nu a fost măsurată. Cele [două serii de câte 16 runde](probe-ble/sunmi-motorola.csv) au avut aceeași ordine. În fiecare serie am folosit prioritatea obișnuită, apoi de două ori prioritatea mare, apoi din nou setarea obișnuită. În fiecare grup de patru, A și B au pornit separat la rece, apoi A și B au folosit legătura deschisă.

| Regim cerut | La rece | Pe legătură deschisă | SOS → primire A / B | Acțiune → confirmare | Total la rece / la cald |
| --- | ---: | ---: | ---: | ---: | ---: |
| Obișnuit | 6/8 | 7/8 | 1.140 / 1.534 ms | 374 ms | 4.228,5 / 2.272 ms |
| Mare | 8/8 | 8/8 | 448 / 568,5 ms | 165 ms | 2.725,5 / 1.067,5 ms |

Timpii sunt medianele **rundelor complete**. În aceste 29 de runde, fiecare alegere a dus la două cazuri și exact o preluare confirmată. În prima serie, la setarea obișnuită, două încercări s-au oprit înaintea trimiterii (`deconectat_133`, `capabilități_129`). În a treia au venit ambele primiri și a lipsit confirmarea preluării B (`scriere_133`). În a doua serie au trecut toate cele 16 runde. Separat, prima încercare la acordarea permisiunii a expirat în 10.009 ms. Au urmat două verificări reușite. Am păstrat toate cele 35 de rânduri în fișier.

În acest montaj, la prioritate mare am observat un retur mai rapid. Numărul mic de probe, lipsa măsurării intervalului efectiv și erorile apărute inclusiv la pregătire limitează concluzia. Cererea de prioritate are loc abia după conectare. Ea nu ajută telefonul să găsească un releu pe care nu îl vede.

**Sunmi → Motorola → Mac.** Am impus ordinea cu Motorola la R1 și [aplicația de ecou pe Mac](../lab/ble-mac-end/README.md) la R2. Sunmi a păstrat ambele roluri A/B și operatorul. Primul serviciu BLE de laborator este anunțat numai de R1. Pe Motorola am folosit [releul Android](../lab/ble-route/README.md) din `d79ad51`, pe Mac sursele din `e970981`. La controlul cu Motorola oprit, Sunmi a expirat înainte de trimitere în 6.510 și 6.503 ms, fără cazuri. Într-o pregătire separată, legătura R1–R2 a căzut înainte să pornească runda B. Am reluat pregătirea cu o sesiune nouă.

| Alegere | Prioritatea Sunmi → Motorola | Legătură pregătită | SOS → primire A / B | Acțiune → confirmare | Total |
| --- | --- | ---: | ---: | ---: | ---: |
| A | Obișnuită | 4.842 ms | 1.474 / 1.875 ms | 735 ms | 7.771 ms |
| B | Obișnuită | 3.582 ms | 1.468 / 1.831 ms | 822 ms | 6.554 ms |
| B | Mare | 3.860 ms | 1.135 / 1.434 ms | 508 ms | 6.125 ms |
| A | Mare | 3.640 ms | 917 / 1.158 ms | 459 ms | 5.576 ms |

În [fiecare dintre cele patru runde](probe-ble/sunmi-motorola-mac.csv), am corelat cele cinci cadre distincte la dus și retur cu [verificatorul](../lab/ble-verify/README.md). Mac a acceptat local 20 de fragmente și a reluat trimiterea de 15 ori când CoreBluetooth a eliberat spațiu. Motorola a primit integral cinci retururi și a confirmat cinci notificări complete spre Sunmi. Numai participantul ales a primit preluarea. Legătura Motorola → Mac a avut setarea obișnuită în toate cele patru runde. Rezultatul terminalului și jurnalele releelor sunt asociate prin izolarea fiecărei runde de către operator. Identificatorii de cadru există doar între relee.

**Mac → Motorola.** Am folosit [terminalul pe Mac](../lab/ble-mac/README.md) din `5ee99b3`, cu Motorola releu simplu. În [18 runde](probe-ble/mac-motorola.csv) am verificat 90 de pachete întoarse, două primiri și o singură preluare în fiecare rundă. Motorola a raportat LE 2M la transmisie și recepție. Am separat prima pereche de runde, care include acordul macOS. Pentru celelalte 16, mediana totală a fost 4.374,5 ms la rece, din care mediana pregătirii legăturii a fost 2.857,5 ms, și 1.508,5 ms la cald. Mediana până la primire a fost 721,5 ms pentru cele 32 de alerte, iar cea de la acțiune la confirmare a fost 230,5 ms. Terminalul Mac cronometrează separat prima scriere a fiecărui participant. Diferențele dintre Mac și Sunmi nu izolează efectul modului 2M.

Cu releul oprit, ambele încercări de pe Mac au expirat la scanare după 5.001 ms. Cu același Mac simultan la ambele capete ale traseului prin Motorola, am văzut anunțul, apoi conectarea a expirat după 20.001 și 20.000 ms. În toate cele patru încercări au rămas zero cazuri. Cauza eșecului când Mac avea două roluri radio rămâne necunoscută.

**Prioritatea între Motorola și Mac.** Am păstrat Sunmi la prioritate mare și am actualizat doar aplicația de releu Motorola la varianta pentru Android 16 (API 36) din `cc64407`. În [patru runde la rece](probe-ble/prioritate-releu.csv) am cerut prioritate mare spre Mac în prima și ultima rundă. Cronometrul de pe Sunmi a pornit după pregătirea legăturii dintre relee.

| Alegere | Prioritate Motorola → Mac | SOS → primire A / B | Acțiune → confirmare | Total |
| --- | --- | ---: | ---: | ---: |
| A | Mare | 601 / 796 ms | 296 ms | 5.455 ms |
| B | Obișnuită | Fără trimitere | Fără preluare | 1.275 ms |
| A | Obișnuită | 1.004 / 1.278 ms | 471 ms | 8.428 ms |
| B | Mare | 667 / 803 ms | 334 ms | 5.027 ms |

În ambele runde cu prioritate mare spre Mac, Android a acceptat cererea pe Motorola. În cele trei runde reușite, verificatorul a corelat toate cele cinci cadre la dus și la întoarcere. În runda B cu prioritate obișnuită spre Mac, prima legătură, Sunmi → Motorola, s-a oprit cu `deconectat_133`. Nu a plecat niciun SOS. Cele două jurnale au arătat un traseu anunțat fără trafic. Setarea celei de-a doua legături nu explică singură duratele sau pierderile.

## Cum măsurăm distanța și latența

Notează distanța măsurată între vecini, orientarea și obstacolele. La același reper compară o pornire la rece, cu scanare și conectare, cu repetarea pe legătura deschisă. Repetă [seria de 16 runde](../lab/ble-hop/PROBE.md) alternând ordinea priorităților. Începe aproape, apoi depărtează un singur aparat. Pornește o nouă scanare la fiecare reper, inclusiv după deplasarea cu legătura deschisă. Păstrează în rezultat și fiecare expirare. Lasă distanțele necunoscute necompletate.

Duratele sunt în milisecunde pe același ceas monoton al terminalului. Pentru primirea pe A scade `sent_ms` din `receiptA_ms`, la fel pentru B. Separă `link_ms` pentru pregătirea legăturii, `reaction_ms` pentru așteptarea după ambele primiri și `return_ms` pentru confirmarea după acțiune. Într-o rundă automată operatorul așteaptă cel puțin 300 ms în configurația implicită. Valoarea −1 înseamnă eveniment neobservat.

În [probe fizice anterioare cu rolurile inversate](PROBE.md#motorola-pe-baterie-în-sală), Motorola trimitea prin trei Sunmi. La aproximativ 15 m până la prima Sunmi au expirat toate cele cinci încercări ale primei serii, înainte de trimitere. În trei serii ulterioare cu legătura pregătită s-au confirmat câte 5 din 5. Reperul etichetat inițial „20 m” a fost corectat la circa 15 m. În [două amplasări cu tabletele depărtate](PROBE.md#primele-două-amplasări-cu-tabletele-depărtate) au expirat toate cele zece încercări. Nu avem o rază garantată sau acoperire măsurată într-o mulțime.

## Ce s-a întâmplat în sală cu Motorola pe baterie

Sunmi a rămas lângă Mac, la USB. Motorola a funcționat ca releu Bluetooth cu **Voost · Probă BLE** deschis. Am păstrat aceeași versiune `d0f6aeb` pe ambele aparate și opțiunea de prioritate mare. Distanțele sunt repere indicate de Radu, fără măsurarea orientării sau a obstacolelor. Sala a permis cel mult **24 m**. Nu am testat 30 m.

| Reper | Conectare de la zero | Pe legătură deschisă | Total pentru rundele complete |
| --- | ---: | ---: | --- |
| Circa 10 m | 0/1 | 1/1 | 1.425 ms la cald |
| Circa 24 m | 1/5 | 1/2 | 5.770 ms la rece și 1.357 ms la cald |

O rundă completă cere ambele primiri și preluarea confirmată exclusiv pe participantul ales. Am păstrat [fiecare încercare pe Sunmi](probe-ble/distante.csv), inclusiv schimbările de poziție, revenirile la masă și încercările fără distanță confirmată. Am trecut doar primele două încercări ale seriei cronometrate la reperul de 10 m. Cele de la 49 și 55 s după deconectarea USB au reușit, dar poziția de atunci rămâne neconfirmată. La primele două deplasări nu am putut stabili dacă releul a rămas activ. La revenire, prima dată radioul aplicației era oprit, iar a doua oară alt ecran de laborator era în față.

**La 24 m, Sunmi a detectat Motorola la toate cele cinci porniri.** La primele două am permis câte 11,5 s, la ultimele trei câte 15 s. Patru s-au oprit înainte de SOS, cu trei deconectări GATT 133 și o expirare. Cererea de prioritate nu a ajuns să fie trimisă în aceste patru încercări. La a treia pornire am măsurat −94 dBm la scanare și −84 dBm pe legătura deschisă. Pregătirea a durat 4.311 ms. După SOS, A a văzut primirea în 784 ms, B în 950 ms. Numai B a confirmat preluarea, la 193 ms după acțiune.

Pe aceeași legătură, în runda următoare, A și B au confirmat primirea în 658 și 854 ms. Numai A a confirmat preluarea, după 175 ms de la acțiune. A doua repetare la cald a ajuns la două cazuri și o singură primire confirmată, apoi a apărut `scriere_133`. Stația de probă nu a preluat niciun caz în acea rundă. Timpii celor două reușite nu descriu fiabilitatea legăturii.

Separat, [terminalul de pe Mac](probe-ble/distante-mac.csv) a văzut releul în ambele încercări la acest reper, la −83 și −84 dBm. De fiecare dată a expirat la conectare după 10.501 ms. Nu a pornit nicio trimitere. Eșecurile de conectare, semnalul la scanare și distanța singure nu stabilesc cauza. În exercițiile din sală nu am verificat un schimb LE Coded.

La întoarcerea la masă, prima încercare la rece a reușit în 5.305 ms, cu preluarea A. Repetarea cu B a durat 994 ms. Confirmarea preluării s-a întors în 149, respectiv 133 ms. Am citit pe Motorola 54 de intrări și 54 de retururi cumulate de la pornirea releului. Contoarele includ pregătirea, deplasarea și revenirea. Ele nu dovedesc livrarea fiecărui răspuns la terminal.

## Ce a verificat emulatorul

- În [24 de runde cu unul până la trei relee](probe-ble/emulator-trasee.csv) am verificat toate cele cinci cadre și preluarea exclusivă pe A sau pe B. Cele șase runde fixe au parcurs toate releele impuse. În 18 runde automate am găsit trei trasee complete și 15 scurtături. Cu trei relee configurate automat, 11 din 14 runde au traversat două, iar trei au traversat doar capătul. Am inclus toate cele șase permutări ale numerelor de releu, pentru ambele alegeri, în ordine amestecată cu sămânța 17. Toate instanțele se puteau vedea. Ordinea de pornire nu impune traseul.
- Separat, la întreruperea releului din mijloc în lanț fix, o rundă nouă a expirat înaintea trimiterii, cu zero cazuri. După refacerea lanțului au trecut A la rece și B la cald. [Simularea cu vecini mobili](../chain/tests/moving-relays/README.md) schimbă vizibilitatea și traseul între schimburi. Cele 16 runde cu preluare au păstrat două cazuri și o singură confirmare a preluării. Fără rută timp de 120 s simulate, ambele terminale au rămas fără confirmare.
- La [descoperirea directă LE Coded](probe-ble/emulator-phy.csv) am încercat ambele alegeri cu fiecare combinație de Android API 33 și 36. La API 33, terminalul nu a primit un raport acceptat în cele patru încercări. La API 36, a detectat anunțul extins Coded, dar prima citire la conectare a indicat 1M în ambele sensuri. Toate cele opt încercări s-au încheiat înaintea trimiterii. Au trecut patru controale cu descoperire obișnuită și șase încercări cu preferința Coded trimisă după conectare, cu citire Coded la final. Aceste ultime șase nu demonstrează descoperirea directă la distanță.
- În emulatorul API 36 am verificat și prioritatea mare din interfața terminalului, alegerea A, schimbarea priorității și revenirea la cea a legăturii, alegerea B, apoi revenirea din fundal. Ultima stare a rămas vizibilă, cu radioul aplicației oprit. În patru runde suplimentare cu două relee am verificat A și B în ordine fixă și automată. Trei au parcurs ambele relee, iar una a ajuns direct la capăt.

Emulatorul reproduce interacțiunile dintre aplicații. Semnalul, propagarea prin pereți, distanța, consumul și comportamentul într-o mulțime necesită măsurători pe aparate.

## Surse și limite

Radu a propus inversarea rolurilor și a mutat aparatele. OpenAI Codex (GPT-6.3 Astra) a implementat aici aplicațiile de laborator Android și Mac, verificatorul, probele și ghidurile. A rulat probele și a extras din jurnale măsurătorile din tabele. GPT-6.2 Sol a inventariat rolurile și măsurătorile existente. Codul pentru cadre, transport și jurnal provine din același proiect. Detaliile versiunilor și licențelor se află în ghidurile [terminalului Android](../lab/ble-hop/README.md), [releelor](../lab/ble-route/README.md), [terminalului Mac](../lab/ble-mac/README.md), [ecoului Mac](../lab/ble-mac-end/README.md), [verificatorului](../lab/ble-verify/README.md) și [simulării cu vecini mobili](../chain/tests/moving-relays/README.md).

Pe Mac am folosit Swift 6.0.3 în modul Swift 5, Apple Clang 16, SDK macOS 15.2 și CoreBluetooth sub licența Apple, precum și Node.js 24.22.3 (MIT și licențele componentelor incluse). La compilarea terminalului, instrumentele instalate declarau același modul SwiftBridging de două ori. Am verificat că declarațiile coincid și am ascuns una numai pentru compilator, printr-o suprapunere virtuală de fișiere. Fișierele sistemului au rămas neschimbate.

Pe Android am folosit SDK 33 sau 36 și Build Tools 34.0.0 sau 36.0.0, Android Emulator 37.3.10, imagini x86_64 API 25 revizia 1, API 33 și 36 revizia 2 și Platform Tools 37.0.3, sub licența Android SDK. În emulatorul API 25 am verificat deschiderea aplicațiilor și refuzul modului Coded. Probele fizice cu Sunmi folosesc radioul tabletei. Datele SOS sunt fictive. În fișierele CSV publicăm durate, rezultate și măsurători ale semnalului. Jurnalele brute rămân locale.

Am consultat documentația Android pentru [capabilitățile controlerului](https://developer.android.com/reference/android/bluetooth/BluetoothAdapter), [prioritate și preferința PHY](https://developer.android.com/reference/android/bluetooth/BluetoothGatt), [citirea PHY](https://developer.android.com/reference/android/bluetooth/BluetoothGattCallback) și [rețeaua emulatorului](https://developer.android.com/studio/run/emulator-networking), precum și [ghidul TI BLE5-Stack 2.02.09.00 despre PHY](https://software-dl.ti.com/simplelink/esd/simplelink_cc13xx_cc26xx_sdk/latest/exports/docs/ble5stack/ble_user_guide/html/ble-stack-5.x/phy.html). Consultare la 13 decembrie 2026, [documentație Android](https://developer.android.com/license) sub Apache 2.0 cu excepțiile precizate de editor și ghid © Texas Instruments, fără preluare de cod.
