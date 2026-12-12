# Cât de departe de releu se mai întoarce confirmarea?

**Exercițiu BLE cu unul, două sau trei relee, fără IP.** Pe Motorola, un participant trimite o alertă fictivă către o stație de probă distinctă din aceeași aplicație. În configurația simplă, Sunmi V2 rămâne fixă. Pentru [lanțul cu mai multe tablete](RAZA-LANT.md), alege numărul de relee înaintea fiecărei serii. La prima deschidere este selectat **1 releu**. Ulterior verifică setările recuperate din ultima încercare. O confirmare dovedește primirea la stația de probă. Nu există operator, preluare sau apel la serviciile de urgență.

## O tură prin sală

1. Pe Sunmi V2 alege **Doar Bluetooth** dacă există o adresă de stație, apoi **Releu** și **Pornește releul**. Lasă un singur releu Voost activ în zonă. Aplicația nu identifică Sunmi după nume sau adresă.
2. Pe Motorola, fără cablu, alege **Măsoară distanța BLE** de pe ecranul cu roluri. Permite accesul la dispozitivele din apropiere. Ține aplicația în prim-plan. În modul obișnuit, verifică mesajul **Releu BLE conectat**. Pentru a măsura și descoperirea, activează **Caută doar când pornesc seria** înainte de a pleca. Legătura de probă se închide. Conectarea singură nu confirmă nicio alertă.
3. Lasă câmpurile necunoscute goale. Alege **Pe masă** doar când aparatele sunt pe masă. Pentru 2–3 relee, completează independent distanța până la prima Sunmi și cea până la ultima. Pentru prima măsurătoare din sală, oprește-te la 2 m de Sunmi. Alege **2 m** și apasă **Pornește 5 probe**. Urmărește progresul și timpul rămas. Pentru o demonstrație de circa un minut, o serie de cinci probe are cel mult 50 s de observație și patru pauze de 1 s. Pregătirea mesajelor și întârzierile sistemului pot prelungi seria.
4. Mergi la următorul reper și repetă seria. Alege o distanță presetată sau scrie distanța în metri, de exemplu **7,5**. Folosește **Pornește 10 probe** pentru o serie mai lungă. Păstrează aceeași orientare a telefonului și poziția releului. Compară rezultatele în **Istoric local**.
5. Încearcă și o serie cu releul oprit. Poți porni în timpul căutării. Dacă legătura lipsește întreaga fereastră, numărul expirărilor fără legătură crește. O expirare lasă primirea neconfirmată, inclusiv atunci când s-a pierdut doar răspunsul.

**Pauză după probă** lasă proba curentă să se termine. **Continuă** pornește următoarea probă după pauza minimă. **Oprește** încheie seria. În modul obișnuit legătura rămâne disponibilă. Cu căutarea la pornire se închide după fiecare serie, inclusiv la oprire. Trecerea aplicației în fundal oprește seria. Pentru a închide legătura pe Motorola, folosește **Resetare** și confirmă revenirea la roluri. Pe Sunmi apasă separat **Oprește releul**. Aceste comenzi nu dezactivează Bluetooth pentru restul dispozitivului.

## Ce înseamnă cifrele

Cu **Caută doar când pornesc seria**, prima încercare pornește căutarea după pregătirea alertei. **Prima legătură după** arată timpul până la înregistrarea pe primul releu. Acest interval începe la prima încercare și poate include mai multe probe și pauze. Următoarele încercări folosesc legătura dacă este încă disponibilă. Pentru a măsura din nou descoperirea, pornește o nouă serie. Cronometrul de 10 s al fiecărei încercări rămâne separat.

Cu un singur releu traseul are patru treceri prin radio, pe aceeași conexiune BLE.

1. Participantul de pe Motorola trimite alerta la Sunmi.
2. Sunmi o întoarce la stația de probă de pe Motorola.
3. După autentificarea alertei, stația trimite confirmarea primirii la Sunmi.
4. Sunmi o întoarce la participant. Acesta verifică autenticitatea și identitatea alertei.

Fiecare probă folosește un cod și un identificator aleator noi. Există cel mult o trimitere a alertei și un răspuns. Un singur ceas monoton de pe Motorola pornește după pregătirea mesajului criptat. Intervalul include așteptarea legăturii, transportul, procesarea la stație și verificarea răspunsului. Confirmarea trebuie verificată **înainte de 10 s**. Dacă legătura cade după trimitere, proba rămâne fără confirmare până la expirare. Următoarea probă poate folosi o nouă conexiune. Copiile, mesajele străine și răspunsurile întârziate nu adaugă reușite.

- **Procentul** este numărul de primiri confirmate împărțit la totalul confirmărilor și expirărilor. Din cinci probe, trei confirmate, una expirată și una oprită dau 3/4, adică 75%. Probele încă neîncepute sau în curs nu intră în calcul.
- **Expirate** include și probele rămase fără legătură până la termen. **Oprite** numără doar probele întrerupte înainte de termen. Oprirea între probe nu adaugă o încercare.
- **p50 și p95** folosesc doar duratele confirmate, în milisecunde întregi. În lista ordonată crescător alegem poziția 0,50 × N sau 0,95 × N, rotunjită în sus, de la poziția 1. Pentru cinci sau zece reușite, p95 este maximul observat. Linia „—” indică date insuficiente.

Ecranul seriei curente este separat de istoricul tuturor seriilor, grupat după numărul de relee, distanțele declarate, opțiunea pentru masă și modul de căutare. Motorola păstrează local ultimele 500 de încercări cu [timpi și rezultate](RAZA-LANT.md), [semnalul de la prima Sunmi](RAZA-SEMNAL.md) și, pentru căutarea la pornire, timpul până la prima legătură dacă a fost înregistrată. Nu salvează în istoric identificatori, coduri, pachete, ore, locații sau date personale. **Resetare** păstrează istoricul. Folosește **Șterge istoricul** și confirmă pentru a-l elimina, inclusiv înaintea unui traseu pe care vrei să-l măsori separat.

Distanța este declarată de utilizator. Aplicația citește puterea semnalului pe legătura BLE activă, fără acces la poziție. Pentru o distanță corectată, păstrează eticheta inițială și măsurarea separată în [fișa de teren](../hall/index.html). Rezultatele depind de încăpere, obstacole, orientare, telefoane și timpul de reconectare. O serie în sală nu stabilește raza maximă BLE, acoperirea unui festival sau timpul de reacție al unui operator.

## Ce am verificat

În această copie, [probele noi](../tests/ui/range.test.mjs) încarcă modulul în Chrome la 320 × 640 px. Ceasul de măsurare și transferurile BLE sunt controlate de test. Criptarea și verificarea folosesc [terminalele proiectului](../web/mesh.js). Probele acoperă serii de 5 și 10, lipsa releului, returul obligatoriu, mesaje amestecate, expirarea, întreruperea legăturii, închiderea, păstrarea și ștergerea măsurătorilor. În simulatorul produsului, când operatorul preia doar B, A rămâne cu primirea confirmată. [Probele existente](../tests/ui/simulator.test.mjs) verifică și preluarea doar pentru A.

~~~sh
node --test tests/ui/range*.test.mjs tests/ui/simulator.test.mjs tests/mesh.test.cjs tests/BleRelay.test.cjs tests/Central.test.cjs
bash android/build.sh --java-only
~~~

Proba Java verifică separat porturile grupate și ambele direcții cu fragmente BLE în memorie. Timpii testelor automate sunt fictivi. [Proba fizică pe masă](PROBE.md#zece-confirmări-pe-masă-cu-un-singur-releu) a obținut 10 primiri din 10 pe Motorola și Sunmi V2, cu legătura deja stabilită. Acea serie lasă deschise distanța în mulțime și oprirea radioului aplicației la resetare.

Pentru [căutarea la pornire](../tests/ui/range-discovery.test.mjs), am simulat puntea nativă, ceasul și traficul la 320 și 390 px. Testele verifică o singură descoperire pe serie, excluderea răspunsurilor întârziate de pe o conexiune anterioară și de pe IP, expirarea primei încercări, refuzul accesului, revenirea în repaus și reîncărcarea. Probele din sală cu versiunile identificate sunt descrise în [jurnalul măsurătorilor](PROBE.md).

OpenAI Codex a scris [modulul](../web/range.js), [stilurile](../web/range.css), testele noi și acest ghid în proiect, pe baza cerințelor lui Radu, a [contractului de transport](TRANSPORT.md), a terminalelor Mesh și a [controlului local Chrome](../tests/ui/chrome.mjs) din versiunea e64e8ef. Fără biblioteci sau date externe adăugate. Testele interfeței folosesc biblioteca standard Node.js 26.14.0 (MIT și licențele componentelor incluse) și Google Chrome 158.0.8127.107 (licența Google Chrome), instalate local.
