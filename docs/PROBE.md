# Probe de exercițiu

## Două dispozitive fizice, Bluetooth Classic

Pe 12 decembrie 2026, cu versiunea `adb9399` și APK-ul local cu SHA-256 `ad4ba66b5bad87cbbc6a61bbf772fefc67e3c7e46cb34e6356bbfe7902ed7773`, am asociat temporar Motorola edge 50 ultra (Android 17, WebView 158.0.8127.92) și Sunmi V2 (Android 7.1.1, WebView 106.0.5249.126). Controlul ecranelor s-a făcut prin ADB USB pe MacBook. Aplicația nu avea permisiune de internet. Rețeaua mobilă a telefonului nu a fost dezactivată.

Am folosit două roluri de participant și dispeceratul pe Motorola, cu trei canale RFCOMM la un releu distinct pe Sunmi. Alertele și confirmările au traversat radioul în ambele sensuri. Toate orele următoare sunt de pe același Motorola, ora locală, cu timpii calculați de aplicație de la trimiterea inițială.

| Eveniment | Telefon A | Telefon B |
| --- | --- | --- |
| Trimitere cu releul oprit | 11:47:47 | 11:49:12 |
| Primire la dispecerat | 11:48:15 | 11:49:31 |
| Confirmarea primirii | 11:48:15, după 28,1 s | 11:49:32, după 19,3 s |
| Acțiunea operatorului | 11:49:10, după 55,6 s de la primire | niciuna |
| Confirmarea preluării | 11:49:31, după 104,9 s de la trimitere | lipsă la 11:50:17, observație de circa 65 s |

Am oprit releul după primirea lui A și am preluat A în pauză. Înainte de reconectare, A afișa doar primirea. B a trimis în aceeași pauză, din același loc fictiv, cu același motiv. După reconectare am citit pe Motorola două cazuri, unul preluat. A a primit preluarea, iar B doar primirea. Sunmi arăta porturile conectate și numărul de pachete, fără motiv sau reper. Timpii includ pauzele manuale. Diferența de aproximativ 21 s de la preluare la confirmarea ei include oprirea releului.

Asocierea a servit exclusiv probei interne. Am eliminat-o pe ambele dispozitive după probă. Această rulare nu demonstrează descoperirea fără asociere, fundalul, patru telefoane distincte, distanța sau acoperirea în aglomerație.

## BLE fără asociere, două dispozitive, versiunea 91378e4

Pe 12 decembrie 2026 am folosit Motorola și Sunmi din proba inițială, cu APK-ul SHA-256 `8afe74d3ae3fdb4f5343b7786ef1609ee75cfe01bcca02f70e204af6626b2099`. Asocierea temporară fusese eliminată. Aplicația folosea BLE cu filtrul UUID Voost. Fără adresă IP de dispecerat pe niciun aparat. Fără oprirea rețelei celulare pe telefonul personal. Un singur client BLE pe Motorola a reprezentat A, B și operatorul. Sunmi V2 a primit și retransmis pachetele cifrate, fără acces la codurile de participant. [Scriptul ADB](../tests/devices/README.md) a verificat ecranele, inclusiv ce vede fiecare participant înainte de reconectare, folosind aceeași oră a telefonului.

| Eveniment | Releu cu ecran stins în ambele faze de livrare | Releu cu ecran aprins |
| --- | --- | --- |
| A trimite cu releul oprit, zero cazuri | 12:09:52 | 12:13:02 |
| Stația primește A | 12:10:01 | 12:13:13 |
| A confirmă primirea | după 9,4 s | după 10,5 s |
| Operatorul preia A cu releul oprit | 12:10:17, reacție 15,9 s | 12:13:24, reacție 11,6 s |
| B trimite din același loc în pauză | 12:10:20 | 12:13:27 |
| A confirmă preluarea după reconectare | 12:10:30, după 38,1 s | 12:13:35, după 33,1 s |
| Stația primește B | 12:10:28 | 12:13:35 |
| B confirmă primirea | 12:10:30, după 10,9 s | 12:13:36, după 8,7 s |
| Ultima verificare B, fără preluare | circa 19 s de observație | circa 16 s de observație |
| Cazuri la final / preluate / confirmări greșite | 2 / 1 / 0 | 2 / 1 / 0 |

În ambele runde, preluarea a rămas invizibilă pe A în pauză. Timpul întoarcerii după acțiunea operatorului include reconectarea, aproximativ 13 s și 11 s. Orele sunt rotunjite la secunde. Duratele de la trimitere includ întârzierile operatorului de test și pornirea releului. Durata observației B folosește un singur observator pe calculator, de la apăsare la ultima citire. Mesajele se repetau automat. Nicio garanție de latență sau acoperire nu rezultă din aceste două rulări.

În prima probă de diagnostic, la 12:02:43, căutarea releului nu a reușit înainte de expirarea celor 120 s. Pe ecran a rămas „Fără răspuns după 120,0 s”. În cursul diagnosticării am schimbat versiunile APK-ului, păstrând runda. La reluarea aceleiași alerte, cu Sunmi în repaus, A a văzut primirea la 12:05:33, după 170,1 s de la trimiterea inițială. Nu am inclus acest interval între măsurătorile pe versiunea fixă. Am păstrat anunțul BLE mai frecvent și la putere ridicată pentru demonstrație, cu un posibil cost de baterie. Nu izolăm o cauză a nereușitei inițiale.

Ecran stins înseamnă `mWakefulness=Asleep` pe V2 înainte și după fiecare livrare și serviciu Android în prim-plan, cu aplicația în fundal. Releul a fost pornit cu acord în prim-plan înainte de stingere. Aparate pe USB, perioade scurte. Nu am verificat un cod de blocare, repaus profund de durată, restartul sistemului sau consumul de baterie.

## Două alerte de pe două aparate, o singură preluare pe calculator

Pe 12 decembrie 2026 am instalat versiunea `fe19b40`, SHA-256 APK `31dbf4886784958563ac1ea38d1f4ca6e289db5393d15b447687afe72ec5c395`, pe Motorola și Sunmi descrise mai sus. Am folosit [al doilea montaj ADB](../tests/devices/README.md#două-dispozitive-ca-participanți-cu-operator-pe-calculator). Pe MacBook, Chrome 158 în profil temporar a rulat consola de dispecerat. Operatorul de test a declanșat preluarea prin butonul consolei, comandat din terminal.

- **A, Motorola** a avut activă în aplicație doar ruta BLE, fără asociere, către B. Conexiunea celulară a aparatului a rămas neschimbată. La trimitere, [livrarea era neconfirmată](probe-ble/first-A.png).
- **B, Sunmi V2** a rămas în rolul de participant. Prin [acordul de retransmitere](probe-ble/relay-B.png) a pornit și releul, fără a deschide ecranul dedicat. B a trimis propria alertă și a transmis pachetele cifrate ale lui A la calculator. Ambele au folosit HTTP prin USB la ultima legătură. Consola nu a folosit Web Bluetooth.
- **Stația** a primit două cazuri la Arcul de Mentă, cu același motiv fictiv. Pozițiile distincte erau la 10 m est și 12 m nord, respectiv 8 m vest și 6 m sud de reper. Precizia ±4 m și vechimea de 5 s la trimitere erau date de probă. Nu a existat acces GPS.

| Observație | A | B |
| --- | --- | --- |
| Trimitere pe dispozitiv | 12:29:43 | 12:29:55 |
| Primire indicată de stație | 12:29:55 | 12:29:56 |
| Primire confirmată pe dispozitiv | 12:29:55, după 12,3 s | 12:29:56, după 1,3 s |
| În pauza spre stație | [Doar primirea](probe-ble/paused-A.png) | [Doar primirea](probe-ble/paused-B.png) |
| Acțiunea operatorului la stație | 12:30:16, după 21,1 s | Nicio acțiune |
| După reconectare | [Preluare la 12:30:39, după 55,6 s](probe-ble/after-A.png) | [Doar primirea, fără preluare la 120,0 s](probe-ble/final-B.png) |

[Stația a păstrat exact două cazuri, doar A preluat](probe-ble/station.png). Numărul a rămas același la ultima citire, la 555,61 s pe ceasul monoton al scriptului. Pe același ceas, legătura USB de date a fost întreruptă la 430,11 s, înainte de comanda de preluare, și refăcută la 452,54 s. În pauza de 22,43 s, BLE a rămas conectat. Înainte de reconectare și până după confirmarea pe A, V2 avea ecranul stins, `mWakefulness=Asleep`, serviciu `isForeground=true`. Nicio preluare livrată altui participant.

Duratele fiecărui participant sunt calculate pe propriul dispozitiv, iar timpul de reacție este calculat la stație. Orele locale sunt transcrise separat, fără a scădea ceasurile unor dispozitive diferite. Așteptarea lui A include pornirea releului, intervenția de test și pauza. Rezultatele nu reprezintă un clasament al rutelor. Capturile originale din exercițiu au fost decupate pentru a elimina barele de sistem, apoi micșorate. Am retras legătura USB temporară și am resetat rundele.

## iOS în simulator

Pe aceeași versiune `fe19b40` au trecut probele Swift pentru client, releu și IP și [scenariul XCUITest](../ios/UITests/README.md) pe Mac Mini, Xcode 27.2, iPhone 17 virtual cu iOS 27.2. Rezultat Xcode de o probă trecută, zero eșecuri, 18 capturi din WKWebView. După reconectare, numai A a confirmat preluarea. B a rămas la primire. Redeschiderea și resetarea au fost verificate. Transportul în acest scenariu este simulat. Nu am avut iPhone fizic pentru a verifica BLE, permisiunile radio sau repausul.

Am repetat [proba din Orbită](ORBITA-ACCES.md) cu pagina și aplicația din `8b2de6b`, folosind testul mai strict din [VoostUITests.swift](../ios/UITests/VoostUITests.swift) pe același model simulat. La 12 decembrie 2026, pe Mac Mini, XCUITest a trecut în 145,325 s, cu 32 de capturi și zero eșecuri. Acest interval include întreaga automatizare. În WKWebView, **Trimite în doi pași** a apărut ca buton cu numele exact, iar o singură atingere pe **Înapoi la probă** a readus panoul după apăsarea lungă SOS. După reconectare, A a văzut preluarea, B doar primirea. La stație au rămas două cazuri. Radio simulat.

Am repetat pe Mac Mini și după modificările din `953d9b2`. Au trecut probele Swift ale clientului, releului și rețelei, apoi același scenariu XCUITest în 144,514 s cu 32 de capturi, o probă trecută și zero eșecuri. Am verificat din nou butonul în WKWebView și preluarea doar pe A, în simulator.

## Zece confirmări pe masă cu un singur releu

Pe 12 decembrie 2026 am instalat APK-ul din `608295a` (SHA-256 `591423d671eb4bf63f03c189ac82a361dd417a6b18bb3485c36dd73d7096ad0d`) pe Motorola edge 50 ultra și pe prima Sunmi V2. În [proba de distanță](RAZA.md) am selectat **Pe masă**, fără o distanță declarată. Legătura BLE era deja stabilită, fără asociere, cu un singur releu și IP oprit în aplicație. Ambele aparate erau conectate la USB pentru controlul prin ADB. Pe Motorola se aflau participantul și stația de măsurare. Fiecare încercare a folosit o alertă fictivă distinctă și patru treceri BLE.

[Telefonul](probe-ble/range-moto.png) a confirmat **10 din 10** primiri, cu p50 de 760 ms și p95 de 799 ms, zero expirări și zero opriri. [Releul](probe-ble/range-relay.png) a procesat 20 de pachete criptate. Acesta este un timp dus-întors cu legătura pregătită. Nu am măsurat aici descoperirea, distanța, preluarea de către o persoană, funcționarea pe baterie sau acoperirea în mulțime.

## Trei tablete în lanț

Pe 12 decembrie 2026 am pregătit [trei poziții fixe](../chain/README.md) pe trei Sunmi V2 cu Android 7.1.1. Toate au folosit **Voost · Lanț 0.2**, din `f4f5906`, SHA-256 `2d67f0c171127a99243540902342f84f8756f347708f7a1686033570a2ff56f6`. Motorola edge 50 ultra, Android 17, a rulat [proba de distanță](RAZA-LANT.md) din `22f7290`, SHA-256 `d159cb59bdd67b89d035f53b2e23463edad8cbc23492741436a6698a56840c55`. Am ales **3 relee · Pe masă**. ADB prin USB pe MacBook a controlat ecranele și a citit jurnalele. În prima serie, 1 și 3 au funcționat pe baterie, 2 și Motorola erau pe cablu. Aplicația nu a folosit IP sau asociere Bluetooth.

În acest montaj participantul și stația de probă rulează pe același Motorola. Fiecare mesaj merge până la 3, care îl întoarce prin 2 și 1. Stația de pe Motorola autentifică cererea și generează confirmarea, care urmează din nou traseul. Pentru o primire confirmată sunt necesare 12 treceri între aparate. Modul **Măsoară** al tabletei 3 face doar ecou. Un operator nu a preluat cazuri în aceste serii.

### Rezultate în ordinea testării

| Situație | Primiri confirmate | Expirări la 10 s | Ce am observat |
| --- | ---: | ---: | --- |
| [Legături pregătite](probe-ble/chain-connected.png) | [5 din 5](probe-ble/chain-5-moto.png) | 0 | [Durate în ordine](probe-ble/chain-5-detail.png) de 3863, 3444, 3511, 3882 și 3388 ms. Mediana 3511 ms. p95 și maxim 3882 ms. |
| [Releul 2 oprit](probe-ble/chain-off-middle.png) | [0 din 5](probe-ble/chain-off-moto.png) | 5 | Legătura locală cu 1 rămâne activă. Nicio primire confirmată. |
| [Releul 2 repornit](probe-ble/chain-retry-middle.png) | [0 din 5](probe-ble/chain-retry-moto.png) | 5 | 2 s-a înregistrat la 3 în 3571 ms de la începutul căutării. 1 nu s-a înregistrat la 2 în timpul seriei. |
| [Traseu refăcut](probe-ble/chain-entry-resumed.png) | [5 din 5](probe-ble/chain-recovered-moto.png) | 0 | [Durate în ordine](probe-ble/chain-recovered-detail.png) de 3524, 3293, 3681, 3350 și 3640 ms. p50 3524 ms. p95 și maxim 3681 ms. |
| Aceleași trei relee, o serie mai lungă | [10 din 10](probe-ble/chain-ten-moto.png) | 0 | [Durate în ordine](probe-ble/chain-ten-details.png) de 3025, 2939, 2808, 2985, 3203, 3015, 3164, 2950, 2780 și 2811 ms. p50 2950 ms. p95 și maxim 3203 ms. |

Nicio încercare oprită manual în cele cinci serii. Fiecare probă trimite o singură dată. Ecranul „Releu BLE conectat” de pe telefon se referă doar la legătura cu 1. Nu arată dacă se poate ajunge la 3. Numărul de relee este o etichetă aleasă de persoana care conduce testul. O distanță, raza prin mulțime și acoperirea întregii săli nu au fost măsurate.

### Verificare în jurnal

[Contoarele tabletei 2](probe-ble/chain-5-middle.png) arată zece pachete primite și zece puse pe retur. În cele 60 de rânduri adăugate în prima serie apar zece referințe distincte ale cadrelor criptate. Pentru fiecare am găsit, în ordine, `receive`, `send`, `write`, `reply`, `return` și `notify_0`. Alternanța cerere, confirmare apare de cinci ori. Duratele locale de la primire până la punerea în coada de retur pe 2 au fost 634, 963, 697, 690, 563, 875, 1049, 694, 556 și 604 ms. Nu adunăm aceste durate cu valorile de pe telefon. După oprire și repornire, în sesiunea nouă de pe 2 n-a apărut niciun `receive` până la ultima citire din seria a treia.

Înaintea seriilor, Android a raportat repetat eroarea GATT 133 la încercarea de conectare de pe 2. După oprirea și repornirea Bluetooth pe această tabletă s-a putut stabili legătura. Capturile din pregătire arată [2 legat spre 3](probe-ble/chain-middle.png) și [1 legat spre 2](probe-ble/chain-entry.png), în momente diferite. Aceste observații nu izolează cauza erorii și nu garantează recuperarea după o nouă oprire. Jurnalele brute rămân locale. Capturile din aplicație sunt micșorate și decupate pentru a elimina barele de sistem.

### Ce a văzut prima tabletă

Am citit jurnalul de pe 1 după mutarea cablului USB de pe 2. La oprirea lui 2, prima scriere din seria a doua a eșuat cu `write_1`. Pentru următoarele nouă cereri din seriile a doua și a treia, 1 a înregistrat `drop offline` spre 2. Au urmat în total șapte deconectări `gatt_133` spre 2, cu intervale lungi între unele căutări. Prima valoare de 685594 ms asociată unei deconectări includea o conexiune anterioară și nu măsoară încercarea respectivă.

La 1800866 ms după pornirea serviciului de pe 1, jurnalul a trecut de la conexiune locală la ascultare. Următoarea căutare spre 2 a început după 4227 ms și legătura era pregătită încă 2318 ms mai târziu. Nu am repornit Bluetooth pe 1. Conectarea prin USB, starea de veghe a tabletei și eliberarea conexiunii cu Motorola au coincis cu recuperarea. Nu putem atribui rezultatul unui singur factor.

În seria a patra, [prima tabletă](probe-ble/chain-recovered-entry.png) a înregistrat încă zece pachete distincte, iar în a cincea încă douăzeci. Pentru fiecare apar toate cele șase etape până la notificarea locală. Nu am recitit simultan jurnalele celorlalte două tablete. Ecranul Motorola confirmă primirile. Aplicația afișează cuantilele prin rangul rotunjit în sus, calculat numai pe încercările confirmate. În total, 20 din 30 au primit confirmare, inclusiv în numitor cele cinci cu 2 oprit intenționat și cele cinci din timpul revenirii. Acest raport nu estimează rata de succes în sală.

### Prima rulare A/B prin trei tablete

În prima rulare a [probei automate](../tests/devices/chain/README.md) cu Motorola și 1 pe USB, aceleași APK-uri, am obținut două cazuri și ambele primiri, la 3,4 s pentru A și 4,5 s pentru B. Citirea interfeței Sunmi în timpul traficului continuu a depășit termenul scriptului la 56,4 s de la pornire. Jurnalul a continuat să înregistreze cadre în ambele sensuri. Proba s-a oprit înainte de întrerupere și preluare. La 120 s de la fiecare trimitere, participantul avea doar primirea și dispeceratul păstra două cazuri fără preluare.

### Preluare selectivă prin trei tablete, în ambele sensuri

Pe 12 decembrie 2026 am păstrat tabletele 2 și 3 cu Lanț 0.2 și am trecut prima tabletă la 0.4 din `3551a4b`, SHA-256 `26bc5b36027c056aa3656815443d12c20f8a8175a5f6eb7ec4cbf37804e8adbc`. Motorola a rulat mai întâi `22f7290`, apoi `cd1b9da`, SHA-256 `7bb47ee7470635fbcfd9cebf2bfaa3c4e7dfbe87cf4713894d284694363a82a6`. Pe același Motorola am folosit două identități de participant și dispeceratul. Ambele alerte au avut reperul fictiv Arcul de Mentă și același motiv. Cele trei Sunmi V2 au transmis prin BLE, cu retur de probă pe 3. MacBook a comandat ecranele prin USB. Am oprit **releul 1** după ambele primiri și am ales un singur caz în pauză.

| Caz ales | Primire A | Primire B | Reacția operatorului | După reconectare, de la trimiterea inițială | Dispecerat |
| --- | ---: | ---: | ---: | --- | --- |
| [A în pauză](probe-ble/chain-ab-pause.png) | 3,6 s | 5,9 s | 41,7 s | [A preluare la 68,0 s](probe-ble/chain-ab-a.png), [B doar primire la 120 s](probe-ble/chain-ab-b.png) | [2 cazuri, doar A preluat](probe-ble/chain-ab-desk.png) |
| [B în pauză](probe-ble/chain-b-pause.png) | 3,5 s | 3,9 s | 34,5 s | [A doar primire la 120 s](probe-ble/chain-b-a.png), [B preluare la 74,4 s](probe-ble/chain-b-phones.png) | [2 cazuri, doar B preluat](probe-ble/chain-b-station.png) |

Duratele afișate sunt măsurate pe Motorola. Reacția se măsoară de la primirea la stație. Confirmarea preluării include pauza și timpul operatorului. Separat, pe ceasul monoton al MacBook, în prima rundă serviciul era absent la 43 s, am apăsat preluarea la 58,7 s, am verificat doar primirea pe ambele ecrane la 61,2 și 67,3 s și am pornit 1 la 73,8 s. În a doua rundă valorile corespunzătoare au fost 42,8, 59,0, 61,7, 69,1 și 75,5 s. Proba automată a verificat la final de două ori cazul ales și numărul de fișe. Oprirea de pe 1 nu demonstrează recuperarea la pierderea lui 2.

După instalare, în prima sesiune a tabletei 1 apar cinci deconectări GATT 133 și nouă pachete abandonate cu `queue_full`. După [repornirea lui 1](probe-ble/chain-ab-relay.png) am citit 29 de mostre de la 2 între −38 și −34 dBm, mediana −35 dBm. După a doua repornire am citit 22 între −36 și −33 dBm, mediana −36 dBm. În cele două intervale citite de la repornire nu apar erori sau pachete abandonate. Capturile sunt din aplicațiile de exercițiu, fără barele de sistem.

### Seria cu semnal pe două legături

Cu aceeași configurație ca la preluarea B, am rulat o nouă serie de 10 probe **Pe masă**, fără o distanță măsurată. [Toate cele 10 primiri](probe-ble/chain-ten-rssi.png) au fost confirmate. [Duratele](probe-ble/chain-ten-rssi-details.png) au fost 3153, 2872, 2898, 3083, 2838, 2778, 2929, 2933, 2924 și 2931 ms, p50 de 2924 ms și p95 de 3153 ms prin rangul rotunjit în sus. Fără expirări sau opriri. Motorola a înregistrat 20 de citiri de la 1, între −74 și −62 dBm, mediana −67 dBm. În cele 140 de rânduri noi pe 1 am găsit 20 de citiri de la 2, între −37 și −33 dBm, mediana −36 dBm, și 20 de evenimente din fiecare etapă de la primire la notificare. Lipsește o măsurare pe legătura 2 cu 3. Diferența între citiri nu se traduce în metri. Versiunile și condițiile seriilor diferă.

### Motorola pe baterie în sală

Am păstrat configurația seriei precedente și am mutat doar telefonul, pe 12 decembrie 2026. Am repetat mai întâi o serie de control pe USB. Apoi am scos Motorola din USB înainte de fiecare deplasare și l-am reconectat după serie. Fiecare încercare trimite o alertă fictivă distinctă, o singură dată. Telefonul verifică răspunsul criptat, cu o limită de 10 s. Cele trei tablete transmit prin Bluetooth. Rețeaua IP este oprită în proba Voost. Am lăsat neschimbate setările de internet ale telefonului.

Reperul de teren este distanța aproximativă de la Motorola la **prima** Sunmi. Pentru 5 m am folosit estimarea comunicată de persoana cu telefonul. Selectorul existent în această versiune descrie distanța până la **ultima** tabletă. A rămas pe „Pe masă” la 5 m. La seriile următoare am folosit valoarea aleasă pe ecran ca etichetă a deplasării. Nu am măsurat distanța până la ultima tabletă sau între tablete.

| Distanță până la prima Sunmi | Primiri | p50 / p95 | Durate confirmate în ordine, ms | Semnal primit pe Motorola de la 1, mediană și interval | Semnal primit pe 1 de la 2, mediană și interval |
| --- | ---: | ---: | --- | --- | --- |
| [Control pe USB, distanță necunoscută](probe-ble/chain-pre-walk.png) | 5/5 | 3153 / 3262 ms | Numai sumar | −77 [−81, −70] dBm | −37,5 [−38, −36] dBm |
| [Aproximativ 5 m](probe-ble/chain-walk-5m.png) | 5/5 | 3222 / 3623 ms | 3192, 3111, 3222, 3623, 3380 | −77,5 [−86, −74] dBm | −35,5 [−41, −34] dBm |
| [Etichetă 10 m](probe-ble/chain-walk-10m.png) | 5/5 | 3445 / 4013 ms | 3518, 3441, 3445, 3230, 4013 | −80 [−84, −78] dBm | −38 [−39, −36] dBm |
| [Etichetă 15 m, prima încercare](probe-ble/chain-walk-15m.png) | 0/5 | — | 5 expirări fără legătură, fiecare la 10 s | Fără citiri în serie | Fără citiri în serie |
| [Control pe USB după 15 m](probe-ble/chain-walk-control.png) | 5/5 | 3084 / 3166 ms | Numai sumar | −65,5 [−69, −62] dBm | −33 [−34, −32] dBm |
| [Etichetă 15 m, repetare](probe-ble/chain-walk-15m-retry.png) | 5/5 | 4888 / 6481 ms | 6481, 5815, 4888, 3195, 3385 | −89 [−91, −87] dBm | −33 [−34, −32] dBm |
| [Circa 15 m, etichetă inițială 20 m](probe-ble/chain-walk-20m.png) | 5/5 | 4548 / 7759 ms | 3630, 7759, 5238, 4071, 4548 | −91,5 [−95, −86] dBm | −31 [−34, −30] dBm |
| [Reper 15 m, după redeschidere](probe-ble/chain-walk-15m-reopen.png) | 5/5 | 4487 / 5483 ms | 5290, 4308, 5483, 4487, 3946 | −92 [−96, −90] dBm | −32 [−34, −31] dBm |

Pentru fiecare dintre primele trei serii am verificat câte 10 citiri pe fiecare dintre cele două legături măsurate și 10 cadre distincte pe prima Sunmi. Toate aceste cadre au parcurs în ordine primirea, oferta spre 2, scrierea, răspunsul, coada de retur și notificarea locală. În jurnalul aceleiași sesiuni intervalele au fost 958–1027, 1028–1097 și 1102–1171, fără erori în interior. Între primele două deplasări există o deconectare a telefonului urmată de revenire. Nu am extras simultan jurnalele de pe 2 și 3.

**Prima încercare la 15 m.** Tableta 1 a înregistrat o deconectare a telefonului înainte de observarea scoaterii din USB. Jurnalul între secvențele 1172 și 1175 arată doar deconectarea, ascultarea, conectarea și trecerea la starea pregătită, după 112614 ms de la deconectare. Niciun cadru primit. Pe Motorola toate cele cinci încercări au expirat înainte ca aplicația să poată trimite. Valoarea afișată sus în captură este ultima citire disponibilă la revenire. Nu există mostre de semnal în serie. Nu putem atribui eșecul distanței. La întoarcere am repetat automat cinci probe pe USB. Toate au fost confirmate, cu zece cadre complete și zece citiri pe fiecare dintre primele două legături. Secvențele 1176–1245 pe 1 nu au avut erori.

**Repetare la 15 m.** Am cerut păstrarea aplicației deschise pe durata deplasării. Între control și serie nu apare nicio întrerupere în jurnalul primei tablete. Secvențele 1246–1315 cuprind toate cele zece cadre cu retur și zece citiri pe legătura spre 2. Pe telefon au fost zece citiri. Cu prima conexiune pregătită, toate cele cinci confirmări au revenit în termen. Păstrăm rezultatele separat. O conexiune deja stabilită și căutarea unui releu de la distanță sunt situații diferite.

**Corecția reperului.** Radu a măsurat ulterior cu aplicația de măsurare de pe iPhone circa 15 m până la prima Sunmi pentru deplasarea etichetată „20 m”. Păstrăm eticheta originală în captură și raportăm distanța corectată. Această serie a început cu legătura pregătită. Secvențele 1316–1385 pe prima tabletă arată zece cadre distincte, fiecare cu toate cele șase etape, fără erori. Au fost zece citiri pe fiecare dintre primele două legături. Celelalte repere rămân estimări distincte. Nicio serie de aici nu validează 20 m.

**Redeschiderea aplicației.** Înaintea ultimei deplasări am trecut Voost în fundal. Prima tabletă a raportat deconectarea la secvența 1386. Între timp, legătura spre a doua tabletă a căzut cu `gatt_8` și a revenit în 7831 ms. Am observat o nouă înregistrare a telefonului după scoaterea din USB. Între starea pregătită la secvența 1404 și primul cadru primit la 1405 au trecut 30424 ms pe același ceas. Nu cunoaștem locul telefonului la înregistrare. Seria măsoară transferul cu legătura deja stabilită. Secvențele 1405–1474 cuprind zece cadre complete fără erori și zece citiri de la 2. Motorola a înregistrat zece citiri de la 1 în timpul probelor.

**Întrerupere în repaus.** Înaintea controlului, fără o serie activă, jurnalul primei tablete arată pierderea conexiunii spre 2 la 356612 ms de la pornire și suspendarea intrării pentru telefon. Au urmat 68 de deconectări GATT 133. La 848479 ms interfața Bluetooth a fost raportată ca dezactivată, la 852493 ms legătura spre 2 era pregătită, iar la 857008 ms telefonul era din nou conectat. Pierderea și revenirea pe legătura dintre primele tablete sunt separate de circa 496 s pe ceasul primei tablete. Nu am stabilit cauza sau dacă legătura s-ar fi refăcut fără schimbarea stării Bluetooth.

Acestea sunt măsurători dus-întors cu stația de exercițiu pe Motorola. Numărul mic de probe și distanțele aproximative nu stabilesc raza sigură, câte tablete sunt necesare în sală sau timpul până la preluarea de către o persoană.

### Primele două amplasări cu tabletele depărtate

Am păstrat Motorola `cd1b9da`, prima Sunmi cu Lanț 0.4 și celelalte două cu 0.2. Trei tablete fizice, fără IP în Voost, cu legături BLE impuse de numere. Înainte de deplasare, [controlul pe USB](probe-ble/chain-control-line.png) a avut 5 primiri din 5 în 3286, 3279, 3070, 3402 și 4511 ms, p50 de 3286 ms și p95 de 4511 ms. Distanțele nu au fost măsurate. Cele zece citiri pe Motorola au fost între −79 și −67 dBm, mediana −68,5 dBm. Pe 1 am observat în direct între secvențele 1475 și 1544 zece cadre primite și zece puse pe retur. Cele zece citiri de la 2 au avut mediana −34 dBm, între −39 și −33 dBm.

Radu a descris ordinea fizică de la calculator către telefon. În ambele deplasări aplicația de pe telefon a păstrat aceeași etichetă „3 relee · 30 m”. Acest număr descrie configurația propusă. Calculatorul a rămas în afara traseului. Tableta 3 întorcea pachetele, iar stația de exercițiu și participantul erau pe Motorola.

| Ordine fizică de la masă | Primiri în 10 s | Fără legătură în tot intervalul | Trimitere încercată, fără confirmare |
| --- | ---: | ---: | ---: |
| 3, 1, 2, Motorola lângă 2 | 0/5 | 2 | 3 |
| 3, 2, 1, Motorola lângă 1 | 0/5 | 2 | 3 |

În prima amplasare, distanțele rămân neclare. Pentru a doua, estimarea de circa 10 m între două tablete consecutive ar însemna circa 20 m de la telefon la 3 în linie dreaptă, dacă erau aliniate. Primul interval, de la calculator la 3, nu contribuie. Nu avem o măsurare fizică a segmentelor. Am exclus aceste două serii din probele distanței până la 1.

În [istoricul comun](probe-ble/chain-spaced-history.png) apar 10 expirări, dintre care 4 fără legătură. Am calculat prima serie prin diferență față de [ultimele cinci probe](probe-ble/chain-spaced-second.png). În ultima serie, primele trei au avut o tentativă de trimitere. Primele două au fiecare câte o citire de la 1, −55 și −61 dBm. Ultimele două încercări nu au putut trimite. Fiecare expirare reprezintă 10 s de observație. Starea de sus din captură a fost citită la revenire. Conexiunea cu 1 sau acceptarea locală a cererii nu arată ce a ajuns la 2 sau la 3. Nu deducem o cauză radio din ordinea aparatelor.

#### Ce a înregistrat prima Sunmi în sală

Am exportat jurnalul de pe prima tabletă prin USB înaintea actualizării la 0.6. Toate cele 4467 de rânduri din copia anterioară se regăsesc identic la începutul celor 4701 de rânduri exportate. Am delimitat probele folosind secvențele în ordine din aceeași sesiune a tabletei, între cele două controale cu cinci primiri. Am corelat fiecare cadru doar în interiorul jurnalului. Nu am scăzut ceasurile telefonului și tabletei.

| Amplasare | Primele două cereri complete la 1 | Eroare la scrierea către 2 | Refacerea legăturii 1 → 2 |
| --- | --- | --- | --- |
| 3, 1, 2 de la masă | 1545 și 1547 | 1549, după 14 846 ms de la prima recepție | 1585, la 49 255 ms de la eroare |
| 3, 2, 1 de la masă | 1591 și 1593 | 1595, după 12 781 ms de la prima recepție | 1624, la 60 613 ms de la eroare |

Pe fiecare rând, tableta 1 a înregistrat două cereri distincte de la participant, câte o ofertă de transmitere pentru fiecare și o singură eroare `write_133` la prima cerere pe ieșirea spre 2. Pentru niciuna dintre cele patru cereri nu există scriere confirmată, răspuns înregistrat sau retur pe 1. Pentru celelalte două tentative indicate de Motorola nu am găsit cadre complete la intrarea lui 1. Cele patru expirări fără legătură rămân separate.

La prima amplasare, până la revenire au fost cinci deconectări cu `gatt_133`. La a doua, două scanări au expirat și au urmat două deconectări cu același cod. Ambele refaceri au durat mai mult decât cele 10 s ale unei încercări. Codul este generic. Avem un punct de întrerupere observat pe ieșirea 1 → 2. Pentru a afla dacă 2 sau 3 au primit totuși date trebuie comparate jurnalele lor. Distanța, orientarea și aglomerația nu pot fi izolate ca explicație din aceste observații.

### Control după întoarcere, căutare pornită odată cu seria

Pe 12 decembrie 2026 în jurul orei 16:00 la București am actualizat prin USB Motorola edge 50 ultra cu Android 17 la `953d9b2`, SHA-256 `10fb41a8424c366d72597beed5994efcc4ec007d3fd531c098250f13074444b4`. Am verificat păstrarea celor zece expirări anterioare în istoric. Tabletele pe baterie au păstrat ordinea logică fixă, prima cu 0.4 și celelalte cu 0.2. Nu am măsurat pozițiile la acest control. IP a rămas în afara probei. Telefonul era conectat la MacBook doar pentru controlul interfeței.

Am ales **3 relee**, am lăsat ambele distanțe necunoscute și am activat **Caută doar când pornesc seria**. [Sumarul](probe-ble/chain-cold-android.png) arată **5/5 primiri**, p50 de 3572 ms și p95 de 5399 ms. Nicio expirare sau oprire. Zece mostre RSSI la prima legătură, mediana −67 dBm, interval −70…−65 dBm. [Detaliile fiecărei încercări](probe-ble/chain-cold-android-details.png) provin de pe același Motorola.

| Probă | Până la trimitere | Trimitere până la pregătirea răspunsului | Retur până la confirmare | Total |
| --- | ---: | ---: | ---: | ---: |
| 1 | 1828 ms | 1862 ms | 1709 ms | 5399 ms |
| 2 | 0 ms | 1802 ms | 1890 ms | 3692 ms |
| 3 | 0 ms | 1624 ms | 1616 ms | 3240 ms |
| 4 | 0 ms | 1895 ms | 1469 ms | 3364 ms |
| 5 | 0 ms | 2046 ms | 1526 ms | 3572 ms |

Doar prima încercare include descoperirea releului de pe Motorola. Celelalte patru au folosit legătura deja deschisă. Stația de exercițiu de pe telefon a confirmat primirea. Nu am măsurat preluarea de către un operator în această serie. Am regăsit pe 1 la secvențele 1636–1705 zece cadre distincte, fiecare cu recepție, ofertă, scriere, răspuns, punere în coadă și notificare. Cele cinci răspunsuri arată că legătura s-a refăcut la întoarcere. Ele nu explică cele două serii fără confirmare și nu validează o distanță, angajarea unui anumit număr de tablete sau modul automat.

OpenAI Codex a operat ecranul prin ADB autorizat, a verificat și a decupat capturile din aplicație și a transcris timpii. Aceleași instrumente și licențe ca la [probele de distanță](RAZA.md). Date de exercițiu, fără identificatori ai aparatelor în imagini.

## Dispecerat Mac prin Bluetooth

Pe 12 decembrie 2026, în exercițiul [cu stație nativă și hartă în Chrome](../network/mac/README.md), Motorola edge 50 ultra a fost participantul. O Sunmi V2 a oferit ultimul segment Bluetooth către MacBook, iar celelalte două puteau prelungi traseul. Telefonul și POS-urile au rămas în prim-plan în timpul citirilor. Cablurile USB au servit la configurare, control și citirea jurnalelor. Preluarea pe Mac și confirmarea ei pe telefon sunt observații separate.

### Traseu impus și retur demonstrat

La cazul **#3**, am impus trecerea prin trei POS-uri. Pe traseul Motorola → T3 → T2 → T1 → Mac am corelat 89 de repetări ale cererii și răspunsurile. Telefonul a confirmat primirea după **3,4 s** și preluarea după **294,1 s de la trimiterea inițială**, cu pauza inclusă. Ultimul timp include așteptarea operatorului și reluarea. Nu măsoară latența de transmisie.

Pe T3, [mesajul verde](probe-ble/mac-03-t3-verde.png) și [răspunsul albastru](probe-ble/mac-03-t3-albastru.png) provin din două capturi fizice de 720 × 1440 px. [Validatorul](../tests/devices/signal/README.md) a măsurat 80,97% verde și 81,05% albastru, cu toate marginile și colțurile trecute. Bara Android acoperă o parte din indicația de jos în primul cadru. Versiunea 0.10 mută indicația. Nu am măsurat luminozitatea sau distanța de citire. Culoarea arată traficul local, iar confirmarea participantului a fost verificată separat.

La **#4**, prima confirmare pe telefon a venit după **37,0 s**. În două intervale din sală am regăsit câte 43 și 74 de transmisii ale aceleiași cereri pe cele trei POS-uri, cu răspunsurile corespunzătoare. Între ele, T1 a consemnat o pauză de 3 356 ms a legăturii cu stația. Reluarea pe masă păstrează cazul. Nu am măsurat suficient de precis pozițiile pentru o comparație de rază.

### Modul avion pe participant și la capăt

La **#6**, telefonul s-a oprit fără răspuns. După revenirea Bluetooth pe T1 și reluarea aceleiași alerte, primirea a fost confirmată la 18:18:11, după **442,1 s cu pauze**. La **#7** am verificat explicit pe Motorola 0.5 și T1 modul avion activ, Wi-Fi oprit și Bluetooth reactivat. T1 folosea **Mac BLE**, fără tunel USB către stație. La 18:24:58 am trimis SOS, la 18:25:00 Motorola a afișat primirea după **2,1 s**. Operatorul nu a preluat cazul în fereastra de 120 s. Preluarea ulterioară la stație nu dovedește afișarea pe participant. Acest control nu stabilește prezența tuturor celor trei POS-uri pe traseu.

Separat, pe T3 0.10, la pierderea vecinului la 245 268 ms de la pornire, ruta cu două POS-uri a fost înlocuită cu una cu trei la 250 152 ms. Am măsurat **4 884 ms** pe ceasul propriu al T3. În acel interval nu a existat SOS.

### Alegerea automată și proba fără răspuns

Motorola 0.6 a folosit alegerea automată. T1 0.10 era capătul Mac BLE. T2 0.9 și T3 0.10 aveau rol de releu automat către dispecerat. Între 18:52:59 și 19:01:06, Mac a înregistrat șapte cazuri noi, **#8–#14**, și câte o preluare. În aceeași ordine, T1 a observat șapte cereri criptate distincte și 75 de transmisii ale lor. Am corelat exporturile POS prin referința cadrului, inclusiv 37 de răspunsuri distincte comune pe T1 și T2. Asocierea cu numerele Mac se bazează pe ordine și ore aproximative. Ceasurile aparatelor nu au fost sincronizate pentru măsurarea duratelor între ele.

| Caz pe Mac | Primire pe Mac | Reacția operatorului | Ce arată T1 în intervalul corespunzător |
| --- | --- | ---: | --- |
| #8 | 18:52:59 | 39,5 s | 29 cereri și 30 răspunsuri, toate regăsite și pe T2 |
| #9 | 18:54:48 | 11,1 s | 7 cereri și 8 răspunsuri |
| #10 | 18:56:04 | 8,7 s | 7 cereri și 8 răspunsuri |
| #11 | 18:56:48 | 15,3 s | 9 cereri și 9 răspunsuri. Fragment refuzat după eliberarea ramurii. Nicio cerere ulterioară cu aceeași referință. |
| #12 | 18:58:02 | 24,8 s | Primele 7 cereri și răspunsuri apar și pe T2. După eliberare și un fragment refuzat, încă 2 cereri și răspunsuri pe T1. Pauză de 24 652 ms între cereri. |
| #13 | 18:59:12 | 2,9 s | 3 cereri și 4 răspunsuri |
| #14 | 19:00:48 | 17,6 s | 8 cereri, eliberare, fragment refuzat. Alte 3 cereri după un interval de 63 317 ms între cereri. 11 răspunsuri în total. |

Un răspuns suplimentar este compatibil cu trimiterea de la stație la preluare. Evenimentul `fragment_rejected` nu conține tipul sau conținutul mesajului. La #11, #12 și #14 a apărut la 21, 13 716 și respectiv 5 428 ms după `release`, în apropierea orei preluării. Nu știm ce a afișat Motorola în fiecare din aceste șapte probe. Nu calculăm o rată de succes din cazurile care au ajuns pe Mac.

În jurul orei **19:02** am observat o întrerupere prelungită. La T1, secvența 1504 a eliberat ramura la 19:02:05,899. Nu a urmat un eveniment de pierdere a stației. La 19:02:13 Mac căuta capătul. La 19:02:31,424 T2 a pierdut legătura, a retras intrarea și a acumulat 42 de căutări expirate la rând până la 19:12. La citire, T1 încă afișa **Mac BLE · conectat**. T1 și T2 aveau Bluetooth pornit, Wi-Fi oprit și modul avion activ. T1 raporta Bluetooth pornit continuu din jurul orei 18:55:29.

Pe Motorola am găsit o **alertă distinctă inițiată la 19:03:14, fără confirmare de primire sau preluare**. Ecranul arăta două opriri, la 69,9 și 193,2 s de la trimiterea inițială. Sunt momente cumulative. Nu a apărut un caz nou în dispecerat în intervalul respectiv. La citirea ulterioară telefonul avea Bluetooth pornit, Wi-Fi oprit și modul avion oprit. Nu cunoaștem starea exactă a comutatoarelor telefonului la trimitere.

La 19:21:17, repornirea exclusivă a releului din aplicația T1 a produs trei evenimente de conectare în primele 26 ms. Niciunul nu a înregistrat dispeceratul. Am oprit și repornit Bluetooth doar pe T1, păstrând modul avion și Wi-Fi oprit. La 19:23:51,687 T1 asculta din nou și la **19:24:07,351** a înregistrat stația. Harta din Chrome a confirmat conexiunea, cu cele 14 cazuri păstrate. Următoarea întrerupere, la 19:24:50, s-a încheiat automat în **9 374 ms** pe T1. Am observat un dezacord între stările celor două aparate. Nu putem atribui defectul unei comenzi, unei distanțe sau unei componente precise din Android.

### Proveniență și reproducere

Radu a inițiat probele din sală și a operat dispeceratul. OpenAI Codex (GPT-6.3 Astra) a configurat echipamentele, a operat controale autorizate de exercițiu, a extras evenimentele Voost și a verificat capturile. Jurnalele brute rămân locale. Vezi [colectarea](../chain/README.md#raport-cu-un-singur-cablu), [compararea evenimentelor](../chain/timing/README.md), [instalarea și inventarul Mac](../network/mac/README.md#verificare-și-surse) și [proba de revenire simulată](../chain/tests/recovery/README.md).

| APK de pe bancul de probă | SHA-256 |
| --- | --- |
| Motorola 0.5 | `f77c76544feb726710655b5ad1a2213e54dd03cb91ffa7ced7dd89cfd60a3971` |
| Motorola 0.6 | `8ac74033434b560a7f7b3c72b7f6a830c87aa2d86141d405ff70229eb9beeadf` |
| Sunmi 0.10 | `7816611484cc9ee874dd2aacea0d41235a158e4b79eceb87c03886806d39b7e4` |

### Când T1 păstrează o conexiune veche · 12 decembrie 2026

Ora locală indică succesiunea observațiilor, fără sincronizare de precizie între aparate. Sunt exerciții cu aparate fizice. T1 a rămas în mod avion, cu Wi-Fi oprit. USB a servit la control și citirea jurnalului. Mac-ul a folosit CoreBluetooth pentru legătura cu T1.

- La 19:39:32 Mac-ul a revenit la căutare. Cu capătul în versiunea 0.11, instalată la 19:46, refacerea serviciului GATT a lăsat legătura indisponibilă. Am oprit și repornit manual numai Bluetooth pe T1. La 19:48:31 Mac-ul a indicat din nou legătura.
- La 19:57 Mac-ul căuta, iar pe T1 ultima stare a rămas `desk_ready`, secvența 19. Relansarea aplicației Mac la 20:00:42 nu a refăcut legătura. După oprirea Bluetooth pe T1 la 20:01:38 și reactivare, Mac-ul a raportat conectarea la 20:02:15.
- La 20:07:36 T1 a observat o deconectare. La 20:07:42 a înregistrat din nou stația, fără intervenție. Pe același ceas, intervalul dintre evenimente a fost de 5 514 ms.
- La 20:09:16 Mac-ul a revenit la căutare. La 20:11 T1 păstra încă starea `desk_ready`, secvența 31. Am repetat verificările fără caz deschis și am repornit manual numai Bluetooth pe T1. Jurnalul local a indicat `disabled` la 20:12:43, `listen` la 20:12:55 și `desk_ready` la 20:13:12. La 20:13:13 stația a confirmat legătura.

Aceste observații justifică verificarea contactului recent. Nu stabilesc cauza în controler, în sistem sau în aplicație. O stare de legătură sănătoasă nu dovedește primirea sau preluarea vreunui SOS.

### Hartă stradală și participant Android · 12 decembrie 2026

Pe MacBook am verificat serviciul de afișare, străzile locale și redeschiderea stației cu formatul geografic. S-au păstrat cele 14 cazuri anterioare, toate preluate, fără conversia reperelor în puncte reale. Pe Motorola 0.7 am verificat revenirea la SOS dintr-o încercare oprită și disponibilitatea opțiunii **Include locația**. Până la 20:16 nu exista un caz geografic nou. Probele automate cu coordonate sintetice nu demonstrează o poziționare fizică în sală.

| Aplicație instalată | SHA-256 APK |
| --- | --- |
| Sunmi 0.11 | `3209de46cb4738d0301ebea93a00c3df00750a21861a75ffc394f8281d1e7afc` |
| Motorola 0.7 | `7d8f72831d92ec134b7f894e5871ab0f5694f8ba06f07cd65523b462d4408976` |

### Contactul cu stația și primul SOS cu poziție reală · 12 decembrie 2026

Sunt exerciții pe aparate. Ceasurile locale permit o comparație pe fiecare aparat separat. T1 este o Sunmi V2 pe Android 7.1.1. MacBook-ul a folosit CoreBluetooth, iar pagina din Chrome a citit cazurile local. Cablurile USB au permis instalarea și verificările. Nu am trecut alertele prin cablu. Nu am inclus coordonatele, referințele mesajelor, codurile sau identificatorii dispozitivelor în acest raport.

La **20:24** am instalat pe Mac [verificarea portului în repaus](../network/mac/radio/resume/README.md). Căutarea nu a refăcut legătura deja pierdută cu T1 0.11. După verificări fără alerte deschise, am repornit manual Bluetooth doar pe T1. Aplicația a înregistrat `disabled` la 20:26:17,721, `listen` la 20:26:26,443 și `desk_ready` la 20:26:42,118. Mac-ul a raportat prima verificare reușită în 51 ms și 13 din 13 până la 20:29:02. Două deconectări observate apoi de T1, la 20:29:10 și 20:36:46, s-au încheiat fără intervenție după 6.627 și respectiv 4.605 ms pe ceasul T1.

La **20:41** am actualizat doar T1 la 0.12 dedicat. Jurnalul a marcat un fragment refuzat la 20:41:23,820, înainte de înregistrarea stației la 20:41:32,018. Modul avion și Bluetooth erau active, Wi-Fi oprit. La 20:42:50 am activat pe ecran, cu acceptul lui Radu, [o singură încercare de repornire pe T1](../chain/tests/t1-recovery/README.md). Starea de contact verificat și opțiunea de anulare au devenit vizibile. După pierderea legăturii la 20:45:24,483, stația s-a înregistrat din nou pe T1 în 2.830 ms. Mac-ul a raportat 54 din 54 de verificări reușite până la 20:55:06. Nu a apărut `desk_cycle` în exportul până la 20:57:23. Am verificat pe dispozitiv activarea opțiunii. Nu am provocat un blocaj pentru a forța intervenția.

| Caz | Prima cerere pe T1 | Recepții ale aceleiași cereri pe T1 | Răspunsuri pe T1 | Observații |
| --- | --- | ---: | ---: | --- |
| #15 | 20:39:05,327 | 3 | 3 | T1 0.11. Caz preluat pe Mac, fără poziție. Nu am verificat confirmarea pe telefon. |
| #16 | 20:44:10,308 | 9 | 10 | T1 0.12. O cerere inițială și opt repetări. Un singur caz nou, fără poziție. Motorola a afișat primirea și preluarea. |
| #17 | 20:56:22,761 | 38 | 39 | T1 0.12. Un singur caz nou cu poziție. La încheiere, pe Mac erau 17 cazuri și 17 preluări. Pe Motorola am verificat atât primirea cât și preluarea. |

La **#17**, Motorola 0.7 a primit permisiunea de poziție precisă în prim-plan după alegerea **Include locația**. La 20:56:21 a inițiat SOS. Am verificat prin ADB mesajele **Locație inclusă la SOS**, **Primire confirmată**, **Preluare confirmată** și **Alertă preluată**. Bluetooth era pornit, Wi-Fi și modul avion oprite. La stație am verificat că punctul se afla în zona hărții offline și că serviciul a putut furniza sectorul stradal local. Precizia estimată de telefon a fost **±8 m**, iar vechimea punctului la trimitere **1.973 ms**. Nu am măsurat abaterea față de un reper topografic și nici timpul radio din această vechime. Am probat un punct unic la SOS. Nu am urmărit deplasarea ulterioară.

Nu deducem din aceste observații o garanție de livrare, lipsa internetului pe toate aparatele sau numărul de POS-uri intermediare. Actualizările de continuitate a afișării și de reluare WebKit au fost testate separat, fără a înlocui consola folosită pentru aceste cazuri.

| Componentă din probă | SHA-256 |
| --- | --- |
| Executabil Mac cu verificarea legăturii, `772600e` | `163213a0bc93c695e354e0e00e5a1c3b4d6e22624560457815d0f27bb0246d03` |
| APK Sunmi 0.12 dedicat T1 | `5f56fb800f5cffb24e2422405c323e58ea13609e04dc493aca064fe32930d5fa` |
| APK Sunmi 0.12 obișnuit pentru T2 și T3 | `866ac6536ccd56527e4a168e5b30b9c713fd0e36acc2074e47c57f6f17f3d406` |

### Două relee automate și confirmarea pe Motorola

Pe 12 decembrie 2026 am actualizat T2 de la 0.9 și T3 de la 0.10 la același APK 0.12 obișnuit. Am verificat pe fiecare tabletă pachetul instalat, rolul **Releu automat → Dispecerat**, semnalul luminos, modul avion activ, Bluetooth pornit și Wi-Fi oprit. Pachetul obișnuit nu poate reporni automat Bluetooth. În exporturile vechi de pe T2 și T3 nu am găsit cererile #16 și #17 văzute pe T1. Absența unei înregistrări nu reconstituie traseul.

După o căutare expirată pe T3, a doua a găsit serviciul la 21:12:06,520. La 21:12:14,292 aplicația a înregistrat o cale de un pas spre capăt, cu prima citire de −32 dBm. T2 continua să caute. În această perioadă MacBook-ul a primit trei cazuri noi, toate preluate, fără locație.

| Caz | Primire pe Mac | Ce am putut verifica separat |
| --- | --- | --- |
| #18 | 21:12:50 | Între 21:12:49,595 și 21:13:04,085 T3 a înregistrat zece recepții ale aceleiași cereri și unsprezece răspunsuri transmise către intrare. Orele corespund probei, fără dovada afișării pe telefon. |
| #19 | 21:13:21 | Am verificat cazul și preluarea la stație. Nu am citit confirmarea pe telefon. |
| #20 | 21:13:48 | Motorola a inițiat SOS la 21:13:45. A afișat **Primire confirmată** după **2,8 s** și **Preluare confirmată** după **6,3 s**, ambele de la inițiere. Al doilea interval include reacția operatorului. |

La citirea ecranului după #20, Motorola indica **Alertă preluată** și **SOS fără locație**. Modul avion și Bluetooth erau active, Wi-Fi oprit. Nu am înregistrat continuu setările radio. Nu atribuim acestei probe și poziția reală măsurată separat la #17.

### T2 regăsește traseul și trece de la doi pași la unul

În aceeași seară, pe T2 au expirat 33 de căutări înainte de repornirea aplicației și alte 44 în sesiunea următoare. Ultima dintre ele s-a încheiat în timpul opririi manuale a radioului. La verificarea de la 21:16, serviciul era activ, permisiunea de scanare acordată și ultimele cinci căutări ale aplicației aveau zero rezultate în raportul Android. Pe Mac, 69 din 69 de verificări ale legăturii cu T1 reușiseră de la ultima înregistrare.

Cu acordul lui Radu, am oprit și reactivat **o singură dată Bluetooth pe T2**, din setările Android prin USB. Am păstrat modul avion activ și Wi-Fi oprit. După reactivare, prima căutare a început la 21:20:23,701. T2 a găsit serviciul în **137 ms** și a înregistrat ruta în **6,413 s** de la începutul căutării. Pe ecran apărea **Spre capăt · 2 pași · conectat**, cu −36 dBm.

La 21:25:38,104 T2 a înregistrat o deconectare. La 21:25:42,420, după **4,316 s**, a obținut automat o rută de **un pas**, cu −61 dBm. Nu am mai intervenit. Până la citirea de la 21:26 nu exista o cerere SOS nouă pe T2. Am observat schimbarea traseului disponibil, fără a proba livrarea prin toate cele trei tablete în acest interval.

Am folosit jurnalele locale [Voost · Lanț](../chain/README.md#raport-cu-un-singur-cablu), stările Android citite prin ADB, pagina operatorului și ecranul participantului. Duratele de descoperire și de reconectare provin din timpul monoton al T2. Radu a operat alertele și preluările. OpenAI Codex (GPT-6.3 Astra) a făcut actualizările, verificările și analiza evenimentelor. O revenire după repornire nu identifică singură cauza celor 77 de expirări.

### Schimbarea capătului de la T1 la T3

Pe 12 decembrie 2026, în exercițiul cu Lanț 0.12 și stația Mac cu verificări periodice, legătura cu T1 a căzut în mod repetat. La 21:37:43,228 Mac-ul a înregistrat capătul. După 3,294 s CoreBluetooth a semnalat deconectarea. T1 a înregistrat lipsa contactului la 21:38:12 și a continuat să raporteze Bluetooth pornit. Repornirea serviciului Voost pe T1 a fost urmată de conexiuni raportate de Android, fără o nouă înregistrare a stației pe acea tabletă.

Radu a mutat rolul de capăt pe T3. Ultima parte a traseului a rămas Bluetooth. La 21:44:49,105 stația a înregistrat un capăt și a continuat să primească răspunsuri inclusiv în timpul singurei opriri și reporniri manuale a Bluetooth pe T1 prin ADB. Jurnalul T1 arată Bluetooth oprit la 21:44:56 și din nou în așteptare la 21:45:21. Nu atribuim reconectarea Mac-ului repornirii T1.

- **#21 și #22** au fost preluate pe Mac. Pentru #21, Radu a confirmat că a văzut preluarea pe Motorola. După #22, cu 22 de cazuri preluate la stație, am citit și pe Motorola **Alertă preluată**. Ecranul participantului nu afișează numărul de caz de pe Mac.
- **#23 și #24** au fost primite și preluate la stație. Nu am verificat individual răspunsul pe telefon. T2 era configurată ca releu automat conform operatorului. Nu am stabilit câte relee a parcurs fiecare SOS.
- La 21:50:25,063 stația a pierdut din nou legătura. La 21:52:01,042 a înregistrat iar un capăt, după **95,979 s** pe ceasul Mac-ului. Au urmat două verificări reușite până la 21:52:22. Toate cele 24 de cazuri erau păstrate și preluate. Blocajul nu poate fi atribuit doar unei defecțiuni hardware pe T1.

Aceste observații provin din jurnalul local al stației, starea din Chrome, jurnalul Voost de pe T1, citirea ecranului Motorola și observațiile operatorului. Cazurile preluate nu indică numărul de încercări fără răspuns. Radu a trimis SOS-urile, a schimbat capătul și a operat preluările. OpenAI Codex (GPT-6.3 Astra) a făcut verificările, intervenția autorizată pe T1 și analiza. Nu am inclus coordonate sau identificatori de dispozitive.

**Versiune ulterioară probelor.** Am compilat separat [Lanț 0.13 pentru T1](../chain/tests/t1-recovery/README.md) și [stația cu reconectare la capătul cunoscut](../network/mac/radio/README.md), aceasta din urmă cu SDK macOS 15.2. Probele automate au folosit Bluetooth simulat. Niciuna dintre cele două modificări nu a fost activă în cazurile de mai sus.

### Poziția în cazurile 39–46

În seara de 12 decembrie 2026, Motorola a primit o variantă locală 0.7 care cerea poziția de la GPS și de la furnizorul combinat Android după apăsarea **Include locația**. La 13 decembrie, la 04:18, stația Mac afișa 46 de cazuri preluate. Două aveau un punct, #17 și #39. Fiecare caz putea fi preluat indiferent dacă avea o poziție.

| Caz | Ora primirii pe Mac, în București | Ce conținea cazul |
| --- | --- | --- |
| #39 | 22:54:27 | Poziție cu vechimea de 2,364 s la trimitere și precizia estimată de telefon de ±101 m. |
| #40–#44 | 23:13:08–23:17:19 | Cinci SOS-uri geografice, fiecare cu câmpul de poziție gol. |
| #45–#46 | 23:27:02 și 23:28:08 | Două SOS-uri geografice, ambele cu câmpul de poziție gol. |

Stația a validat mesajele. Lipsa punctului se vede în datele cazurilor înainte de desenarea hărții. La 23:22:55, între #44 și #45, stația a pierdut conexiunea, iar la 23:22:59 s-a înregistrat din nou. Acest interval nu coincide cu primirea vreunuia dintre cele șapte mesaje.

Am reprodus în Chrome două căi către același rezultat folosind pagina extrasă din APK-ul probei și date fictive. După **Altă probă**, alegerea locației trebuia repetată. Chiar și cu opțiunea activată, o poziție găsită abia după trimitere rămânea în afara cazului. Jurnalul acelui APK nu distingea aceste situații. Nu putem atribui una dintre ele fiecărui SOS din sală sau deduce ce confirmări a afișat Motorola din lista cazurilor preluate pe Mac.

Verificarea a folosit starea locală a stației, orele conexiunii BLE și APK-ul local cu SHA-256 `6d525d59a934bb66836a1ac3f138bcfa998e9919417956a05e7adda9b695c94f`. OpenAI Codex (GPT-6.3 Astra) a făcut analiza și probele în browser, cu senzori și transport simulate. Nu am inclus coordonatele, codurile sau identificatorii dispozitivelor.

La 13 decembrie, înainte de actualizare, am verificat prin USB că Motorola avea acest APK, permisiunea precisă și serviciul de localizare activ. Ecranul arăta ultima trimitere la 23:27:56, primirea și preluarea. Istoricul Android pentru Voost arată că furnizorii de poziție au fost solicitați aproximativ 2,94 s la 23:15:35, 4,53 s la 23:16:44, 4,49 s la 23:17:02 și 2,79 s la 23:27:53. Ultima căutare s-a încheiat chiar în secunda trimiterii afișate pe telefon. Aceste intervale explică cât de puțin timp avea Android să găsească un punct. Ele nu spun ce poziție avea fiecare furnizor în fiecare moment. Ceasul Mac-ului și cel al telefonului pot diferi.

### Un singur SOS pe Motorola și poziția pe Mac

Pe **13 decembrie 2026**, am păstrat toate cele 46 de fișe preluate, inclusiv orele și punctele lor, la repornirea recepției Voost. Mac-ul s-a înregistrat din nou prin BLE și a trecut două verificări de port consecutive. Am actualizat Motorola în loc, păstrând înscrierea ca **Telefon A** și confirmările ultimei alerte. Am văzut un singur buton **SOS**. La o atingere scurtă, telefonul a rămas pe ecranul de pornire și dispeceratul la 46 de fișe.

Am folosit Motorola Edge 50 Ultra cu Android API 37, Sunmi V2 în rol de capăt și MacBook cu dispeceratul local în modul Bluetooth. Pe telefon, Wi-Fi și modul avion erau oprite, iar permisiunea de localizare precisă era deja acordată. Am folosit USB pentru controlul interfeței și citirea rezultatelor. Traseul IP al participantului a rămas oprit. Am preluat fiecare caz nou de exercițiu prin comanda locală a operatorului. Duratele din tabel sunt din jurnalul telefonului, raportate la trimiterea inițială. Preluarea include timpul de reacție al operatorului de test.

| Caz și gest | Punct pe aceeași fișă | Primire confirmată | Punct ulterior confirmat | Preluare confirmată |
| --- | --- | ---: | ---: | ---: |
| #47 · apăsare de 2 s | Inclus la SOS, vechime 1,880 s, precizie estimată ±24 m | 3,983 s | Inclus în mesajul inițial | 7,376 s |
| #48 · Enter pe SOS și apăsare pe **Trimite SOS** | Obținut la +0,875 s, vechime 0,739 s, precizie estimată ±23 m | 2,138 s | 3,160 s | 4,121 s |
| #49 · Enter pe SOS și apăsare pe **Trimite SOS** | Obținut la +1,005 s, vechime 0,822 s, precizie estimată ±25 m | 3,195 s | 4,239 s | 3,638 s |
| #50 · apăsare de 2 s după actualizarea aplicației | Inclus la SOS, vechime 1,874 s, precizie estimată ±17 m | 2,299 s | Inclus în mesajul inițial | 5,840 s |

La #48 stația a arătat întâi fișa cu ambele câmpuri de poziție goale, apoi **Poziție după SOS**. La preluare s-au păstrat numărul, identificatorul fișei și punctul. La #49 am inversat ordinea. Am preluat cazul imediat, am verificat că era deja preluat și încă nu avea punct, apoi am văzut completarea pe aceeași fișă. Motorola a confirmat preluarea cu 601 ms înainte de confirmarea punctului.

În Chrome pe Mac am verificat că pagina operatorului a citit lista. Într-un profil temporar al aceluiași browser am verificat separat selecția, străzile locale, marcajul ulterior și corespondența coordonatelor cu fișa, întâi la #48 și apoi la #49. Pentru #47–#49 am găsit datele stradale ale fiecărui punct în pachetul local. Pe Sunmi, contoarele au trecut de la 371 primite și 191 puse pe retur la 382 și 197 după #47, la 391 și 202 după #48 și la 398 și 206 după #49. Contoarele includ retransmiteri. Am verificat confirmările pe Motorola, separat de contoarele POS.

Aplicația a folosit furnizorii Android reali. Nu am măsurat eroarea față de un reper topografic, numărul exact al releelor traversate sau contribuția serviciilor de rețea la estimarea Android. Am avut un singur telefon participant fizic. Separat, cu două telefoane simulate în Chrome și câte 46 de cazuri de exercițiu anterioare, am inversat alegerea A/B. Ambele puncte ulterioare au fost confirmate după pierderea primului răspuns, iar numai participantul ales a văzut preluarea. Vezi și [proba reproductibilă de la gest până la hartă](../tests/late-flow/flow.test.mjs).

Înainte de #50 am actualizat aplicația pe Motorola la versiunea care permite continuarea căutării după primul dialog Bluetooth și redeschiderea paginii după întreruperea WebView. Înscrierea și confirmările pentru #49 s-au păstrat. Din cele patru intrări ale jurnalului de sesiune de pe telefon a reapărut doar ultima, cu orele și confirmările ei. Stația a păstrat toate cele 49 de fișe. Permisiunile erau deja acordate. Am verificat separat [dialogurile și întreruperea paginii în emulator](../tests/phone-fix/README.md#probe-în-emulatorul-android).

La 05:28:55, ora telefonului, am trimis #50. Fișa a afișat **Locul SOS** de la prima citire pe Mac. În Chrome am verificat că marcajul de pe harta stradală corespunde poziției din fișă. Sunmi indica 407 pachete primite și 211 puse pe retur. După preluare am verificat că numerele, orele de primire, stările de preluare și datele de poziție ale celor 49 de cazuri anterioare au rămas identice. La revenirea la **SOS** erau 50 de cazuri preluate pe Mac și două probe în jurnalul sesiunii pe Motorola.

| Probe | Surse participant | SHA-256 al APK-ului 0.7 de exercițiu |
| --- | --- | --- |
| #47–#49 | `e19701f` | `15d04d6d642d48d2af856c39bd77df49b20e571417955504210f50a357ebd263` |
| #50 | `e796ae3` | `ce26f50ccc0a21bd9359cf3e661d80b925c261629f4a5a75c0c0bc1208d2e7de` |

Pentru toate cele patru probe am folosit aceleași fișiere ale stației ca la `e19701f`. Am păstrat aplicația nativă de pe Mac și versiunea instalată a releului. OpenAI Codex (GPT-6.3 Astra) a operat probele autorizate de Radu, a citit stările, timpii și precizia și a comparat fișele local. Am omis coordonatele, codurile și identificatorii aparatelor.

## Revenirea releului și poziția în emulator

Pe **13 decembrie 2026** am rulat **Voost · Exercițiu** pe patru dispozitive Android virtuale distincte. A și B aveau API 36 și WebView 133.0.6943.137. Releul și dispeceratul aveau API 33 și WebView 101.0.4951.61. Toate aplicațiile au rămas în prim-plan. În rundele 1–22 telefoanele aveau deja permisiunile acordate. În rundele 23 și 24 am amânat acordul pentru localizare până după primirea ambelor alerte. Pozițiile și radioul Bluetooth erau simulate. Aceste runde măsoară comportamentul aplicației în emulator. Nu stabilesc raza sau latența unei legături între Motorola, Sunmi și Mac.

Tabelul de mai jos descrie primele cinci runde, cu termenul anterior de 30 s pentru livrarea punctului. [Probele cu termenul actual de 120 s](#un-punct-obținut-la-timp-ajunge-după-reconectare) urmează separat. În fiecare rând, A și B au pornit câte un SOS prin apăsarea butonului timp de două secunde. La început, niciunul nu avea un punct recent. Am citit lista dispeceratului, apoi am verificat **Jurnal SOS** pe fiecare telefon. Valorile A / B sunt **secunde de la trimiterea propriului SOS**, pe ceasul fiecărui participant. Ultima coloană include timpul de așteptare și acțiunea operatorului. De fiecare dată au rămas exact două cazuri, cu o singură preluare. Celălalt telefon a rămas la **Alertă primită**.

| Momentul întreruperii și alegerea operatorului | Primire A / B | Punct pregătit A / B | Punct confirmat A / B | Preluare pe telefonul ales |
|---|---:|---:|---:|---:|
| După ambele primiri, B preluat în pauză | 8,083 / 8,112 | 4,418 / 5,139 | 9,739 / 10,348 | B la 35,152 |
| După ambele primiri, A preluat în pauză | 1,471 / 1,450 | 2,187 / 2,185 | 2,545 / 2,571 | A la 37,374 |
| Releu oprit înainte de SOS, apoi B | 15,274 / 13,080 | 1,753 / 2,531 | 15,685 / 13,601 | B la 21,447 |
| Releu oprit înainte de SOS, apoi A | 11,318 / 12,482 | 2,406 / 2,132 | 11,677 / 12,842 | A la 15,976 |
| Releu oprit peste 30 s de la SOS, apoi A | 51,147 / 52,290 | 2,300 / 2,024 | niciunul | A la 56,256 |

**Preluare în pauză.** Am oprit releul după primirea celor două alerte. Înainte de repornire, am verificat pe ambele telefoane că preluarea încă lipsea. În prima rundă am observat preluarea lui B la prima citire, la 3,5 s de la repornire. În a doua, la 17,9 s ambele afișau doar primirea. La 21,0 s A confirma și preluarea. Acestea sunt momente de citire ale calculatorului. După două redescoperiri fără abonare, Android a raportat scanarea următoare la 1,505 s pe A și la 3,003 s pe B de la ultimul sfârșit de descoperire. Ambele s-au abonat la următoarea conectare.

**Pornire fără releu.** Cu releul oprit am văzut **Aștept confirmarea** pe ambele telefoane și zero cazuri la dispecerat. După repornire nu am apăsat din nou SOS. În cele două runde scurte am văzut **Poziție după SOS** pe fiecare fișă. În runda lungă, ambele puncte erau pregătite în primele trei secunde, dar la confirmarea primirii termenul de 30 s pentru completare expirase deja. Cazurile au ajuns fără poziție. Niciun telefon nu a afișat o confirmare falsă a punctului.

**Control cu poziția inclusă la trimitere.** Într-o probă separată cu APK-ul din `9f93dc9`, am pornit două alerte noi la aceeași stație virtuală la aproximativ 20 s după prima pereche. Telefoanele aveau deja câte un punct recent. La o nouă pauză de peste 30 s, ambele fișe noi au afișat **Locul SOS**. A a confirmat primirea după 41,652 s, iar B după 39,907 s. Punctul inclus în SOS a călătorit odată cu alerta, fără să depindă de termenul pentru un punct ulterior.

La prima acțiune, comanda de test a selectat prima fișă a lui B, mai veche cu un minut pe ceasul dispeceratului. Cele două alerte noi au rămas la primire. Am verificat orele, am selectat noua fișă B și am citit preluarea pe B la 82,352 s de la al doilea SOS. A a rămas la primire până la termenul de 120 s. Dispeceratul virtual avea patru cazuri distincte, cu cele două fișe B preluate.

**Încercări anterioare și limite.** Într-o rundă de control cu APK-ul folosit la #50, după repornirea releului ambele telefoane au rămas la primire până la termenul de 120 s. Reluarea manuală a acelorași alerte a adus preluarea doar pe B. Și o versiune intermediară a depășit termenul cu A ales. Într-o altă rundă intermediară am observat preluarea pe A la 36 s după repornire. Am văzut în jurnalele Android descoperiri repetate de circa 5 s și erori ATT. Nu am stabilit cauza lor. [Decalarea unei singure reîncercări pe B](../android/CENTRAL.md#un-refuz-temporar-și-două-alerte) poate costa până la 1,5 s dacă B este singur. Probele nu garantează recuperarea la orice întrerupere.

**Reproducere.** Folosește patru emulatoare cu Bluetooth virtual comun, fără rută IP. Alege rolurile **Releu**, **Dispecerat** și doi **Participanți**. Înscrie separat A și B și pornește fiecare rundă dintr-un dispecerat virtual gol. Pentru primele două runde pornește releul înaintea ambelor alerte. Pentru următoarele două, pornește-l după ce ambele telefoane au pregătit punctele. În ultima rundă așteaptă cel puțin 35 s de la al doilea SOS. Preia numai cazul indicat și verifică fișele și ambele jurnale. Pentru limitele exacte ale ceasului și refuzurile GATT, folosește [probele locale reproductibile](../tests/OFFLINE.md#legătura-și-poziția-după-o-întrerupere).

Am verificat în primele două runde APK-ul de integrare `dde5cc5efe9f5bf20f40ab45e007bbcf07732f62e79e122b42612ee1db8e5835` și în următoarele trei APK-ul din `9f93dc9`, SHA-256 `624eebb828edc7abf4e07ff325aa34b685c5ac38eafa128e7e3ec7a2b318a928`. Manifestul, codul DEX, resursele și fișierele web din ele sunt identice. Am verificat certificatul local și aceleași permisiuni ca în proba #50. OpenAI Codex (GPT-6.3 Astra) a controlat interfețele prin ADB local, a injectat poziții fictive și a citit ecranele și evenimentele Bluetooth. [Instrumentele și licențele](../README.md) sunt consemnate separat.

### Un punct obținut la timp ajunge după reconectare

În primele 13 runde din [jurnalele A și B](probe-ble/emulator-pozitie.csv), telefonul renunța și la expedierea punctului după 30 s. În rundele 5 și 13, am pornit cu releul oprit. Cele patru poziții erau pregătite în mai puțin de 2,4 s, dar niciuna nu a ajuns. Am păstrat [30 s pentru obținerea punctului și 120 s pentru trimiterea lui](adr/0006-punctul-la-reconectare.md). Ambele termene curg de la SOS. Am repetat pauza cu releul oprit peste 40 s, aplicația în prim-plan și acordul de localizare activ.

| Runda și gestul operatorului | Primire A / B (s) | Punct confirmat A / B (s) | Preluare pe telefonul ales (s) |
| --- | ---: | ---: | ---: |
| 17 · releu oprit la SOS, preia A | 52,843 / 54,712 | 53,175 / 54,992 | A la 60,064 |
| 18 · releu oprit la SOS, preia B | 53,836 / 53,786 | 54,147 / 54,074 | B la 63,455 |
| 19 · B oprește trimiterea punctului în pauză, apoi operatorul preia B | 47,842 / 47,059 | 48,453 / oprit | B la 59,028 |
| 20 · după ambele primiri, preia A în pauză | 10,169 / 11,116 | 10,549 / 11,419 | A la 51,218 |
| 21 · după ambele primiri, preia B în pauză | 10,465 / 11,400 | 10,837 / 11,922 | B la 54,237 |

În rundele 17 și 18 au ajuns **toate cele patru puncte**, fiecare pe fișa inițială. În runda 19 am apăsat **Oprește trimiterea poziției** pe B după 30 s de la SOS, înainte să repornim releul. B a putut primi preluarea cu fișa fără poziție. În rundele 20 și 21 am verificat ambele telefoane în timpul pauzei. Preluarea a apărut numai după reconectare și numai pe telefonul ales. În fiecare dintre cele cinci runde au rămas două cazuri, cu o singură preluare.

**Alte observații.** În runda 7, cu SOS-uri la 217 ms distanță, pe ambele telefoane primirea a durat peste 77 s și punctele au expirat. În runda 8, primirile au venit în mai puțin de 22 s. În 9–12 am încercat [o altă temporizare la pornire](../android/CENTRAL.md). În 14, cu noua perioadă de trimitere, punctele au fost confirmate după 58,161 s și 60,757 s. În 15 și 16 am verificat pornirea aproape simultană cu o singură amânare suplimentară de o secundă pe B dacă prima descoperire eșuează. În runda 15 am repetat citirea interfeței după ce automatizarea nu a găsit titlul. Am păstrat aceleași alerte. Aceste măsurători nu izolează cauza întârzierilor.

**Citirea tabelului CSV.** Fiecare pereche de rânduri reprezintă două SOS-uri, unul de pe fiecare telefon. Orele sunt cele ale telefoanelor. Duratele în milisecunde sunt diferențele față de trimiterea proprie. O celulă goală indică o etapă care nu s-a aplicat sau o confirmare care nu apare în jurnalul citit. În runda 6, ambele puncte erau incluse la trimitere. Fișierul conține numai măsurători, fără coordonate sau identificatori de dispozitiv.

| Runde | Versiunea verificată | SHA-256 al APK-ului |
| --- | --- | --- |
| 6–8 | `9f93dc9` | `624eebb828edc7abf4e07ff325aa34b685c5ac38eafa128e7e3ec7a2b318a928` |
| 9–13 | `c87e328`, trimitere până la 30 s | `b8536be25e7e4695251698c7a65737cf71fb14f8c97ed0b801edd767ac7ef510` |
| 14 | `c87e328` și `285ff33`, trimitere până la 120 s | `1fc8b6b1e3b72d3acab84df7beb20d4b22322f666972e212b2bcf531c40add27` |
| 15–16 | `73c179e` și `6ccad1b` | `5a1438d62cf24ac3c838f0b099be31badf4911c024cb54343efd1fb066215fe8` |
| 17–21 | `73c179e` și `6f2bcce`, conținutul aplicației din `462cf1a` | `0126f0308b170be666a1e85cc43bc5488d0fe8cce9edeea1f7b0c613244cf9be` |
| 22 | Client Android `7cdd9aa` | `fc5fe6191fedcb52bc380e108b176cf4a2e403a91b553b4f8dd45b76377ad8b7` |
| 23–24 | `52c00c1`, cu clientul Android `01bc4cb` | `187b89ba68890ffb3fcf3b4fb2875d723860bbd822b654d8f95fdf81eed46385` |

În 14–24 am folosit și pagina `7d92a55` cu Mesh `43f497a`. Am comparat toate fișierele din APK-ul rundelor 17–21 cu cel instalat pe Motorola la #53, inclusiv manifestul, DEX și resursele web, în afara metadatelor de semnare. Conținutul comparat a fost identic. Codex a controlat interfețele și a calculat diferențele din jurnale. Pentru o repetare cu varianta actuală, folosește pașii de mai sus și verifică distinct oprirea poziției pe B și cele două alegeri ale operatorului.

### Permisiunea acordată în pauză

Ce se întâmplă dacă alerta ajunge imediat, dar legătura se pierde înainte ca telefonul să afle poziția? În runda 22, ambele puncte s-au confirmat înainte de oprirea releului, la 2,400 s și 2,823 s. După reconectare, numai A a primit preluarea, la 80,814 s. Runda aceasta verifică revenirea confirmării operatorului. Pentru a izola întârzierea poziției am schimbat momentul acordului în următoarele două runde.

1. Pornește câte un SOS de pe A și B, cu Bluetooth permis. Lasă deschis pe fiecare telefon dialogul Android care cere acces la locație.
2. Așteaptă două cazuri la dispecerat, apoi oprește releul. Pe fiecare telefon permite localizarea în timpul folosirii aplicației și furnizează o poziție fictivă înainte de 30 s de la SOS.
3. Preia un singur caz în pauză. Verifică **Alertă primită** pe ambele telefoane. Lasă să treacă peste un minut de la primire, apoi repornește releul.
4. Verifică poziția fiecărui caz la dispecerat, apoi confirmările din ambele jurnale. Repetă cu celălalt telefon ales.

| [Runda](probe-ble/emulator-pozitie.csv) | Primire A / B (s) | Punct pregătit A / B (s) | Punct confirmat A / B (s) | Preluare pe telefonul ales (s) |
| --- | ---: | ---: | ---: | ---: |
| 23 | 3,725 / 3,378 | 16,242 / 16,531 | 88,093 / 89,722 | A la 88,093 |
| 24 | 1,922 / 1,631 | 10,248 / 9,008 | 72,696 / 73,480 | B la 73,480 |

Toți timpii sunt secunde de la SOS-ul telefonului respectiv. În fiecare rundă, **ambele alerte au ajuns înainte de acordul pentru poziție**. Cele două puncte s-au adăugat la fișele inițiale după reconectare. La dispecerat au rămas două cazuri și o singură preluare. Numai telefonul ales a afișat **Alertă preluată**. Întârzierile includ pauza impusă. Aceste runde folosesc dispeceratul actualizat din emulator și poziții fictive.

## Trei alerte de pe Motorola cu poziția pe Mac

Pe **13 decembrie 2026**, la începutul seriei, stația avea deja 51 de cazuri. Am trimis trei alerte de exercițiu de pe același Motorola, cu permisiunea de localizare precisă acordată. La fiecare probă am verificat primirea și preluarea pe telefon și existența punctului pe fișa corespunzătoare de pe Mac. Duratele sunt citite din **Jurnal SOS** pe Motorola, de la trimitere. Preluarea include reacția operatorului.

| Caz | Ora trimiterii pe telefon | Primire | Preluare | Poziție pe aceeași fișă |
| --- | --- | ---: | ---: | --- |
| #52 | 08:34:47,827 | 3,462 s | 3,942 s | Pregătită la 0,045 s și confirmată la 5,682 s |
| #53 | 08:49:04,920 | 11,905 s | 12,385 s | Inclusă în SOS |
| #54 | 08:50:32,656 | 2,379 s | 2,832 s | Pregătită la 0,037 s și confirmată la 3,733 s |

La #52 și #54 dovada punctului a sosit **după preluare**. La final, Mac-ul avea 54 de cazuri preluate, iar verificarea fișelor inițiale a confirmat că cele 51 au rămas neschimbate. Am omis pozițiile reale și identificatorii aparatelor. Am folosit un singur participant fizic. Nu am stabilit câte relee au traversat mesajele sau distanța dintre ele. Aceste trei probe nu demonstrează livrarea după o pauză de peste 30 s sau disponibilitatea permanentă a unei poziții.

La #52 am folosit APK-ul `9f93dc9` din tabel. Pentru #53 și #54 am actualizat aplicația pe loc la `462cf1a`, SHA-256 `b8dbf7fc000f7ad95212bf2d53752a6befae28c772812adf6896b82890e4bea2`. Stația a folosit Mesh din `bfbd223`, care acceptă prima completare în primele 30 s de la primirea alertei pe Mac. Pentru întârzieri mai mari după primire, actualizează și [stația](../network/mac/README.md). [Proba cu patru emulatoare](#un-punct-obținut-la-timp-ajunge-după-reconectare) a folosit și dispeceratul actualizat.

Radu a autorizat cele trei probe. OpenAI Codex (GPT-6.3 Astra) a operat telefonul și dispeceratul local, a verificat jurnalele, fișele și pachetele și a pregătit acest raport.
