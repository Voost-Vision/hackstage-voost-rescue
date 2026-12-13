# Un singur punct după SOS

În exercițiu, [**SOS**](../../docs/adr/0005-un-singur-sos.md) pleacă imediat la încheierea gestului. Cu permisiunea Android, telefonul include automat poziția disponibilă. Dacă lipsește, telefonul are **30 de secunde de la SOS** să obțină și să cripteze un singur punct. Cât timp aplicația rămâne în prim-plan și are permisiune, poate trimite același punct până la **120 de secunde de la SOS**, inclusiv după preluare. Dacă oprești trimiterea sau ieși din aplicație, telefonul renunță la copia din memorie.

De exemplu, telefonul obține punctul la 2 s și legătura revine la 51 s. Operatorul vede **Poziție după SOS** cu întârzierea de **2 s**. Persoana s-ar fi putut deplasa între timp.

## Proba locală

Rulează din rădăcina proiectului cu Node.js, istoricul Git local care include `4365acd` și `675c8eb` și JDK 17 în `JAVA_HOME` sau în `PATH`.

```sh
node --test --test-concurrency=3 tests/late-fix/*.test.cjs tests/geo-packet/*.test.cjs \
  tests/mesh.test.cjs network/fast/fast.test.cjs desktop/tests/receiver.test.cjs \
  tests/trial-log/trial-log.test.mjs network/mac/maps/tests/selection.test.cjs
```

Pe 13 decembrie 2026 au trecut toate cele **84 de teste** din comandă cu implementarea `43f497a` și probele din `18a8256`, inclusiv cele 26 din acest director. Dintr-o arhivă fără istoric Git, adaugă opțiunea `--test-skip-pattern='^stația geografică anterioară '` înaintea listei de fișiere pentru a omite comparația cu `4365acd`. Comparația cu `675c8eb` se omite automat dacă lipsește sursa locală.

### Ce s-a întâmplat la 51 s

În [comparația cu versiunea anterioară](compat.test.cjs), două telefoane pregătesc punctele la 2 s. Reținem cadrele în tranzit. La 51 s, telefonul din `675c8eb` mai trimite doar SOS-ul, iar stația acelei versiuni refuză ambele completări. Telefonul actual repetă pachetul pregătit. Stația actuală poate salva ambele cadre, inclusiv pe cel emis la 2 s de telefonul vechi. Ambele telefoane recunosc dovada pentru propriul pachet.

În [cele două runde FastBLE](exchange.test.cjs), stația primește ambele SOS-uri la începutul probei. Ceasul ei are un decalaj de 800 s. Valorile de mai jos sunt impuse de simulare și măsurate de la SOS.

1. Telefonul ales află de primire la 200 ms. Operatorul preia cazul la 500 ms. Telefonul primește preluarea la 900 ms, apoi pierde legătura.
2. Ambele telefoane obțin punctele la 2 s. Până la 51 s, telefonul fără primire confirmată repetă numai SOS-ul. Cel preluat așteaptă reconectarea.
3. La 51 s se reface legătura, iar celălalt telefon primește confirmarea SOS-ului. Stația atașează ambele puncte. Răspunsul destinat altui telefon și repetarea preluării lasă punctul neconfirmat.
4. La 52,5 s telefoanele repetă aceleași cadre. Fiecare confirmă punctul numai după răspunsul propriu. Stația păstrează cele două cazuri fără altă scriere.

În alte runde, pierdem prima trimitere a ambelor alerte și primul răspuns la fiecare completare. Verificăm ambele alegeri cu [Desk](../../web/mesh.js) și cu [FastBLE](../../network/fast/fast.js).

| Alegerea operatorului | Telefon A | Telefon B | Stație |
| --- | --- | --- | --- |
| A | Preluare și punct confirmate | Primire și punct confirmate | Două cazuri, doar A preluat |
| B | Primire și punct confirmate | Preluare și punct confirmate | Două cazuri, doar B preluat |

### Limitele verificate

| Acțiune | Ultima milisecundă admisă | Prima milisecundă refuzată | Originea timpului |
| --- | ---: | ---: | --- |
| Obținerea și pregătirea pachetului pe telefon | 29 999 | 30 000 | SOS inițial |
| Expedierea copiei în prim-plan | 119 999 | 120 000 | SOS inițial |
| Prima atașare la caz | 119 999 | 120 000 | Primirea SOS-ului la stație |

[Probele de stare](state.test.cjs) verifică și ceasul monoton, oprirea la 51 s, reluarea, restaurarea, operațiile simultane și eșecul salvării. [Probele de protocol](protocol.test.cjs) verifică formatul cu un cititor independent, respingerea unei întârzieri declarate de 30 000 sau 51 000 ms și expirarea în timpul autentificării. În [probele de compatibilitate](compat.test.cjs), stația geografică și FastBLE din `4365acd` ignoră completarea și pot confirma preluarea SOS-ului. Verificăm separat trei [relee Android simulate](../../chain/tests/protocol/README.md) cu porturi separate și grupate.

## Integrarea telefonului

- Cu acordul participantului, apelează `await phone.sendGeo(reason, fix, { allowLateGeo: true })`. Folosește `null` dacă nu ai deja un [punct valid](../geo-packet/README.md). Trimite imediat rezultatul `phone.outgoing()`. Fără opțiune sau cu punct inițial, completarea rămâne închisă.
- În timpul căutării, `phone.lateGeoUntil` este termenul absolut `state.sent + Mesh.lateGeoWindowMs` (30 s). Când fereastra e deschisă și `state.lateGeoReady == null`, apelează `await phone.addLateGeo({ lat, lon, accuracy, ageMs })` la obținerea punctului. Un singur apel poate întoarce `true`, după criptare și calculul amprentei. `state.lateGeoReady` este ora citirii folosite, în milisecunde.
- Numai după succesul pregătirii, `phone.lateGeoUntil` devine `state.sent + Mesh.windowMs` (120 s). Reprogramează oprirea pentru timpul rămas, inclusiv când preluarea a sosit deja. La închidere, expirare, restaurare sau confirmarea punctului, termenul este `null`.
- Cere câte un pachet prin `phone.outgoing()` la pregătire, la prima confirmare de primire dacă punctul e deja pregătit și la încercările normale de transport. Până la primirea confirmată pleacă exclusiv SOS-ul. Apoi completarea alternează cu SOS-ul pe legătura activă pentru a păstra posibilitatea de a afla preluarea de la o stație veche. După preluare rămâne doar completarea.
- Telefonul pornește cu 30 de încercări pentru punct. La fiecare 1,5 s de la SOS recuperează o încercare, până la cel mult 30 disponibile. Înainte de expirare sunt posibile cel mult 109 expedieri ale aceluiași pachet, inclusiv când legătura cade și revine foarte des. În proba cu 30 de cereri succesive la 100 ms, telefonul mai poate expedia la fiecare dintre următoarele 79 de intervale.
- La pierderea canalului BLE al telefonului și cât acesta lipsește, folosește `phone.outgoing({ canSendLateGeo: false })`. Verificarea termenelor continuă, iar SOS-ul activ rămâne disponibil. [La reconectare](../late-flow/README.md), prima cerere cu canal disponibil poate întoarce punctul deja pregătit, dacă primirea SOS-ului este confirmată și mai sunt timp și încercări. Fără argument, metoda presupune că se poate transmite.
- Pentru radio, folosește `phone.state.until ?? phone.lateGeoUntil` când există o alertă. După preluare, `outgoing()` poate întoarce `null` cât telefonul încă așteaptă punctul. La ieșirea din prim-plan apelează sincron `phone.stopLateGeo()`, inclusiv în timpul criptării. `phone.stop()` închide și completarea. `resume()` reia numai alerta inițială.
- `await phone.confirm(packet, authenticated)` întoarce `true` la schimbarea stării. Verifică separat `state.received`, `state.taken` și `state.lateGeoConfirmed`. Numai ultima oră atestă înregistrarea punctului ulterior. Un răspuns valid poate aduce această dovadă după expirare, închidere sau restaurare. Starea salvată pe telefon adaugă doar orele și amprenta `lateGeoId`. Pachetul suplimentar rămâne exclusiv în memorie.

## Stația și cadrele

La schimbarea listei `desk.state`, reafișează cazul chiar dacă numărul cazurilor a rămas identic. Punctul inițial rămâne în `c.geo`. Numai când acesta e `null` poate exista `c.lateGeo` cu `lat`, `lon`, `accuracy`, `ageMs` la completare și `delayMs` de la SOS până la obținerea punctului pe telefon. `Mesh.locationLabel(c)` distinge cele două situații. Un caz își păstrează slotul, identificatorul, ordinea, motivul, ora primirii și preluarea.

SOS-ul și răspunsul său păstrează [formatul geografic existent](../geo-packet/README.md). Toate cadrele au 64 de caractere Base64 canonice. Pentru completare, cheia AES-256-GCM se derivă separat cu PBKDF2-SHA-256, 210 000 de iterații și saltul UTF-8 `voost/exercitiu/1/late-geo`. IV-ul aleator nou are 12 octeți, eticheta de autentificare are 16. Datele suplimentare autentificate sunt `v1/late-geo/{id}/{slot}`, cu identificatorul integral în Base64. În cei 18 octeți cifrați, primii patru conțin întârzierea în milisecunde, întreg fără semn, big-endian. Urmează aceleași câmpuri geografice și același motiv ca în pachetul inițial.

Stația încearcă autentificarea doar pentru cazuri geografice eligibile din acel slot. Salvează înaintea răspunsului. O copie identică poate primi un răspuns nou fără altă scriere. Răspunsul folosește cheia și domeniul `v1/reply/{slot}`, un IV nou și primii 16 octeți din SHA-256 al celor 46 de octeți ai completării, urmați de tipul 2 și bitul preluării. Răspunsurile obișnuite de tip 1 identifică doar alerta. FastBLE asociază tipul 2 cu amprenta salvată în caz.

Stația verifică separat întârzierea declarată (sub 30 s) și timpul de la primirea locală a SOS-ului (sub 120 s la prima salvare). Vechimea estimării la citire poate fi de cel mult 30 000 ms. După expirare, o copie a cadrului deja salvat poate primi din nou dovada, inclusiv după restaurarea stației. Ceasurile pot fi decalate. Stația nu poate măsura independent timpul exact de la gest. Un cadru deja expediat poate fi încă în tranzit la închiderea aplicației. O poziție pregătită rămâne neconfirmată dacă primirea SOS-ului sau răspunsul la completare nu ajunge la telefon.

## Limite și contribuții

Probele execută local codul Mesh și Web Crypto. Telefoanele, pozițiile, ceasurile, întreruperile și transportul sunt simulate. Nu verifică gestul, permisiunile, citirea de pe telefon, oprirea gazdei la trecerea în fundal, afișarea pe aparat sau radioul fizic. O expediere în ultima milisecundă nu garantează primirea.

OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect extensia Mesh, adaptarea FastBLE, probele și ghidul pe baza cerinței lui Radu și a [protocolului proiectului](../../docs/TRANSPORT.md). Pentru decizia lui Radu din 13 decembrie 2026, Codex a separat termenele în `Phone` și `Desk`, a limitat retransmiterile, a creat datele fictive și probele de regresie și a actualizat acest ghid. Comparațiile folosesc exclusiv istoricul local al aceluiași proiect. Nu s-au adăugat biblioteci sau date externe. Probele folosesc Web Crypto, Node.js 26.14.0 (MIT și licențele componentelor incluse), OpenSSL 3.5.9 (Apache-2.0), Git 2.43.0 (GPLv2) și Eclipse Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception).
