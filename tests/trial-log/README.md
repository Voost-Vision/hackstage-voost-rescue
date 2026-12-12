# Jurnal SOS pe telefonul participantului

În exercițiu, deschide **Jurnal SOS** sub ecranul participantului. Prima fișă este cea mai recentă. Fiecare trimitere nouă are număr local, data, ora și răspunsurile observate pe telefon. Duratele pornesc de la prima trimitere și includ pauzele. Pentru o alertă activă, „La consultare” indică durata la deschiderea sau actualizarea panoului.

- **Primire confirmată** înseamnă că telefonul a primit vestea că alerta a ajuns la dispecerat. **Preluare confirmată** înseamnă că telefonul a primit vestea că un operator și-a asumat cazul. Sosirea ajutorului rămâne neconfirmată.
- **Fără confirmare** arată ce știa telefonul la momentul indicat. Cazul poate exista deja la stație. O confirmare târzie apare sub oprire, cu ora la care a ajuns pe telefon.
- **Înapoi la SOS** pune în pauză căutarea activă a preluării. Dacă deschizi alerta anterioară și apeși **Reia aceeași alertă**, vei vedea reluarea în aceeași fișă. O alertă nouă deschide altă fișă. Repetările automate ale pachetului nu adaugă probe.

Pentru o demonstrație scurtă, trimite o alertă, așteaptă primirea și revino la SOS. Deschide alerta anterioară, reia încercarea și lasă operatorul să preia cazul. După confirmare începe o altă probă, oprește-o înainte de răspuns și deschide jurnalul. Verifică separat cele două fișe. Resetarea confirmată pe telefon șterge jurnalul împreună cu configurația participantului.

## Integrare în gazdă

[Modulul](../../web/trial-log.js) este independent. Acest commit lasă modificarea gazdelor în sarcina integratorului. Încarcă scriptul local cu `defer` înainte de `app.js`. Pune un `<div id="trialLog" hidden></div>` stabil după `#trialOptions`, în afara `#app`. Folosește o singură instanță pentru un singur participant. La fiecare pornire, după construirea telefoanelor, aplică vizibilitatea și sincronizează starea.

```js
const root = document.getElementById("trialLog");
root.hidden = session.role !== "phone";
if (!root.hidden) {
  globalThis.TrialLog?.mount(root);
  globalThis.TrialLog?.observe(phones[orbitSlot].state ?? session.previousReceipt);
}
```

În funcția de salvare a telefonului, după verificarea generației, reține dacă începe o alertă nouă. Observă starea numai după ce salvarea gazdei a reușit.

```js
const participant = session.role === "phone" && key === "phone" + orbitSlot;
const isNew = !session[key];
persist({ ...session, [key]: value });
if (participant) globalThis.TrialLog?.observe(value, isNew ? "send" : "sync");
```

- Trimite `"send"` o singură dată la prima salvare, chiar dacă două probe au aceeași oră. `"sync"` este implicit. Sincronizează ultima probă după ora inițială. La revenirea la SOS, starea din `session.previousReceipt` are `until: null`. Trecerea de la încercarea activă la această stare marchează pauza. Redeschiderea aceleiași stări păstrează ora pauzei.
- În `meshLink`, după filtrele gazdei, pentru participantul activ folosește `globalThis.TrialLog?.observe(phones[orbitSlot]?.state, "down")` când legătura Bluetooth existentă se pierde și `"up"` când revine. Prima conectare și notificările identice nu adaugă evenimente. Aceste apeluri sunt opționale. O întrerupere Bluetooth nu indică starea unei rute IP.
- La resetarea confirmată, după ștergerea sesiunii gazdei, apelează `globalThis.TrialLog?.reset()`. Nu apela la schimbarea probei.

## Limite

- Jurnalul acceptă numai starea participantului din [Mesh.Phone](../../web/mesh.js) și citește exclusiv `sent`, `received`, `taken`, `until`, `stops[].at` și `stops[].received`. Telefonul autentifică răspunsul. Un răspuns poate confirma simultan primirea și preluarea. Jurnalul nu verifică pachete, nu urmărește stația și nu deduce confirmări din conectare sau semnal. Stocarea locală nu este o dovadă independentă a autenticității.
- Orele folosesc ceasul local. Oprirea folosește momentul raportat de telefon. Pauza, reluarea și schimbările legăturii folosesc momentul observării. Un răspuns este marcat târziu dacă sosește după oprire, inclusiv în aceeași salvare cu expirarea. O reluare începe o fereastră activă nouă. Schimbarea ceasului poate altera duratele. Jurnalul nu corelează ceasurile dispozitivelor.
- În `sessionStorage`, cheia `voost.trial-log.1` păstrează cel mult 20 de probe și ultimele 16 schimbări de legătură, opriri, pauze sau reluări pe probă. Prima trimitere și cele două confirmări se păstrează separat. Se salvează numai timpi, stări și numere locale. Niciun identificator de caz, cod, adresă, poziție sau conținut al mesajului. Modulul nu accesează rețeaua, puntea nativă ori `localStorage` al SOS.
- Reîncărcarea în aceeași sesiune păstrează jurnalul. Închiderea sesiunii WebView îl poate pierde. La pornire se poate reconstitui din starea oferită de gazdă doar alerta disponibilă, cu timpii cunoscuți și opririle ei. Dacă jurnalul salvat este deteriorat, modulul îl ignoră. La eșecul scrierii, fișele curente rămân în memorie. Dacă platforma refuză ștergerea, modulul golește memoria și afișează un avertisment despre copia salvată.

## Verificare offline

Din rădăcina proiectului, cu Node.js și Google Chrome instalate local, rulează

```sh
node --test tests/trial-log/*.test.mjs
```

Pentru verificarea fără Chrome rulează doar `node --test tests/trial-log/trial-log.test.mjs`. Variabila `CHROME` poate indica executabilul local.

Cele zece probe au trecut pe 12 decembrie 2026.

- [Opt teste](trial-log.test.mjs) folosesc contexte JavaScript separate. În cele două variante A/B, terminalele Mesh trimit alerte de la același reper. Stația preia una singură în timpul întreruperii simulate. Ambele telefoane rămân la primire până la livrarea răspunsului autentic. Numai cel ales înregistrează preluarea. O copie destinată altei persoane sau primei alerte lasă proba nouă neschimbată. Celelalte teste acoperă pauza, reluarea, oprirea, expirarea la 120 s, confirmarea târzie, limitele, reîncărcarea, resetarea și erorile de stocare.
- [Două teste de panou](panel.test.mjs) deschid [pagina de simulare](panel.html) prin `file://` la 320 × 640 px CSS. Verifică atingerea, ordinea, orele, duratele, lipsa depășirii orizontale, reîncărcarea, resetarea și stocarea plină simulată. Folosesc [driverul local](../ui/chrome.mjs) prin fluxurile procesului, cu o copie temporară și profiluri noi sub `build/`. Probele nu pornesc un server.
- Acestea sunt probe ale modulului cu date fictive. Integrarea în aplicație, Motorola, Android WebView, legătura Bluetooth și stația fizică rămân de verificat.

## Surse și contribuții

OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect modulul, testele, datele fictive și ghidul pe baza cerinței lui Radu, a [scenariului](../../docs/PROMPT.md), a [deciziilor de produs](../../docs/adr/) și a interfeței locale a participantului. Modulul folosește JavaScript, DOM și Web Storage ale gazdei, fără biblioteci sau seturi de date externe. Probele folosesc componentele acestui proiect și stilurile locale [generale](../../web/style.css) și [Orbită](../../web/orbit.css). Instrumente locale folosite fără redistribuire — Node.js 26.14.0 cu biblioteca standard (MIT și licențele componentelor incluse) și Google Chrome 158.0.8127.107 (licența Google Chrome).
