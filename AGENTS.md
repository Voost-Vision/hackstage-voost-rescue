# Voost Rescue Mesh · un singur responsabil

Citește [scenariul și responsabilul proiectului](README.md), [glosarul](GLOSSARY.md), [deciziile de produs](docs/adr/) și [promptul](docs/PROMPT.md).

## Cine decide

Un singur om răspunde de proiect, de la experiența participantului până la demonstrație. El alege prioritățile, împarte sarcinile agenților, decide ce intră în produs și validează rezultatul. Poate conduce mai multe proiecte. Pentru o decizie din acest proiect este suficient acordul responsabilului.

Înainte să începi, verifică numele din README și instrucțiunile primite. Când echipa confirmă atribuirea sau o schimbare, actualizează acel singur loc. Agenții colegului lucrează aici numai la cererea responsabilului, pe o sarcină delimitată.

## Configurație obligatorie pentru toți subagenții

Fiecare subagent folosit pentru Voost Rescue Mesh, indiferent de rol sau de cine îl pornește, trebuie să ruleze pe **Astra 6.3** (`gpt-6.3-astra`), cu **Extra High** (`reasoningEffort=xhigh`) sau **High** (`reasoningEffort=high`) și **Fast** activ (`serviceTier=priority`). Regula se aplică și subagenților porniți de alți subagenți, fără excepții.

Verifică toate cele trei setări înainte de lansare. Dacă nu le poți confirma sau aplica, nu porni subagentul și anunță responsabilul. Nu accepta înlocuirea automată a modelului, a nivelului de raționament sau a modului Fast.

## Cum lucrează agenții

- Verifică ultima versiune de pe `main`, ramurile active și lucrările în curs. Dacă mai mulți agenți lucrează simultan, fiecare are o sarcină distinctă, o ramură proprie și o copie de lucru separată.
- Un singur agent modifică un fișier la un moment dat. În caz de suprapunere, responsabilul repartizează zona respectivă. Continuă între timp cu restul sarcinii. Nu rescrie munca altui agent.
- Înainte de integrare, verifică schimbările recente și repetă proba de mai jos. Specifică ce a fost verificat și ce a rămas simulat.

**Probă pentru întregul produs.** Operatorul preia doar una dintre două alerte. Verificați pe ambele telefoane cine primește confirmarea.

## Reguli obligatorii pentru implementare și istoricul Git

- Analiza tehnică a altui proiect rămâne într-o sesiune separată, doar în citire. Agentul care a văzut soluția poate răspunde responsabilului, dar nu implementează produsul. Aceeași limită se aplică unei sesiuni care a primit explicații despre acea soluție.
- Deschide fiecare sarcină de implementare într-o sesiune nouă, limitată la acest repo. Responsabilul transmite doar cerințele și criteriile observabile. De exemplu, „după reconectare, operatorul vede un singur caz” este o cerință. Agentul de implementare alege independent arhitectura și modul de realizare.
- Scrie de la zero aici, în timpul concursului, tot codul echipei. Creează aici și testele, datele de probă și materialele proiectului. Nu transfera fișiere, fragmente, pseudocod, prompturi, setări sau rezultate din alte proiecte. Nu traduce o implementare în alt limbaj.
- Sunt permise documentația publică și componentele publice ale terților cu licență compatibilă. Consemnează sursa, versiunea și licența. Dacă originea unei contribuții e neclară, separ-o de produs și anunță responsabilul. Continuă numai cu partea independentă.
- Verifică fișierele și sursele înainte de fiecare commit. Păstrează toate commit-urile, autorii și datele reale. Fă fiecare corecție printr-un commit nou. Nu rescrie istoricul, nu combina commit-uri existente și nu forța actualizarea ramurilor.
- Ghidul pentru utilizatori descrie folosirea produsului, demonstrația și limitele verificate. Procedurile interne rămân aici. În README declară exact sursele, bibliotecile, componentele, datele și contribuțiile AI. Orice afirmație despre originea codului sau rezultatele probelor trebuie să poată fi verificată.
- Dezvoltă pe probe proprii. Evaluatorul păstrează separat cazurile de control, datele de referință și rezultatele. El măsoară o versiune fixă și comunică observațiile. Nu ajusta produsul pe răspunsurile de control.

[Regulamentul HACKSTAGE](https://hackstage.ai/rules), art. 2.2 și 5.2–5.5. Intervalul publicat pentru construcție începe pe 12 decembrie 2026 la 10:00 și se încheie pe 13 decembrie 2026 la 10:00, ora Bucureștiului. Urmează eventualele modificări oficiale comunicate echipei.

## Ce intră într-un ADR

Înregistrăm alegerile de produs care schimbă ce poate face, vedea sau înțelege un om și pe care ar fi costisitor să le inversăm. Scrie pentru un participant care a cerut ajutor. Păstrează în ADR doar experiența omului, motivul alegerii și consecința ei.

**Exemplu de întrebare deschisă.** Ce îi spunem participantului când nu mai putem afla dacă mesajul a ajuns?

Discută alegerea cu responsabilul proiectului. Înregistrează decizia când acesta o confirmă. Păstrează propunerile deschise distincte de deciziile luate.

- Creează în `docs/adr/` un fișier `NNNN-titlu-scurt.md`. Alege următorul număr liber și verifică din nou înainte de integrare.
- Folosește o întrebare a utilizatorului ca titlu. În una până la trei propoziții, explică situația, alegerea și motivul. Adaugă un exemplu concret dacă lămurește limita. [Exemplu din proiect](docs/adr/0001-primire-si-preluare.md).
- Când se schimbă o alegere, scrie o decizie nouă și leagă cele două documente. Marchează în cea veche care o înlocuiește. Actualizează vocabularul și scenariul afectat.
