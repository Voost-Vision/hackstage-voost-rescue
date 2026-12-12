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
