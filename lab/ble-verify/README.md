# Pe unde au trecut cele două SOS-uri de exercițiu?

Verifică local **o singură rundă** cu unul, două sau trei relee. A, B și dispeceratul din [ble-hop](../ble-hop/README.md) sunt trei roluri pe același aparat. [Releele](../ble-route/README.md) duc fiecare cadru până la capăt și îl întorc spre acel aparat. Verificatorul citește fișiere. Nu pornește Bluetooth, ADB sau conexiuni de rețea.

## Încearcă fără aparate

Din rădăcina proiectului, cu Python 3 și biblioteca standard, rulează

```sh
python3 -B lab/ble-verify/test_verify.py --demo
python3 -B lab/ble-verify/test_verify.py
```

Prima comandă arată trei **simulări**. A doua rulează testele. Datele fictive se șterg la încheiere.

1. Pe traseul fix R1 → R2 → R3, R2 înregistrează scrierea după punerea răspunsului în coada de retur. A vede **Alertă preluată**, iar B vede **Alertă primită**.
2. Pe scurtătura automată R3 → R2, R1 a anunțat o cale, dar nu apar cadre pe el. Numai B vede preluarea.
3. Pe scurtătura automată R1 → R3, R1 înregistrează scrierea târziu. R2 consemnează separat cinci răspunsuri abandonate. A vede **Alertă primită**, iar B vede **Alertă preluată**.

## Verifică o probă salvată

1. Pentru fiecare rundă pornește o sesiune nouă pe **fiecare** releu. Păstrează același total și câte un număr distinct. Folosește fie ordine fixă de la R1 până la ultimul număr, fie mod automat cu un singur capăt. Poți schimba aleatoriu ordinea aparatelor între runde. Alegerea automată a căii poate sări peste relee.
2. Rulează o singură dată perechea de SOS-uri la rece. Alege A sau B după ce ambii au primit confirmarea primirii. Salvează în `rezultat.txt` linia brută `RESULT` din VoostHop sau ieșirea unei comenzi individuale [hop.py](../ble-hop/hop.py). Păstrează și expirările. Verificatorul acceptă jurnalul brut al acelei runde, inclusiv `START`, și ignoră rezumatul statistic al scriptului. O serie întreagă e ambiguă.
3. Oprește releele și păstrează câte un [export JSONL](../ble-route/README.md#comenzi-adb-prin-cablu) pentru fiecare, inclusiv cele pe care bănuiești că nu a trecut nimic. Salvează seturile în directoare private separate. Nu adăuga exporturile în Git.
4. Din rădăcina proiectului folosește una dintre comenzile de mai jos, cu propriile căi. Litera reprezintă preluarea așteptată. Ordinea fișierelor JSONL nu contează.

```sh
python3 lab/ble-verify/verify.py A rezultat.txt r1.jsonl
python3 lab/ble-verify/verify.py B rezultat.txt r2.jsonl r1.jsonl
python3 lab/ble-verify/verify.py A rezultat.txt r1.jsonl r2.jsonl r3.jsonl
```

**Mai multe sesiuni în același fișier.** Exportul poate păstra și porniri vechi. Verificatorul refuză implicit un asemenea fișier. Numai dacă ai urmărit proba și știi că ultima pornire de pe fiecare releu îi aparține, folosește

```sh
python3 lab/ble-verify/verify.py --last B rezultat.txt r1.jsonl r2.jsonl r3.jsonl
```

`--last` ia ultimul bloc local din fiecare fișier, în ordinea înregistrării. O sesiune finală trunchiată rămâne incompletă. Verificatorul nu caută o reușită mai veche. Refuză blocurile intercalate, iar pentru sesiunea aleasă cere început, oprire, configurație constantă și secvență continuă de la 1. Timpul local nu poate merge înapoi. Dacă lipsesc ultimele scrieri, repetă exportul. Pentru o probă mai veche folosește exporturile păstrate la încheierea ei. Dacă nu poți delimita proba, repet-o în sesiuni noi.

## Cu Mac la capătul traseului fix

Cu două porturi USB, Sunmi furnizează rezultatul A/B, Motorola jurnalul R1, iar Mac își salvează local jurnalul R2. Pentru trei relee mai ai nevoie de jurnalul unui Android R2, iar Mac devine R3. Folosește câte o rundă izolată pentru fiecare alegere.

```sh
python3 -B lab/ble-verify/test_verify.py --demo-mac
python3 lab/ble-verify/verify.py A sunmi.txt motorola.jsonl mac-r2.jsonl
python3 lab/ble-verify/verify.py B sunmi.txt motorola.jsonl r2.jsonl mac-r3.jsonl
```

Prima comandă simulează ambele alegeri și un retur incomplet. În ultima simulare Mac a acceptat local toate cele cinci cadre, dar pe Motorola lipsește ultimul răspuns. Raportul verifică doar patru cadre, iar pe Sunmi atât A cât și B rămân la **Alertă primită**.

1. **Mac** declară `platform=macos` pe fiecare rând, `mode=fixed`, `node=size` de 2 sau 3 și un singur anunț `path_2` sau `path_3`. Pentru fiecare amprentă cerem în ordine `in/receive via_2` sau `via_3` pe portul sursă, `in/return queued` pe portul destinație și `in/accepted corebluetooth` cu `port=-1`. Ultimul eveniment declară că `updateValue` a acceptat local cele patru fragmente. Jurnalul nu permite numărarea lor independentă. Pe Mac refuzăm `notify_0`. Diagnosticele de congestie fără amprentă și cu `slot=-1` nu adaugă dovezi.
2. **Android** de lângă Mac trebuie să înregistreze `out/reply ok` pentru același cadru, slot și port de retur. Toate releele Android păstrează verificările de mai jos, inclusiv `notify_0`. Lipsa câmpului `platform` indică Android. Schimbarea platformei în aceeași sesiune invalidează exportul.
3. **Sunmi** trebuie să confirme primirea pentru ambele alerte și preluarea doar pentru cea aleasă. Acceptarea locală și chiar returul complet pe relee nu pot înlocui această probă.

## Cum citești raportul

| Observație | Ce poți spune |
| --- | --- |
| Rută completă pe relee | Toate cele cinci cadre au dovezi de dus și retur prin fiecare releu configurat. |
| Scurtătură verificată | Aceleași verificări au trecut pe o cale automată mai scurtă. Raportul arată care relee au participat. |
| Ramură suplimentară | Un releu din afara căii a înregistrat pentru fiecare cadru un răspuns urmat de abandonarea lui. Verificatorul arată separat perechile și numără la dus și retur doar releele de pe calea verificată. |
| Anunț fără trafic | Aplicația a înregistrat o cale disponibilă. Lipsesc cadrele. Nici emisia radio a anunțului nu se poate dovedi doar din această înregistrare. |
| Jurnal incomplet | Un pas lipsește, ordinea e incertă sau exporturile nu descriu același schimb. Traseul indicat la intrare rămâne o indicație până la verificarea tuturor pașilor. |
| Fără confirmare | SOS-ul a fost inițiat. Până la sfârșitul observației terminalul nu a confirmat primirea. La **SOS în așteptare** trimiterea nu a început. Lipsa rezultatului lasă starea necunoscută. |

Codul de ieșire **0** cere simultan o rută completă și confirmarea selectivă așteptată, cu două cazuri și zero cadre respinse. **1** indică o scurtătură, o probă incompletă sau un control negativ. **2** indică argumente, date ori selecții invalide sau ambigue. Cele două părți ale raportului sunt independente. Un retur consemnat pe toate releele se poate termina fără confirmare pe terminal.

## Ce anume corelăm

- **Între relee** urmărim intern aceeași amprentă scurtă a cadrului criptat, slotul A/B, direcția, porturile de retur și porțiunea de traseu rămasă. De exemplu, pentru R3 → R1 → R2 trebuie să existe intrarea efectivă pe R3, trecerea pe R1 spre R2 și sosirea pe R2. Pe intermediari cerem în ordine `receive → send → reply → return → notify`, plus o singură scriere reușită după `send`. La capătul Android cerem primirea, coada și notificarea. Evenimentele unor cadre distincte se pot intercala.
- **Confirmarea locală a scrierii** și răspunsul de la următorul releu vin prin două apeluri separate în aplicația Android. De exemplu, la `receive → send → reply → return → write ok → notify`, raportul indică releul și cadrul cu `write ok după return`. Acceptăm și confirmarea după `reply` sau după `notify` în aceeași sesiune. Decalajul arată ordinea înregistrării locale. Din el nu putem deduce momentul transmisiei radio. O scriere lipsă, eșuată, repetată, anterioară trimiterii sau asociată altui cadru ori slot invalidează dovada.
- **Pe ramura suplimentară** cerem o cale anunțată activă care se unește cu traseul indicat și exact cinci perechi `out reply ok → in drop no_peer_or_full`, în ordinea cadrelor de la intrare. Verificăm aceleași amprente și sloturi, portul de retur pentru fiecare răspuns și portul `-1` la abandon. Orice pereche incompletă, cadru străin sau alt eveniment de cadru împiedică validarea scurtăturii. Un `drop` fără amprentă rămâne necorelabil. Pe R1 → R3, aceste evenimente de pe R2 nu pot completa o dovadă lipsă pe R1 sau R3. Codul `no_peer_or_full` nu distinge lipsa unui destinatar de o coadă plină. Cu toate cele cinci cadre verificate pe R1 și R3, raportul indică **2 din 3 relee**, cu ieșire **1**.
- **Într-o singură sesiune** așteptăm exact cinci cadre distincte în ordinea terminalului grupat. Cele două SOS-uri A și B sunt urmate de răspunsurile pentru A și B, apoi de încă un răspuns pentru cel ales. Releele nu citesc mesajul. Semnificația răspunsurilor vine din rezultatul terminalului. Repetările, cadrele în plus, schimbarea căii sau o întrerupere între cadre împiedică validarea. O sesiune poate cuprinde mai multe runde chiar dacă apare o singură pornire. Verificatorul nu încearcă să extragă din ea un grup convenabil de cinci cadre.
- **Pe terminal** verificăm separat cele două cazuri, primirile, alegerea și preluarea exclusiv pe A sau pe B. Durata până la primire pornește de la trimiterea comună. Reacția începe după ultima primire, iar returul preluării începe la acțiunea operatorului. Durata observației include și stabilirea legăturii. [Definițiile timpilor](../ble-hop/PROBE.md) folosesc ceasul terminalului.

**Limita esențială.** Rezultatul terminalului nu conține amprentele releelor, iar jurnalele releelor nu conțin numărul rundei terminalului. Sesiunile sunt locale. Operatorul asociază fișierele prin izolarea probei. Un rezultat din altă rundă cu aceeași alegere și evenimente compatibile poate fi imposibil de deosebit. Același risc există la fragmente fără delimitare observabilă sau la un releu fără trafic. Nu se aliniază ceasurile aparatelor. Amprentele trunchiate se pot ciocni, iar etichetele R1–R3 nu autentifică aparatele. Raportul nu dovedește ordinea fizică, caracterul aleatoriu, distanța sau acoperirea radio.

## Probe și proveniență

[Testele](test_verify.py) generează local date fictive pentru preluarea A și B, cu unul până la trei relee, în ordine fixă și în toate permutările automate complete. Includ scurtături, sesiuni amestecate sau trunchiate, evenimente lipsă pe fiecare releu, răspuns greșit, lipsa unei confirmări și verificarea că informațiile private nu se afișează. Aceste probe verifică citirea și interpretarea exporturilor simulate. Separat, am folosit verificatorul pe [schimburile fizice cu Sunmi, Motorola și Mac](../../docs/PROBA-RELEE-BLE.md#ce-am-măsurat-pe-masă) și pe [traseele din emulator](../../docs/PROBA-RELEE-BLE.md#ce-a-verificat-emulatorul).

La cererea lui Radu, OpenAI Codex (GPT-6.3 Astra) a scris în acest repo [verificatorul](verify.py), testele, datele sintetice și ghidul. Contractele citite la versiunea `a58f171` provin din [jurnal](../../chain/src/TraceLog.java), [releu](../ble-route/src/Relay.java), [roluri](../ble-route/src/Plan.java), [client](../ble-hop/src/Main.java), [runda A/B](../ble-hop/src/Trial.java), [controlul terminalului](../ble-hop/hop.py) și [transportul Android](../../android/src/). Instrumentul folosește exclusiv biblioteca standard Python, verificată local cu CPython 3.12.3 (PSF License Version 2). Nu se redistribuie alte componente.

Pornind de la `01406f0`, Codex (GPT-6.3 Astra) a separat verificarea scrierii locale de ordinea returului, a adăugat raportarea ramurii suplimentare, probele A/B și exemplele din ghid. Echipa a descris ordinea cu `write ok` după `return` și perechile `reply → drop no_peer_or_full` de pe R2 în probe Android 13 pe emulatoare. Am verificat în cod [cele două apeluri Android](../../android/src/Central.java), [portul de retur](../../android/src/CentralChannel.java) și [evenimentele releului](../ble-route/src/Relay.java). Simulările combină aceste situații și testează inclusiv alte ordini ale releelor, preluări greșite și trafic necorelat. Folosesc exclusiv exporturi fictive generate aici, fără acces la jurnalele probei, emulatoare sau aparate.

Pornind de la `bdb1f51`, OpenAI Codex (GPT-6.3 Astra) a adăugat verificarea capătului Mac, simulările A/B, controalele negative și ghidul pe baza contractului de export TraceLog v1 comunicat de echipă. Datele sunt fictive, generate aici cu aceeași bibliotecă standard Python. Probele nu validează implementarea exportatorului Mac, apelurile CoreBluetooth sau transferul radio între aparate.
