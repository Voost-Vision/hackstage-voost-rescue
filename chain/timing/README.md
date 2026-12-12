# Cât a durat fiecare etapă pe tabletă?

Din rădăcina proiectului, cu Python 3.9 sau mai nou, rulează exemplul de un minut cu cele două [exporturi fictive](examples/).

```sh
python3 -B chain/timing/timing.py --simulare chain/timing/examples/*.jsonl
python3 -B chain/timing/timing.py --simulare chain/timing/examples/t3.jsonl
```

1. În primul rezumat, T3 este releul automat și T1 este capătul BLE. Vezi două cadre distincte pe ambele etichete. Pentru unul coincid scrierea pe T3 și intrarea pe T1. Pentru celălalt coincid notificarea de retur pe T1 și răspunsul pe T3.
2. Pe T3, prima ofertă a ajuns la `write` după 10 ms. Repetarea a întâlnit `queue_full`. Intervalul RSSI este −73…−61 dBm. Deconectarea și pauza de intrare au rămas fără revenire observată până la oprire.
3. Pe T1, de la introducerea în coadă până la `notify` au trecut 8 ms spre dispecerat și 4 ms la retur. Niciuna dintre durate nu măsoară așteptarea participantului.
4. A doua comandă citește doar T3. Lipsesc jurnalul capătului și cele două coroborări. Aceleași evenimente locale rămân măsurabile.

## Alege o singură rundă

Furnizează 1–3 exporturi proprii [TraceLog v1](../src/TraceLog.java) din același exercițiu cu date fictive, câte unul pentru fiecare tabletă. Folosește etichete distincte. Instrumentul citește fișierele locale, scrie doar în terminal și nu păstrează o stare între comenzi. Nu se conectează la aparate sau servicii. Păstrează jurnalele brute local.

```sh
python3 -B chain/timing/timing.py t1.jsonl t2.jsonl t3.jsonl
python3 -B chain/timing/timing.py --sessions last,2-3,1 t1.jsonl t2.jsonl t3.jsonl
```

Implicit se ia **ultima sesiune din fiecare fișier**, în ordinea primei apariții. Verifică numărul de sesiuni omise. În exemplul al doilea, T2 a fost repornită în timpul rundei. Alegem ultima sesiune din primul fișier, sesiunile 2 și 3 din al doilea și prima din al treilea. Poți folosi `all` pentru un export limitat deja la rundă. Opțiunea `--simulare` marchează datele fictive generate ca în exemplul de mai sus.

**Limita selecției** este sesiunea serviciului. Nu există un identificator comun al rundei. Dacă mai multe probe au fost făcute fără repornire, folosește exporturi delimitate înainte de analiză. O rundă nouă începe cu alte fișiere sau altă selecție. Ceasul de calendar `wall` nu intervine în selecție, ordonare ori calcule.

Se acceptă ordinea fixă (`hop`, `loop`, `usb`, `ip`) și modul automat (`auto_hop`, `auto_loop`, `auto_ble`, `auto_usb`, `auto_ip`). Pe fiecare tabletă configurația selectată trebuie să rămână aceeași. Rutarea, lungimea configurată și unicul capăt trebuie să fie compatibile. Poți analiza o rundă incompletă, inclusiv fără jurnalul capătului. În modul automat, 3 este limita de tablete, iar etichetele nu indică poziția. În modul fix, apar explicit pozițiile lipsă.

## Cum citești rezultatul

Primele rânduri arată câte cadre distincte au fost observate la `receive` sau `reply` pe una, două ori trei etichete. Fiecare pereche **referință completă de 16 cifre hexazecimale și slot** contează o dată pe etichetă. Repetările aceluiași cadru nu adaugă tablete. Referința este un prefix SHA-256 și poate avea coliziuni. Nici reutilizarea aceluiași cadru în probe separate nu se poate distinge sigur.

Pentru coroborare între tablete se cere și același port logic. Se compară un `write` legat de oferta sa cu un `receive`, respectiv un `notify` legat de un `return` cu un `out/reply`. În modul fix se verifică pozițiile consecutive. În modul automat se compară etichetele posibile, inclusiv cele care pot avea un intermediar între ele. O potrivire arată existența observațiilor, fără să stabilească vecinătatea, ordinea în timp, o singură încercare sau traversarea întregului lanț. O asociere lipsă poate reflecta și un export incomplet.

| Segment | Ce măsoară în jurnalul local |
| --- | --- |
| `receive → send` | Intervalul până la oferta spre vecin sau stația IP, ori până la coada dispeceratului BLE. |
| `send → write`, `receive → write` | Timpul până la finalul scrierii BLE, de la ofertă sau de la intrare. Include așteptarea și transferul. |
| `send → notify` | Pe `auto_ble`, coada spre dispecerat pe portul 2 până la notificarea locală. |
| `reply → return` | De la răspuns până la coada de retur. Pe `auto_ble`, răspunsul vine prin `in/reply` pe portul 2. |
| `return → notify`, `reply → notify` | Finalul local al notificării de retur, măsurat din două puncte diferite. |
| `receive → notify` | De la intrare până la notificarea spre dispeceratul BLE sau notificarea ecoului local. |
| `write → reply`, `receive → return` | Numai pentru același cadru întors pe portul opus. Un ecou local `loop` sau `auto_loop` poate trece direct de la intrare la retur. |
| `start → stop` | Durata observată într-o sesiune cu ambele marcaje și fără întreruperi de secvență sau de timp monoton. |

Pentru fiecare segment se dau numărul de perechi măsurabile, mediana, percentila 95 (valoarea de rang ⌈0,95 × n⌉ în ordine crescătoare) și maximul în ms. Rezumatul comun grupează observațiile locale cu aceeași denumire. Verifică rolul și tabelul fiecărei tablete înainte de a compara etapele. Duratele se pot suprapune. Nu le însuma.

- Se ordonează după `seq` și se scad doar valori `t` din aceeași sesiune. Un gol, o regresie a lui `t`, o deconectare, o eliberare de ramură ori un anunț de rută întrerup asocierea cadrelor. Începuturile suprapuse indistincte rămân ambigue până la întrerupere. Pentru `write` și `notify`, un `ms` disponibil trebuie să coincidă cu diferența de timp. Când e −1 sunt necesare ambele observații locale neambigue.
- `queue_full` indică o coadă plină. `no_peer_or_full` poate indica și lipsa destinatarului. Nu se cunoaște lungimea cozii sau timpul exclusiv petrecut în ea. O ofertă fără scriere, un retur fără notificare, un final fără început și o durată discordantă sunt lipsuri de dovezi. Contoarele se pot suprapune cu erorile și abandonurile.
- Așteptarea ieșirii începe la prima deconectare sau stare `retry` pe `out` și se încheie la `ready`. La intrare se măsoară `pending` până la `listen` sau `ready`. Pentru dispecerat se măsoară `desk_wait` până la `desk_ready`, inclusiv la pornire. Pauzele fără final observat se numără separat. Lipsa unui `stop` poate însemna o sesiune activă sau o captură incompletă.
- RSSI arată minimul, maximul și numărul de probe valide ale releului spre vecin, între −127 și −1 dBm. Vecinul se poate schimba. Nici RSSI, nici anunțurile `depth_2` și `depth_3` nu certifică distanța sau ruta unui cadru.

**Ce rămâne necunoscut** este dacă dispeceratul a acceptat alerta, dacă operatorul a preluat-o și dacă telefonul a autentificat sau afișat răspunsul. Cererea și răspunsul criptat sunt cadre distincte. Nu se leagă prin apropierea în timp sau prin slot. Coada și `notify` sunt observații ale tabletei.

## Validare și confidențialitate

Se verifică întregul export cu [validatorul comun](../collect/trace_v1.py). Sunt necesare cele 16 câmpuri v1, un obiect UTF-8 pe linie și LF final. Se aplică limitele colectorului (64 KiB pe linie, două generații de câte 4 MiB plus marja unei linii fiecare). Copiile identice ale aceleiași secvențe se numără o dată. Datele contradictorii, fișierele goale sau trunchiate și formatul invalid opresc analiza. O tăiere după o linie completă poate rămâne nedetectată.

Ieșirea conține etichete numerice de exercițiu, moduri validate și agregate. Chiar și la eroare, instrumentul omite căile, sesiunile, referințele, porturile individuale, sloturile, orele brute și textul primit. Codul 0 indică un rezumat generat, inclusiv cu dovezi lipsă. Codul 1 indică o problemă de citire, selecție sau compatibilitate. Codul 2 indică o eroare de sintaxă a comenzii.

## Proba comună A/B și verificare

```sh
python3 -B -m unittest discover -s chain/timing -v
node --test tests/mesh.test.cjs
```

În [testul cu trei etichete](test_timing.py), cele două telefoane simulate primesc primirea. În pauză, operatorul preia doar A. Până la revenire ambele păstrează primirea. După reconectare, A vede preluarea și B păstrează primirea. Se repetă cu B ales. Testul furnizează separat conținutul fictiv al răspunsurilor și livrarea la telefoane. Rezumatul verifică observațiile pe tablete fără să dezvăluie alegerea operatorului.

A doua comandă rulează separat [probele terminalelor proiectului](../../tests/mesh.test.cjs), inclusiv preluarea doar pentru A și respingerea pe B a confirmării pentru A. Aceste probe folosesc [Mesh.Phone și Mesh.Desk](../../web/mesh.js) în memorie. Pentru o demonstrație fizică ar trebui verificate ambele ecrane după reconectare și exact două cazuri la dispecerat, unul preluat. Aici nu s-au folosit aparate, radio, rețea ori evaluatorul.

## Surse, licențe și contribuții AI

Cerințele provin de la responsabilul proiectului. Sursele interne la baza lucrării sunt versiunea `23e9910` din acest repo, [TraceLog](../src/TraceLog.java), [ChainService](../src/ChainService.java), [codul BLE și porturile](../../android/src/), [ghidul Lanț](../README.md) și [decizia despre primire și preluare](../../docs/adr/0001-primire-si-preluare.md). Păstrează instrumentul în proiect. El importă validatorul de colectare, care încarcă [diagnostic.py](../report/diagnostic.py) și [report.py](../report/report.py). Nu generează HTML.

OpenAI Codex (GPT-6.3 Astra) a scris aici instrumentul, testele proprii, cele două exemple JSONL și ghidul. Datele sunt inventate pentru exercițiu. Nicio captură reală, bibliotecă terță sau componentă externă redistribuită. Verificarea a folosit CPython 3.12.3 și biblioteca standard (PSF License Version 2), cu sintaxa verificată și pentru Python 3.9. Proba separată a terminalelor a folosit Node.js 26.14.0 (MIT pentru nucleu și licențele componentelor incluse). Node.js nu este necesar pentru rezumat sau suita Python.
