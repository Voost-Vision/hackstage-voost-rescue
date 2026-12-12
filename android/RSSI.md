# Semnalul BLE în probele cu Motorola și Sunmi

RSSI exprimă în dBm intensitatea semnalului recepționat local pe **o singură legătură**. De exemplu, cu trei tablete, Motorola măsoară semnalul de la T1, T1 pe cel de la T2, iar T2 pe cel de la T3. Ultima tabletă nu deschide un client BLE spre alt nivel. Măsurarea nu estimează distanța, acoperirea sau livrarea alertei.

## Ce primește gazda

[Central](src/Central.java) apelează `Radio.Events.signal(int dbm)` pe firul BLE. [Metoda implicită](src/Radio.java) este goală. Gazda poate prelua valoarea fără să blocheze firul, folosind aceeași verificare a sesiunii ca pentru `status` și `packet`. Pe tabletă, mostra aparține legăturii `out`. La pierderea legăturii sau oprirea sesiunii, șterge valoarea afișată. Dacă păstrezi ultima citire, indică și vechimea ei. Lipsa unei mostre nu înseamnă 0 dBm.

Ambele variante folosesc `Frame.COMBINED`. Rolurile individuale A, B și dispeceratul separat nu cer RSSI. Se folosește exclusiv conexiunea GATT înregistrată pentru serviciul configurat. Serviciul nu autentifică aparatul. Nu citim RSSI din scanare, nu pornim alte scanări și nu trimitem identificatori, coordonate sau conținut de alertă prin acest eveniment. Permisiunile rămân cele ale clientului existent.

## Când poate lipsi o mostră

- După `ready` și după terminarea unui cadru trimis sau primit, clientul lasă 100 ms pentru trafic. Există cel mult o citire programată. Fragmentele primite o anulează, iar o coadă de scriere ocupată are prioritate. Pe o legătură inactivă nu există citiri periodice.
- Clientul încearcă cel mult o citire pe secundă pe aceeași legătură. Primește doar rezultate cu `GATT_SUCCESS` pentru cererea curentă, în intervalul −127…+20 dBm, la mai puțin de o secundă de la cerere. Valoarea 127 indică indisponibilitatea. Pragurile de timp sunt alegeri ale prototipului.
- Android nu furnizează un număr de cerere. Dacă o citire acceptată rămâne fără răspuns, suspendăm alte citiri până la răspuns sau deconectare. Un răspuns întârziat eliberează citirea fără să emită o mostră veche. După reconectare ignorăm răspunsurile vechii conexiuni.
- O citire refuzată sau eșuată poate fi reluată la o pauză ulterioară. Scrierile continuă fără să aștepte RSSI și își păstrează termenul de 12 secunde. Măsurarea nu ocupă niciun loc în coada de opt cadre.

## Verificare locală

```sh
android/build.sh --java-only
node --test tests/RelayChoice.test.cjs tests/Central.test.cjs tests/BleRelay.test.cjs tests/mesh.test.cjs chain/tests/protocol/chain.test.cjs
```

[Proba RSSI](../tests/RelayChoice.test.cjs) conduce [clientul Java](../tests/RelayChoiceTest.java) cu [Android și ceas simulate](../tests/RelayChoiceAndroid.cjs). Acoperă tableta pe API 25 și telefonul grupat pe API 31 și 33, inclusiv coada plină, refuzul, excepțiile, anularea, valori invalide, lipsa răspunsului și schimbarea conexiunii. Cu o citire în curs, A și B primesc confirmarea primirii. În pauza conexiunii operatorul preia doar A. La revenire numai A vede preluarea, B păstrează primirea, iar dispeceratul are două cazuri.

**Limita probei.** Datele sunt fictive. Compilarea Java și D8 pentru ambele aplicații și simularea nu verifică radioul, latența controlerului, afișarea sau jurnalul gazdei. După integrare, repetă proba A/B pe aparate, urmărește fiecare segment la întrerupere și revenire și compară timpii de confirmare în aceleași condiții cu și fără măsurare.

## Surse și contribuții

OpenAI Codex a scris în acest proiect măsurarea, modificările simulării și acest document pe baza cerinței lui Radu și a codului local din `ad6636c`. Fără biblioteci sau date externe adăugate.

- Android Developers, [BluetoothGatt.readRemoteRssi](https://developer.android.com/reference/android/bluetooth/BluetoothGatt#readRemoteRssi()) și [BluetoothGattCallback.onReadRemoteRssi](https://developer.android.com/reference/android/bluetooth/BluetoothGattCallback#onReadRemoteRssi(android.bluetooth.BluetoothGatt,int,int)), documentație [Apache 2.0](https://developer.android.com/license), consultată la 12 decembrie 2026.
- Bluetooth SIG, [Core Specification 6.1, vol. 4, partea E, §7.5.4](https://www.bluetooth.com/wp-content/uploads/Files/Specification/HTML/Core-61/out/en/host-controller-interface/host-controller-interface-functional-specification.html), referință pentru unitate și intervalul LE. [Condiții și drepturi rezervate](https://www.bluetooth.com/wp-content/uploads/Files/Specification/HTML/Core-61/out/en/index-en.html). Nu distribuim text, cod sau tabele din specificație.
- Verificare cu Android SDK Platform 33 revizia 3 și Build Tools 34.0.0, D8 8.2.2-dev (Android SDK License), Temurin 17.0.21+9 cu `--release 8` (GPLv2 cu Classpath Exception) și Node.js 26.14.0 (MIT și licențele componentelor incluse).
