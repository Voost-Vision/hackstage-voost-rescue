# Cum compar două serii la aceeași distanță?

În **Măsoară distanța BLE → Istoric local → Serii individuale**, deschide pe rând cele două serii. Fiecare pornire cu cel puțin o probă salvată are un număr local. **Seria 2** apare deasupra **Seriei 1**, inclusiv după redeschidere. Vezi întâi ultimele cinci serii. Cu **Arată mai multe serii** adaugi câte cinci.

Dacă schimbi ordinea fizică a telefoanelor, notează separat ce montaj corespunde fiecărui număr. Aplicația nu identifică tabletele și nu poate reconstitui pozițiile lor. **Totaluri pe configurații** grupează în continuare toate încercările păstrate după relee, distanțe, montaj pe masă și modul de căutare.

## Lângă prima Sunmi, la 20 m de ultima

1. Pregătește [lanțul Sunmi](RAZA-LANT.md). Pe Motorola alege **3 relee**. Scrie **0** la **Telefon → prima Sunmi** și **20** la **Telefon → ultima Sunmi**. Vei vedea **aprox. 0 m** și **20 m**. Ambele distanțe pornesc de la telefon. **Pe masă** se alege explicit și golește ambele câmpuri.
2. Apasă **Pornește 5 probe** și ține aplicația deschisă. După încheiere, schimbă amplasarea. Dacă distanțele au rămas aceleași, apasă **Repetă 5 probe**. Verifică numerele celor două serii în istoric.
3. Compară **Primiri**, **Expirate** și **Oprite**. De exemplu, o serie cu cinci primiri și alta cu trei primiri și două expirări dau un total de 8/10. Deschide a doua serie ca să vezi exact ce s-a întâmplat la cele două încercări fără confirmare.

**5 din 5 probe** înseamnă cinci încercări salvate. Fiecare rând arată rezultatul, durata totală în milisecunde, etapele observate și [RSSI de la prima Sunmi](RAZA-SEMNAL.md). Vezi timpul până la trimitere, intervalul de la trimitere până la pregătirea răspunsului și, la succes, durata returului verificat. La căutarea pornită odată cu seria, timpul până la prima legătură se măsoară de la prima încercare și poate depăși 10 s.

- **Expirată fără legătură** înseamnă că nu s-a putut trimite în 10 s. **Timp expirat** înseamnă că după trimitere a lipsit confirmarea validă la termen. **Legătură întreruptă** semnalează pierderea conexiunii după trimitere. Aceeași încercare poate figura atât la expirări, cât și la întreruperi. O expirare lasă deschisă posibilitatea ca alerta să fi ajuns.
- **Oprită** rămâne vizibilă cu durata observată. Procentul exclude opririle și include expirările. p50 și p95 folosesc doar primirile confirmate. **0 citiri** înseamnă că nu s-a înregistrat o valoare RSSI validă în acea încercare.
- **Parțială** apare când lipsesc probe din seria aleasă sau când ultima a fost oprită, inclusiv în proba 5 din 5. **Început șters** indică un început lipsă la marginea istoricului. Dacă au rămas probele 3–5, numerotarea începe la 3, iar cifrele folosesc numai cele trei rânduri păstrate.

## Cum îndrept o distanță greșită?

După oprirea măsurării, deschide seria după număr și apasă **Corectează distanțele**. Scrie în metri, de la 0,1 până la 999,9, cu virgulă sau punct și cel mult o zecimală. La două sau trei relee poți scrie și **0** pentru prima Sunmi, la pornire sau la corecție. Alege **Necunoscută** sau golește câmpul pentru fiecare distanță pe care nu o cunoști. Cu un singur releu există un singur câmp.

**Salvează distanțele** aplică alegerea tuturor încercărilor păstrate din acea serie. Totalurile se recalculează. Sub **Corectată** găsești **Etichetă inițială**, chiar și după mai multe modificări. Pentru a reveni, deschide din nou formularul și apasă **Restabilește eticheta inițială**. Dacă scrierea eșuează, vezi un avertisment și istoricul rămâne neschimbat.

Corecția privește doar istoricul. Butonul de repetare și formularul de pornire folosesc valorile declarate la măsurare. Verifică-le înaintea seriei următoare, inclusiv după redeschidere. **Anulează** sau pornirea unei noi serii abandonează modificările nesalvate.

## Contractul istoricului local

În `localStorage`, `voost.range.1` rămâne o listă cronologică de cel mult 500 de încercări. Fiecare încercare încheiată se salvează separat. Lista vizibilă a seriilor anterioare se actualizează la oprire. **Resetare** păstrează istoricul. Când confirmi **Șterge istoricul**, se elimină inclusiv corecțiile. Numerotarea reîncepe de la 1.

- `size` este lungimea aleasă, 5 sau 10. `attempt` este poziția în serie. De fiecare dată când `attempt` revine la 1, începe o serie nouă. Continuarea cere rânduri consecutive, poziții succesive, aceeași configurație și nicio oprire între ele. Delimitarea precedă gruparea pe distanțe.
- Rândurile vechi fără delimitare apar doar sub **Probe vechi** în totaluri, fără serie atribuită sau posibilitate de corecție. Fără `relays` se păstrează convenția de un releu. Vechiul `m` rămâne distanța până la ultima Sunmi. Pentru un lanț, prima distanță lipsă rămâne necunoscută.
- Un rând nevalid se omite cu avertisment. O continuare izolată în interiorul istoricului apare în totaluri ca **Fragment fără număr**, fără corecție. Marcajul `fragment` pe primul rând al fragmentului împiedică reunirea după resalvare. Un istoric complet ilizibil rămâne intact.
- Numerele se calculează în ordinea locală, indiferent de distanță. Când o serie numerotată dispare complet la limita de 500, contorul opțional `earlier` de pe primul rând rămas păstrează numerele celorlalte serii. Nu se estimează câte serii au dispărut înainte de introducerea contorului. Nicio încercare eliminată nu se mai afișează sau corectează.
- `relays`, `firstM`, `m` și `table` păstrează declarația inițială. Perechea opțională `correction` conține doar `firstM` și `m`, fiecare număr sau `null`. La un releu cele două valori coincid. O corecție cu ambele valori necunoscute rămâne distinctă de **Pe masă**. Se păstrează doar ultima corecție și declarația inițială.
- `result`, `ms`, `sentMs`, `replyMs`, `lost`, frecvențele `rssi` și, când se aplică, `cold` și `foundMs` rămân intacte la corecție. Istoricul nu include coduri, pachete, identificatori de dispozitiv sau alertă, date personale, coordonate ori timp calendaristic.

## Verificare locală și surse

Din rădăcina proiectului se pot rula probele de mai jos.

```sh
node --test tests/ui/range*.test.mjs tests/ui/simulator.test.mjs tests/ui/orbit.test.mjs tests/mesh.test.cjs
```

Pe versiunea `ba487c01220d320c94d61cc39a866f6aff4b1c61` au trecut 40 de teste pe 12 decembrie 2026. Cele [cinci probe noi](../tests/ui/range-series.test.mjs) verifică în Chrome separarea seriilor 5/5 și 3/5 la aceleași distanțe, reîncărcarea, istoricul mixt, limita de 500, corecția unei serii trunchiate, revenirea la eticheta inițială, refuzul salvării și oprirea în ultima probă. La 320 și 390 px am verificat afișarea în română. Testele caută depășiri de lățime, text sub 14 px și controale vizibile sub 44 × 44 px în istoric.

În [simulator](../tests/ui/simulator.test.mjs), după reconectare, doar A a văzut preluarea când operatorul a preluat A. B a rămas la primire. În [proba inversă](../tests/ui/range.test.mjs), doar B a văzut preluarea și A a rămas la primire, inclusiv după reîncărcare. Dispeceratul a păstrat două cazuri, unul preluat.

Pagina, Web Crypto și stocarea locală au rulat în Chrome. Telefoanele, puntea nativă, livrarea BLE, întreruperile, RSSI și timpul probelor de distanță au fost simulate. Nu am verificat aplicația instalată pe Motorola, tabletele Sunmi sau persistența după repornirea aparatului. Rezultatele fictive nu măsoară raza radio, traseul fizic sau acoperirea în sală.

OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect istoricul individual, corecțiile, stilurile, datele fictive, probele noi și ghidul pe baza cerințelor lui Radu. Sursele locale sunt [modulul de măsurare](../web/range.js), [stilurile](../web/range.css), [aplicația](../web/app.js), [terminalele Mesh](../web/mesh.js) și [controlul Chrome](../tests/ui/chrome.mjs) din versiunea de bază `ab95351b68f96a2714ec42cfbccccd20ce819697`. Am folosit Node.js 26.14.0 (MIT și licențele componentelor incluse) și Google Chrome 158.0.8127.107 (licența Google Chrome), instalate local, fără redistribuire. Nu am adăugat biblioteci sau date externe.
