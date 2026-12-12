# Când se poate reface intrarea BLE fără să pierdem stația?

**Simulare locală pe Linux.** Din rădăcina proiectului rulează `chain/tests/relay-health/run.sh`. Pentru o singură rundă folosește, de exemplu, `chain/tests/relay-health/run.sh --test-name-pattern='API 25 · anunț .*doar B'`. Fiecare rundă pornește într-o JVM separată. Scriptul elimină clasele și dublurile temporare la ieșire.

Baza `32ee679cefb60b7c6b7bc85fe38ea8600750803a` trece **8 din 40** de runde. Rămân legate stația singură după 25 min și stația revenită după un răspuns întârziat al vechiului server. Celelalte opt scenarii expun probleme în simulare, câte o dată pentru fiecare combinație de API 25 sau 33 și preluare A sau B.

[Proba](health.cjs) trimite două alerte fictive prin L, M și capătul R la stația D. După primire, operatorul preia un singur caz. Aplicăm defectul, apoi retrimitem aceleași alerte și verificăm ambele telefoane, identitatea celor două cazuri și orele de primire. După expirare reluăm explicit alertele. Intervalul până la preluare include pauzele comandate în simulator.

[Defectele injectate](faults.cjs) sunt ipoteze separate. Niciuna nu stabilește cauza incidentului T1 consemnat în [probele de teren](../../../docs/PROBE.md#dispecerat-mac-prin-bluetooth). Nu măsurăm semnalul radio, consumul sau timpul de reconectare pe aparate. Unele dubluri încheie proba la prima operație imposibilă, de exemplu dacă Mac vede anunțul unei tablete fără server.

## Surse și contribuții

[Scriptul](run.sh) folosește simulatorul [root-loss](../root-loss/README.md), cu dublurile [topology](../topology/README.md) și [recovery](../recovery/README.md), plus coada C [DeskWire](../../../network/mac/radio/DeskWire.h). Rulează [ChainService](../../src/ChainService.java), [BleRelay](../../../android/src/BleRelay.java), protocolul, clientul Android și terminalele [Mesh](../../../web/mesh.js) din proiect. CoreBluetooth, evenimentele Android și timpul sunt simulate. Modificările dublurilor se aplică numai în directorul temporar.

OpenAI Codex (GPT-6.3 Astra) a scris în proiect probele, datele sintetice și documentația pentru cerința lui Radu. Fără biblioteci sau date externe adăugate. Unelte locale fără redistribuire · Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception), Node.js 26.14.0 (MIT și licențele incluse), OpenSSL 3.5.9 (Apache-2.0), GCC 13.3.0 (GPLv3+ și GCC Runtime Library Exception unde se aplică), GNU Bash 5.2.21 și coreutils 9.4 (GPLv3+).
