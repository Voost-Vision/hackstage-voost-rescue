# Jurnal SOS pe telefonul participantului

În exercițiu, deschide **Jurnal SOS** sub ecranul participantului. Prima fișă este cea mai recentă. Fiecare trimitere nouă are număr local, data, ora și răspunsurile observate pe telefon. Duratele pornesc de la prima trimitere și includ pauzele. Pentru o alertă activă, „La consultare” indică durata la deschiderea sau actualizarea panoului.

- **La trimiterea inițială** arată dacă SOS-ul a plecat cu locație. Când punctul lipsește, vezi motivul cunoscut atunci. **Partajare oprită** poate apărea și dacă aplicația a ieșit din prim-plan. Poate expira fie poziția, fie acordul de partajare. Dacă telefonul nu poate preciza cauza, apare **motiv necunoscut**.
- **Poziție după SOS · pregătită pe telefon** indică ora la care telefonul a obținut punctul ulterior. Dacă ai ales **SOS cu locație**, alerta a plecat fără punct și ai păstrat aplicația în prim-plan, telefonul poate pregăti un singur punct în primele 30 de secunde. Între timp te-ai fi putut deplasa. Rezultatul inițial rămâne vizibil în aceeași fișă.
- **Poziție după SOS · fără confirmare de la dispecerat** înseamnă că telefonul încă nu știe dacă punctul pregătit a ajuns. Poți vedea acest mesaj chiar dacă operatorul a preluat deja cazul. **Poziție după SOS · confirmată de dispecerat** arată ora la care răspunsul pentru punct a ajuns pe telefon, inclusiv după oprire sau după cele 30 de secunde.
- **Primire confirmată** înseamnă că telefonul a primit vestea că alerta a ajuns la dispecerat. **Preluare confirmată** înseamnă că telefonul a primit vestea că un operator și-a asumat cazul. Sosirea ajutorului rămâne neconfirmată.
- **Fără confirmare** arată ce știa telefonul la momentul indicat. Cazul poate exista deja la stație. O confirmare târzie apare sub oprire, cu ora la care a ajuns pe telefon.
- **Înapoi la SOS** pune în pauză căutarea activă a preluării. Dacă deschizi alerta anterioară și apeși **Reia aceeași alertă**, vei vedea reluarea în aceeași fișă. O alertă nouă deschide altă fișă. Repetările automate ale pachetului nu adaugă probe.

De exemplu, SOS-ul pleacă fără poziție. La +2 s vezi preluarea, la +3,5 s telefonul pregătește punctul și abia la +43 s primește confirmarea lui. În jurnal rămân cele trei momente distincte, pe un singur caz.

Pentru o demonstrație scurtă, trimite o alertă, așteaptă primirea și revino la SOS. Deschide alerta anterioară, reia încercarea și lasă operatorul să preia cazul. După confirmare începe o altă probă, oprește-o înainte de răspuns și deschide jurnalul. Verifică separat cele două fișe. Resetarea confirmată pe telefon șterge jurnalul împreună cu configurația participantului.

## Integrare în gazdă

[Aplicația](../../web/app.js) afișează [jurnalul](../../web/trial-log.js) numai în rolul de participant. La pornire sincronizează alerta curentă sau `session.previousReceipt`. La salvare verifică sesiunea, salvează SOS-ul și abia apoi anunță jurnalul. Dacă salvarea SOS eșuează, nu apare o probă nouă. Dacă jurnalul eșuează, telefonul poate transmite în continuare.

Pentru o alertă geografică (`place === null`), prezența punctului în starea telefonului sau marcajul `hadFix` după reîncărcare stabilește rezultatul `included`. În lipsa punctului, numai primul `"send"` consultă `globalThis.SosFix?.lastOutcome?.()`, după ce telefonul a stabilit rezultatul inițial. Jurnalul acceptă ca motive doar `off`, `cancelled`, `preparing`, `denied`, `expired`, `unavailable` și `invalid`. Un diagnostic absent, nevalid, în contradicție cu lipsa punctului sau care aruncă o eroare dă `unknown`. Jurnalul nu pornește și nu așteaptă o căutare a poziției.

Câmpul opțional `fixOutcome` păstrează rezultatul inițial la reluări și confirmări. Fișele vechi fără câmp și probele cu reper fictiv rămân lizibile. Dacă se pierde sesiunea sau dacă o fișă veche primește prima dovadă a unui punct ulterior, jurnalul folosește `unknown` pentru motivul lipsă. Nu îl preia de la o altă alertă.

La sincronizare, o alertă geografică fără poziție inițială poate adăuga perechea `lateGeoReady` și `lateGeoConfirmed`. Prima oră este în intervalul de la trimitere inclusiv până la +30 s exclusiv. A doua rămâne `null` până la confirmarea distinctă a punctului. Ea poate coincide cu preluarea, dar trebuie să fie cel puțin egală cu ora pregătirii și cu ora confirmării primirii SOS-ului. Jurnalul păstrează primele ore valide chiar dacă un răspuns se repetă. O reîncărcare poate recupera aceste ore din starea salvată de gazdă. Nu repornește căutarea.

- Trimite `"send"` o singură dată la prima salvare, chiar dacă două probe au aceeași oră. `"sync"` este implicit. Sincronizează ultima probă după ora inițială. La revenirea la SOS, starea din `session.previousReceipt` are `until: null`. Trecerea de la încercarea activă la această stare marchează pauza. Redeschiderea aceleiași stări păstrează ora pauzei.
- În `meshLink`, după filtrele gazdei, pentru participantul activ folosește `globalThis.TrialLog?.observe(phones[orbitSlot]?.state, "down")` când legătura Bluetooth existentă se pierde și `"up"` când revine. Prima conectare și notificările identice nu adaugă evenimente. Aceste apeluri sunt opționale. O întrerupere Bluetooth nu indică starea unei rute IP.
- La resetarea confirmată, după ștergerea sesiunii gazdei, apelează `globalThis.TrialLog?.reset()`. Nu apela la schimbarea probei.

## Limite

- Din [Mesh.Phone](../../web/mesh.js) jurnalul citește timpii `sent`, `received`, `taken`, `until`, opririle `stops[].at` și `stops[].received`, tipul alertei și prezența punctului (`place`, `geo`, `hadFix`), plus cele două ore ale poziției ulterioare. Nu citește coordonatele sau amprenta `lateGeoId`. Jurnalul rămâne pe telefon. Mesh trimite separat punctul ulterior către dispecerat. Telefonul autentifică răspunsul. Un răspuns poate confirma simultan primirea și preluarea. Jurnalul nu verifică pachete, nu urmărește stația și nu deduce confirmări din conectare sau semnal. Stocarea locală nu este o dovadă independentă a autenticității.
- Orele folosesc ceasul local. Oprirea folosește momentul raportat de telefon. Pauza, reluarea și schimbările legăturii folosesc momentul observării. Pentru o probă urmărită de la început, primirea și preluarea sunt marcate târziu dacă se confirmă după oprire, inclusiv în aceeași salvare cu expirarea. O reluare începe o fereastră activă nouă. Schimbarea ceasului poate altera duratele. Jurnalul nu corelează ceasurile dispozitivelor.
- În `sessionStorage`, cheia `voost.trial-log.1` păstrează cel mult 20 de probe și ultimele 16 schimbări de legătură, opriri, pauze sau reluări pe probă. Limita de 16 schimbări nu afectează orele trimiterii, primirii, preluării sau punctului ulterior. Se salvează numai timpi, stări și numere locale. Fișele nu conțin identificatori de caz, coduri, amprente, adrese, coordonate sau conținutul mesajelor. Modulul nu accesează rețeaua, puntea nativă ori `localStorage` al SOS.
- Reîncărcarea în aceeași sesiune păstrează jurnalul. Închiderea sesiunii WebView îl poate pierde. La pornire se poate reconstitui din starea oferită de gazdă doar alerta disponibilă, cu timpii cunoscuți și opririle ei. Dacă jurnalul salvat este deteriorat, modulul îl ignoră. La eșecul scrierii, fișele curente rămân în memorie. Dacă platforma refuză ștergerea, modulul golește memoria și afișează un avertisment despre copia salvată.

## Verificare offline

Din rădăcina proiectului, cu Node.js și Google Chrome instalate local, rulează

```sh
node --test --test-concurrency=2 tests/trial-log/*.test.mjs
```

Pentru verificarea fără Chrome rulează doar `node --test tests/trial-log/trial-log.test.mjs`. Variabila `CHROME` poate indica executabilul local.

Pe 13 decembrie 2026 au trecut toate cele 22 de teste ale jurnalului la commitul `6d121b0`.

- [16 teste în Node.js](trial-log.test.mjs) verifică inclusiv fișele vechi, diagnosticul lipsă sau contradictoriu, limitele, datele deteriorate și stocarea indisponibilă. În fiecare variantă A/B cu [Mesh.Phone și Mesh.Desk](../../web/mesh.js), cele două SOS-uri au plecat fără punct. Numai telefonul ales a primit preluarea. Acesta a pregătit punctul după preluare, celălalt înainte de confirmarea primirii. După oprirea celui de-al doilea și reîncărcarea ambelor, fiecare a respins răspunsul celuilalt și a confirmat propriul punct la +35 s. Stația a păstrat două cazuri. Într-o probă separată, același răspuns a confirmat punctul și preluarea la +120,001 s.
- [6 teste în Chrome](panel.test.mjs) folosesc [driverul local](../ui/chrome.mjs) la 320 × 640 px CSS. Trei deschid [panoul izolat](panel.html) și verifică ordinea, lizibilitatea, reîncărcarea și stocarea plină. Celelalte trei încarcă aplicația din fișiere locale. În ambele alegeri A/B, A a inclus un punct inițial, B a avut permisiunea refuzată și numai cel ales a înregistrat preluarea după reluare. Am verificat și eșecul salvării SOS, o eroare a jurnalului și resetarea.

Am simulat transportul, puntea Android, diagnosticul `lastOutcome()`, ceasurile probelor temporizate și pozițiile. În Chrome, proba punctului ulterior furnizează panoului stări simulate. Schimbul de mesaje pentru acest punct este verificat în Node.js. Aceste probe nu verifică gestul automat de localizare, Android WebView sau radioul fizic.

## Surse și contribuții

OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect modulul, protecția salvării SOS în caz de eroare a jurnalului, testele, datele fictive și ghidul pe baza cerinței lui Radu, a [scenariului](../../docs/PROMPT.md), a [deciziei pentru SOS cu locație](../../docs/adr/0004-sos-cu-locatie.md), a contractului `lastOutcome()` din [SosFix](../../web/sos-fix.js) și a [contractului Mesh pentru punctul ulterior](../late-fix/README.md). Modulul folosește JavaScript, DOM și Web Storage ale gazdei, fără biblioteci sau seturi de date externe. Probele folosesc componentele acestui proiect și stilurile locale [generale](../../web/style.css) și [Orbită](../../web/orbit.css). Instrumente locale folosite fără redistribuire — Node.js 26.14.0 cu biblioteca standard (MIT și licențele componentelor incluse) și Google Chrome 158.0.8127.107 (licența Google Chrome).
