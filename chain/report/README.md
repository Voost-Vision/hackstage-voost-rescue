# Diagnostic offline pentru releele Voost Rescue Mesh

După decuplarea tabletelor, folosește exporturile JSONL din aceeași probă pentru a găsi ultima etapă observată, o întrerupere sau un jurnal lipsă. Lucrează local, cu alerte de exercițiu.

**Un retur înseamnă că răspunsul a intrat în coada unei tablete.** În modul `loop` este un ecou de probă. Din aceste jurnale nu poți stabili dacă dispeceratul a primit alerta, dacă operatorul a preluat-o ori ce a văzut participantul.

## Pornire

Din rădăcina proiectului, cu Python 3.8 sau mai nou și fără instalări suplimentare, indică fișierele exportate și destinația.

```sh
python3 chain/report/report.py t1.jsonl t2.jsonl t3.jsonl -o raport.html
```

Poți folosi și un singur fișier. Deschide HTML-ul direct în browser, inclusiv fără rețea. Raportul include stilurile, datele și filtrele. Nu are nevoie de server. Fără JavaScript rămân accesibile toate datele. Folosește **Șterge filtrele** pentru resetare. Pentru altă probă, repetă comanda cu noile fișiere. Destinația se înlocuiește, iar generatorul refuză suprascrierea unui fișier de intrare.

- Codul de ieșire `0` indică cel puțin o sesiune lizibilă. Verifică și avertismentele.
- Codul `1` indică lipsa sesiunilor lizibile. HTML-ul conține diagnosticul importului.
- Codul `2` indică argumente nevalide sau o eroare de scriere.

## Semnalul dintre trei tablete · demonstrație cu date fictive

```sh
python3 -B chain/report/report.py chain/report/examples/semnal/*.jsonl --simulare -o chain/report/demo-semnal.html
```

Deschide **Semnal BLE**. T1 măsoară legătura spre T2, iar T2 pe cea spre T3. Ultima tabletă nu are o ieșire BLE spre altă tabletă. Fiecare sesiune are propriul sumar, inclusiv după repornire. Pentru a verifica rândurile originale, șterge filtrele și alege etapa `signal` în **Jurnal**.

- Pe **T1 → T2** sunt 4 probe. Ultima este de −61 dBm, la 240 ms înaintea ultimului eveniment local. Mediana este −61,5 dBm. Între −84 și −58 dBm variația este de 26 dB. Așteptarea la ieșire a durat 1100 ms, iar pauza la intrare 1140 ms. Aceste intervale se suprapun.
- Pe **T2 → T3** sunt 3 probe. Ultima, de −74 dBm, precedă o deconectare. Jurnalul se termină înainte de o revenire observabilă. Duratele incomplete rămân marcate separat.

Punctul indică ultima probă în ordinea `seq`. Banda arată minimul și maximul pe scara acceptată, de la −127 la −1 dBm. Variația este diferența dintre cele două extreme și cere cel puțin două probe. Mediana folosește toate probele valide ale sesiunii, inclusiv pe cele de dinaintea unei reconectări. Pentru o pereche centrală se afișează media ei. Vârsta se calculează până la ultimul eveniment disponibil pe aceeași tabletă, în aceeași sesiune. Nu arată timpul scurs până la deschiderea raportului. O secvență lipsă sau un timp monoton incert între cele două momente face vârsta necunoscută.

**Fără măsurare RSSI** apare și pentru jurnale vechi. Când lipsește jurnalul tabletei care măsoară, segmentul este semnalat separat. Nici absența unei probe, nici nivelul ei nu stabilesc distanța, acoperirea, cauza unei întreruperi sau livrarea unui mesaj.

**Conectivitate** se citește independent de RSSI. Numărăm separat deconectările, stările `retry` și abandonurile `drop` cu codul `offline` la ieșire. Un `retry` poate apărea și fără `disconnect`. Așteptarea începe la primul dintre aceste două semnale de conectivitate și se încheie la `out/status/ready`. Pauza la intrare începe la `in/status/pending` și se termină când intrarea anunță `listen` sau `ready`. Câmpul `ms` al stării `pending` descrie intervalul anterior. Pentru fiecare sens folosim diferențe de `t` din porțiuni continue, ignorăm începuturile repetate în aceeași așteptare și însumăm doar intervalele complete. Liniuța indică lipsa unui început observat.

## Demonstrație de un minut cu pachete fictive

```sh
python3 chain/report/report.py chain/report/examples/*.jsonl --simulare -o chain/report/demo.html
python3 -m unittest discover -s chain/report -v
```

1. În **Trasee**, caută `cccc`. T1 a oferit pachetul mai departe. Urmează o eroare cu codul 133. Jurnalul T2 există, dar nu arată sosirea acestui pachet. Alege **Vezi în jurnal** și bifează **Doar incidente**. Șterge filtrul de referință ca să vezi și deconectările fără pachet asociat.
2. Caută `aaaa` și apoi `bbbb`. A are două runde locale pe fiecare tabletă, B are una. Pentru prima rundă A, T1 măsoară 80 ms de la `receive` la `return`, iar T2 măsoară 25 ms pe propriul ceas. Intervalele se pot suprapune.
3. Caută `dddd`. Pe T1 vezi un ecou local de 2 ms în modul `loop`. După resetare, exemplul complet arată 46 de evenimente, 3 sesiuni, 4 trasee, 1 traseu fără retur la T1 și 5 incidente de verificat.

**Proba comună A/B.** În `test_simulated_ab_after_reconnect`, două telefoane fictive primesc inițial confirmarea primirii. În pauza de conexiune, scenariul rezervă preluarea doar pentru A. La reconectare, testul asociază fiecărui retur din T1 mesajul fictiv corespunzător și verifică ambele telefoane. A are primire și preluare, B păstrează doar primirea. Conținutul răspunsurilor și livrarea de la coada T1 la telefoane sunt simulate separat, în test. Pe echipamente, verificarea cere observarea ambelor ecrane după ce operatorul preia doar A. Această probă fizică rămâne de făcut.

În `test_selective_takeover_of_b_with_samples_between_frames` simulăm trei tablete cu probe RSSI între trimitere și răspuns, o pauză și reconectarea. Operatorul alege doar B. Telefonul A păstrează primirea, iar B primește și preluarea. Testul verifică separat cele trei trasee ale răspunsurilor și duratele locale. Niciun eveniment de semnal sau pauză nu adaugă un traseu.

## Cum citești raportul

- **Traseu** — aceeași referință de 16 cifre hexazecimale și aceeași lungime de lanț. `receive` este sosirea de la dispozitivul precedent, `send` oferta către următorul, `reply` răspunsul acestuia și `return` intrarea în coada de retur. În `loop`, ecoul poate reveni direct. Ultima etapă urmează ordinea logică a protocolului. O etapă neobservată poate lipsi din export. Nu dovedește pierderea pe radio.
- **Runde** — fiecare `receive` deschide o rundă locală pentru acea referință. Un fragment fără început rămâne vizibil. O etapă repetată, o nouă încercare și o copie identică la import sunt situații distincte. Un retur la T1 înseamnă cel puțin o apariție, iar încercările fără retur sunt marcate separat. Două runde R1 pe tablete diferite nu au un identificator comun. Evită amestecarea probelor independente care reutilizează aceeași referință.
- **Sesiuni** — T este poziția, S este numărul local din raport. Evenimentele se ordonează după `seq` în aceeași pereche `node`, `session`. Se scad numai valori monotone `t` din aceeași sesiune și rundă, fără lacune de secvență, pași ambigui ori regresii ale lui `t` între capete. Dacă încercările se suprapun, durata rămâne incertă. Coloana `ms` păstrează durata locală transmisă de APK. `wall` este reperul brut în milisecunde de la epocă, fără sincronizare sau calcule între dispozitive.
- **Incidente** — tabelul grupează erorile, abandonurile, deconectările, stările de verificat și codurile GATT suspecte. Păstrează codul brut. O deconectare poate fi intenționată. Un eveniment fără `ref` rămâne independent de pachete. Filtrul de etapă și bifa pentru incidente restrâng jurnalul. Filtrul de referință restrânge și traseele. Totalurile descriu întregul import.
- **Surse** — F indică fișierul, L indică linia. Pentru aceeași poziție, sesiune și secvență, copiile identice după validare se numără o singură dată. În caz de conflict, secvența se exclude. Un mod sau o lungime de lanț contradictorie în aceeași sesiune duce la excluderea sesiunii.

## Trasee automate

În jurnalele `auto_hop`, `auto_loop`, `auto_ip` și `auto_usb`, valoarea `size=3` indică limita, iar `node` este eticheta locală T1, T2 sau T3. Capătul poate avea orice etichetă. O singură tabletă poate transmite direct la capăt. Nu completăm etapele lipsă din ordinea numerelor și nu presupunem că telefonul a primit un răspuns dacă un retur apare într-o coadă.

La alegerea unei căi, releul scrie `side=app`, `event=route`, `code=depth_2` sau `depth_3` cu `ms=-1`. Sunt una sau două legături rămase până la capăt. O schimbare a căii poate aduce alt vecin. Semnalul este cel citit local spre acel vecin. Raportul separă datele în mod fix de cele automate chiar și pentru aceeași referință de cadru. Când o ramură se eliberează, `release` cu `in/freed` indică eliberarea locală, iar `out/ok` terminarea scrierii spre vecin. Aceste evenimente nu sunt confirmări de primire sau preluare. Sunt incluse [probe de validare și redare](test_auto.py) cu date fictive, scrise de OpenAI Codex în acest proiect. Colectorul de pe Windows distribuit inițial a fost pregătit pentru modul fix. Folosește versiunea curentă a [colectorului USB](../collect/README.md) pentru jurnale mixte.

## Format și limite

Generatorul citește câte un obiect JSON UTF-8 pe linie, versiunea `v=1`. Sunt necesare `session`, `node`, `size` (1–3, cu poziția în lanț), `mode` (`hop`, `loop`, `usb`, `ip` sau variantele automate de mai sus), `seq` și `event`. Câmpurile `side`, `code`, `ref`, `wall`, `t`, `ms`, `port`, `slot` și `battery` completează observația. O referință invalidă este scoasă din corelare. O linie trunchiată, peste 64 KiB, cu chei repetate, cu identitate invalidă sau cu sens explicit incompatibil cu etapa este omisă cu avertisment. Lipsa unor date secundare lasă observația vizibilă cu avertisment.

Semnalul, pauza de intrare și anunțul unei căi cer toate câmpurile v1 valide, fără alte câmpuri, pe un releu `hop` cu `node < size` sau `auto_hop`. Anunțul de cale apare numai în modul automat. Toate au `ref=""`, `port=-1` și `slot=-1`.

- `side="out"`, `event="signal"`, `code="rssi_-62"`, `ms=-1`. Sunt acceptate numai valori întregi de la −127 la −1 inclusiv, scrise cu cifre ASCII, fără zerouri inițiale.
- `side="in"`, `event="status"`, `code="pending"`. Acest marcaj opțional indică închiderea intrării cât timp releul așteaptă ieșirea.

La importul direct, raportul omite cu avertisment o astfel de înregistrare invalidă. [Validatorul capturilor](../collect/trace_v1.py) folosit la colectare refuză întreaga captură dacă un rând nu respectă contractul strict.

Raportul păstrează în memorie evenimentele și include toate rândurile în HTML. Exporturile foarte mari pot încetini browserul. Valorile afișate sunt validate sau escapate, iar politica de conținut autorizează prin amprentă doar scriptul local al filtrelor. Păstrează local și HTML-ul. Acesta conține referințe, identificatori de sesiune, coduri, timpi și numele fișierelor.

## Surse, licențe și contribuții

Cerințele, schema JSONL v1 și vocabularul provin din proiectul Voost Rescue Mesh, inclusiv din [glosar](../../GLOSSARY.md) și [decizia despre primire și preluare](../../docs/adr/0001-primire-si-preluare.md). OpenAI Codex a scris aici generatorul, analiza, interfața HTML/CSS/JavaScript, exemplele fictive, testele și acest ghid. Datele din `examples/` sunt create pentru demonstrație, fără capturi reale sau seturi externe.

Pentru diagnosticul BLE, OpenAI Codex a extins validarea, calculele și afișarea pe segmente după cerințele lui Radu și contractul [TraceLog v1](../src/TraceLog.java) al proiectului. A creat aici cele trei jurnale din [exemplul de semnal](examples/semnal/) și [testele RSSI și A/B](test_signal.py). Verificarea a folosit date fictive și raportul deschis local în Chrome, fără acces la tablete sau măsurători radio. Mediana folosește modulul standard `statistics`.

Generatorul și testele folosesc exclusiv biblioteca standard Python, verificate cu CPython 3.12.3 (PSF License Version 2). Interfața folosește funcții native ale browserului și fonturi de sistem. Pentru verificarea locală a filtrelor și a încadrării la 320, 390, 768 și 1280 px s-au folosit Google Chrome 158.0.8127.107 (licența Google Chrome) și Node.js 26.14.0 (MIT pentru nucleu), fără redistribuire. Nicio bibliotecă, imagine sau resursă externă nu este încorporată din alte surse.
