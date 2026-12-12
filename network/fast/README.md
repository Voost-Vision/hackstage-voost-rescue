# Preluare prin BLE · stație de exercițiu

[FastBLE](fast.js) pregătește o trimitere suplimentară la apăsarea butonului **Preiau**. Telefonul continuă să repete cererea până când verifică preluarea cu `Mesh.Phone.confirm`, expiră încercarea sau participantul o oprește. O scriere acceptată de releu nu dovedește că telefonul a primit vestea.

## Contract pentru integrare

Modulul este separat de consola livrată la `23e9910`. Pentru integrare, servește scriptul pe portul local al operatorului prin [lista de fișiere](../server.py) și încarcă-l înainte de `console.js` în [pagină](../index.html).

În [consolă](../console.js), păstrează o instanță pe rundă. Folosește aceste apeluri în locurile indicate, păstrând verificările de resetare, tratarea erorilor, redesenarea și sincronizarea IP.

```js
// Declară fast lângă station și relay. Inițializează-l după crearea stației în run.
fast = new FastBLE(station.desk, (slot, packet) => relay.send(slot, packet));

// În receiveRadio, în locul apelului direct la station.desk.receive
const reply = await fast.receive(slot, packet);

// În handlerul butonului, imediat după salvare
if (resetRequested || !station.take(c)) return;
void fast.afterTake(c);

// În radioStatus, la ieșirea din conexiunea curentă
if (state !== "connected") fast.clear();
```

- `receive` întoarce răspunsul obișnuit pentru adaptor sau `null`. O eroare de salvare ajunge la consolă. IP continuă să folosească direct același [Desk](../../web/mesh.js), fără să creeze o rută BLE.
- `afterTake` citește cazul după **slot și identificator** din starea publicată de `Desk`. [Station.take](../desk.js) salvează sincron înainte de a întoarce `true`. Fișa din eveniment poate avea încă `taken: null`. Promisiunea întoarce `true` numai dacă adaptorul acceptă trimiterea, iar `false` lasă telefonul să reîncerce.
- `clear()` invalidează rutele și operațiile în curs. Apelează-l și la oprire sau resetare dacă adaptorul nu raportează schimbarea de stare. La reconectare, o nouă cerere BLE poate primi direct preluarea deja salvată.

**Punct de integrare rămas la transport.** [DesktopBLE.Relay](../../desktop/transport.js) din versiunea de bază răspunde doar unei cereri. Adaptorul trebuie să ofere `send(slot, packet)` sau o funcție echivalentă. Aceasta întoarce `true` la acceptare sau `false` la deconectare ori coadă plină, direct sau printr-o promisiune. Folosește aceeași coadă serială a conexiunii pentru rol, răspunsurile obișnuite și cele suplimentare. Trimite cele patru fragmente consecutive și verifică sesiunea înaintea fiecărei scrieri. La deconectare abandonează elementele vechi, inclusiv cele deja acceptate.

## Cum se identifică alerta

`Mesh.Desk` rămâne singurul producător de răspunsuri. Modulul folosește interfața actuală `receive(slot, packet)`, `state` și `keys[slot]`. Verifică prin Web Crypto răspunsul AES-GCM al stației conform [formatului v1](../../docs/TRANSPORT.md), pentru a afla identificatorul fără a ghici după ordinea cazurilor. La preluare trimite din nou cererea memorată la același `Desk`, local. Înainte de a apela adaptorul verifică sensul, slotul, identificatorul și ambii indicatori ai răspunsului nou. Dacă prima primire era încă în pregătire la click, răspunsul obișnuit poate include deja preluarea.

În memoria modulului rămân cel mult **32 de perechi identificator–cerere criptată pe slot**, în ordinea ultimei primiri. O repetare actualizează poziția cazului. Preluarea consumă ruta o singură dată. Eliminarea unei rute lasă cazul în stație. Limita privește doar aceste perechi, separat de istoricul stației și coada adaptorului. Modulul nu persistă pachete și nu adaugă un temporizator.

## Probă locală cu ceas simulat

Din rădăcina proiectului, cu Node.js și Web Crypto, rulează

```sh
node --test network/fast/fast.test.cjs
```

[Testele](fast.test.cjs) creează o rundă nouă la fiecare scenariu. A trimite la 0 ms, B la 100 ms, de la același reper fictiv. Un fragment durează convențional 10 ms, un pachet 40 ms. Stația primește la 40 și 140 ms. Operatorul preia doar A la 500 ms sau doar B la 600 ms. Reacția este de 460 ms în ambele variante. Repetarea este programată la 1 500 ms de la fiecare trimitere. Observația se încheie la 3 000 ms de la pornire.

| Scenariu simulat pentru fiecare alegere | Trimitere → primire confirmată | Click → preluare confirmată | Trimitere → preluare confirmată |
| --- | ---: | ---: | ---: |
| Numai repetare | 80 ms | 1 080 ms | 1 580 ms |
| Trimitere imediată | 80 ms | 40 ms | 540 ms |
| Răspunsul imediat se pierde | 80 ms | 1 080 ms | 1 580 ms |
| Deconectare la click, ambele repetări pierdute | 80 ms | fără confirmare | fără confirmare |

În cele opt scenarii rămân câte două cazuri, cu o singură preluare la stație și zero preluări pe telefonul neales. În cele două pauze, telefonul ales așteaptă încă la finalul observației. Testele mai verifică două cazuri pe același slot, același identificator pe sloturi diferite, copii, un caz doar IP, răspunsuri greșite sau întârziate, eșecul salvării, click înaintea întoarcerii primei confirmări, reconectarea, refuzul trimiterii și depășirea capacității.

**Limite.** Ceasul avansează doar la evenimentele programate și la trecerea fragmentelor prin memorie. Criptarea rulează efectiv, dar durata procesării, coada GATT și întârzierile sistemului nu intră în ceasul simulat. Diferența depinde de momentul clickului față de repetare. Proba nu folosește consola din browser, radio, rețea sau telefoane fizice. După integrare rămâne de repetat proba cu A și B pe dispozitive, inclusiv cu releul întrerupt.

## Surse, licențe și contribuții AI

- Cerințele provin de la Radu și din [decizia despre primire și preluare](../../docs/adr/0001-primire-si-preluare.md). Versiunea locală de referință este `23e99104e383b96db5666b802c1c4e02e837464f`. Proba folosește direct `Mesh.Phone`, `Mesh.Desk`, `Station`, `DesktopBLE.fragments` și `DesktopBLE.Assembler` din acest proiect. Toate alertele și codurile de exercițiu sunt generate local.
- OpenAI Codex (GPT-6.3 Astra) a scris aici modulul, testele, simularea și documentația. Nu s-au importat biblioteci, fragmente sau date externe.
- JavaScript și Web Crypto sunt oferite de mediul de execuție. Proba a folosit Node.js 26.14.0 (MIT pentru proiectul Node.js), cu modulele integrate `node:test` și `node:assert/strict`. Nu se redistribuie instrumentele de test.
