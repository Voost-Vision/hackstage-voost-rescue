# Când revine confirmarea după întreruperea lanțului?

**Simulare locală pe Linux.** Din rădăcina proiectului, cu Node.js cu Web Crypto, JDK 17 și un compilator C11, rulează suita completă sau doar cele două serii de șase întreruperi.

```bash
chain/tests/recovery/run.sh
chain/tests/recovery/run.sh --test-name-pattern='cicluri succesive'
```

[Scriptul](run.sh) caută JDK în `JAVA_HOME`, implicit în `~/.local/opt/jdk-17.0.21+9`, apoi pe `PATH`. Compilează local în acest director și șterge directorul temporar la ieșire. Fiecare rundă pornește într-o JVM nouă, cu două alerte fictive noi din același loc. Pentru resetare, repetă comanda. Nu sunt necesare SDK Android, aparate ori rețea.

## Ce verificăm

A și B au clienți separați. Ambii ajung la L, apoi prin M la R, tableta de capăt în modul **Automat · Capăt · Mac BLE**. D este stația conectată prin Bluetooth la R. Singurele legături posibile sunt A–L, B–L, L–M, M–R și D–R.

După prima confirmare pe ambele telefoane, [proba](recovery.cjs) întrerupe o legătură sau oprește un serviciu. Operatorul preia doar A în pauză, apoi repetăm separat cu B. În seria cu mai multe cicluri păstrăm aceleași servicii, telefoane și cazuri, cu reporniri doar unde se indică. Operatorul preia în ultima pauză, ca ambele telefoane să poată continua reîncercările automate la fiecare ciclu.

- Verificăm dispariția legăturii și retragerea anunțurilor afectate. Când lipsește doar D, tabletele continuă să anunțe ruta. R semnalează `desk_wait` și înregistrează cererile pierdute. Telefoanele păstrează doar primirea.
- La revenire cerem înregistrări GATT, o nouă cerere și un răspuns prin toate cele trei tablete pentru fiecare slot. Fiecare telefon trebuie să autentifice răspunsul propriu. Verificăm la fiecare pas identitatea celor două cazuri, orele inițiale și absența unei preluări greșite.
- Telefonul preluat închide clientul. Urmărim încă 3,2 s și cerem alt răspuns pe telefonul rămas activ, inclusiv după o eventuală reconectare a stației. Impunem o limită de 30 s simulate pentru prima livrare și fiecare revenire sau reluare. În plus, un pas Java fără răspuns timp de 10 s reale oprește procesul.

## Integrarea Android 0.6 și Mac BLE

Cu `RECOVERY_STRICT=1 bash chain/tests/recovery/run.sh` au trecut 16/16 runde A/B pe clientul automat al participantului. Stația a primit ambele alerte la 3 100 ms simulate și cele două telefoane au primit confirmarea la 3 200 ms. În 22 de întreruperi răspunsurile au revenit automat în 900–7 000 ms. După cele patru expirări, reluarea manuală a adus răspunsurile în 400 ms simulate. În fiecare rundă numai telefonul ales a primit preluarea. Dispeceratul a păstrat două cazuri.

Dublura rulează acum [coada C a stației](../../../network/mac/radio/DeskWire.h) inclusiv când este refuzat un răspuns duplicat. Verifică o singură dată înregistrarea. În această simulare au fost zero deconectări suplimentare ale stației după preluare. [Observațiile pe aparate](../../../docs/PROBE.md#dispecerat-mac-prin-bluetooth) includ reconectări. Simularea nu poate determina ce le-a provocat.

## Rezultate pe produsul `23e99104e383b96db5666b802c1c4e02e837464f`

**16/16 runde au încheiat proba A/B cu exact două cazuri și o singură preluare pe telefonul ales.** Din 26 de întreruperi, 22 au avut răspunsuri noi fără intervenție. Celelalte patru au atins limita de 120 s. În toate rundele, de la trimitere până la stație au trecut 2 900 ms simulate, iar până la primirea confirmată pe ambele telefoane 3 000 ms.

| Întrerupere de 15 100 ms | Înregistrări după revenire | Ambele răspunsuri după revenire | Acțiune operator → preluare pe telefon |
| --- | ---: | ---: | ---: |
| LM · legătura L–M | 4 500 ms | 4 700 ms | 19 700 ms |
| MR · legătura M–R | 5 800 ms | 6 000 ms | 21 000 ms |
| M · serviciul din mijloc | 5 800 ms | 6 000 ms | 21 000 ms |
| DR · stația dispare | 100 ms | 1 600 ms | 16 600 ms |
| R · serviciul de capăt | 5 800 ms | 6 000 ms | 21 000 ms |

În aceste zece runde operatorul a preluat după 200 ms de la primirea la stație, la 100 ms după întrerupere. În DR, R a pierdut 22 de cereri pe rundă. Reîncercările au refăcut schimbul.

**Șase cicluri pe același lanț**, în două runde, au dat 12/12 reveniri automate. Ordinea a fost LM, MR, M, DR, R, MR, cu pauze de 400, 400, 400, 3 200, 400 și 15 100 ms. Ambele răspunsuri au sosit după 7 200, 6 500, 6 600, 900, 6 100 și 5 400 ms de la revenire. Operatorul a preluat la 32 400 ms de la primire. Confirmarea preluării a urmat după 20 400 ms.

**Expirare în patru runde.** După 116 s de pauză MR, legătura redevine vizibilă la secunda 119 de la trimitere. Reîncercările expiră înaintea reconstruirii traseului. După 121 s de pauză DR, stația revine la secunda 124. Am observat telefoanele până la secunda 134 în MR și 127 în DR. În ambele situații, stația și tabletele se reconectează, iar telefoanele rămân doar cu primirea. La **Reia aceeași alertă** pe ambele telefoane, cele patru reluări au reușit în 300 ms fiecare, cu aceiași identificatori. De la acțiunea operatorului au trecut 131 200 ms în MR și 124 200 ms în DR.

## Deconectare suplimentară după preluare

**În 6/16 runde**, la MR, M și R cu pauza de 15 100 ms, stația a pierdut legătura imediat după confirmarea preluării. Pentru a cere explicit și continuitatea stației, rulează proba strictă. Pe versiunea de mai sus, comanda următoare eșuează pentru ambele alegeri ale operatorului.

```bash
RECOVERY_STRICT=1 chain/tests/recovery/run.sh --test-name-pattern='^MR '
```

La 23 900 ms telefoanele observă reconectarea. Repetă cererile imediat și din nou la 24 000 ms, pe temporizator. La 24 100 ms telefonul preluat închide clientul. Se eliberează ruta în timp ce D mai are răspunsul duplicat. La pasul de 24 200 ms R respinge scrierea cu statutul 6, pe fragmentul 1 pentru A sau 0 pentru B. D închide conexiunea, apoi se înregistrează din nou după 1 000 ms observate. Celălalt telefon primește iar răspuns. Nu am observat un blocaj persistent. Modul obișnuit raportează întreruperea și verifică revenirea.

## Ce se execută și ce rămâne simulat

- [Unit](Unit.java) pornește [ChainService](../../src/ChainService.java) pe trei tablete cu API 25 simulat și [Central](../../../android/src/Central.java) pe două telefoane cu API 33 simulat. Rulează și [CentralChannel](../../../android/src/CentralChannel.java), [RelayChoice](../../../android/src/RelayChoice.java), [BleRelay](../../../android/src/BleRelay.java), [BleRelayProtocol](../../../android/src/BleRelayProtocol.java), [Frame](../../../android/src/Frame.java) și interfața [Radio](../../../android/src/Radio.java) din produs. Ruta IP este dezactivată.
- [Field](Field.java) folosește dublurile Android, GATT și ceasul din [topology](../topology/README.md). La întrerupere scoate vecinul din ambele liste și deconectează legătura existentă. La revenire permite din nou observarea anunțurilor. [radio.cjs](radio.cjs) adaptează doar copia temporară a dublurii BluetoothGatt pentru a livra și codurile de eroare reale ale serverului către client. Dublura originală oprește proba la prima scriere respinsă.
- [Mac](Mac.java) simulează operațiile CoreBluetooth, înregistrarea pe portul 2 și reluarea căutării după 1 s conform [DeskRadio.m](../../../network/mac/radio/DeskRadio.m). [Puntea JNI](wire.c) rulează direct [DeskWire.h](../../../network/mac/radio/DeskWire.h) pentru filtrarea anunțului, reasamblare și coada de fragmente a răspunsurilor. Nu executăm aplicația macOS.
- [Mesh.Phone și Mesh.Desk](../../../web/mesh.js) folosesc Web Crypto. Simulăm comenzile din [app.js](../../../web/app.js) și [MainActivity](../../../android/src/MainActivity.java) pentru reîncercarea la 1 500 ms și la reconectare, oprirea clientului după preluare sau expirare și repornirea manuală. Ceasul unic avansează în pași de observație de 100 ms. Înregistrările și răspunsurile sunt datate la sfârșitul pasului.
- Folosim un singur traseu, semnal prescris, evenimente serializate și întârzieri sintetice. Duratele și proporțiile descriu doar aceste scenarii. Rămân de probat pe aparate timpii radio, ordinea reală a evenimentelor, energia, interfața, stocarea și comportamentul CoreBluetooth. Nu injectăm defecțiuni de `sendResponse`.

## Surse, licențe și contribuții AI

Cerințele sunt ale echipei coordonate de Radu. OpenAI Codex (GPT-6.3 Astra) a scris în acest director probele, adaptoarele, datele fictive și ghidul și a rulat simulările. Sursele de produs și dublurile folosite sunt cele din acest proiect, indicate mai sus. Nu am adăugat biblioteci sau date externe.

Am folosit local următoarele instrumente, fără redistribuire.

- Node.js 26.14.0 (MIT și licențele componentelor incluse), cu OpenSSL 3.5.9 (Apache-2.0).
- Eclipse Temurin OpenJDK 17.0.21+9 cu JNI și `--release 8` (GPLv2 cu Classpath Exception).
- GCC 13.3.0 (GPLv3 sau ulterior, cu GCC Runtime Library Exception pentru componentele aplicabile), GNU Bash 5.2.21 și GNU coreutils 9.4 (GPLv3 sau ulterior).
