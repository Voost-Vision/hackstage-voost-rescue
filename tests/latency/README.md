# Cât așteaptă A și B după SOS?

**Exercițiu de laborator, exclusiv în memorie.** Referința este versiunea locală
`23e99104e383b96db5666b802c1c4e02e837464f`. Cele două telefoane cer ajutor simultan
la același reper fictiv. Un operator preia un singur caz. Măsurăm când află
participantul. Toate variantele rămân aici, fără modificări ale aplicației.

**Prima variantă de încercat este răspunsul imediat după salvarea preluării**,
cu reîncercările existente păstrate. În simularea cu trei relee, legătură rece
și fără pierderi, p95 de la preluare la telefon scade de la 1.732,5 la
357,5 ms. Prima confirmare a primirii rămâne la fel. Această variantă păstrează
formatul mesajelor. Stația ar avea nevoie de posibilitatea de a scrie și în
afara schimbului inițiat de telefon, pe conexiunea curentă.

## Reproducere offline

Din rădăcina copiei de lucru, cu Node.js 26.14.0, fără instalare de pachete,
servicii sau dispozitive conectate, rulează comenzile de mai jos.

```sh
node --test tests/latency/lab.test.mjs
node tests/latency/benchmark.mjs | diff -u tests/latency/simulated.csv -
node tests/latency/local.mjs
```

Prima comandă verifică inclusiv A și B în ambele sensuri, salvare eșuată,
copii, revenirea după un fragment lipsă și expirare. A doua compară întreaga
simulare cu [tabelul de referință](simulated.csv). Pentru fiecare rundă în
format JSON pe o linie, rulează `node tests/latency/benchmark.mjs --raw`.
Nu se afișează coduri, identificatori de caz sau pachete. A treia comandă
repetă [măsurarea locală](local.csv), ale cărei valori variază cu încărcarea.
Fiecare comandă pornește de la zero și scrie doar la ieșirea standard.

## Timpi simulați

Zero este **SOS confirmat**, când începe trimiterea. De la atingerea inițială
a butonului se adaugă cele 2.000 ms ale gestului la toate momentele absolute.
Durata dintre preluare și confirmarea ei rămâne aceeași. Pentru trimiterea
în doi pași nu presupunem o durată a gestului.

Tabelul arată p50 în ms, cu 20 ms pe fragment și fără pierderi. Fiecare
pereche compară **azi → combinația de laborator**. Prima scriere are loc la
1.200 → 0 ms pe legătură rece și la 0 → 0 ms pe legătură caldă. Stația
preia la 3.200 ms după ce a înregistrat cazul ales. Ultima coloană exclude
această reacție a operatorului.

| Relee | Legătură | Stație | Prima confirmare | SOS până la preluarea văzută | Preluare până la telefon |
| ---: | --- | ---: | ---: | ---: | ---: |
| 1 | caldă | 160 → 120 | 400 → 300 | 4.257,5 → 3.492,5 | 897,5 → 120 |
| 2 | caldă | 240 → 180 | 560 → 420 | 4.417,5 → 3.612,5 | 977,5 → 180 |
| 3 | caldă | 320 → 240 | 720 → 540 | 4.577,5 → 3.732,5 | 1.057,5 → 240 |
| 1 | rece | 1.360 → 120 | 1.600 → 300 | 5.507,5 → 3.492,5 | 867,5 → 120 |
| 2 | rece | 1.440 → 180 | 1.760 → 420 | 5.667,5 → 3.612,5 | 947,5 → 180 |
| 3 | rece | 1.520 → 240 | 1.920 → 540 | 5.827,5 → 3.732,5 | 1.027,5 → 240 |

### Efectul fiecărei schimbări

Cu trei relee și legătură rece, primele două coloane de timp descriu profilul
fără pierderi. A treia arată efectul pierderii primei confirmări de primire
pentru fiecare telefon și al pierderii primei confirmări de preluare.
Traficul este media pe **ambele telefoane și toate legăturile în 120 s**,
în profilul fără pierderi. Telefonul rămas doar cu primire continuă să întrebe.

| Variantă | Prima confirmare p50, ms | După preluare p95, ms | După preluare cu pierderi p95, ms | Operații | Octeți | Cereri repetate ajunse la stație |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `today` | 1.920 | 1.732,5 | 3.232,5 | 2.690,75 | 48.433,5 | 82,04 |
| `prepare` | 720 | 1.727,5 | 3.227,5 | 2.718,75 | 48.937,5 | 82,92 |
| `push` | 1.920 | 357,5 | 1.732,5 | 2.688,08 | 48.385,5 | 81,46 |
| `binary` | 1.740 | 1.652,5 | 3.152,5 | 2.019,33 | 35.002 | 82,13 |
| `combined` | 540 | 292,5 | 1.722,5 | 2.036,33 | 35.296,67 | 82,33 |
| `sparse` | 540 | 240 | 2.917,5 | 703 | 12.185,33 | 26,79 |

- **`today`** reproduce trimiterea la disponibilitatea legăturii și repetarea
  la fiecare 1.500 ms până la preluare confirmată sau expirare. Stația
  răspunde când primește cererea. Un mesaj repetat găsește același caz.
- **`prepare`** pornește numai pregătirea legăturii în cele 2 s de apăsare.
  Întârzierea rămasă este maximul dintre zero și durata conectării minus
  durata gestului. Nu trimite alertă înainte de SOS. La o apăsare anulată ar
  putea iniția o căutare inutilă. Nu am estimat frecvența anulărilor.
- **`push`** păstrează în memorie cererea validată pentru fiecare caz nou.
  După ce `Desk.take` salvează preluarea, `Desk.receive` produce o singură
  confirmare proaspătă pentru acea cerere. Scrierea așteaptă același canal
  ca restul răspunsurilor. Dacă pachetul se pierde, reîncercările continuă.
- **`binary`** transmite cei 46 de octeți ai aceluiași pachet criptat
  în fragmente de 18, 18 și 16 octeți cu antete incluse. Azi sunt patru
  de câte 18. Rezultă 25% mai puține operații pe traversare.
  **Formatul cere suport la fiecare capăt și releu.** Lipsește negocierea
  compatibilității. Numai capetele cunosc cheile.
- **`combined`** reunește cele trei schimbări. **`sparse`** adaugă o singură
  diferență, o cerere la al treilea tic după prima primire autentificată.
  Economisește trafic, cu întârzierea vizibilă în tabel dacă se pierde
  răspunsul imediat. Aș păstra reîncercarea la 1.500 ms pentru următoarea probă.

La **110 ms pe fragment**, cu trei relee, legătură rece și pierderea
răspunsurilor inițiale, p50 pentru prima confirmare trece de la 6.920 la 3.960 ms cu
`combined`. P95 pentru returul preluării trece de la 6.920 la 3.070 ms.
Cu `sparse` acest ultim timp ajunge la 5.307,5 ms. Cozile comune pot întârzia
și răspunsul imediat.

### Rezultatul A/B și încercările fără confirmare

În 5.184 de runde, stația a înregistrat exact **10.368 de cazuri** și 5.184
de preluări. Zero cazuri dublate și zero preluări pe celălalt telefon.
În 4.320 de runde, ambele telefoane au primit confirmarea primirii și doar
cel ales a aflat preluarea. În cele 864 de runde cu toate retururile pierdute,
ambele au rămas fără confirmare până la 120 s, deși stația avea două cazuri
și o preluare. Testele separate trimit intenționat răspunsul lui A la B și
invers, repetă o confirmare veche după preluare și după o alertă nouă și
verifică refuzul de a confirma o preluare nesalvată.

## Cum este construită simularea

[Laboratorul](simulate.mjs) execută `Mesh.Phone`, `Mesh.Desk` și Web Crypto
din proiect. Fiecare rundă pornește cu stări goale și identificatori noi.
Cheile de exercițiu sunt derivate o dată pentru serie. Criptarea chiar are loc,
cu durată zero în [ceasul simulat](transport.mjs). Transferul continuă doar
după reasamblarea unui cadru complet. Pentru formatul actual se execută
`DesktopBLE.fragments` și `DesktopBLE.Assembler` la fiecare pas. Modelul
folosește slotul logic, fără a codifica bitul de direcție al portului grupat.

- A și B au conexiuni proprii la primul releu. Împart restul lanțului până
  la o stație BLE dedicată. Pentru R relee, o cerere trece prin R scrieri
  de cadru și o notificare de cadru. Răspunsul parcurge o scriere și R notificări.
  Cu trei relee, formatul actual costă 32 de operații pentru o cerere și un
  răspuns fără repetări. Traseul cu ecou pe un singur telefon este diferit.
- Fiecare conexiune centrală are o coadă de scriere. Notificările unui releu
  împart o singură coadă cu cel mult opt cadre pe destinatar. Scrierile au
  limita de opt cadre per conexiune. Stația procesează cererile pe rând,
  incluzând scrierea răspunsului. Evenimentele simultane păstrează ordinea
  programării, inițial A înainte de B. Telefonul ales alternează.
- Legătura rece adaugă **1.200 ms ipotetice** pentru pregătirea conexiunii
  fiecărui participant. Legătura caldă există la SOS. În ambele cazuri releele
  și stația sunt deja legate. La disponibilitate se încearcă imediat. Pentru
  faza i din 0…11, primul tic al lui A este la (i + 0,5) × 125 ms, al lui B
  folosește în loc de i restul împărțirii lui 5i + 1 la 12. Astfel, temporizatorul
  nu începe artificial odată cu SOS. Sunt 12 perechi fixe de faze, fiecare
  probată cu A și cu B preluat.
- `clean` folosește 20 ms pe fragment, `slow` folosește 110 ms. `request_loss`
  pierde fragmentul cu index 1 la ultima legătură pentru prima cerere
  a fiecăruia. `loss` pierde același fragment, la ultima legătură,
  pentru prima primire a fiecăruia și prima preluare. `slow_loss` combină
  aceste pierderi de răspuns cu 110 ms. `blackout` pierde acel fragment
  din fiecare răspuns pe durata celor 120 s. Pierderile sunt impuse,
  fără estimări statistice despre radio.
- [Seria](benchmark.mjs) combină 3 lungimi × 2 stări × 6 profiluri ×
  6 variante × 24 de runde. Identificatorii și criptogramele sunt aleatorii,
  calendarul este fix. [Raportul](report.mjs) folosește rangul superior
  ⌈p × n⌉ în șirul ordonat. Fiecare timp are propriul număr de observații
  reușite `_n`. Lipsa valorilor lasă celula goală. Percentilele nu se adună.

### Cum se citește CSV

`first` este prima scriere de date, `desk` înregistrarea cazului la stație,
`receipt` prima confirmare verificată pe telefon. Acestea au maximum 48 de
observații pe rând. `taken` este acțiunea operatorului și `confirmed` prima
preluare confirmată la telefon. Aceste momente sunt raportate la SOS.
`delay` este diferența calculată separat în fiecare rundă între ultimele două
momente. Cele trei valori au maximum 24 de observații fiecare. Prima confirmare
poate include deja preluarea.

`cases`, `duplicateCases`, `wrong`, `lost` și `full` sunt totaluri pe rând
pentru cazuri, cazuri suplimentare, preluări eronate, fragmente pierdute
și cadre refuzate de o coadă plină. `max_wait_ms` este maximul așteptării
într-o coadă de legătură. Câmpurile `_mean` sunt medii pe rundă. Separăm
inițierile de conexiune, cererile trimise, cererile repetate ajunse la
stație, răspunsurile obișnuite, cele imediate și răspunsurile fără schimbare
de stare. Copiile de trafic nu sunt cazuri noi.

**Singurul indicator pentru energie** este numărul de operații de date
începute până la termen, `writes + notifications`. Fiecare fragment contează
o dată, inclusiv cel pierdut. `bytes` include antetele fragmentelor, fără
costul stivei BLE. Cele două porniri la rece se raportează separat în
`setups_mean`. Nu modelăm curentul, timpul de scanare activă, repausul,
consumul CPU, nivelul bateriei sau costul unei apăsări anulate.

## Timpi locali reali de procesare

[Proba locală](local.mjs) folosește `performance.now()` în același proces
Node.js pe Linux x64. Pentru fiecare lungime, stare a cheilor și variantă
sunt 32 de runde A/B după două runde de încălzire, cu ordinea variantelor
rotită. Ambele telefoane pregătesc mesajele în paralel, apoi parcurgem în
memorie R + 1 legături pe fiecare sens și procesăm răspunsurile pe rând.
Operatorul preia imediat după ambele primiri. `request_now` declanșează
chiar atunci o cerere repetată, `push_now` trimite direct răspunsul,
`binary_push_now` schimbă și formatul. Nu există pauze simulate în această
probă. Momentele folosesc același reper ca în simulare, iar prima scriere
înseamnă că primele fragmente sunt gata pentru transfer.

`ready` începe cronometrarea după derivarea cheilor. `derive` include
crearea terminalelor și cele patru derivări PBKDF2 concurente, cu codurile
fictive deja generate. Aceasta este o probă separată de cost. În aplicație,
constructorii terminalelor pornesc derivarea la configurare, așa că la SOS
cheile pot fi deja pregătite. Starea cheilor și starea legăturii radio
sunt independente.

Seria păstrată conține 576 de runde măsurate. Pentru trei relee în memorie,
valorile locale p50 în milisecunde sunt cele de mai jos.

| Chei | Mod | Primele fragmente | Stație | Prima confirmare | După preluare |
| --- | --- | ---: | ---: | ---: | ---: |
| `ready` | `request_now` | 0,196 | 0,481 | 0,7046 | 0,2823 |
| `ready` | `push_now` | 0,1762 | 0,4557 | 0,659 | 0,2371 |
| `ready` | `binary_push_now` | 0,2037 | 0,4796 | 0,6621 | 0,2306 |
| `derive` | `request_now` | 107,6114 | 110,2361 | 110,5235 | 0,278 |
| `derive` | `push_now` | 105,5135 | 106,8962 | 107,1249 | 0,2599 |
| `derive` | `binary_push_now` | 105,6529 | 107,4947 | 107,6969 | 0,2463 |

La 1–3 relee, în modul `request_now`, p50 până la prima confirmare este
0,6971–1,1238 ms cu cheile pregătite și 110,5235–228,4013 ms cu derivarea
inclusă. Duratele locale variază între serii. Nu se poate atribui numărului
de relee variația timpului de derivare sau deduce un câștig radio din
diferențe de fracțiuni de milisecundă. Timpii locali nu se adună la cei simulați.

## Limite, surse și contribuții

Nu s-au folosit echipamente mobile, servicii, date reale, rețea sau
evaluator. Simularea nu rulează Android, UI, stocarea persistentă, contorul
RSSI, selecția altei rute, reconectări sau controlerul Bluetooth. Cozile
disponibile pot avansa simultan. Cadrele deja lansate pot continua după
oprirea repetărilor. Rezultatele se opresc la 120 s, inclusiv pentru
răspunsurile întârziate. Lipsesc măsurători fizice ale pornirii, interferențelor,
costului de a menține conexiunea, reacției utilizatorului și afișării pe ecran.
Proba relevantă pe dispozitive ar urmări cu un singur ceas cele două telefoane
și stația, alternând cazul preluat și întrerupând returul după primire.

- Sursele interne sunt cele din versiunea citată. Executăm [terminalele](../../web/mesh.js)
  și [fragmentarea desktop](../../desktop/transport.js). Modelăm gestul și
  temporizatorul din [Orbită](../../web/orbit.js) și [aplicație](../../web/app.js),
  traseul din [ChainService](../../chain/src/ChainService.java) și cozile din
  [CentralChannel](../../android/src/CentralChannel.java) și
  [BleRelayProtocol](../../android/src/BleRelayProtocol.java).
  [Contractul de transport](../../docs/TRANSPORT.md) și [decizia despre
  confirmări](../../docs/adr/0001-primire-si-preluare.md) definesc momentele.
- Node.js 26.14.0, licență MIT pentru codul Node.js. Module integrate pentru
  teste, fișiere, ceas, Buffer și Web Crypto, cu OpenSSL 3.5.9 inclus
  (Apache-2.0). Fără pachete adăugate, componente redistribuite sau seturi
  de date externe. Parametrii numerici sunt ipoteze sintetice create aici.
- OpenAI Codex (GPT-6.3 Astra) a scris în această sesiune [prototipul](prototype.mjs),
  simularea, măsurarea locală, [testele](lab.test.mjs) și documentația,
  a rulat probele și a generat cele două tabele CSV.
