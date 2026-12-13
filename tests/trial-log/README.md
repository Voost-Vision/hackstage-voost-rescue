# Jurnal SOS pe telefonul participantului

În exercițiu, deschide **Jurnal SOS** sub ecranul participantului. Prima fișă este cea mai recentă. Fiecare trimitere nouă are număr local, data, ora și răspunsurile observate pe telefon. Duratele pornesc de la prima trimitere și includ pauzele. Pentru o alertă activă, „La consultare” indică durata la deschiderea sau actualizarea panoului.

- **Pe telefon** arată dacă ai inclus locația la prima trimitere. Dacă punctul lipsește, vezi motivul cunoscut atunci, de exemplu **permisiune refuzată** sau **poziția expirase**. Când telefonul nu poate preciza cauza, apare **motiv necunoscut**. Poți vedea **Locație inclusă în SOS** și **Fără confirmare** în aceeași fișă.
- **Primire confirmată** înseamnă că telefonul a primit vestea că alerta a ajuns la dispecerat. **Preluare confirmată** înseamnă că telefonul a primit vestea că un operator și-a asumat cazul. Sosirea ajutorului rămâne neconfirmată.
- **Fără confirmare** arată ce știa telefonul la momentul indicat. Cazul poate exista deja la stație. O confirmare târzie apare sub oprire, cu ora la care a ajuns pe telefon.
- **Înapoi la SOS** pune în pauză căutarea activă a preluării. Dacă deschizi alerta anterioară și apeși **Reia aceeași alertă**, vei vedea reluarea în aceeași fișă. O alertă nouă deschide altă fișă. Repetările automate ale pachetului nu adaugă probe.

Pentru o demonstrație scurtă, trimite o alertă, așteaptă primirea și revino la SOS. Deschide alerta anterioară, reia încercarea și lasă operatorul să preia cazul. După confirmare începe o altă probă, oprește-o înainte de răspuns și deschide jurnalul. Verifică separat cele două fișe. Resetarea confirmată pe telefon șterge jurnalul împreună cu configurația participantului.

## Integrare în gazdă

[Aplicația](../../web/app.js) afișează [jurnalul](../../web/trial-log.js) numai în rolul de participant. La pornire sincronizează alerta curentă sau `session.previousReceipt`. La salvare verifică sesiunea, salvează SOS-ul și abia apoi anunță jurnalul. Dacă salvarea SOS eșuează, nu apare o probă nouă. Dacă jurnalul eșuează, telefonul poate transmite în continuare.

Pentru o alertă geografică (`place === null`), prezența punctului în starea telefonului sau marcajul `hadFix` după reîncărcare stabilește rezultatul `included`. În lipsa punctului, numai primul `"send"` consultă `globalThis.SosFix?.lastOutcome?.()`, după `SosFix.take(slot)`. Jurnalul acceptă ca motive doar `off`, `cancelled`, `preparing`, `denied`, `expired`, `unavailable` și `invalid`. Un diagnostic absent, nevalid, în contradicție cu lipsa punctului sau care aruncă o eroare dă `unknown`. Jurnalul nu pornește și nu așteaptă o căutare a poziției.

Câmpul opțional `fixOutcome` rămâne în fișa inițială la reluări și confirmări. Fișele vechi și probele cu reper fictiv rămân fără acest câmp. Dacă sesiunea s-a pierdut, la refacerea fișei din alerta geografică salvată se poate stabili doar dacă punctul a fost inclus. Motivul lipsei lui nu se recuperează din altă probă.

- Trimite `"send"` o singură dată la prima salvare, chiar dacă două probe au aceeași oră. `"sync"` este implicit. Sincronizează ultima probă după ora inițială. La revenirea la SOS, starea din `session.previousReceipt` are `until: null`. Trecerea de la încercarea activă la această stare marchează pauza. Redeschiderea aceleiași stări păstrează ora pauzei.
- În `meshLink`, după filtrele gazdei, pentru participantul activ folosește `globalThis.TrialLog?.observe(phones[orbitSlot]?.state, "down")` când legătura Bluetooth existentă se pierde și `"up"` când revine. Prima conectare și notificările identice nu adaugă evenimente. Aceste apeluri sunt opționale. O întrerupere Bluetooth nu indică starea unei rute IP.
- La resetarea confirmată, după ștergerea sesiunii gazdei, apelează `globalThis.TrialLog?.reset()`. Nu apela la schimbarea probei.

## Limite

- Din [Mesh.Phone](../../web/mesh.js) jurnalul citește timpii `sent`, `received`, `taken`, `until`, opririle `stops[].at` și `stops[].received`, tipul alertei și prezența punctului (`place`, `geo`, `hadFix`). Nu citește coordonatele. Rezultatul pregătirii poziției rămâne local, fără modificări ale pachetului sau ale cazului de la dispecerat. Telefonul autentifică răspunsul. Un răspuns poate confirma simultan primirea și preluarea. Jurnalul nu verifică pachete, nu urmărește stația și nu deduce confirmări din conectare sau semnal. Stocarea locală nu este o dovadă independentă a autenticității.
- Orele folosesc ceasul local. Oprirea folosește momentul raportat de telefon. Pauza, reluarea și schimbările legăturii folosesc momentul observării. Un răspuns este marcat târziu dacă sosește după oprire, inclusiv în aceeași salvare cu expirarea. O reluare începe o fereastră activă nouă. Schimbarea ceasului poate altera duratele. Jurnalul nu corelează ceasurile dispozitivelor.
- În `sessionStorage`, cheia `voost.trial-log.1` păstrează cel mult 20 de probe și ultimele 16 schimbări de legătură, opriri, pauze sau reluări pe probă. Prima trimitere și cele două confirmări se păstrează separat. Se salvează numai timpi, stări și numere locale. Niciun identificator de caz, cod, adresă, poziție sau conținut al mesajului. Modulul nu accesează rețeaua, puntea nativă ori `localStorage` al SOS.
- Reîncărcarea în aceeași sesiune păstrează jurnalul. Închiderea sesiunii WebView îl poate pierde. La pornire se poate reconstitui din starea oferită de gazdă doar alerta disponibilă, cu timpii cunoscuți și opririle ei. Dacă jurnalul salvat este deteriorat, modulul îl ignoră. La eșecul scrierii, fișele curente rămân în memorie. Dacă platforma refuză ștergerea, modulul golește memoria și afișează un avertisment despre copia salvată.

## Verificare offline

Din rădăcina proiectului, cu Node.js și Google Chrome instalate local, rulează

```sh
node --test tests/trial-log/*.test.mjs
```

Pentru verificarea fără Chrome rulează doar `node --test tests/trial-log/trial-log.test.mjs`. Variabila `CHROME` poate indica executabilul local.

Pe 13 decembrie 2026 au trecut toate cele 15 teste ale jurnalului din versiunea `3d05fca`.

- [Zece teste în Node.js](trial-log.test.mjs) verifică inclusiv motivele cunoscute, diagnosticul lipsă sau contradictoriu, fișele vechi, trimiterile în aceeași milisecundă, reluarea, expirarea la 120 s și confirmările târzii. În ambele variante A/B cu reper fictiv, numai telefonul ales înregistrează preluarea.
- [Cinci teste în Chrome](panel.test.mjs) folosesc [driverul local](../ui/chrome.mjs) la 320 × 640 px CSS. Două deschid [panoul izolat](panel.html) prin `file://` și verifică inclusiv lizibilitatea, reîncărcarea și stocarea plină. Celelalte trei încarcă aplicația din fișiere locale prin același driver, fără server.
- În aplicație, A a inclus un punct fictiv, iar B a avut permisiunea refuzată. Ambele telefoane au primit confirmarea primirii. După oprire și reîncărcare, operatorul a preluat doar A în prima probă și doar B în a doua. La reluare fiecare a retransmis pachetul inițial. Stația a păstrat două cazuri. Pe fiecare telefon a rămas o singură fișă, cu rezultatul inițial și cu preluarea confirmată exclusiv pe cel ales. A treia probă a verificat eșecul salvării SOS, o eroare a jurnalului, reîncercarea fără punct și ștergerea la resetare.

Am simulat puntea Android, contractul `lastOutcome()`, legătura și stația cu date fictive. Metoda lipsea din [modulul de poziție](../../web/sos-fix.js) al versiunii de bază `2daf457`. Integrarea cu implementarea ei, Android WebView și transportul Bluetooth pe aparate rămân de verificat.

Împreună cu probele pentru [pachetul geografic](../geo-packet/) și [mesagerie](../mesh.test.cjs) au trecut 33 din 33 de teste offline. Comanda folosită a fost

```sh
node --test --test-concurrency=3 tests/trial-log/*.test.mjs tests/geo-packet/*.test.cjs tests/mesh.test.cjs
```

## Surse și contribuții

OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect modulul, protecția salvării SOS în caz de eroare a jurnalului, testele, datele fictive și ghidul pe baza cerinței lui Radu, a [scenariului](../../docs/PROMPT.md), a [deciziilor de produs](../../docs/adr/) și a contractului `lastOutcome()` comunicat de echipa participantului. Modulul folosește JavaScript, DOM și Web Storage ale gazdei, fără biblioteci sau seturi de date externe. Probele folosesc componentele acestui proiect și stilurile locale [generale](../../web/style.css) și [Orbită](../../web/orbit.css). Instrumente locale folosite fără redistribuire — Node.js 26.14.0 cu biblioteca standard (MIT și licențele componentelor incluse) și Google Chrome 158.0.8127.107 (licența Google Chrome).
