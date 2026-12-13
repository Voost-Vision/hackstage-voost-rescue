# Un singur punct după SOS

În exercițiu, [**SOS**](../../docs/adr/0005-un-singur-sos.md) pleacă la încheierea gestului. Cu permisiunea Android, telefonul include automat poziția disponibilă. Dacă poziția lipsește, telefonul poate completa același caz o singură dată în primele 30 de secunde, cât aplicația rămâne în prim-plan. Operatorul poate prelua cazul înainte să apară punctul. Eticheta **Poziție după SOS** arată întârzierea, fiindcă participantul s-ar fi putut deplasa între timp.

## Proba locală

Comanda se rulează din rădăcina proiectului cu Node.js, istoricul Git local care include `4365acd` și JDK 17 în `JAVA_HOME` sau în `PATH`.

```sh
node --test --test-concurrency=3 tests/late-fix/*.test.cjs tests/geo-packet/*.test.cjs \
  tests/mesh.test.cjs network/fast/fast.test.cjs desktop/tests/receiver.test.cjs
```

Pe 13 decembrie 2026 au trecut toate cele 55 de teste din comandă cu implementarea `a31b070`, inclusiv cele 19 din acest director.

[Schimbul A/B](exchange.test.cjs) pierde prima trimitere, apoi livrează ambele alerte. Un participant obține poziția înaintea primirii, celălalt după preluare. Pierdem câte un răspuns la completare, repetăm același pachet și livrăm și răspunsurile vechi. Verificăm ambele alegeri cu [Desk](../../web/mesh.js) și cu [FastBLE](../../network/fast/fast.js).

| Alegerea operatorului | Telefon A | Telefon B | Stație |
| --- | --- | --- | --- |
| A | Preluare și punct confirmate | Primire și punct confirmate | Două cazuri, doar A preluat |
| B | Primire și punct confirmate | Preluare și punct confirmate | Două cazuri, doar B preluat |

[Starea](state.test.cjs) acoperă expirarea, închiderea, reluarea, restaurarea, suprapunerile și eșecul salvării. [Formatul](protocol.test.cjs) este verificat cu un cititor independent, inclusiv pentru un punct diferit pe același caz. [Compatibilitatea](compat.test.cjs) folosește stația geografică și FastBLE din `4365acd`, apoi trei [relee Android simulate](../../chain/tests/protocol/README.md) cu porturi separate și grupate. Stația veche poate primi și prelua SOS-ul, dar ignoră completarea.

## Integrarea telefonului

- Cu acordul participantului, apelează `await phone.sendGeo(reason, fix, { allowLateGeo: true })`. Folosește `null` dacă nu ai deja un [punct valid](../geo-packet/README.md). Trimite imediat rezultatul `phone.outgoing()`. Fără opțiune sau cu punct inițial, completarea rămâne închisă.
- `phone.lateGeoUntil` este termenul absolut `state.sent + Mesh.lateGeoWindowMs` sau `null`. Când fereastra e deschisă și `state.lateGeoReady == null`, apelează `await phone.addLateGeo({ lat, lon, accuracy, ageMs })` la obținerea punctului. Un singur apel poate întoarce `true`. Acesta indică pregătirea pachetului. `state.lateGeoReady` este ora citirii folosite, în milisecunde.
- Cere câte un pachet prin `phone.outgoing()` la pregătire, la prima confirmare de primire dacă punctul e deja pregătit și la încercările normale de transport. Până la primirea confirmată pleacă exclusiv SOS-ul. Apoi completarea alternează cu SOS-ul pe legătura activă pentru a păstra posibilitatea de a afla preluarea de la o stație veche. După preluare rămâne doar completarea. Sunt posibile cel mult 30 de trimiteri ale aceleiași copii cifrate, toate înainte de termen.
- La pierderea canalului BLE al telefonului și cât acesta lipsește, folosește `phone.outgoing({ canSendLateGeo: false })`. Verificarea termenelor continuă, iar SOS-ul activ rămâne disponibil. [La reconectare](../late-flow/README.md), prima cerere cu canal disponibil poate întoarce punctul deja pregătit, dacă primirea SOS-ului este confirmată și mai sunt timp și încercări. Fără argument, metoda presupune că se poate transmite.
- Pentru radio, folosește `phone.state.until ?? phone.lateGeoUntil` când există o alertă. După preluare, `outgoing()` poate întoarce `null` cât telefonul încă așteaptă punctul. La ieșirea din prim-plan apelează sincron `phone.stopLateGeo()`, inclusiv în timpul criptării. `phone.stop()` închide și completarea. `resume()` reia numai alerta inițială.
- `await phone.confirm(packet, authenticated)` întoarce `true` la schimbarea stării. Verifică separat `state.received`, `state.taken` și `state.lateGeoConfirmed`. Numai ultima oră atestă înregistrarea punctului ulterior. Un răspuns valid poate aduce această dovadă după expirare, închidere sau restaurare. Starea salvată pe telefon adaugă doar orele și amprenta `lateGeoId`. Pachetul suplimentar rămâne exclusiv în memorie.

## Stația și cadrele

La schimbarea listei `desk.state`, reafișează cazul chiar dacă numărul cazurilor a rămas identic. Punctul inițial rămâne în `c.geo`. Numai când acesta e `null` poate exista `c.lateGeo` cu `lat`, `lon`, `accuracy`, `ageMs` la completare și `delayMs` de la SOS până la obținerea punctului pe telefon. `Mesh.locationLabel(c)` distinge cele două situații. Un caz își păstrează slotul, identificatorul, ordinea, motivul, ora primirii și preluarea.

SOS-ul și răspunsul său păstrează [formatul geografic existent](../geo-packet/README.md). Toate cadrele au 64 de caractere Base64 canonice. Pentru completare, cheia AES-256-GCM se derivă separat cu PBKDF2-SHA-256, 210 000 de iterații și saltul UTF-8 `voost/exercitiu/1/late-geo`. IV-ul aleator nou are 12 octeți, eticheta de autentificare are 16. Datele suplimentare autentificate sunt `v1/late-geo/{id}/{slot}`, cu identificatorul integral în Base64. În cei 18 octeți cifrați, primii patru conțin întârzierea în milisecunde, întreg fără semn, big-endian. Urmează aceleași câmpuri geografice și același motiv ca în pachetul inițial.

Stația încearcă autentificarea doar pentru cazuri geografice eligibile din acel slot. Salvează înaintea răspunsului. O copie identică poate primi un răspuns nou fără altă scriere. Răspunsul folosește cheia și domeniul `v1/reply/{slot}`, un IV nou și primii 16 octeți din SHA-256 al celor 46 de octeți ai completării, urmați de tipul 2 și bitul preluării. Răspunsurile obișnuite de tip 1 identifică doar alerta. FastBLE asociază tipul 2 cu amprenta salvată în caz.

Telefonul măsoară cele 30 s de la trimiterea inițială, inclusiv timpul de criptare. Stația verifică întârzierea declarată și refuză prima completare după 30 s de la primirea locală a SOS-ului. Ceasurile pot fi decalate. Stația nu poate măsura independent timpul exact de la gest. Un cadru deja expediat poate fi încă în tranzit la închiderea aplicației. O poziție pregătită rămâne neconfirmată dacă primirea SOS-ului sau răspunsul la completare nu ajunge la telefon.

## Limite și contribuții

Probele sunt locale, cu date sintetice și transport simulat. Nu verifică gestul, permisiunile, citirea de pe telefon, oprirea gazdei la trecerea în fundal, afișarea pe aparat sau radioul fizic. OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect extensia Mesh, adaptarea FastBLE, probele și ghidul pe baza cerinței lui Radu și a [protocolului proiectului](../../docs/TRANSPORT.md). Nu s-au adăugat biblioteci sau date externe. Probele folosesc Web Crypto, Node.js 26.14.0 (MIT și licențele componentelor incluse), OpenSSL 3.5.9 (Apache-2.0), Git 2.43.0 (GPLv2) și Eclipse Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception).
