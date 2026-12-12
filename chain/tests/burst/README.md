# Când copiile unei alerte ocupă ieșirea releului

**Simulare locală pe `afa59ddddd34870a20dbc445855fadbf320a33a5`.** La 375 ms pe fragment, opt exemplare ale cererii A ajung să ocupe simultan toate cele opt locuri. B primește confirmarea primirii, dar pierde vestea preluării. Inversarea ordinii mută problema la A.

**Concluzie pentru integrare.** Merită redusă aglomerarea, dar fiecare dintre cele trei filtre încercate pierde o confirmare în cel puțin o probă de preluare târzie. Aș păstra produsul neschimbat până când există și o cale verificată de a afla ultima stare după o preluare aproape de expirare. Numărul de refuzuri singur poate induce în eroare. În cele trei contraexemple filtrul ajunge la zero refuzuri.

## Reproducere

Din rădăcina proiectului, cu Node.js cu Web Crypto global și JDK 17, rulează

```sh
node --test chain/tests/burst/burst.test.cjs
```

Se folosesc `JAVA_HOME` sau implicit `~/.local/opt/jdk-17.0.21+9`, apoi `PATH`. Sursele din copia de lucru se compilează într-un director temporar lângă test, șters la final. Fiecare probă pornește cu un proces Java și o conexiune noi. Repetă comanda pentru resetare. Nu sunt necesare alte pachete, Android SDK, rețea ori aparate.

Cele **24 de teste** verifică reproducerea comportamentului observat, inclusiv eșecurile. Primul izolează capacitatea folosind două pachete fictive cu format valid. La opt cadre A, o ofertă B primește `queue_full` înainte de prima scriere și după fiecare dintre primele trei fragmente. B intră imediat după al patrulea. Celelalte 23 de probe folosesc terminalele și criptarea proiectului. Codurile și mesajele diferă între rulări, iar timpii simulați și contoarele sunt repetabili.

## Ce încărcăm

- Simulăm proba grupată în mod ecou. A, B și dispeceratul împart ieșirea T1 → T2. [Clientul Central](../../../android/src/Central.java) al T1 livrează fiecare scriere către [protocolul T2](../../../android/src/BleRelayProtocol.java). Întoarcem imediat cele patru notificări. Considerăm intrarea în T1 și restul returului instantanee. Un răspuns creat de dispecerat trece din nou prin coada T1 → T2.
- A și B trimit la momentul zero de la același reper fictiv. Apelăm `Phone.outgoing()` în ordinea A, B la fiecare 1,5 s ca în [aplicație](../../../web/app.js). Fiecare telefon repetă chiar și după confirmarea primirii, până la confirmarea preluării sau la 120 s. [Dispeceratul](../../../web/mesh.js) produce un răspuns nou la fiecare cerere ajunsă. Îl reținem 3,75 s după formare, cu excepția unei probe fără întârziere.
- Pe același ceas simulat, la egalitate de timp se execută întâi preluarea, apoi terminarea unui fragment, încercările telefoanelor și oferirea răspunsului întârziat. Timpul pe fragment este impus. Un cadru ocupă un loc până se termină toate cele patru scrieri.
- Observăm direct `trace("drop", "queue_full", …)` și `trace("write", "ok", …)` din client. [ChainService](../../src/ChainService.java) ar înregistra aceste evenimente pe `out`. Reconstituim ocuparea din ofertele fără refuz și scrierile complete. Verificăm ordinea, destinația, slotul, pachetul, cele două cazuri distincte și stările ambelor telefoane după fiecare răspuns livrat.
- După cele 120 s nu mai generăm cereri. Lăsăm conexiunea grupată activă până se golesc și coada, și răspunsurile întârziate. Astfel separăm o confirmare întârziată de una absentă la final.

## Ce se schimbă la filtrarea copiilor

`product` trimite toate ofertele clientului real. Celelalte variante omit numai în [test](burst.test.cjs) o cerere cu același port, slot și pachet cifrat ca o cerere prezentă. `pending` compară cu întreaga coadă, inclusiv cadrul în curs. `waiting` compară numai cu cele care așteaptă, permițând o copie în spatele celei în curs. `six` aplică regula `pending` doar de la șase locuri ocupate. Niciuna nu filtrează răspunsuri și nu ține minte cereri după ieșirea din coadă.

**Operatorul preia doar B la 30 s.** În toate liniile A vede doar primirea. Timpii de confirmare sunt în secunde de la trimitere. Copiile sunt cererile scrise peste prima scriere a fiecărei alerte. Fracția refuzurilor include cereri și răspunsuri până la golire, raportate la cadrele oferite efectiv clientului după filtrare. Numărul ofertelor depinde și de momentul în care B încetează să repete.

| ms/fragment | Variantă | Vârf din 8 | Copii A / B | Omise de filtru | Refuzuri / oferte | Primire pe A / B (s) | Preluare pe B (s) |
|---:|---|---:|---:|---:|---:|---:|---:|
| 60 | product | 2 | 79 / 22 | 0 | 0 / 206 | 4,23 / 4,47 | 34,47 |
| 125 | product | 8 | 79 / 20 | 0 | 11 / 207 | 4,75 / 6,25 | 37,75 |
| 125 | pending | 4 | 74 / 18 | 11 | 0 / 188 | 4,75 / 6,25 | 36,75 |
| 125 | waiting | 5 | 76 / 17 | 11 | 0 / 190 | 4,75 / 6,25 | 37,75 |
| 125 | six | 7 | 79 / 16 | 9 | 0 / 194 | 4,75 / 6,25 | 38,25 |
| 375 | product | 8 | 79 / 4 | 0 | 148 / 245 | 13,5 / 18 | absentă |
| 375 | pending | 6 | 33 / 7 | 65 | 0 / 84 | 9 / 12 | 40,5 |
| 375 | waiting | 7 | 33 / 7 | 65 | 0 / 84 | 10,5 / 13,5 | 40,5 |
| 375 | six | 8 | 37 / 7 | 66 | 1 / 92 | 13,5 / 16,5 | 48 |

La 60 ms fără întârzierea răspunsului, A și B află primirea la 0,72 și 0,96 s. B află preluarea la 30,96 s. Întârzierea adaugă două cereri B și două răspunsuri, fără să umple coada. La 125 ms cu întârziere, din cele 11 refuzuri, cinci sunt cereri B și șase sunt răspunsuri către B. Preluarea ajunge totuși la B la 7,75 s după acțiunea operatorului.

La 375 ms, un cadru durează cât intervalul dintre repetări. Fără filtru intră 80 de cereri A și 5 din 80 pentru B. Ultima cerere B intră la 6 s și ajunge la dispecerat la 16,5 s. Toate cele 75 de încercări B rămase sunt refuzate. Se mai refuză 69 de răspunsuri către A și 4 către B. La 120 s mai sunt 7 cadre în coadă și 3 răspunsuri întârziate. Nici la golire, la 145,5 s, B nu află despre preluarea de la 30 s. Cu B primul și A preluat, A pierde ultimele 75 de încercări la 374, 375 și 376 ms pe fragment.

**Pierderi după scriere.** La 125 ms omitem la destinație prima confirmare a primirii pentru fiecare telefon și prima confirmare a preluării A. În toate cele patru variante ambele primiri se refac la 6,75 și 8,25 s. Operatorul preia doar A la 30 s. Fără filtru A află la 40,25 s, iar B păstrează doar primirea. Rămân două cazuri.

## De ce nu ajunge să dispară refuzurile

`Desk.take()` schimbă starea cazului. Telefonul o află prin răspunsul la o cerere ajunsă la dispecerat după acea acțiune. Ultima repetare pleacă la 118,5 s. În fiecare pereche schimbăm doar filtrul. La 120 s ambele telefoane au numai primirea în ambele variante. Fără filtru, o cerere rămasă în coadă mai obține preluarea după expirare. Cu filtru, ultima cerere a participantului selectat ajunge prea devreme și acesta rămâne doar cu primirea, inclusiv după golire.

| Filtru | ms/fragment | Preluare la dispecerat | Ultima cerere la dispecerat cu filtru | Preluare pe telefon fără filtru | Final cu filtru |
|---|---:|---:|---:|---:|---:|
| pending | 125 | A la 119 s | 118,75 s | 125,25 s | 124 s |
| waiting | 150 | A la 119,9 s | 119,55 s | 125,55 s | 125,1 s |
| six | 100 | B la 119,9 s | 119,35 s | 125,5 s | 124,7 s |

## Citirea rezultatelor și limite

Fiecare linie JSON din proba A/B are perechi în ordinea A, B, cu timpi în ms. `requests` și `responses` separă direcțiile. Pentru fiecare slot, `offers = merged + drops + writes`. `copies` numără repetările scrise, `peakIdentical` numără exemplarele simultane, `lastIn` marchează ultima admitere, iar `lastAtDesk` ultima cerere ajunsă. `received` și `takeAt` sunt momentele la dispecerat. `deadline.states` și `final` arată pe fiecare telefon perechea [primire, preluare] la 120 s și la `end`. Valoarea `null` indică lipsa confirmării. `lost` numără pierderile introduse deliberat după scriere.

[Proba Java](BurstProbe.java) execută și [CentralChannel](../../../android/src/CentralChannel.java), [Frame](../../../android/src/Frame.java), [Radio](../../../android/src/Radio.java) și compilează [RelayChoice](../../../android/src/RelayChoice.java) cu [dublurile Android din proiect](../../../tests/RelayChoiceAndroid.cjs). Referință locală pentru porturi și fragmente în [contractul de transport](../../../docs/TRANSPORT.md). Simulăm Android API 25, evenimentele GATT, ceasul și operatorul. Nu rulăm serviciul, jurnalul pe disc, interfața, conexiunea inițială a telefonului sau radioul fizic. Întârzierile sunt ipoteze de probă. Rezultatele arată un mecanism posibil pentru `out drop queue_full`. Cauza și frecvența pe echipamente rămân necunoscute.

OpenAI Codex a creat aici scenariile, datele fictive, codul de test și documentul. Am folosit bibliotecile standard din Node.js 26.14.0 (MIT și licențele componentelor incluse) și Temurin OpenJDK 17.0.21+9 cu `--release 8` (GPLv2 cu Classpath Exception). Fără cod, pachete sau date din surse externe.
