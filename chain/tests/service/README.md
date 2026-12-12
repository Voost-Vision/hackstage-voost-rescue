# Reconectarea releului în serviciul Android simulat

Rulează testele din rădăcina proiectului cu Node.js și JDK 17.

```sh
node --test chain/tests/service/service.test.cjs
```

Proba folosește Web Crypto din Node.js și caută JDK-ul în `JAVA_HOME`, implicit în `~/.local/opt/jdk-17.0.21+9`, apoi în `PATH`. Compilează sursele din copia de lucru într-un director temporar lângă teste. Nu cere Android SDK, pachete instalate, rețea sau tablete.

## Ce verificăm

[Proba Java](ServiceProbe.java) pornește [ChainService](../../src/ChainService.java) cu setările unui releu din trei. Fiecare tabletă rulează într-un proces Java separat. [Testele](service.test.cjs) declanșează evenimentele și observă apelurile către transport, jurnal și observatorul ecranului. Pot pune mai multe evenimente în coada principală înainte de a o executa.

- La T1 și T2, prima stare `ready` a clientului către vecin pornește intrarea o singură dată. `retry` sau `disabled` retrage intrarea. Următoarea conectare cere o instanță nouă. Păstrăm acces la evenimentele vechi ca să verificăm cadrele întârziate, schimbările de stare și notificările.
- Verificăm `out signal rssi_-62`, contoarele, oprirea cu operații în așteptare și eliberarea resurselor. Dublura `PowerManager` verifică dacă a rămas vreo blocare activă la conectare, la oprire sau după șase reîncercări la interval de 10 secunde simulate. Aceste verificări trec și când serviciul nu cere blocarea procesorului.
- T3 în mod ecou pornește fără client către alt releu. Separat, verificăm închiderea rutei către stația USB simulată.
- În proba A/B, două telefoane fictive trimit de la același reper. Testul trece fiecare cerere și răspuns prin T1, T2, T3 și înapoi. Verifică portul, slotul și pachetul la fiecare pas. După ambele primiri, oprim T2, semnalăm `retry` la T1 și preluăm doar A. Pe ambele telefoane simulate rămâne confirmată doar primirea. Pornim T2 într-un proces nou, semnalăm `ready` și repetăm cererile în ordinea B, A. Ambele răspunsuri sunt autentificate. Numai A află despre preluare și la dispecerat rămân două cazuri.

## Mod automat

Patru probe suplimentare verifică fiecare etichetă în rolul de capăt, căile absente, circulare sau nepotrivite și ambele variante A/B. Două JVM intermediare cu etichetele 1 și 3 își schimbă ordinea, cu 2 drept capăt. După revenire, numai alegerea operatorului schimbă starea telefonului corespunzător. Căile furnizate de dublurile Java sunt simulate, iar serviciul real decide când deschide și retrage intrarea. Pentru a testa și clasele radio, rulează separat [probele clientului](../auto-central/README.md) și [ale serverului](../auto-server/README.md).

## Rezultate locale

Pe `f19c8d016bec26521ad5a3298c673b2746788a0d` au trecut 8 din 19 teste. Am observat 11 eșecuri.

| Caz | Teste eșuate | Observație pe versiunea de bază |
|---|---:|---|
| `ready` repetat la T1 și T2 | 2 | Serviciul a apelat `start()` de două ori pe același periferic. Dublura numără apelurile, chiar dacă perifericul real ignoră al doilea apel. |
| `retry` și `disabled` la T1 și T2 | 4 | A lipsit apelul `close()` la pierderea traseului. Testele s-au oprit la acest pas. |
| Trafic în pauză | 1 | Serviciul a încercat trimiterea și returul. |
| Cadru, stare, notificare de la intrarea veche | 3 | Cadrul a fost oferit mai departe, starea a ajuns la observator și notificarea la jurnal. |
| Semnal | 1 | A lipsit înregistrarea RSSI. |

Pe `3551a4b5a6f101e01afcfe64b879acd24dd9c0c6` au trecut toate cele 19 teste. Proba A/B trece pe **ambele** versiuni fiindcă furnizăm explicit evenimentele de reconectare și folosim intrarea pornită de serviciu. Verificările separate de mai sus detectează refolosirea incorectă a intrării.

Pentru a repeta comparația locală cu cele 19 teste istorice, schimbă valoarea `rev` între cele două versiuni. Rularea pe bază iese cu codul 1.

```sh
(
  set -e
  rev=3551a4b5a6f101e01afcfe64b879acd24dd9c0c6
  tmp=$(mktemp -d chain/tests/service/.check.XXXXXX)
  trap 'rm -rf "$tmp"' EXIT
  git archive "$rev" chain/src/ChainService.java android/src/Frame.java android/src/Radio.java web/mesh.js | tar -xf - -C "$tmp"
  git archive 37ffe0a chain/tests/service | tar -xf - -C "$tmp"
  node --test "$tmp/chain/tests/service/service.test.cjs"
)
```

## Limite și surse

Executăm serviciul, [Frame](../../../android/src/Frame.java), [Radio](../../../android/src/Radio.java) și [Mesh.Phone și Mesh.Desk](../../../web/mesh.js) din proiect, conform [contractului de transport](../../../docs/TRANSPORT.md). Simulăm Android API 25, ceasul, `Central`, `BleRelay`, `NetworkRoute` și `TraceLog`. Transferăm cadre complete în memorie. Nu verificăm scanarea, publicitatea BLE, GATT, firele Android, jurnalul pe disc, consumul, ecranul sau revenirea automată pe Sunmi. Un apel de trimitere nu dovedește livrarea radio.

OpenAI Codex a scris în proiect testele, dublurile, datele fictive și acest document. Am folosit bibliotecile standard din Node.js 26.14.0 (MIT și licențele componentelor incluse) și Temurin OpenJDK 17.0.21+9 cu `--release 8` (GPLv2 cu Classpath Exception). Nu am importat cod, biblioteci sau date externe.
