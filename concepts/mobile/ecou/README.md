# Ecou · Voost Rescue Mesh

Deschide [index.html](index.html) direct din dosar, inclusiv prin `file://`. Păstrează fișierele alăturate. Pagina funcționează local, fără server, instalare sau conexiune la internet. [Captura inițială](../previews/ecou.png) arată ecranul de 390 × 844.

**EXERCIȚIU · SIMULARE** rămân vizibile și când derulezi conversația. Ecou este un asistent automat cu replici fixe. Nicio comandă nu contactează un om sau un serviciu de urgență.

## Demonstrație de un minut

1. Alege **Am nevoie de ajutor** sau **Ajut pe altcineva**. O singură atingere începe încercarea. Ecou arată că primirea rămâne neconfirmată.
2. În bara **SIMULARE**, apasă **Confirmă primirea**. Mesajul vine de la dispecerat. Participantul încă nu știe dacă un operator a preluat cazul.
3. Apasă **Confirmă preluarea**. Abia acum apare mesajul operatorului, sub cel al dispeceratului. Nu există o confirmare a sosirii unei echipe.
4. Apasă **Resetează**, alege din nou un răspuns și apasă **Expiră încercarea**. Rămâne necunoscut dacă alerta a ajuns. **Încearcă din nou** păstrează în istoric încercarea expirată și deschide o nouă așteptare pentru aceeași cerere.

Poți reseta din orice stare. Reîncărcarea paginii șterge și ea istoricul. Trecerea timpului nu declanșează confirmări sau expirări.

## Cum funcționează

Tabelul din [ecou.js](ecou.js) permite doar comenzile valabile în starea curentă. Astfel operatorul poate confirma preluarea doar după primire. Fiecare pagină își păstrează conversația în memorie, separat de celelalte pagini.

| `body[data-state]` | `data-action` disponibil pe lângă `reset` | Următoarea stare |
| --- | --- | --- |
| `ready` | `send` sau `other` | `waiting` |
| `waiting` | `receive` sau `expire` | `received` sau `unconfirmed`, respectiv |
| `received` | `take` | `taken` |
| `unconfirmed` | `retry` | `waiting` |
| `taken` | — | Doar resetarea revine la `ready` |

## Probe și limite

Din acest dosar, rulează `node test.mjs` cu Google Chrome local. Poți indica executabilul în variabila `CHROME`. Testul folosește conducte locale, scrie capturile în `build/` și verifică dimensiunile și limita de 350 KB pentru `build/ecou.png`.

La 12 decembrie 2026, în Chrome headless 158.0.8127.107 pe Linux, cu Node.js 26.14.0, au trecut probele la 320 × 568, 360 × 640, 375 × 667, 390 × 844, 414 × 736, 430 × 932, 1280 × 900 și 1366 × 768. Au fost verificate ambele alegeri, comenzile vizibile, marcajele permanente, blocarea unei preluări premature, expirarea, reîncercarea, ordinea mesajelor, resetarea și absența cererilor de rețea ale paginii.

În două pagini independente am simulat primirea pentru ambele alerte și preluarea doar pentru prima. A doua a rămas la primire, inclusiv după resetarea primei. Proba verifică izolarea interfețelor. Nu folosește telefoane fizice, Bluetooth, un releu sau un dispecerat real. Nu măsoară livrarea, deduplicarea ori durata transmiterii.

## Origine, date și licențe

- Scenariul și criteriile provin din sarcina atribuită de Radu, [scenariul proiectului](../../../README.md), [glosar](../../../GLOSSARY.md), [prompt](../../../docs/PROMPT.md) și deciziile despre [primire și preluare](../../../docs/adr/0001-primire-si-preluare.md) și [lipsa semnalului](../../../docs/adr/0002-alerta-fara-semnal.md).
- Reperul „Scena Lunei”, precizia ±18 m, vechimea de 12 s și lipsa semnalului sunt date fictive fixe din cerință. Toate mesajele sunt de probă. Pagina nu citește poziția, semnalul sau datele participantului.
- OpenAI Codex a creat aici, în timpul concursului, interfața, textele, [ilustrația SVG](festival.svg), simbolurile, codul, testul și acest ghid. PNG-ul provine din redarea paginii în Chrome.
- Nu sunt incluse biblioteci, fonturi, imagini sau seturi de date externe. Se folosesc fonturile sistemului. Nu se redistribuie componente terțe cu licențe separate. Pentru probe s-au folosit biblioteca standard Node.js (MIT, cu notificările distribuției) și executabilul local Google Chrome (licența Google Chrome).
