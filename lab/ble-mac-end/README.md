# Ecou BLE pe Mac · exercițiu cu două alerte fictive

Mac-ul ține locul ultimului releu. [Sunmi](../ble-hop/README.md) grupează A, B și operatorul. [Motorola](../ble-route/README.md) este R1 în `fixed:1:2`. Mac-ul anunță exclusiv R2 din două. Traficul probei folosește doar BLE. Nu porni și alte relee de laborator în zonă.

## Pe Mac

Din acest director, într-o sesiune grafică, folosește Apple Clang 16 și SDK-ul macOS. Comenzile creează aplicația locală și afișează calea jurnalului nou.

```sh
./build.sh
./run.sh fixed:2:2 120
```

Acordă acces Bluetooth numai aplicației **Voost Lab Ecou BLE** dacă macOS cere acordul. La refuz proba se oprește. Lasă dispeceratul demonstrației și setările sistemului neschimbate. Așteaptă `advertising` în jurnal, pornește Motorola, apoi așteaptă `register / combined`. Pentru trei relee pornește Mac-ul cu `./run.sh fixed:3:3 120`, apoi intermediarii `fixed:2:3` și `fixed:1:3`.

Pe Sunmi trimite ambele SOS-uri la rece. După cele două primiri alege **Preiau A**. Verifică două cazuri, A preluată și B doar primită. Din meniul **Exercițiu BLE** alege **Oprește ecoul**. Sesiunea se încheie și la termen (1–600 s), dezabonarea releului sau pierderea Bluetooth. Repetă cu B în sesiuni noi pe toate releele. Ca probă negativă, fără R1 nu trebuie să apară confirmări. Păstrează separat rezultatul Sunmi și jurnalele tuturor releelor. Nu le adăuga în Git.

## Ce arată jurnalul

Pentru fiecare din cele cinci cadre compară `ref` cu releul vecin. Este începutul SHA-256 al celor 64 de octeți Base64 ASCII, în 16 cifre hexazecimale. `receive` arată cadrul întreg, `return queued` intrarea în coada locală și `accepted corebluetooth` acceptarea celor patru fragmente de către API. Livrarea prin radio rămâne neconfirmată pe Mac. Caută `out/reply` pe intermediar, apoi returul spre Sunmi și rezultatul A/B pe Sunmi. Mac-ul nu cunoaște conținutul, alegerea operatorului sau identitatea dispozitivelor. Etichetele nu autentifică aparatele. Nu scădea timpi de pe ceasuri diferite.

## Probe și proveniență

`./test.sh` pe Linux verifică nucleul C cu scrieri fictive, ambele alegeri A/B, coadă plină, reluare, oprire și fragmente invalide. Callbackurile sunt simulate. Rămân de verificat pe Mac compilarea, permisiunea și legătura radio. Proba nu măsoară acoperirea într-o mulțime.

La cererea lui Radu, OpenAI Codex (GPT-6.3 Astra) a scris în repo aplicația, probele, datele sintetice și ghidul. Contractele provin din acest proiect, baza `3cb3549`, [Plan](../ble-route/src/Plan.java), [adaptarea GATT](../ble-route/radio.patch), [CentralChannel](../../android/src/CentralChannel.java), [Frame](../../android/src/Frame.java), [Relay](../ble-route/src/Relay.java) și [TraceLog](../../chain/src/TraceLog.java). Aplicația vizează macOS 11+, Apple Clang 16, AppKit, Foundation, CoreBluetooth și CommonCrypto din SDK-ul Apple (licența Apple). Probele Linux folosesc GCC 13.3.0 (GPLv3+), libcrypto din OpenSSL 3.0.13 (Apache-2.0) și CPython 3.12.3 (PSF License Version 2). Fără componente externe redistribuite.
