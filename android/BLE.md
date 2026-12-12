# Releul Android ca periferic BLE

Implementarea urmează [contractul de transport](../docs/TRANSPORT.md) de la `6038f73`. În exercițiu, clienții centrali sunt telefonul A (portul 0), telefonul B (1) și dispeceratul (2). Releul anunță doar UUID-ul serviciului. Păstrează obiectele de conexiune în memorie, fără să citească nume sau adrese, să scrie jurnale ori să interpreteze conținutul alertelor.

## Integrarea în aplicație

1. Pentru rolul de releu, gazda declară în manifest `BLUETOOTH` și `BLUETOOTH_ADMIN` până la API 30. De la API 31 declară și cere la rulare `BLUETOOTH_CONNECT` și `BLUETOOTH_ADVERTISE`. Perifericul nu scanează. Telefonul trebuie să poată emite reclame BLE conectabile.
2. În pachetul `ro.voost.mesh`, gazda creează `new BleRelay(context, events)` și apelează `start()` în prim-plan. Evenimentele vin pe firul de lucru al releului. Gazda trimite actualizările interfeței pe firul principal și ignoră evenimentele sesiunilor închise.
3. La `incoming(fromPort, frame)`, gazda obține portul destinație cu `frame.destination(fromPort)` și tratează `IOException` prin abandonarea cadrului. Alege o singură cale către portul respectiv. Pentru BLE apelează `send(destinationPort, frame)`. Gazda arbitrează porturile prezente și pe alte transporturi.
4. `status(connectedMask, state)` raportează doar BLE. Bitul `1 << port` apare după abonare și înregistrare. Masca 7 arată toate cele trei porturi înregistrate. Starea `listen` indică reclame active fără porturi înregistrate, iar `ready` indică cel puțin un port înregistrat. La `disabled` și `retry` serverul încearcă din nou după 2 secunde. La `permission` sau `unsupported` gazda poate închide sesiunea și porni alta după remediere.
5. La ieșire sau schimbarea rolului, `close()` oprește acceptarea pachetelor și programează oprirea reclamelor, deconectarea abonaților și eliberarea serverului GATT. Pentru o nouă sesiune se creează o instanță nouă.

## Ce înseamnă o transmisie

Clientul activează notificările în CCCD, apoi scrie cu răspuns `[0xF0, port]`. Un port ocupat rămâne la primul client. Același client poate repeta înregistrarea. Pentru a schimba rolul, se dezabonează și se abonează din nou. Abonarea nu autentifică identitatea clientului. Un client din apropiere poate ocupa un port liber. Folosiți exclusiv date fictive.

Un pachet se transmite în patru fragmente de câte 18 octeți. Fiecare începe cu slotul și indexul urmate de 16 octeți ASCII. Releul acceptă de la un telefon numai slotul propriu, iar de la dispecerat oricare dintre cele două sloturi. Indexul 0 reîncepe pachetul. O discontinuitate îl abandonează. La final, `Frame.data` verifică formatul întregului pachet. Dezabonarea sau deconectarea elimină fragmentele incomplete și coada acelui client.

`send` întoarce `true` numai pentru acceptarea locală în coadă, cu cel mult 8 cadre pentru fiecare port. Întoarce `false` pentru o sesiune închisă, un port neînregistrat, o coadă plină sau un cadru incompatibil cu destinația. Serverul așteaptă `onNotificationSent` după fiecare fragment, inclusiv între clienți. O eroare de notificare abandonează cadrul. Dacă lipsește răspunsul Android timp de 5 secunde, serverul repornește și toate porturile trebuie înregistrate din nou. La pornire, serviciul și reclama au împreună 10 secunde după solicitarea adăugării serviciului.

Răspunsurile GATT și acceptarea în coadă nu confirmă primirea la dispecerat sau preluarea de către un operator. Telefonul repetă cererea, iar dispeceratul produce confirmările. O întrerupere poate pierde inclusiv pachete acceptate în coadă.

## Probe locale

Din rădăcina proiectului, cu JDK 17, Android SDK 33 și Node cu Web Crypto disponibil global, rulați

```sh
android/build.sh --java-only
node --test tests/BleRelay.test.cjs tests/mesh.test.cjs
```

Prima comandă compilează sursele Android pentru Java 8 și rulează proba existentă pentru `Frame`. A doua compilează separat [protocolul](src/BleRelayProtocol.java) și [probele Java](../tests/BleRelayTest.java), apoi folosește [terminalele proiectului](../web/mesh.js) în [simulare](../tests/BleRelay.test.cjs). Sunt verificate porturile ocupate, secvențele invalide, întreruperile, limita cozii și finalizarea întârziată a unei notificări după reconectare.

În simulare, cele două telefoane trimit alerte din același loc. Ambele primesc confirmarea primirii. Operatorul preia doar cazul A în pauza dintre transmisii. După reconectare și repetarea cererilor rămân două cazuri, A vede preluarea și B vede în continuare doar primirea. Simularea creează conexiuni noi pentru fiecare sens și înlocuiește evenimentele de radio cu apeluri Java.

**De verificat pe dispozitive.** Integrarea gazdei, dialogurile de permisiuni, vizibilitatea reclamei, abonarea efectivă la CCCD, cele trei conexiuni simultane și livrarea radio rămân de probat. Repetați scenariul de mai sus oprind releul după primirea ambelor alerte. Observați separat ecranele A și B înainte și după repornire. Compilarea și simularea nu măsoară latența sau acoperirea Bluetooth.

## Surse și contribuții

OpenAI Codex a scris în acest proiect perifericul, protocolul Java, probele fictive și acest document. Sunt reutilizate `Frame`, `web/mesh.js` și contractul proiectului. Nu s-au importat fragmente externe, biblioteci noi sau seturi de date. Probele locale folosesc instrumentele existente Temurin 17.0.21+9, Android SDK Platform 33, Build Tools 34.0.0 pentru conversia DEX și Node.js 26.14.0.

Au fost consultate referințele publice Android Developers pentru [BluetoothGattServer](https://developer.android.com/reference/android/bluetooth/BluetoothGattServer), [BluetoothGattServerCallback](https://developer.android.com/reference/android/bluetooth/BluetoothGattServerCallback) și [BluetoothLeAdvertiser](https://developer.android.com/reference/android/bluetooth/le/BluetoothLeAdvertiser), edițiile din 4 decembrie 2026. Documentația tehnică este disponibilă în general sub Apache 2.0, cu excepțiile din [licența Android Developers](https://developer.android.com/license). Apelurile vizează API 23–33, inclusiv varianta de notificare cu valoare explicită introdusă la API 33.
