# Releul Android ca periferic BLE

## Cum pornești și oprești releul

1. După [instalare](README.md), deschide **Voost · Exercițiu** pe un Android care poate emite anunțuri Bluetooth Low Energy (BLE) conectabile. Pornește Bluetooth fără asociere. Pentru o probă exclusiv prin radio, elimină orice adresă de stație cu **Doar Bluetooth** pe toate aparatele.
2. Alege **Releu**. Când e momentul să transmiți, apasă **Pornește releul** în prim-plan și acordă accesul cerut. Alternativ, voluntarul poate apăsa **Permite retransmiterea** din lista de roluri sau ca **Participant**, inclusiv sub Orbită. Acordul rămâne salvat. Serviciul poate continua în fundal și consumă baterie.
3. Lasă active doar releul ales și terminalele probei. Pe releu urmărește porturile conectate și numărul de pachete procesate. Acesta poate include încercări repetate sau fără destinație conectată. Verifică rezultatul pe A și B, în [proba de un minut](README.md#probă-de-un-minut-după-configurare).
4. Apasă **Oprește releul** în ecranul dedicat ori în notificare sau **Oprește retransmiterea** acolo unde ai dat acordul. Pentru o pauză păstrează runda. La final folosește **Resetare** și **Șterge** pe fiecare terminal cu o rundă activă.

## Rolurile pe legătura BLE

Implementarea pornește de la [contractul de transport](../docs/TRANSPORT.md) din `6038f73`. [Releul](src/BleRelay.java) anunță doar UUID-ul serviciului. Păstrează obiectele de conexiune în memorie, fără să citească nume sau adrese. În aplicația de exercițiu, serviciul nu scrie jurnale și nu interpretează conținutul alertelor. Nu îi da codul niciunui participant.

- Cu terminale separate, [clienții centrali](CENTRAL.md) sunt telefonul A (portul 0), telefonul B (1) și dispeceratul (2).
- În **Probă cu două dispozitive**, un singur client Android se înregistrează prin `[0xF0, 4]` când toate cele trei porturi sunt libere. Le ocupă simultan. Pe această legătură, primul octet al fragmentului păstrează slotul în bitul 0 și sensul de la dispecerat spre participant în bitul 1. Alerta ajunge la releul extern și se întoarce la dispeceratul de pe primul aparat. Confirmarea face încă două treceri. Alege un releu Android pentru acest mod. [Releul iOS](../ios/Relay/RelayRouter.swift) acceptă numai porturile individuale.
- În **Simulare locală**, butonul releului din panou controlează transportul simulat. Nu deschide o conexiune BLE.

## Integrarea în aplicație

1. [Manifestul](AndroidManifest.xml) declară `BLUETOOTH` și `BLUETOOTH_ADMIN` până la API 30. De la API 31, [activitatea](src/MainActivity.java) cere `BLUETOOTH_CONNECT` și `BLUETOOTH_ADVERTISE` pentru releu. De la API 33 solicită și `POST_NOTIFICATIONS`. Perifericul nu scanează.
2. În pachetul `ro.voost.mesh`, [RelayService](src/RelayService.java) rulează ca serviciu în prim-plan. Creează `new BleRelay(context, events)` și apelează `start()`. Evenimentele vin pe firul de lucru al releului. Gazda trimite actualizările interfeței pe firul principal și ignoră evenimentele sesiunilor închise.
3. La `incoming(fromPort, frame)`, gazda obține portul destinație cu `frame.destination(fromPort)` și tratează `IOException` prin abandonarea cadrului. Pentru BLE apelează `send(destinationPort, frame)`. Dacă destinația este dispeceratul și există [rută IP](NETWORK.md), încearcă și stația configurată, inclusiv când portul BLE 2 lipsește. Răspunsul IP se întoarce prin BLE pe slotul cererii.
4. `status(connectedMask, state)` raportează doar BLE. Bitul `1 << port` apare după abonare și înregistrare. Masca 7 arată toate cele trei porturi înregistrate, inclusiv pe un singur client grupat. Starea `listen` indică anunțuri active fără porturi înregistrate, iar `ready` indică cel puțin un port înregistrat. La `disabled` și `retry` serverul încearcă din nou după 2 secunde. La `permission` sau `unsupported` gazda poate închide sesiunea și porni alta după remediere.
5. La oprirea serviciului, `close()` oprește acceptarea pachetelor și programează oprirea anunțurilor, deconectarea abonaților și eliberarea serverului GATT. Pentru o nouă sesiune se creează o instanță nouă.

## Ce înseamnă o transmisie

Clientul activează notificările în CCCD, apoi scrie cu răspuns `[0xF0, port]`. Un port ocupat rămâne la primul client. Același client poate repeta înregistrarea. Pentru a schimba rolul, se dezabonează și se abonează din nou. Abonarea nu autentifică identitatea clientului. Un client din apropiere poate ocupa un port liber. Folosește exclusiv date fictive.

Un pachet se transmite în patru fragmente de câte 18 octeți. În formatul pentru terminale separate, fiecare fragment începe cu slotul și indexul, urmate de 16 octeți ASCII. Releul acceptă de la un telefon numai slotul propriu, iar de la dispecerat oricare dintre cele două sloturi. Indexul 0 reîncepe pachetul. O discontinuitate îl abandonează. La final, `Frame.data` verifică formatul întregului pachet. Dezabonarea sau deconectarea elimină fragmentele incomplete și coada acelui client.

`send` întoarce `true` numai pentru acceptarea locală în coadă. Limita este de 8 cadre pe client, partajate între porturi în modul grupat. Întoarce `false` pentru o sesiune închisă, un port neînregistrat, o coadă plină sau un cadru incompatibil cu destinația. Serverul așteaptă `onNotificationSent` după fiecare fragment, inclusiv între clienți. O eroare de notificare abandonează cadrul. Dacă lipsește răspunsul Android timp de 5 secunde, serverul repornește și toate porturile trebuie înregistrate din nou. La pornire, serviciul și anunțul au împreună 10 secunde după solicitarea adăugării serviciului.

Răspunsurile GATT și acceptarea în coadă nu confirmă primirea la dispecerat sau preluarea de către un operator. Telefonul repetă cererea, iar dispeceratul produce confirmările. O întrerupere poate pierde inclusiv pachete acceptate în coadă.

## Probe locale

Din rădăcina proiectului, cu JDK 17, Android SDK 33 și Node.js cu Web Crypto disponibil global, rulează

```sh
android/build.sh --java-only
node --test tests/BleRelay.test.cjs tests/mesh.test.cjs tests/Central.test.cjs tests/RelayChoice.test.cjs chain/tests/protocol/chain.test.cjs
```

Prima comandă compilează sursele Android pentru Java 8 și verifică [cadrele](../tests/Frames.java) și [rolurile grupate](../tests/Combined.java), fără să creeze APK-ul. A doua compilează separat [protocolul](src/BleRelayProtocol.java) și [probele Java](../tests/BleRelayTest.java), apoi folosește [terminalele proiectului](../web/mesh.js) în [simulare](../tests/BleRelay.test.cjs). Sunt verificate porturile ocupate, secvențele invalide, întreruperile, limita cozii și finalizarea întârziată a unei notificări după reconectare.

În simulare, cele două telefoane trimit alerte din același loc. Ambele primesc confirmarea primirii. Operatorul preia doar cazul A în pauza dintre transmisii. După reconectare și repetarea cererilor rămân două cazuri, A vede preluarea și B vede în continuare doar primirea. Simularea creează conexiuni noi pentru fiecare sens și înlocuiește evenimentele de radio cu apeluri Java.

Pe `afa59dd` au trecut cele 29 de teste Node din comandă. [Probele cu 1–3 relee simulate](../chain/tests/protocol/README.md) verifică și alegerea inversă. Dacă operatorul preia doar B, A rămâne la primire.

**Pe aparate.** În [probele consemnate](../docs/PROBE.md) la `91378e4`, un client grupat pe Motorola și un releu Sunmi V2 au schimbat alerte și răspunsuri prin BLE fără asociere. În pauză, operatorul a preluat cazul A și B a trimis propria alertă. După reconectare doar A a primit preluarea. O rundă a inclus perioade scurte cu ecranul releului stins și serviciul în prim-plan, pe USB. Rămân de probat cele trei conexiuni simultane cu terminale separate, repausul prelungit, consumul și acoperirea. Asocierea temporară din proba Bluetooth Classic aparține unei versiuni anterioare.

## Surse și contribuții

OpenAI Codex a scris în acest proiect perifericul, protocolul Java, probele fictive și acest document. Sunt reutilizate `Frame`, `web/mesh.js` și contractul proiectului. Nu s-au importat fragmente externe, biblioteci noi sau seturi de date. Probele locale folosesc instrumentele existente Temurin 17.0.21+9, Android SDK Platform 33, Build Tools 34.0.0 pentru conversia DEX și Node.js 26.14.0.

Au fost consultate referințele publice Android Developers pentru [BluetoothGattServer](https://developer.android.com/reference/android/bluetooth/BluetoothGattServer), [BluetoothGattServerCallback](https://developer.android.com/reference/android/bluetooth/BluetoothGattServerCallback) și [BluetoothLeAdvertiser](https://developer.android.com/reference/android/bluetooth/le/BluetoothLeAdvertiser), edițiile din 4 decembrie 2026. Documentația tehnică este disponibilă în general sub Apache 2.0, cu excepțiile din [licența Android Developers](https://developer.android.com/license). Apelurile vizează API 23–33, inclusiv varianta de notificare cu valoare explicită introdusă la API 33.
