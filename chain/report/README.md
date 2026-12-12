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

## Demonstrație de un minut cu date fictive

```sh
python3 chain/report/report.py chain/report/examples/*.jsonl --simulare -o chain/report/demo.html
python3 -m unittest discover -s chain/report -v
```

1. În **Trasee**, caută `cccc`. T1 a oferit pachetul mai departe. Urmează o eroare cu codul 133. Jurnalul T2 există, dar nu arată sosirea acestui pachet. Alege **Vezi în jurnal** și bifează **Doar incidente**. Șterge filtrul de referință ca să vezi și deconectările fără pachet asociat.
2. Caută `aaaa` și apoi `bbbb`. A are două runde locale pe fiecare tabletă, B are una. Pentru prima rundă A, T1 măsoară 80 ms de la `receive` la `return`, iar T2 măsoară 25 ms pe propriul ceas. Intervalele se pot suprapune.
3. Caută `dddd`. Pe T1 vezi un ecou local de 2 ms în modul `loop`. După resetare, exemplul complet arată 46 de evenimente, 3 sesiuni, 4 trasee, 1 traseu fără retur la T1 și 5 incidente de verificat.

**Proba comună A/B.** În `test_simulated_ab_after_reconnect`, două telefoane fictive primesc inițial confirmarea primirii. În pauza de conexiune, scenariul rezervă preluarea doar pentru A. La reconectare, testul asociază fiecărui retur din T1 mesajul fictiv corespunzător și verifică ambele telefoane. A are primire și preluare, B păstrează doar primirea. Conținutul răspunsurilor și livrarea de la coada T1 la telefoane sunt simulate separat, în test. Pe echipamente, verificarea cere observarea ambelor ecrane după ce operatorul preia doar A. Această probă fizică rămâne de făcut.

## Cum citești raportul

- **Traseu** — aceeași referință de 16 cifre hexazecimale și aceeași lungime de lanț. `receive` este sosirea de la dispozitivul precedent, `send` oferta către următorul, `reply` răspunsul acestuia și `return` intrarea în coada de retur. În `loop`, ecoul poate reveni direct. Ultima etapă urmează ordinea logică a protocolului. O etapă neobservată poate lipsi din export. Nu dovedește pierderea pe radio.
- **Runde** — fiecare `receive` deschide o rundă locală pentru acea referință. Un fragment fără început rămâne vizibil. O etapă repetată, o nouă încercare și o copie identică la import sunt situații distincte. Un retur la T1 înseamnă cel puțin o apariție, iar încercările fără retur sunt marcate separat. Două runde R1 pe tablete diferite nu au un identificator comun. Evită amestecarea probelor independente care reutilizează aceeași referință.
- **Sesiuni** — T este poziția, S este numărul local din raport. Evenimentele se ordonează după `seq` în aceeași pereche `node`, `session`. Se scad numai valori monotone `t` din aceeași sesiune și rundă, fără lacune de secvență, pași ambigui ori regresii ale lui `t` între capete. Dacă încercările se suprapun, durata rămâne incertă. Coloana `ms` păstrează durata locală transmisă de APK. `wall` este reperul brut în milisecunde de la epocă, fără sincronizare sau calcule între dispozitive.
- **Incidente** — tabelul grupează erorile, abandonurile, deconectările, stările de verificat și codurile GATT suspecte. Păstrează codul brut. O deconectare poate fi intenționată. Un eveniment fără `ref` rămâne independent de pachete. Filtrul de etapă și bifa pentru incidente restrâng jurnalul. Filtrul de referință restrânge și traseele. Totalurile descriu întregul import.
- **Surse** — F indică fișierul, L indică linia. Pentru aceeași poziție, sesiune și secvență, copiile identice după validare se numără o singură dată. În caz de conflict, secvența se exclude. Un mod sau o lungime de lanț contradictorie în aceeași sesiune duce la excluderea sesiunii.

## Format și limite

Generatorul citește câte un obiect JSON UTF-8 pe linie, versiunea `v=1`. Sunt necesare `session`, `node`, `size` (1–3, cu poziția în lanț), `mode` (`hop`, `loop`, `usb`, `ip`), `seq` și `event`. Câmpurile `side`, `code`, `ref`, `wall`, `t`, `ms`, `port`, `slot` și `battery` completează observația. O referință invalidă este scoasă din corelare. O linie trunchiată, peste 64 KiB, cu chei repetate, cu identitate invalidă sau cu sens explicit incompatibil cu etapa este omisă cu avertisment. Lipsa unor date secundare lasă observația vizibilă cu avertisment.

Raportul păstrează în memorie evenimentele și include toate rândurile în HTML. Exporturile foarte mari pot încetini browserul. Valorile afișate sunt validate sau escapate, iar politica de conținut autorizează prin amprentă doar scriptul local al filtrelor. Păstrează local și HTML-ul. Acesta conține referințe, identificatori de sesiune, coduri, timpi și numele fișierelor.

## Surse, licențe și contribuții

Cerințele, schema JSONL v1 și vocabularul provin din proiectul Voost Rescue Mesh, inclusiv din [glosar](../../GLOSSARY.md) și [decizia despre primire și preluare](../../docs/adr/0001-primire-si-preluare.md). OpenAI Codex a scris aici generatorul, analiza, interfața HTML/CSS/JavaScript, exemplele fictive, testele și acest ghid. Datele din `examples/` sunt create pentru demonstrație, fără capturi reale sau seturi externe.

Generatorul și testele folosesc exclusiv biblioteca standard Python, verificate cu CPython 3.12.3 (PSF License Version 2). Interfața folosește funcții native ale browserului și fonturi de sistem. Pentru verificarea locală a filtrelor și a încadrării la 320, 390, 768 și 1280 px s-au folosit Google Chrome 158.0.8127.107 (licența Google Chrome) și Node.js 26.14.0 (MIT pentru nucleu), fără redistribuire. Nicio bibliotecă, imagine sau resursă externă nu este încorporată din alte surse.
