# Când își poate reface clientul Android traseul?

**Simulare offline cu alerte fictive.** În comparația inițială am rulat 68 de runde pe fiecare versiune a [clientului](../../../android/src/Central.java). Versiunea inițială a trecut 28 de runde. Cu modificarea au trecut toate 68. În fiecare rundă încheiată cu succes, dispeceratul a păstrat exact două cazuri cu aceiași identificatori și aceleași ore de primire. Doar telefonul ales a autentificat preluarea. Celălalt a continuat să primească răspunsuri după închiderea primului. Cele [64 de runde pentru poziția după SOS și reutilizarea slotului](#poziția-după-sos) includ 16 care urmăresc și [ce se întâmplă după preluare](#când-stația-răspunde-numai-la-sos).

## Repetarea comparației

Din rădăcina proiectului, pe Linux cu JDK 17, Node.js cu Web Crypto și un compilator C11, rulează întâi referința, apoi versiunea din copia de lucru. Prima comandă iese intenționat cu eșec la criteriile pe care baza nu le îndeplinește. Ultima izolează cele două alegeri ale operatorului pentru o legătură cu retur blocat.

```bash
chain/tests/central-resume/run.sh --central-ref 32ee679cefb60b7c6b7bc85fe38ea8600750803a --test-skip-pattern=' · (geo |serii )'
chain/tests/central-resume/run.sh --central-ref bc0a21b --test-skip-pattern=' · (geo |serii )'
chain/tests/central-resume/run.sh
chain/tests/central-resume/run.sh --test-name-pattern='31/25 · mute LM'
```

Cu `--central-ref`, [scriptul](run.sh) citește din Git doar fișierul `Central.java` la referința dată. Restul surselor și testul sunt aceleași în ambele rulări. Clientul modificat în comparația inițială are obiectul Git `32a651df0b47ce425df629c01c31abb57e8e21d0`, verificabil cu `git rev-parse bc0a21b:android/src/Central.java`. A treia comandă rulează toate probele din copia de lucru. Fiecare rundă pornește o JVM nouă. Pentru resetare repetă comanda. Scriptul șterge directorul temporar la ieșire.

## Ce s-a măsurat

Telefoanele A și B văd doar tableta L. Calea este L → M → R, cu stația D conectată prin BLE la capătul R. L poate vedea direct R doar când proba îi permite explicit. [Scenariile](resume.cjs) combină 17 condiții cu două perechi de API-uri simulate (telefon/tabletă 31/25 și 33/33), întâi cu A preluat, apoi cu B. Litera P de mai jos reprezintă telefonul ales.

Simulăm gazda cu repetări la 1,5 s și la `ready`, oprire după preluare și fereastră de 120 s. Măsurăm la sfârșitul pasului de 100 ms pe un singur ceas virtual. Legăturile sunt deja formate înainte de probă. În mod obișnuit, stația primește ambele cazuri după 100 ms de la trimitere, telefoanele primesc confirmarea după 200 ms, iar operatorul alege cazul după 1 900 ms de la primire. Tabelul indică **secunde simulate**, cu alegerea A și B repetată separat.

| Condiție injectată | Runde | Înainte | După |
| --- | ---: | --- | --- |
| `gone` pe P–L, L–M sau M–R, fără callback în 15 s de repaus | 12 | 0 reînregistrări în repaus. După SOS, primirea pe telefonul afectat a durat 15,8–18,5 s | Reînregistrare după 6,8–9,0 s de repaus. Primire după 0,2 s de la SOS |
| `active` pe P–L sau L–M, pierdere fără callback după primiri | 8 | Acțiune operator → preluare pe P în 13,4 sau 20,8 s | În 4,9–6,0 s |
| `first` pe P–L sau L–M, notificări pierdute de la început | 8 | Lipsește cel puțin o primire la 120 s. Operatorul așteaptă ambele primiri | Primire pe telefonul afectat în 12,2 s. Operatorul preia după 12,4 s de la primirea la stație. Retur în 1,2 s |
| `subscription` pe P–L, L–M sau M–R, notificări pierdute după primiri | 12 | Fără preluare la 120 s | Retur după acțiunea operatorului în 11,7 s, pe legătura existentă |
| `descriptor` pe L–M, aceeași pierdere și răspuns la reabonare întârziat cu 18 s | 4 | Fără preluare la 120 s | Retur în 27,9–28,6 s. O singură reînregistrare la M, inclusiv după callbackul vechi |
| `mute` pe L–M, scrieri acceptate, nicio notificare chiar după reabonare. R devine vizibil pentru L la 18 s | 4 | Fără preluare la 120 s | L se leagă direct la R. Retur după 28,8 s de la acțiunea operatorului, la 12,7 s după pasul care a deschis calea |
| `ack` pe L–M, prima scriere fără callback | 4 | Retur în 20,8 s | Același rezultat. Termenul operației GATT exista deja |
| `idle`, 300 s fără trafic, apoi liste temporar goale și excepții | 4 | Legături păstrate, retur în 1,2 s | La fel, fără scanare sau reabonare în repaus |
| `desk`, răspunsuri suspendate până la 60 s | 4 | Fără reconectare, retur după 58,2 s de la preluare | La fel. Cel mult o reabonare pe client în interval |
| `late`, răspuns disponibil la 25,5 s când L poate descoperi R | 4 | Retur după 23,7 s de la preluare | La fel, răspunsul anulează schimbarea |
| `healthy`, primiri repetate, scurtătură vizibilă și listă GATT eronat goală pe L | 4 | Operatorul așteaptă 59,9 s. Retur în 0,2 s | La fel, fără scanări, reabonări sau schimbări |

Cele 40 de eșecuri inițiale includ 12 reveniri abia la trafic, 8 runde cu primiri incomplete și 20 cu preluarea neconfirmată la 120 s. Timpul acțiunii operatorului este separat de durata returului. În `gone`, la referință, operatorul așteaptă ambele confirmări înainte de preluare.

## Ce schimbă clientul

- După înregistrare, telefonul participant sau intermediarul verifică la 2 s lista de sistem pentru profilul GATT al clientului. După ce și-a văzut vecinul în listă, trei absențe consecutive declanșează reconectarea. O scriere reușită, un cadru primit, o eroare de citire sau reapariția vecinului întrerup seria. Verificarea se oprește la închiderea legăturii. Accesul opțional prin reflecție folosește exclusiv API-urile publice `BluetoothProfile.GATT` și `BluetoothManager.getConnectedDevices(int)`. Astfel dublurile existente care omit profilul clientului păstrează comportamentul anterior. Proba de aici expune profilul și îl calculează separat de callbackuri.
- Telefonul automat urmărește o singură încercare. Intermediarul automat urmărește separat repetarea fiecărui cadru pe fiecare slot. O pauză peste 6 s întrerupe seria respectivă. După 12 s de repetări fără retur se reactivează notificările locale și se rescrie o dată descriptorul de abonare, între cadre. Rămân înregistrarea, coada și termenul de 12 s pentru fiecare operație. Telefonul folosește verdictul autentificat al terminalului. Pe intermediar, orice cadru complet de retur oprește încercarea de schimbare pentru a proteja și cealaltă persoană.
- După 24 s de repetări fără retur, numai un intermediar cu încă două tablete în față și alegere liberă poate căuta o legătură directă la același capăt. Caută cel mult 3 s, la intervale de minimum 15 s. Păstrează legătura curentă în timpul căutării. Schimbă la o nouă repetare, cu un candidat recent și în lipsa returului. Folosește retragerea obișnuită a intrării, înregistrarea cu verificarea căii și repetările terminalelor. Rămân aceleași cadre, reguli de selecție inițială și restricții de adâncime.

## Poziția după SOS

Aceste runde suplimentare folosesc [același simulator](resume.cjs) cu gazda Android simulată și terminalele Mesh din proiect. Rulează din rădăcină. Primele două comenzi reproduc regresia pe API 31/25 și ies cu eroare. Prima folosește versiunea inițială, a doua include doar corecția participantului. Ultima verifică și API 33/33. Se schimbă doar `Central.java`.

```bash
chain/tests/central-resume/run.sh --central-ref bc0a21b --test-name-pattern='31/25 · geo .* [AB]L'
chain/tests/central-resume/run.sh --central-ref d14a704 --test-name-pattern='31/25 · geo .* (LM|MR)'
chain/tests/central-resume/run.sh --test-name-pattern=' · (geo |serii )'
```

În proba de bază A și B trimit SOS-uri geografice fără punct. Stația le primește la 0,1 s și ambele telefoane află la 0,2 s. La 0,3 s simulăm pierderea notificărilor pe legătura telefonului ales cu L. Scrierile continuă. În varianta cu punct, telefonul îl obține la 0,4 s, începe alternarea la 1,5 s și stația îl salvează la 1,6 s. Operatorul preia doar un caz la 2 s. Repetăm cu celălalt caz. Observăm 45 s, în pași de 100 ms.

| Legătura participantului | Reabonare de la SOS | Preluare de la SOS | Retur după acțiunea operatorului | Dovada punctului pe telefon |
| --- | ---: | ---: | ---: | --- |
| Doar SOS, înainte și după | 13,6 s | 13,7 s | 11,7 s | Fără punct |
| SOS și punct, înainte | 42,1 s | 42,2 s | 40,2 s | Lipsește la 45 s |
| SOS și punct, după | 13,6 s | 13,7 s | 11,7 s | 13,7 s |

Înainte, fiecare schimbare de cadru repornea măsurarea tăcerii și căutarea unei alternative pierdea istoricul cererii. Pe [telefonul automat](../../../android/CENTRAL.md) urmărim acum încercarea pe întreaga legătură. Păstrăm inclusiv răspunsul venit înainte de trimiterea următorului cadru până când WebView îl poate autentifica, în limita celor opt răspunsuri. Pachetele rămân distincte în coadă și la stație.

Alte două probe cu pierderi pe fiecare telefon verifică limitele intervenției.

- În `mute`, notificările rămân blocate după reabonare, iar telefonul poate descoperi R direct. Preluarea ajunge la 15,3 s cu dovada punctului, față de 39,3 s fără dovadă înainte.
- În `invalid`, răspunsurile modificate pe retur până la 13,5 s nu confirmă nimic și nu împiedică reabonarea. Primul răspuns autentic după pierdere aduce ambele dovezi la 13,7 s.

### Când stația răspunde numai la SOS

În `geo healthy`, ambele telefoane află de primire la 0,2 s. Telefonul ales obține un punct fictiv la 0,4 s. De la 1,5 s alternează punctul criptat și SOS-ul. Gazda trimite verdictul autentificat către clientul Android după pornirea cadrului următor. Până la confirmarea preluării cerem **zero scanări, reabonări și deconectări** pe toate legăturile. Celălalt telefon primește fiecare răspuns SOS până la 118,7 s și rămâne doar cu primirea confirmată.

**De ce eșuau cele patru runde pe `462cf1a`.** Am repetat proba inițială de 45 s cu același client Android, schimbând numai [Mesh](../../../web/mesh.js). Cu versiunea din `ecccf29` au trecut 4/4. Reîncercările punctului se opreau la 30 s. Cu versiunea din `462cf1a` au eșuat 4/4 la verificarea stabilității legăturii. În ambele, operatorul a preluat la 20 s și telefonul ales a aflat la 21,2 s. După preluare acesta trimite exclusiv punctul. Stația veche îl ignoră, deci nu mai există retur pentru acest telefon. Ultimul verdict SOS ajunge la [RelayChoice](../../../android/src/RelayChoice.java) la 22,5 s. După 12 s de tăcere, raportăm prima scanare la 34,6 s și deconectarea de L la 36,1 s. Intrarea `subscribe` de la 36,1 s aparține noii conexiuni cu R. În proba inițială apărea și o a doua scanare, la 43,6 s.

Am repetat fiecare variantă cu A ales, apoi cu B ales, pe API 31/25 și 33/33. Valorile de mai jos provin din simularea pe produsul `462cf1a`, în secunde de la SOS.

| Variantă | Ce schimbăm | Ce observăm pe telefonul ales |
| --- | --- | --- |
| `legacy` | R vizibil de la 0,3 s. Stația ignoră toate completările. | Opt schimbări între L și R la 36,1 · 46,6 · 57,1 · 67,6 · 78,1 · 88,6 · 99,1 · 109,6 s. Toate cele 72 de copii sosesc la intrarea în stație. Nicio dovadă a punctului. |
| `single` | Ascundem scurtătura spre R. | Șase scanări, o reabonare la 36,1 s pe L, zero pierderi. Tot 72 de copii fără dovadă. |
| `wait` | R vizibil, operatorul așteaptă până la 117 s. | Preluare la 117,2 s. Zero scanări, reabonări sau deconectări pe tot intervalul. 40 de copii fără dovadă. |
| `proof` | Completările prin L sunt pierdute înainte de procesare. Stația actuală primește completările directe prin R. Pierdem prima dovadă. | Trecere la R la 36,1 s. Punct salvat la 36,2 s cu întârzierea originală de 0,4 s. Aceeași completare ajunge din nou la 37,6 s. Dovadă autentificată la 37,7 s, apoi gazda închide R la 37,8 s. |

Verificăm fiecare drum prin evenimentele releelor la ducere și întoarcere, inclusiv L → M → R și accesul direct prin R. Fiecare `lost` apare în diagnostic. La schimbarea releului cerem conectarea, abonarea și înregistrarea pe celălalt releu, apoi sosirea cadrului repetat la `ready`. La stație rămân două cazuri cu identificatorii și orele inițiale. Numai cazul ales primește punct în `proof`. Un răspuns SOS, salvarea punctului sau înregistrarea pe R nu confirmă poziția pe telefon.

Un al doilea punct la 29,9 s este refuzat. În `wait` celălalt telefon caută încă la 29,9 s și refuză primul punct chiar la 30 s. Fără dovadă, ultima copie criptată pleacă la 118,5 s și ajunge la 118,6 s. La 120, 121,5 și 123 s cerem din nou cadre ambelor terminale și verificăm că nu mai oferă nimic, chiar dacă gazda de test lasă legătura deschisă. Termenul curge de la SOS. [Probele Mesh](../../../tests/late-fix/README.md) verifică separat ultimele milisecunde admise.

```bash
bash chain/tests/central-resume/run.sh --test-name-pattern='geo healthy'
RESUME_MAX_SWITCHES=1 bash chain/tests/central-resume/run.sh --test-name-pattern='geo healthy .* · (legacy|proof)$'
```

Limita implicită este **o singură schimbare** după preluare. A doua comandă izolează `legacy` și `proof` și face limita explicită. Ambele variante cer trecerea la R la 36,1 s. În `proof` cerem și răspunsul autentificat al terminalului Mesh prin R. Închiderea comandată după dovadă apare separat în diagnostic.

Pentru a compara cele două versiuni de client, `--client-ref` compilează împreună `Central.java` și `RelayChoice.java` din același commit Git local. Terminalele Mesh, releele și proba rămân cele din copia de lucru. Folosește o copie care conține cele două commituri în istoricul local. Variabila `RESUME_MAX_SWITCHES` acceptă numai întregi de la 1 la 8. Folosim 8 doar pentru a reproduce măsurătoarea istorică.

```bash
RESUME_MAX_SWITCHES=8 bash chain/tests/central-resume/run.sh --client-ref 462cf1a --test-name-pattern='geo healthy'
bash chain/tests/central-resume/run.sh --client-ref 462cf1a --test-name-pattern='geo healthy .* · (legacy|proof)$'
bash chain/tests/central-resume/run.sh --client-ref 7cdd9aa --test-name-pattern='geo healthy'
```

Prima comandă trece 16/16 cu limita istorică. Pe `462cf1a` și cu acel plafon, suita completă din `eeb0a14` a trecut 132/132. A doua comandă trebuie să eșueze pe același client la limita implicită. Eșuează exact cele patru `legacy` cu opt schimbări și trec cele patru `proof`. A treia trece 16/16. În cele patru runde `legacy` cu `7cdd9aa`, telefonul trece o singură dată de la L la R, la 36,1 s. La 49,6 s se reabonează pe R. Până la termen nu mai pierde legătura. În `proof`, poziția ajunge la 36,2 s și telefonul primește dovada la 37,7 s cu ambele versiuni ale clientului.

**Limite.** Stația veche este simulată prin ignorarea completării înainte de `Desk.receive`. În `proof` schimbăm doar livrarea punctului, pe aceeași stație. Ceasul de scenariu, gazda, furnizarea poziției, permisiunea continuă în prim-plan și radioul sunt simulate. Raportăm evenimentele la capătul pasului de 100 ms. Gazda încearcă periodic și la `ready`. Nu modelăm toate apelurile imediate din WebView, un telefon fizic sau consumul bateriei.

### Pierderea pe o legătură comună

Intermediarul vede doar cadre cifrate. Pentru fiecare slot păstrează în memorie cel mult două cadre distincte și orele primei și ultimei trimiteri din fiecare serie. Numai repetarea exactă a cadrului îi continuă seria. Eliberarea slotului șterge ambele serii. Un retur complet întrerupe măsurarea pentru toată legătura, fiindcă o schimbare ar afecta ambii participanți.

Am mutat pierderea notificărilor pe L–M sau M–R în 24 de runde. Cu un singur telefon activ pe L–M (`solo`), apoi cu ambele alternând (`both`) pe L–M și M–R, preluarea a coborât de la **42,2 s la 13,7 s**. Fiecare telefon care a trimis un punct a primit dovada propriului punct la 13,7 s. Când celălalt telefon repeta doar SOS-ul, seria lui era deja suficientă pentru a repara legătura. Atunci preluarea a rămas la 13,7 s, la fel ca în proba fără poziție.

În `later` ambele telefoane obțin punctul la 1,9 s. Stația îl salvează la 3,1 s. Primul răspuns după reabonare privește SOS-ul. Telefonul ales confirmă preluarea la 13,7 s, apoi ambele telefoane obțin dovada punctului la 15,2 s. Gazda simulată menține încercarea pentru completare după preluare până la dovadă sau până la 120 s de la SOS.

Cele opt runde `serii distincte` verifică separat două cereri independente pe același slot, fără răspuns de la stație. Primul cadru revine după 9 s de pauză cu alt trafic sau după doar 3 s cu eliberarea slotului între timp. În ambele situații L și M așteaptă 12 s de repetări de la revenirea cadrului până la reabonare. Clientul nu poate distinge două copii identice fără o pauză sau o eliberare a slotului.

## Limite și probă de teren

[Pierderile simulate](Fault.java) și [adaptările dublurilor](doubles.cjs) separă starea conexiunilor, succesul scrierilor și livrarea notificărilor. În `first` și `subscription` am presupus explicit că rescrierea cu succes a descriptorului restabilește returul. În `mute` această operație nu ajută. Pe o singură cale, cu profil rămas conectat și retur definitiv blocat, alerta poate expira. O listă înghețată sau care nu a inclus niciodată vecinul poate ascunde pierderea. Trei omisiuni eronate în repaus pot provoca o reconectare. O întârziere completă de peste 24 s la stație poate provoca o scurtare inutilă dacă există o cale directă. Schimbarea întrerupe intrarea comună și poate pierde cadre din coadă. Termenele sunt alegeri de prototip.

[În sală](../../../docs/PROBE.md#alegerea-automată-și-proba-fără-răspuns) T1 părea încă legată de Mac, iar Mac căuta capătul. Acea legătură are alt client, pe Mac. Nu am stabilit cauza incidentului sau reprodus radioul fizic. Rămân de măsurat pe Motorola și Sunmi V2 confirmările pe ambele telefoane după pierderea intermediarului, comportamentul la reabonare, vizibilitatea profilului, consumul și revenirea cu ecranul stins. Pentru control, lasă operatorul să aștepte un minut cu primiri repetate, apoi să preia doar A. Repetă cu B ales. Verifică separat cele două cazuri pe aceeași stație. Codul nu comută Bluetooth, iar proba locală nu folosește aparate sau rețea.

## Regresii locale

Am verificat separat selecția, cadrele, coada, topologia, protocolul releului și jurnalul. Pentru cele două aplicații am compilat Java și DEX fără instalare. Proba strictă cu stația BLE simulată a încheiat 16 runde, cu 22 de reveniri automate, patru reluări după expirare și zero deconectări ale stației după preluare. Au trecut și 90 de verificări ale capătului, inclusiv limita listei înghețate, și 48 de runde SOS cu și fără poziție.

```bash
node --test --test-concurrency=2 tests/{mesh,BleRelay,Central,RelayChoice}.test.cjs \
  chain/tests/{auto-central,auto-server,topology,burst,fairness,path-quality}/*.test.cjs \
  chain/tests/protocol/chain.test.cjs chain/tests/service/service.test.cjs chain/tests/log/{log.test,incidents}.cjs
RECOVERY_STRICT=1 bash chain/tests/recovery/run.sh
bash chain/tests/root-loss/run.sh
bash chain/tests/geo-route/run.sh
bash chain/tests/auto-server/compile.sh
```

## Surse și contribuții

Pentru poziția după SOS, OpenAI Codex (GPT-6.3 Astra) a reprodus local observația din proba temporară a echipei realizată cu GPT-6.2 Sol pe sursele acestui proiect. Astra a scris aici corecția, scenariile permanente, datele sintetice și ghidul. Pentru extinderea la 120 s, Astra a comparat local cele două versiuni Mesh și a adăugat probele A/B și observațiile de mai sus, fără schimbări în produs. Testele folosesc [contractul completării](../../../tests/late-fix/README.md) și instrumentele de mai jos. Nu depind de proba temporară.

Cerințele sunt ale lui Radu. OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect modificarea clientului, scenariile, datele fictive și ghidul și a rulat probele. Folosim [ChainService](../../src/ChainService.java), [clasele Android](../../../android/src/), [terminalele Mesh](../../../web/mesh.js) și [DeskWire](../../../network/mac/radio/DeskWire.h). [Topologia](../topology/README.md) furnizează dublurile Android și ceasul, iar [proba de reconectare](../recovery/README.md) furnizează câmpul radio, gazda, stația Mac simulată și puntea JNI. Interfața, Android, CoreBluetooth și întârzierile sunt simulate. Nu am folosit date de control sau biblioteci externe noi.

Unelte locale fără redistribuire · Android SDK Platform 33 revizia 3 și Build Tools 34.0.0 (Android SDK License), Eclipse Temurin OpenJDK 17.0.21+9 cu Java 8 și JNI (GPLv2 cu Classpath Exception), Node.js 26.14.0 (MIT și licențele componentelor incluse), OpenSSL 3.5.9 (Apache-2.0), GCC 13.3.0 (GPLv3+ și GCC Runtime Library Exception unde se aplică), GNU Bash 5.2.21 și coreutils 9.4 (GPLv3+).
