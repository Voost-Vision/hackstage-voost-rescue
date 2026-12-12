# Voost Rescue Mesh · Traseul unui cadru

Deschide [index.html](index.html) direct din dosar în Chrome. Păstrează alături [stage.css](stage.css), [scene.js](scene.js), [trace.js](trace.js) și [player.js](player.js). Proiecția funcționează prin `file:`, fără instalare, server, internet sau Bluetooth. Nu trimite alerte.

## Un minut pe scenă

1. **0–20 s** · Apasă **F** pentru ecran complet. Sub **SIMULARE EXERCIȚIU**, urmărește mesajul verde de la Motorola prin T3, T2 și T1 până la MacBook. Albastrul arată un alt cadru care circulă înapoi. Scenariul fictiv se repetă. Dacă ai activat reducerea mișcării, pornește-l cu **Spațiu**.
2. **20–35 s** · Pune pauză cu **Spațiu**. Apasă **←**, **→** sau un segment din bara de redare. Butonul **1×** schimbă ritmul ilustrației. Niciun pas al animației nu măsoară latența.
3. **35–50 s** · Alege **Importă jurnale** și selectează simultan 1–3 exporturi JSONL TraceLog v1 de pe Sunmi, din aceeași probă de exercițiu. În **RELUARE EXERCIȚIU**, alege un cadru și apasă redare. Proiecția se oprește la ultimul pas al acelui cadru. Alege separat un cadru de retur. Marcajul de reluare înseamnă că ai deschis fișiere, inclusiv când folosești exemple fictive.
4. **50–60 s** · Deschide **Vezi probele**. Compară fiecare pas cu liniile din exporturi. Închide cu **Esc**. Apasă **Simulare** pentru a elimina selecția și a reporni scenariul. Reîncărcarea paginii resetează și viteza.

## Ce arată o reluare

- **Verde** arată sosirea locală a unui mesaj complet, **albastru** sosirea unui cadru în sensul răspunsului. Sensul folosește portul și partea legăturii, inclusiv în proba cu ecou. Un ecou poate purta mesajul inițial înapoi. Un pas corespunde unei observații `receive` sau `reply`. O ofertă, o coadă sau un eveniment de stare nu aprinde dispozitivul.
- **Linia aprinsă** cere aceeași referință de cadru, același slot, aceeași familie de mod și aceeași dimensiune. Spre capăt căutăm `out/send` urmat de `out/write` la sursă și `in/receive` la vecin. În celălalt sens cerem `in/return` urmat de `in/notify` la sursă și `out/reply` la vecin. Porturile trebuie să corespundă. Corelarea depinde de folosirea exporturilor dintr-un singur exercițiu izolat. Jurnalul nu autentifică identitatea vecinului.
- În **Ordine fixă**, T1 este prima poziție. În **Automat**, T1–T3 sunt etichete. Folosim capătul și evenimentele `route` cu `depth_2` sau `depth_3` pentru niveluri consecutive. O scurtătură poate schimba ordinea în desen. Fără rută clară, la încercări repetate, sesiuni suprapuse pentru același cadru pe aceeași tabletă sau indicii contradictorii, păstrăm numai observațiile separate. Liniile punctate sunt nedovedite. Nu indică o pierdere sigură.
- **Fără jurnal** indică un dispozitiv absent din import. **Fără cadru** indică un jurnal în care nu apare cadrul selectat. **În jurnal** poate însemna și o încercare eșuată. Motorola și MacBook sunt reperele scenariului. Jurnalele Sunmi nu dovedesc livrarea la aceste dispozitive.
- Numerotăm cadrele distincte la întâlnirea în import. Nu legăm cererea și răspunsul după slot sau timp. Repetările aceleiași referințe pot aparține mai multor încercări. Din numărul cadrelor nu se poate afla numărul cazurilor, primirea la dispecerat, preluarea de către operator sau ce a văzut participantul.
- În **Vezi probele**, F indică fișierul, L linia și S sesiunea locală. `t` arată milisecunde de la pornirea acelei sesiuni. Durata redă `ms` din jurnal, inclusiv **lipsă** pentru −1. La o legătură iluminată, scrierea sau notificarea are durata locală a sursei. Nu însumăm duratele, nu scădem ceasurile și nu folosim `wall` pentru cronologie. Discontinuitățile includ salturi de secvență și regresii ale lui `t`. Durata integrală rămâne necunoscută.

Folosește numai exporturi proprii fără date personale. Pagina citește fișierele în memorie, fără stocare persistentă. Nu afișează nume de fișiere, identificatori de sesiune sau referințe brute. Acceptă câmpurile tehnice ale [exportului v1](../../chain/src/TraceLog.java) cu ultima linie încheiată prin LF și cel mult 8 MiB + 128 KiB per fișier. Ignoră rândurile goale și copiile identice. La format invalid, câmpuri suplimentare, secvențe contradictorii sau export incomplet, refuză selecția și păstrează redarea anterioară.

## Repetiție cu fișiere fictive

Din rădăcina proiectului, opțional, rulează `node presentation/replay/fixtures.cjs`. Scrie în acest dosar trei fișiere `fictiv-t1.jsonl`, `fictiv-t2.jsonl` și `fictiv-t3.jsonl`, fără suprascriere. Importă-le împreună. Primul cadru arată T3 → T2 → T1, al doilea T1 → T2 → T3. Elimină T2 la o nouă selecție. Celelalte două stații luminează independent, fără linie între ele. Nu folosi aceste fișiere drept dovadă fizică.

## Probe și limite

```sh
node --test presentation/replay/trace.test.cjs presentation/replay/browser.test.mjs
node --test tests/mesh.test.cjs chain/tests/protocol/chain.test.cjs
node --test tests/ui/simulator.test.mjs tests/ui/range.test.mjs
```

[Probele de import](trace.test.cjs) folosesc [date inventate](fixtures.cjs) cu ceasuri diferite, scurtătură, jurnal absent, legătură întreruptă, retransmisii, ecou și erori de format. [Probele în Chrome](browser.test.mjs) verifică pagina locală, ecranul complet, selecția, iluminarea, lipsurile, resetarea și dimensiunile 1280 × 720, 1024 × 768 și 390 × 844. Pe ecrane înguste dispozitivele se așază vertical, cu derulare.

Pe 12 decembrie 2026 au trecut toate cele 54 de teste de mai sus, dintre care 11 pentru proiecție. Cititorul TraceLog din proiect a acceptat cele trei jurnale fictive.

**Proba comună A/B** se face separat în [simulatorul produsului](../../tests/OFFLINE.md). Pe ambele telefoane simulate apare „Primire confirmată”. În pauza releului, operatorul alege doar A. La reconectare, numai A primește confirmarea preluării. B rămâne la primire. La alegerea lui B, rolurile se inversează. În ambele situații rămân două cazuri și o singură preluare. Probele nu acoperă aparate reale, radio, luminozitatea proiectorului sau traseul fizic până la MacBook.

## Surse, licențe și contribuții AI

OpenAI Codex (GPT-6.3 Astra) a creat aici, la cererea lui Radu, pagina, desenul SVG procedural, animația, importul, testele, datele fictive și ghidul. Sursele interne sunt [decizia despre confirmări](../../docs/adr/0001-primire-si-preluare.md), [ghidul Lanț](../../chain/README.md), [serviciul](../../chain/src/ChainService.java), [TraceLog v1](../../chain/src/TraceLog.java), [contractul colectorului](../../chain/collect/trace_v1.py) și [semnalul pe Sunmi](../../chain/tests/signal/README.md) din baza `23e9910`, inclusiv codul de eroare `response_lost` din `c6e9516`. Testele folosesc [utilitarul Chrome al proiectului](../../tests/ui/chrome.mjs).

Pagina folosește API-urile native HTML, CSS, SVG și JavaScript și fonturi de sistem. Fără biblioteci, imagini, fonturi sau date externe distribuite. Instrumentele locale de verificare sunt Node.js 26.14.0 (MIT și licențele componentelor incluse), Google Chrome 158.0.8127.107 (licența Google Chrome), CPython 3.12.3 (PSF License Version 2) și Eclipse Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception), conform [inventarului probelor](../../tests/OFFLINE.md).
