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
