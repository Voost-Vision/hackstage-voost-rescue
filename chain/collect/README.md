# Un cablu, câte o Sunmi V2, un raport local

Pentru o probă cu [Voost · Lanț](../README.md), lasă celelalte telefoane autorizate conectate. Ai nevoie de Python 3.8+ pe Linux sau macOS, un director local privat și, la citire, de `adb` în `PATH`. Folosește doar aparate de exercițiu autorizate prin USB.

Din rădăcina proiectului, pentru seria **1**, rulează fiecare comandă la momentul indicat.

```sh
python3 chain/collect/collect.py start 1    # înainte de probă, fără cablu
python3 chain/collect/collect.py read 1     # după probă, o dată pentru fiecare V2
python3 chain/collect/collect.py report 1   # după ultima tabletă, fără cablu
```

1. **Înainte de probă**, verifică ora tabletelor și a calculatorului. Comanda `start` marchează local începutul. Dacă ai terminat deja proba, poți începe direct cu `read 1`. O serie nouă creată așa include tot istoricul disponibil.
2. **La fiecare citire**, conectează o singură V2. Așteaptă mesajul cu numărul capturii, schimbă tableta și repetă aceeași comandă `read 1`. Poți reciti un releu dacă s-a întrerupt transferul. Numărul capturii indică ordinea citirilor. T1, T2 și T3 din jurnal indică pozițiile în lanț.
3. **După ultima citire**, deschide `build/chain/collect/raport1.html` direct în browser. În **Trasee** caută ultima etapă observată, apoi în **Jurnal** verifică releul, codul și durata locală. În **Sesiuni** verifică lipsurile. Un `return` la T1 arată intrarea în coada de retur. Pentru primire și preluare verifică separat dispeceratul și telefoanele.
4. **Pentru o probă nouă**, alege alt număr, de exemplu `start 2`. Păstrează geometriile diferite în serii separate. Pentru alt director adaugă același `--dir ./build/chain/sala` la fiecare comandă.

## Selecție și recuperare

| Comandă după `python3 chain/collect/collect.py` | Rezultat |
| --- | --- |
| `report 1` | Toate capturile seriei 1 într-un singur HTML. |
| `report 1.1 1.3` | Numai capturile 1 și 3 din seria 1. |
| `report 1 2.1` | Seria 1 și prima captură din seria 2. Reunește doar date din aceeași probă. |
| `report 1 --full` | Întregul istoric din capturi, inclusiv rândurile anterioare marcajului. |
| `report 1 --simulare` | Raport marcat ca simulare pentru date fictive. |

Seriile și capturile au numere de la 1 la 999999, fără zerouri inițiale. În directorul ales apar `s1/start.ms` (milisecunde de la epocă, 0 pentru istoric complet), `s1/c1.jsonl`, `s1/c2.jsonl` etc. Fiecare raport primește un număr nou. Fișierele finale apar după scriere completă prin legături fizice locale, cu acces pentru proprietar. Este necesar un sistem de fișiere care acceptă astfel de legături. Comenzile păstrează datele existente pe calculator și pe tabletă.

**Ceasuri.** Captura păstrează întregul export validat. La raportare, fiecare serie marcată include rândurile cu `wall` cel puțin egal cu începutul ei. Verifică numărul rândurilor excluse. Un ceas decalat poate include istoric vechi sau ascunde evenimente utile. Refă raportul cu `--full` dacă ai dubii. Generatorul calculează durate numai în porțiuni continue ale aceleiași sesiuni, folosind timpul monoton `t`. Duratele pe relee se pot suprapune.

**Duble și rotație.** [Raportul existent](../report/README.md) primește o singură dată selecția revalidată. Identitatea unui eveniment este `node`, `session`, `seq`. Copiile identice contează o dată. Secvențele contradictorii sunt excluse, iar o configurație contradictorie poate exclude sesiunea. O nouă secvență cu același `ref` rămâne vizibilă. Refolosirea referințelor în probe diferite poate uni trasee. APK-ul exportă până la două fișiere de circa 4 MiB fiecare. Recitește după etape lungi. Datele deja rotite în afara ambelor fișiere se pot recupera numai din capturi anterioare.

**Erori.** Un eșec ADB, depășirea celor 30 s pe comandă, un export gol, o linie incompletă, lipsa ultimului salt de linie sau o valoare străină de schemă opresc salvarea întregii capturi. Repetă citirea. Un transfer oprit exact după o linie completă, cu ieșire ADB aparent reușită, poate trece nedetectat. Furnizorul nu trimite un număr de rânduri așteptat. Lipsa unui `stop` poate indica și o sesiune activă. Verifică avertismentele despre secvențe, capturi și tablete lipsă. Ieșirile CLI sunt 0 la succes, 1 la eșec, 2 pentru argumente invalide și 130 la întrerupere de la tastatură.

## Date și conexiune

Doar `read` folosește ADB. Din `adb devices -l` cere o singură intrare autorizată `device` cu indiciu explicit `usb:`, model `V2`, `SUNMI_V2` sau `SUNMI-V2` și identificator neambiguu. Dacă ADB omite indiciul USB sau modelul diferă, selecția se oprește. Verifică tipul tabletei conectate. Modelul raportat de ADB nu autentifică producătorul.

Clientul folosește serverul local pe `127.0.0.1:5037`. Păstrează ADB privat. Colectorul nu configurează conexiuni ADB prin rețea și nu modifică serverul existent. Singura citire țintită folosește `adb -s … exec-out content read --uri content://ro.voost.chain.logs/events`. Identificatorul ADB trece temporar prin argumentele procesului local. Colectorul nu afișează și nu arhivează lista dispozitivelor, identificatorii ADB sau mesajele brute de eroare.

Sunt acceptate doar cele 16 câmpuri JSONL v1 produse de APK, cu codurile de eveniment cunoscute, sesiuni de forma `01234567-89a` și referințe hexazecimale de 16 caractere mici sau vide când lipsește cadrul. Câmpurile libere, cheile repetate și valorile invalide sunt respinse. Păstrează local și HTML-ul. Conține sesiunile aplicației, referințele, momentele, nivelul bateriei și diagnosticul.

## Verificare și proveniență

```sh
python3 -B -m unittest discover -s chain/collect -v
```

Probele folosesc exclusiv un executabil ADB fictiv și date create aici. Testul `test_ab_after_reconnect` simulează două poziții, un pachet abandonat și o citire repetată. Ambele telefoane simulate primesc primirea. În pauză, operatorul preia doar A. După reconectare, A vede și preluarea, iar B păstrează doar primirea. Testul simulează separat conținutul răspunsurilor și livrarea după coada T1. Aceste teste automate nu măsoară radioul, ceasurile sau ecranele fizice.

La 12 decembrie 2026 am rulat separat comenzile `read` și `report` prin USB pe MacBook cu Python 3.9.6 și Android Debug Bridge 1.0.41, Platform-Tools 37.0.3-16887417. Colectorul a selectat o V2 alături de Motorola și a validat succesiv 290, 350 și 362 de rânduri din jurnalul poziției 2. Fiecare citire a inclus istoricul precedent. Nu le aduna. [Proba cu trei tablete](../../docs/PROBE.md#trei-tablete-în-lanț) explică ce s-a observat la telefon.

Cerințele provin de la Radu. Contractele locale sunt [TraceLog v1](../src/TraceLog.java), [LogProvider](../src/LogProvider.java), [ChainService](../src/ChainService.java), evenimentele din [android/src](../../android/src/) și [generatorul HTML](../report/report.py) cu [cititorul său](../report/diagnostic.py), versiunea proiectului `7387a54`. OpenAI Codex a scris aici colectorul, simulatorul ADB, datele fictive, testele și ghidul. Fără seturi de date externe, biblioteci Python terțe sau unelte redistribuite. Verificat cu CPython 3.12.3 și biblioteca standard (PSF License Version 2). La utilizarea fizică, `adb` este un executabil extern din Android SDK Platform-Tools (Android SDK License pentru distribuția Google).
