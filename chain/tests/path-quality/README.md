# Cât așteaptă A și B când releul își alege vecinul?

**Simulare locală cu date fictive.** În cele 44 de runde pentru fiecare variantă, fereastra de 300 ms aduce încă 4 confirmări de primire, dar și 12 reconectări suplimentare ale telefoanelor. În două runde pierde o confirmare de preluare pe care produsul o livra. Niciuna dintre cele cinci alternative încercate nu justifică înlocuirea regulii actuale pe baza acestor probe.

## Rulare și resetare

Din rădăcina proiectului, cu Node.js cu Web Crypto și un JDK 17 local, poți rula demonstrația A/B, raportul complet, o comparație în JSON sau [testele](path-quality.test.cjs).

```sh
node chain/tests/path-quality/report.cjs pauza
node chain/tests/path-quality/report.cjs
node chain/tests/path-quality/report.cjs --json varf-pleaca-R varf-pleaca-M
node --test chain/tests/path-quality/path-quality.test.cjs
```

Repetă comanda pentru resetare. Fiecare rundă pornește aplicații, alerte și coduri noi. Ceasul pornește de la zero la trimitere. Pentru toate rezultatele detaliate folosește doar `--json`. Numele acceptate sunt în [lista de scenarii](trials.cjs). Se caută JDK în `JAVA_HOME`, implicit în `~/.local/opt/jdk-17.0.21+9`, apoi pe `PATH`. Compilarea se face în subdirectoare temporare aici, șterse la ieșire. Nu se instalează nimic.

### Ce să urmărești în `pauza`

Citește perechile din raport în ordinea A, B. În `produs`, ambele alerte pleacă de la Arcul de Mentă la 0 ms. Dispeceratul le primește la 1 567 și 1 575 ms. Telefoanele află primirea la 1 581 și 1 589 ms. La 2 450 ms dispare legătura spre R. La 5 000 ms apare M. Releul se înregistrează la M la 8 361 ms.

| Operatorul alege | Acțiune la stație | În pauză pe A și B | A după revenire | B după revenire |
| --- | ---: | --- | --- | --- |
| A | 3 567 ms | Doar primire | Preluare la 8 595 ms | Doar primire |
| B | 3 575 ms | Doar primire | Doar primire | Preluare la 8 603 ms |

În ambele cazuri au rămas două alerte distincte, una preluată. Cele 2 000 ms până la acțiunea operatorului sunt impuse. Între acțiune și confirmarea preluării au trecut 5 028 ms simulate. Proba verifică separat cele două telefoane deconectate în pauză, apoi identitatea cazului, slotul și confirmarea autentificată. Se repetă pentru toate variantele.

## Cum se face comparația

A și B au acces doar la L. L alege între R, capătul legat în memorie la dispecerat, și M, deja legat de R. Calea scurtă trece prin L–R, cea lungă prin L–M–R. R și M pornesc cu 2 s înainte de alerte, iar L pornește la trimitere. Astfel comparăm selecția de la L. Ca în aplicația Android 0.6, A și B caută automat un traseu de dispecerat. Dacă L își retrage intrarea în cele 180 ms de selecție, dublura refuză încercarea spre intrarea dispărută. Nicio comandă nu stabilește părintele.

[Variantele](variants.cjs) pornesc separat de la aceeași sursă. `produs` compilează clientul nemodificat. Celelalte schimbă câte o regulă doar într-o copie temporară a lui `Central.java`. O înlocuire care nu are exact un loc în sursă oprește proba.

| Variantă | Regula verificată |
| --- | --- |
| `produs` | 600 ms de la primul anunț valid, ultimul RSSI, penalizare de 12 dB pentru M. La egalitate câștigă R. |
| `rapid` / `extins` | Fereastră de 300 / 900 ms. |
| `semnal` | Penalizare de 0 dB. R câștigă în continuare la egalitate. |
| `pereche` | Încheie la 300 ms dacă sunt cel puțin doi candidați atunci. Altfel păstrează termenul de 600 ms. |
| `mediana` | Mediana ultimelor trei observații ale aceluiași candidat pe aceeași cale. Până la a treia folosește ultima valoare. |

[Schimbările de vecinătate](Mobility.java) sunt prescrise identic în toate variantele. În `links`, fiecare triplet dă timpul, vecinul și RSSI în dBm. Zero elimină explicit legătura în ambele sensuri. Un anunț poate rămâne în memoria clientului după dispariția vecinului. În acest caz dublura refuză imediat încercarea de conectare. Un vecin prezent poate fi observat la începutul scanării și la fiecare mostră programată în timpul ei. Semnalul nu stabilește durata, pierderea sau succesul unui fragment.

Fiecare dintre cele 22 de scenarii se repetă cu A ales, apoi cu B ales. Terminalele reîncearcă la 1 500 ms și la reconectare, cu același pachet pentru fiecare caz. Operatorul preia doar cazul ales, la 2 000 ms după ce acesta ajunge la dispecerat, dacă mai există timp. Observăm fiecare rundă până la 12 s inclusiv, chiar dacă preluarea a ajuns deja. Excepțiile sunt `rezerva-veche` la 22 s și `absent` la 120 s. Sfârșitul observației poate preceda expirarea încercării din produs.

## Rezultate cu alegere automată și pe telefoane

În cele 264 de runde simulate nu am observat cazuri dublate sau confirmări pe telefonul greșit. Fiecare linie are 88 de alerte și 44 de posibile preluări. O rundă completă cere ambele primiri pe telefoane și preluarea doar pe cel ales. Numărul de runde complete a fost **32 din 44** pentru fiecare variantă.

Versiunea inițială a probei, din `9978d63`, folosea clientul fără alegerea automată a telefonului. La `pauza`, primele confirmări ale participantului ajungeau cu 180 ms mai devreme. În ambele versiuni L își alege părintele după aceeași regulă, iar diferența până la preluare de la acțiunea operatorului este de 5 028 ms.

| Variantă | Cazuri la stație | Primiri pe telefoane | Acțiuni | Preluări pe telefon | Încercări L / refuzate | Căderi L | Reconectări L | Reconectări A+B |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| produs | 72 | 72 | 36 | 32 | 64 / 12 | 20 | 14 | 20 |
| rapid | 76 | 76 | 36 | 32 | 70 / 8 | 30 | 20 | 32 |
| extins | 68 | 68 | 34 | 32 | 60 / 12 | 18 | 12 | 16 |
| semnal | 72 | 72 | 36 | 32 | 64 / 12 | 20 | 14 | 20 |
| pereche | 72 | 72 | 36 | 32 | 66 / 10 | 24 | 16 | 24 |
| mediana | 72 | 72 | 36 | 32 | 64 / 12 | 20 | 14 | 20 |

O reconectare este o înregistrare reușită după prima, numărată separat pe L, A și B. O încercare refuzată nu este reconectare. O cădere poate rămâne fără revenire. În `rundeCuCostCrescut` se văd și regresiile compensate în total. De exemplu, `mediana` are tot 14 reconectări pe L, dar în două runde are mai multe decât produsul.

### Ce ascunde totalul

- La `tarziu-450`, R apare după 450 ms, iar M dispare la 2 200 ms. Cu A ales, `rapid` aduce primirea la 1 295 ms în loc de 1 581 ms. Aflarea preluării după acțiune durează însă 5 007 ms în loc de 961 ms. Ambele telefoane se reconectează. Pe toate cele 72 de primiri comune, `rapid` economisește în medie 298 ms. Pe cele 30 de preluări comune, întoarcerea după acțiune este mai lentă în 24 de runde și egală în șase.
- La `tarziu-750`, `extins` prinde R în prima scanare și evită reconectarea. În ansamblu, toate cele 68 de primiri comune întârzie, iar alte patru lipsesc. Ritmul fix al reîncercărilor poate scurta timpul după acțiune chiar când acțiunea și primirea au loc mai târziu.
- La `varf-pleaca-R` și `varf-pleaca-M`, R are aceleași valori −68, −48, −66, −70 și −46 dBm, iar M are −45 dBm. Produsul alege R, mediana alege M. Primul vecin dispare la 1 700 ms, celălalt la 6 000 ms. Inversarea ordinii disparițiilor inversează rezultatul. Mediana câștigă două preluări și pierde două. Nici ultimul RSSI, nici mediana nu prezic care dintre vecini va dispărea.
- La `deplasare`, L trece de la R la M și înapoi la R după întreruperi. La `dupa-alegere`, apariția lui R mai puternic nu mută legătura activă. La `dispare-inainte`, încercarea spre R e refuzată la 1 355 ms, iar L încearcă M la 1 605 ms. La `rezerva-veche`, după pierderea de la 17 s, L scanează din nou.
- La `apare-la-final` nu avem niciun caz pe produs la 12 s. La limita scanării, telefoanele pot alege intrarea tocmai anunțată. În proba separată, la 12 031 ms stația a primit A la 12 027 ms și niciun telefon nu are confirmare. Dacă observăm până la 12 180 ms, avem și B la stație la 12 035 ms, plus ambele primiri pe telefoane la 12 048 și 12 056 ms. Varianta `rapid` reușește ambele primiri până la 12 s. La `fara-retur`, operatorul preia, dar telefonul nu află până la final. La `absent` nu ajunge niciun caz în 120 s.

[Raportul](report.cjs) compară același scenariu, operator, telefon și termen. `plus` și `minus` numără confirmările câștigate și pierdute. `lipsa` înseamnă absență în ambele variante, inclusiv când nu s-a putut acționa. `totalMs` însumează doar diferențele dintre timpii disponibili în ambele probe. Un rezultat negativ înseamnă timp economisit. Pentru preluare comparăm doar telefonul ales.

În JSON, `desk`, `receipts`, `action` și `taken` sunt momente de la trimitere. `returnMs` începe la acțiune. `null` indică o observație absentă la `end`. În `atTake` se văd stările telefoanelor în momentul preluării. `scans`, `seen`, `attempts`, `route` și `losses` descriu scanările, vecinii observați, încercările, înregistrările și pierderile lui L.

## Limite, surse și contribuții

Scenariile sunt exemple alese pentru a încerca limitele. Numărătorile nu estimează probabilități în teren. Android API 25 și 33, radioul, anunțurile, timpii GATT, dispeceratul conectat în memorie și operatorul sunt simulate. Nu s-au folosit aparate, rețele, date de teren sau cazuri ale evaluatorului. Nu deducem distanță, rază, consum sau latență fizică. Rămân de măsurat pe aparate livrarea în ambele sensuri, întârzierile și reconectările la deplasare și dispariția unui vecin.

Sursele din acest proiect sunt [contractul](../../../docs/TRANSPORT.md), [regulile selecției](../auto-central/README.md), [serviciul](../../src/ChainService.java), [Central](../../../android/src/Central.java), [RelayChoice](../../../android/src/RelayChoice.java), [CentralChannel](../../../android/src/CentralChannel.java), [BleRelay](../../../android/src/BleRelay.java), [BleRelayProtocol](../../../android/src/BleRelayProtocol.java), [Radio](../../../android/src/Radio.java), [Frame](../../../android/src/Frame.java), [terminalele Mesh](../../../web/mesh.js) și [ritmul reîncercărilor](../../../web/app.js). Reutilizăm [puntea și dublurile de topologie](../topology/README.md). În copiile lor temporare, ceasul se poate opri la următorul eveniment, vecinătatea poate fi schimbată și tentativa spre un vecin dispărut poate fi refuzată. Identificatorii și pachetele autentificate se generează din nou la fiecare rundă și rămân în memorie.

Radu a stabilit cerințele. OpenAI Codex (GPT-6.3 Astra) a scris în acest director variantele de încercare, datele fictive, adaptările simulării, comparațiile, testele și ghidul și a rulat probele. Instrumente locale și biblioteci standard folosite — Node.js 26.14.0 cu Web Crypto (MIT și licențele componentelor incluse) și Eclipse Temurin OpenJDK 17.0.21+9 cu `--release 8` (GPLv2 cu Classpath Exception). Nicio bibliotecă, sursă de date sau contribuție externă adăugată.

Pentru repetarea pe a doua versiune locală am extras sursele proiectului cu Git 2.43.0 (GPLv2), GNU tar 1.35, Bash 5.2.21 și GNU coreutils 9.4 (GPLv3 sau ulterior).
