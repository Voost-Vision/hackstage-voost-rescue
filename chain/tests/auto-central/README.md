# Alegerea automată a părintelui BLE

O tabletă intermediară caută o cale către stație fără număr de ordine. Poate ajunge direct la tableta de la stație sau prin încă o tabletă. Pentru proba de exercițiu, ultima tabletă întoarce pachetele către telefonul cu dispeceratul. În modul IP/USB, ultima tabletă le înaintează către stație.

## Contractul cu gazda

În pachetul `ro.voost.mesh`, gazda pornește [clientul](../../../android/src/Central.java) cu `new Central(context, serviceId, events, self, echo, onPath)` și `start()`. Gazda generează pentru sesiune un `int` aleator nenul de 32 de biți și îl păstrează la reconectări. Identificatorul circulă în anunțul radio. Clientul nu îl afișează, nu îl scrie în jurnal și nu păstrează vecinii pe disc. Constructorii pentru roluri fixe și lanțul numerotat își păstrează înregistrarea obișnuită.

- Scanarea filtrează după `serviceId`. Lista din `ScanRecord.getServiceUuids()` trebuie să conțină serviciul și un singur UUID de rută. În ordinea Java a UUID-ului, de la cei 64 de biți superiori spre cei inferiori, octeții sunt `56 52 4d` în hexazecimal, calea, apoi zerouri până la 16 octeți.
- Calea începe cu `0x71` pentru `echo=true` sau `0x72` pentru `echo=false`. Urmează unu până la trei identificatori nenuli, distincți, de câte patru octeți big endian, începând de la stație. Clientul acceptă un părinte cu unul sau doi identificatori, în același mod, fără propriul identificator. Refuză golurile, buclele, prefixele de rută multiple și căile deja pline.
- După abonare, clientul scrie `[0xf0, 4] + calea părintelui`, exact 7 sau 11 octeți. Părintele compară calea cu cea pe care o oferă în acel moment. La schimbarea căii trebuie să refuze scrierea. O înregistrare refuzată închide legătura.
- La răspunsul GATT de succes, clientul apelează o dată `onPath.accept(caleaCuSelfLaFinal)` cu o copie de 9 sau 13 octeți, apoi imediat `events.status(7, 0, "ready")` pe același fir BLE. Gazda poate acum să anunțe intrarea. La deconectare primește mască zero și retrage intrarea. La oprire gazda închide intrarea și apelează `close()`. Clientul nu trimite o cale nulă.
- `ready` confirmă înregistrarea la vecin. Numai [terminalele Mesh](../../../web/mesh.js) pot confirma primirea și preluarea alertei. UUID-ul și identificatorii efemeri nu autentifică aparatele.

## Alegerea și revenirea

De la primul anunț valid clientul așteaptă 600 ms, în limita celor 12 s de scanare. Păstrează cel mult opt candidați, câte o observație pe aparat. Scorul este ultimul RSSI, cu 12 dB scăzuți pentru o treaptă în plus. În afara intervalului de la −127 la −1 dBm folosește −128. La egalitate preferă calea scurtă, apoi ordinea octeților căii. O tabletă cu semnal de −45 dBm printr-un releu bate o cale directă la −80 dBm. Calea directă câștigă la −57 dBm.

Pe API 24–25 clientul oprește scanarea și lasă 750 ms înainte de conectare. După un eșec încearcă peste 250 ms următorul candidat ales din anunțurile mai recente de 15 s. Când acestea se epuizează, reia căutarea. La următoarea scanare preferă aparate noi, apoi pe cel încercat fără succes cel mai demult. Reține în memorie cel mult opt astfel de aparate până la acceptare sau închidere. [Limitatorul comun](../../../android/src/RelayChoice.java) lasă minimum 7 s între porniri și 30 s după refuzul Android pentru scanări prea dese.

După înregistrare clientul oprește căutarea, chiar dacă ulterior apare un vecin cu semnal mai puternic. Pierderea accesului IP dincolo de un vecin care încă acceptă toate scrierile poate rămâne nedetectată. Scorul și temporizările sunt alegeri de prototip. Nu există măsurători de rază sau latență pe aparate pentru acest mod.

## Participant automat și traseu dirijat

[PhonePathTest](PhonePathTest.java) pornește clientul de participant cu selecția din aplicația Android 0.6. Scenariile pentru API 31 și 33 includ toate ordinele celor trei adâncimi, semnal variabil, capăt direct, refuzul înregistrării, alternative recente și expirate, anunț retras, ecou și compatibilitatea cu releul fără rută. Verifică și revenirea când Bluetooth este activat după SOS, schimbarea dintre pachete când răspunsurile dispar și păstrarea căii la primiri repetate.

[Selecția telefonului](../../../android/CENTRAL.md) are propria fereastră de maximum 180 ms pentru vecini noi. Fereastra de 600 ms de mai sus rămâne pe tablete. În testul **Prin releu** tableta cere un vecin care anunță două POS-uri până la stație. Pe telefon, proba **Test cu exact 3 POS-uri** filtrează intrările corespunzătoare. În restul exercițiului se lasă ambele alegeri automate. [Jurnalul fizic](../../../docs/PROBE.md#dispecerat-mac-prin-bluetooth) consemnează separat încercările din sală.

## Probe locale

Din rădăcina proiectului, cu Node.js, JDK și SDK Android locale, rulează

```sh
node --test chain/tests/auto-central/auto.test.cjs
android/build.sh
chain/build.sh
```

[Proba Java](AutoCentralTest.java) și [scenariul Node.js](auto.test.cjs) simulează ceasul, scanarea, gazda, Android API 25 și 33 și operațiile GATT. Verifică absența unei rute, anunțuri invalide, schimbarea ordinii tabletelor, semnalul, ambele moduri, pauzele, refuzul unei căi vechi, operații expirate, oprirea și răspunsurile întârziate. Testul schimbă ordinea tabletelor folosind copii succesive ale căilor publicate. Nu pornește mai multe radiouri fizice.

În proba A/B, [clientul](../../../android/src/Central.java), [canalul](../../../android/src/CentralChannel.java), [protocolul părintelui](../../../android/src/BleRelayProtocol.java) și terminalele proiectului transportă două alerte fictive. În pauza după confirmarea primirii, operatorul preia doar A. După revenire prin alt părinte, doar A vede preluarea. B păstrează primirea, iar dispeceratul are două cazuri. Proba se repetă cu B preluat.

Pe baza inițială `ab95351`, proba furnizează local lista de UUID-uri și simulează verificarea căii înaintea protocolului cu porturi fixe. Odată cu `6399d8b` folosește dublurile comune actualizate, iar cu `b092f6d` trece înregistrarea completă prin protocolul cu cale al părintelui. În ambele variante Android și transportul radio rămân simulate. Compilarea DEX verifică separat cele două aplicații. Rămân de probat pe tablete recepția celor două UUID-uri în aceeași listă, refacerea anunțului de către gazdă și întoarcerea confirmării după pierderea unei ramuri.

## Surse și contribuții

Cerințele sunt ale lui Radu, iar formatul de rută a fost stabilit la integrare. OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect modificările clientului, scenariile, datele fictive și această documentație. Probele reutilizează [dublurile Android](../../../tests/RelayChoiceAndroid.cjs) și [verificările rolurilor existente](../../../tests/RelayChoiceTest.java). Fără surse de date sau biblioteci externe adăugate.

Instrumente locale conform [inventarului Android](../../../android/CENTRAL.md#surse-și-contribuții) și [aplicației pentru tablete](../../README.md) · Android SDK Platform 33 revizia 3 și Build Tools 34.0.0 (Android SDK License), OpenJDK Temurin 17.0.21+9 cu `--release 8` (GPLv2 cu Classpath Exception), Node.js 26.14.0 (MIT și licențele componentelor incluse).
