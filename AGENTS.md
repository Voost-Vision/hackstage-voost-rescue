# Voost Rescue · lucru în paralel

Începe cu [scenariul](README.md), [termenii produsului](GLOSSARY.md) și [deciziile din proiect](docs/adr/). [Promptul](docs/PROMPT.md) descrie demonstrația completă. Lucrează doar la partea preluată de tine.

## Două componente

- **Participant și releu**. Trimiterea alertei, ajutorul oferit de un telefon din apropiere și ce află participantul pe parcurs.
- **Dispecerat**. Alertele văzute de operator, alegerea cazului și momentul în care îl preia.

**Proba comună.** Operatorul preia doar una dintre două alerte. Verificați pe ambele telefoane cine primește confirmarea.

## Înainte de lucru

1. Confirmă pentru cine lucrezi și ce componentă ai primit. Verifică ultima versiune de pe `main`, ramurile active și cererile de integrare deschise. Ține cont de împărțirea convenită de Radu și Alex. O schiță de roluri rămâne propunere până la acordul lor.
2. Lucrează pe o ramură proprie, într-o copie separată de cea a altui agent activ. Folosește numele `radu/<componentă>/<scop>` sau `alex/<componentă>/<scop>` pentru ramură. Înainte de editare, anunță în spațiul comun autorizat ce preiei, ce fișiere atingi și ce probă vei face. Fiecare zonă are un singur autor activ. Dacă se suprapun două sarcini, continuă pe partea independentă și clarifică cine modifică zona comună.
3. Fiecare echipă decide detaliile interne. Schimbările interfețelor comune cer acordul ambelor părți înainte de implementare. Detaliile tehnice rămân în discuția lucrării. Păstrați ce folosește deja cealaltă componentă până când ambele părți sunt pregătite. Nu rescrie istoricul altui agent.
4. Înainte de integrare, verifică ce s-a schimbat pe `main`, recitește deciziile și repetă proba comună. Precizează ce ai verificat și ce a rămas simulat. Nu declara acordul în numele celuilalt.

## Ce intră într-un ADR

Înregistrăm alegerile de produs care schimbă ce poate face, vedea sau înțelege un om și pe care ar fi costisitor să le inversăm. Scrie pentru un participant care a cerut ajutor. Păstrează în ADR doar experiența omului, motivul alegerii și consecința ei.

**Exemplu de întrebare deschisă.** Ce îi spunem participantului când nu mai putem afla dacă mesajul a ajuns?

Propune răspunsul în ramura ta. Pentru o schimbare comună, obține acordul explicit al lui Radu și al lui Alex înainte de a o trata drept decisă. Poți continua între timp lucrul independent.

- Creează în `docs/adr/` un fișier `NNNN-titlu-scurt.md`. Alege următorul număr liber și verifică din nou înainte de integrare.
- Folosește o întrebare a utilizatorului ca titlu. În una până la trei propoziții, explică situația, alegerea și motivul. Adaugă un exemplu concret dacă lămurește limita. [Exemplu din proiect](docs/adr/0001-primire-si-preluare.md).
- Când se schimbă o alegere, scrie o decizie nouă și leagă cele două documente. Marchează în cea veche care o înlocuiește. Actualizează vocabularul și scenariul afectat.
