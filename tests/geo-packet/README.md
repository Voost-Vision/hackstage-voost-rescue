# Poziția la apăsarea SOS în exercițiul Voost

Telefonul transmite o singură poziție, cea disponibilă la trimiterea inițială. Dacă poziția lipsește, este prea veche sau conține date greșite, alerta pleacă totuși. La reluare, operatorul primește același pachet. Poziția poate între timp să nu mai corespundă locului unde se află participantul.

## Probă locală

Din rădăcina proiectului, cu Node.js și Web Crypto global, rulează cele 11 probe cu date inventate.

```sh
node --test tests/geo-packet/*.test.cjs
```

[Proba A/B](ab.test.cjs) folosește două telefoane simulate, [stația](../../network/desk.js) și [fragmentele BLE](../../desktop/transport.js) în memorie. Ambele telefoane trimit din același loc. După primire, operatorul preia un singur caz în pauza legăturii. Până la întoarcerea răspunsului, ambele telefoane arată doar primirea. Repetăm cu [FastBLE](../../network/fast/fast.js) și fără poziție pe B.

| Caz preluat | Telefon A după răspuns | Telefon B după răspuns | Dispecerat |
| --- | --- | --- | --- |
| A | Alertă preluată | Alertă primită | 2 cazuri, 1 preluat |
| B | Alertă primită | Alertă preluată | 2 cazuri, 1 preluat |

[Proba pachetului](packet.test.cjs) citește independent cererea, identificatorul și răspunsul. Verifică și limitele numerice, datele deteriorate, sensul, slotul și un caz vechi. A/B verifică în plus copiile simultane, expirarea, reluarea după repornire, salvarea eșuată și un răspuns întârziat pe același telefon.

Pentru încă două [probe de compatibilitate](compat.cjs), ai nevoie de istoricul Git local cu versiunea `92b6f8c` și de JDK 17 în `JAVA_HOME` sau în `PATH`. Prima încarcă în memorie terminalele anterioare din acest proiect. A doua trece cererea și răspunsul prin [trei relee Android simulate](../../chain/tests/protocol/README.md), întâi cu porturi separate, apoi grupate. Include și regresiile existente în aceeași comandă.

```sh
node --test --test-concurrency=3 tests/geo-packet/*.cjs tests/mesh.test.cjs \
  network/fast/fast.test.cjs desktop/tests/receiver.test.cjs
```

Pe 12 decembrie 2026, cele 38 de teste din a doua comandă au trecut cu [protocolul](../../web/mesh.js) din `ab5ac3c`. Am observat ambele rezultate A/B din tabel. Stația din `92b6f8c` a ignorat ambele alerte noi, iar reperul și grila au funcționat între versiuni în ambele sensuri.

## Integrarea în exercițiu

În [Mesh](../../web/mesh.js) apelează `await phone.sendGeo(reason, fix)`. Motivul este indexul întreg 0, 1 sau 2 din `Mesh.reasons`. Un motiv invalid sau o alertă deja salvată dă `false`. Valoarea `true` arată că telefonul a salvat alerta pentru trimitere. Primirea și preluarea cer în continuare răspunsul autentificat al stației.

Pentru `fix` folosește `null` sau un obiect cu patru numere finite. Un număr scris ca șir sau o valoare în afara intervalului face întreaga poziție indisponibilă.

| Câmp | Intrare | Valoare salvată pe ambele terminale |
| --- | --- | --- |
| `lat`, `lon` | Grade WGS84, între −90 și 90, respectiv −180 și 180, inclusiv | Cea mai apropiată milionime de grad |
| `accuracy` | Raza estimată în metri, strict pozitivă, cel mult 107 374 182,2 m | Rotunjită în sus la decimetru, plus 0,1 m pentru rotunjirea centrului |
| `ageMs` | Vechime la trimitere, de la 0 la 30 000 ms inclusiv | Rotunjită în sus la milisecundă |

Cu `c = phone.state` sau un caz din `desk.state`, verifică întâi `c.place === null`. În acest mod `c.point === null`, iar `c.geo` conține cele patru valori de mai sus sau este `null` când poziția lipsește. Originea (0, 0) cu rază validă este o poziție acceptată. Pentru text folosește `Mesh.locationLabel(c)`. Eticheta arată o estimare, cu raza și vechimea rotunjite în sus la metri și secunde. Vechimea se referă la momentul trimiterii inițiale.

Pentru repere și grila fictivă rămâne `phone.send(place, reason, point)`. Aici `c.place` este un întreg, iar `c.geo` poate lipsi. Numai în această ramură se folosește `Mesh.places[c.place]`. La integrare verifică și validatoarele de stare salvată. De exemplu, [stația desktop exclusiv BLE](../../desktop/station.js) din versiunea de bază acceptă la redeschidere doar repere întregi.

## Ce trece prin releu

Se păstrează [formatul de transport v1](../../docs/TRANSPORT.md), cu 64 de caractere Base64 canonice, vector de inițializare (IV) aleator de 12 octeți, 18 octeți cifrați AES-256-GCM și etichetă de autentificare de 16 octeți. Pentru cererea nouă, datele suplimentare autentificate sunt `v1/geo/{slot}`. O stație care cunoaște doar `v1/alert/{slot}` respinge cererea, inclusiv pe cea fără poziție. Participantul rămâne fără confirmare până când primește un răspuns valid. Stația nouă acceptă ambele tipuri.

| Octeți după decriptare | Conținut, cu octetul cel mai semnificativ întâi |
| --- | --- |
| 0–3 | Patru octeți aleatori independenți de IV |
| 4–7, 8–11 | Latitudine și longitudine în milionimi de grad, întregi cu semn |
| 12–13 | Vechime în ms, întreg fără semn |
| 14–17 | Raza în decimetri pe cei 30 de biți superiori, motivul pe ultimii doi |

Când poziția lipsește, coordonatele, vechimea și raza sunt toate zero. Stația respinge o rază zero cu alte date de poziție, o rază de un decimetru imposibilă după rotunjire, coordonate sau vechimi în afara domeniului și motivul rezervat 3.

Ambele terminale calculează identificatorul din IV și cei patru octeți aleatori, în această ordine. Păstrează primii 16 octeți ai HMAC-SHA-256 și îi reprezintă local în Base64. Cheia HMAC separată de 256 de biți se derivă la prima utilizare din codul telefonului prin PBKDF2-SHA-256 cu 210 000 de iterații și saltul UTF-8 `voost/exercitiu/1/geo-id`. Coordonatele, vechimea, raza și motivul nu intră în calculul identificatorului. Cheia AES și răspunsul `v1/reply/{slot}` rămân cele din v1. Stația recunoaște copiile prin perechea slot și identificator.

## Limite, surse și contribuții

Probele folosesc doar date sintetice și schimburi locale în memorie sau prin procese. Ele nu accesează senzori, dispozitive, rețeaua locală ori servicii de urgență. Obținerea poziției, permisiunile, interfața, acuratețea senzorului și transmisia radio fizică au nevoie de verificare la integrare. Protocolul verifică valorile declarate de telefon. Releele văd ruta și pachetul criptat. Poziția este lizibilă la terminale, inclusiv în copiile locale ale stării pe care aplicațiile aleg să le salveze.

OpenAI Codex (GPT-6.3 Astra) a implementat extensia, probele și ghidul în acest proiect, pe baza cerinței lui Radu, a [contractului de transport](../../docs/TRANSPORT.md) și a [deciziei despre confirmări](../../docs/adr/0001-primire-si-preluare.md). Datele de probă au fost create aici. Nu s-au adăugat biblioteci sau date externe. Verificarea a folosit Web Crypto și modulele incluse în Node.js 26.14.0 (MIT și licențele componentelor incluse), OpenSSL 3.5.9 (Apache-2.0), Git 2.43.0 (GPLv2) și Eclipse Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception).
