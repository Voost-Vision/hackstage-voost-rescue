# Cum compar probele cu unul, două sau trei relee?

În **Măsoară distanța BLE**, pe Motorola, tu declari câte relee ai pregătit și distanța. Aplicația folosește aceste date pentru a grupa rezultatele locale. **Configurația este o ipoteză.** O primire confirmată arată că participantul a primit răspunsul verificat al stației de probă. Din ea nu poți afla prin ce tablete a trecut alerta.

## O serie de aproximativ un minut

1. Pregătește [un releu](RAZA.md) sau [lanțul Sunmi](../chain/README.md). Pentru trei tablete, alege același total pe toate. Pornește de la **3 din 3** în modul **Măsoară**, apoi pornește **2 din 3** și **1 din 3**. Oprește celelalte relee Voost din apropiere.
2. Pe Motorola alege **Măsoară distanța BLE**. La fiecare deschidere este selectat **1 releu**. Apasă **2 relee** sau **3 relee** după caz. Alegerea etichetează seria și lasă setările tabletelor neschimbate.
3. La **Distanță manuală (m)** treci distanța în linie dreaptă dintre telefon și ultimul releu. De exemplu, dacă telefonul și tabletele se află pe aceeași linie la reperele 0, 3, 6 și 9 m, alege **3 relee** și scrie **9**. Pentru orice număr de relee, alege **Pe masă** când distanța rămâne nemăsurată.
4. Apasă **Pornește 5 probe** și ține aplicația deschisă. Fiecare încercare are 10 s pentru confirmare, cu 1 s pauză între încercări. Participantul și stația de probă rulează pe Motorola, fără IP și fără preluare de către operator. Folosește **Oprește** ca să închei seria mai devreme.

## Ce vezi pe telefon

Deschide **Detalii pe probe** pentru starea și durata în milisecunde ale fiecărei încercări încheiate din ultima serie. „Expirată fără legătură” indică o probă rămasă fără legătură până la termen. „Timp expirat” indică o trimitere fără confirmare validă la timp. În ambele situații primirea rămâne neconfirmată. O probă oprită înainte de termen apare separat. La pornirea altei serii sau la ieșirea din acest rol, lista se închide și se golește.

**Istoric local** păstrează ultimele 500 de încercări în total. Grupele **1 releu · Pe masă**, **3 relee · Pe masă** și **3 relee · 9 m** au statistici separate. Seriile cu același număr de relee și aceeași distanță se cumulează chiar dacă muți releele intermediare. Notează rezultatele seriei înainte să schimbi amplasarea. **Resetare** păstrează istoricul. **Șterge istoricul** elimină toate grupele după confirmare.

În `voost.range.1` se salvează doar numărul declarat de relee, distanța sau valoarea nulă, rezultatul și durata. Nu se păstrează acolo coduri, pachete, identificatori sau date personale. Probele vechi fără câmpul `relays` apar la un releu. Prima salvare ulterioară completează câmpul. Un număr nevalid de relee duce la omiterea probei cu avertisment.

## Verificare locală

Am rulat următoarea comandă din rădăcina proiectului pe versiunea `8cdc4513a9f856e028a66843aa965dd262d186aa`.

```sh
node --test tests/ui/range.test.mjs tests/ui/simulator.test.mjs tests/ui/orbit.test.mjs chain/tests/protocol/chain.test.cjs
```

Au trecut 31 de teste cu date fictive. În Chrome la 320 × 640 și 390 × 820 px, selectorul și ambele butoane de pornire au încăput pe primul ecran. [Probele de distanță](../tests/ui/range.test.mjs) verifică inclusiv șase grupe pentru două opțiuni de distanță, cele patru stări, migrarea, înlocuirea celei mai vechi probe la adăugarea probei 501 și ștergerea.

În [simulator](../tests/ui/simulator.test.mjs) și în [lanțurile simulate](../chain/tests/protocol/README.md) au rămas două cazuri. Când operatorul a preluat doar A, numai A a văzut preluarea și B a rămas la primire. Am verificat și cazul invers. Proba A/B este separată de măsurarea distanței. Aceste rulări nu verifică APK-ul pe dispozitive, traseul fizic, raza sau timpii radio.

## Surse și contribuții

OpenAI Codex a scris în acest proiect selectorul, gruparea, detaliile, modificările de stil, testele noi și acest ghid, după cerințele lui Radu. Baza este versiunea `7387a54` a proiectului, cu [modulul de măsurare](../web/range.js), [terminalele Mesh](../web/mesh.js), [integrarea](../web/app.js), [controlul Chrome](../tests/ui/chrome.mjs) și ghidurile de mai sus. Nu am adăugat biblioteci sau date externe.

Testele folosesc Node.js 26.14.0 (MIT și licențele componentelor incluse), Google Chrome 158.0.8127.107 (licența Google Chrome) și Eclipse Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception), instalate local și fără redistribuire.
