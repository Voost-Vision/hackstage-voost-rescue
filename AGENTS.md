# Voost Rescue Mesh · un singur responsabil

Citește [scenariul și responsabilul proiectului](README.md), [glosarul](GLOSSARY.md), [deciziile de produs](docs/adr/) și [promptul](docs/PROMPT.md).

## Cine decide

Un singur om răspunde de proiect, de la experiența participantului până la demonstrație. El alege prioritățile, împarte sarcinile agenților, decide ce intră în produs și validează rezultatul. Poate conduce mai multe proiecte. Pentru o decizie din acest proiect este suficient acordul responsabilului.

Înainte să începi, verifică numele din README și instrucțiunile primite. Când echipa confirmă atribuirea sau o schimbare, actualizează acel singur loc. Agenții colegului lucrează aici numai la cererea responsabilului, pe o sarcină delimitată.

## Cum lucrează agenții

- Verifică ultima versiune de pe `main`, ramurile active și lucrările în curs. Dacă mai mulți agenți lucrează simultan, fiecare are o sarcină distinctă, o ramură proprie și o copie de lucru separată.
- Un singur agent modifică un fișier la un moment dat. În caz de suprapunere, responsabilul repartizează zona respectivă. Continuă între timp cu restul sarcinii. Nu rescrie munca altui agent.
- Înainte de integrare, verifică schimbările recente și repetă proba de mai jos. Specifică ce a fost verificat și ce a rămas simulat.

**Probă pentru întregul produs.** Operatorul preia doar una dintre două alerte. Verificați pe ambele telefoane cine primește confirmarea.

## Limitele sarcinii

- Lucrează într-o sesiune nouă, deschisă numai în acest repo. Primești de la responsabil cerința de produs și criteriile observabile. Dacă ai deja în context soluția unei alte implementări, lasă implementarea unei sesiuni independente.
- Creează aici, în timpul concursului, codul, testele, datele de probă și materialele echipei. Nu transfera fișiere, fragmente, pseudocod, prompturi, setări sau rezultate din alte proiecte. Nu traduce o implementare în alt limbaj. Alege soluția independent.
- Sunt permise documentația publică și componentele publice ale terților cu licență compatibilă. Consemnează sursa, versiunea și licența. Dacă originea unei contribuții e neclară, separ-o de produs și anunță responsabilul. Continuă numai cu partea independentă.
- Verifică schimbările și sursele înainte de fiecare commit. Păstrează autorii, datele și istoricul reale. Actualizează în README contribuțiile AI, bibliotecile, componentele și datele folosite. Nu declara rezultate pe care nu le-ai măsurat.
- Dezvoltă pe probe proprii. Evaluatorul păstrează separat cazurile de control, datele de referință și rezultatele. El măsoară o versiune fixă și comunică observațiile. Nu ajusta produsul pe răspunsurile de control.

[Regulamentul HACKSTAGE](https://hackstage.ai/rules), art. 2.2 și 5.2–5.5. Intervalul publicat pentru construcție începe pe 12 decembrie 2026 la 10:00 și se încheie pe 13 decembrie 2026 la 10:00, ora Bucureștiului. Urmează eventualele modificări oficiale comunicate echipei.

## Ce intră într-un ADR

Înregistrăm alegerile de produs care schimbă ce poate face, vedea sau înțelege un om și pe care ar fi costisitor să le inversăm. Scrie pentru un participant care a cerut ajutor. Păstrează în ADR doar experiența omului, motivul alegerii și consecința ei.

**Exemplu de întrebare deschisă.** Ce îi spunem participantului când nu mai putem afla dacă mesajul a ajuns?

Discută alegerea cu responsabilul proiectului. Înregistrează decizia când acesta o confirmă. Păstrează propunerile deschise distincte de deciziile luate.

- Creează în `docs/adr/` un fișier `NNNN-titlu-scurt.md`. Alege următorul număr liber și verifică din nou înainte de integrare.
- Folosește o întrebare a utilizatorului ca titlu. În una până la trei propoziții, explică situația, alegerea și motivul. Adaugă un exemplu concret dacă lămurește limita. [Exemplu din proiect](docs/adr/0001-primire-si-preluare.md).
- Când se schimbă o alegere, scrie o decizie nouă și leagă cele două documente. Marchează în cea veche care o înlocuiește. Actualizează vocabularul și scenariul afectat.
