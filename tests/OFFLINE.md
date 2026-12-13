# Probe locale pentru Voost Rescue Mesh

Din rădăcina proiectului, alege o singură comandă.

```sh
./tests/run.sh             # modul minimal, echivalent cu --minimal
./tests/run.sh --browser   # aceleași probe plus interfața în Chrome local
```

O rulare reușită se încheie cu `OK` și numele modului. Fiecare grup afișează rezultatele proprii. La prima comandă eșuată, scriptul se oprește cu un cod nenul. Liniile `OMIS` arată ce a rămas în afara probei. În modul minimal, `network/test_network.py` raportează și un `skipped` pentru pagina consolei, chiar dacă ai deja variabila `CHROME` definită.

## Proba de urmărit pe ambele telefoane

A și B trimit din același loc fictiv. Dispeceratul primește două alerte. În pauza legăturii, operatorul preia un singur caz. Ambele telefoane simulate arată doar primirea până la întoarcerea confirmării.

| Alegerea operatorului | Telefon A după reconectare | Telefon B după reconectare | Dispecerat |
| --- | --- | --- | --- |
| Doar A | Preluare confirmată | Primire confirmată | 2 cazuri, 1 preluat |
| Doar B | Primire confirmată | Preluare confirmată | 2 cazuri, 1 preluat |

Caută în ieșire `preluare doar A` și `preluare doar B`. [Proba de protocol](../chain/tests/protocol/README.md) repetă ambele alegeri cu unul, două și trei relee, inclusiv cu rolurile grupate. O confirmare pe slotul greșit, o copie sau un răspuns întârziat nu trebuie să schimbe rezultatul. În Chrome, [simulatorul](ui/simulator.test.mjs) verifică pauza și revenirea pentru A, iar [proba pentru B](ui/range.test.mjs) citește ambele stări și numărul cazurilor.

## Poziția care apare după SOS

Pentru a rula numai [proba dintre telefoane și hartă](late-flow/flow.test.mjs), folosește din rădăcina proiectului un Chrome local (`google-chrome` sau calea din `CHROME`), Node.js, Python 3 și JDK 17.

```sh
node --test tests/late-flow/flow.test.mjs
```

În fiecare rundă, Chrome deschide două pagini de participant, [consola de recepție](../network/console.js) la `/mentor` și [harta](../network/mac/board.js) la `/harta`, în profiluri temporare separate. [Stația](late-flow/station.py) alege un port liber pe `127.0.0.1`. Servește întotdeauna varianta fără străzi, inclusiv când există un pachet de hartă pe calculator.

1. A ține apăsat **SOS** două secunde. B folosește Enter pe **SOS**, apoi Enter pe confirmarea din dialog. Ambele alerte pleacă imediat fără punct. Operatorul vede două cazuri noi, fără mesaj despre lipsa poziției.
2. Telefonul pe care operatorul îl va lăsa în așteptare obține un punct înainte de primirea alertei la stație. Când apare completarea pe hartă, selecția operatorului rămâne pe celălalt caz.
3. Operatorul preia doar cazul selectat. Numai telefonul ales confirmă preluarea. Pe acesta punctul apare după preluare, pe aceeași legătură.
4. Pentru fiecare punct, prima confirmare se pierde. Telefonul repetă automat același pachet. Proba deschide **Jurnal SOS** pe fiecare telefon și verifică separat ora pregătirii și apariția confirmării numai după răspunsul propriu. La final, ambele puncte sunt confirmate, un caz nou rămâne deschis și celălalt este preluat.

Proba repetă alegerea A și alegerea B, întâi cu lista goală, apoi cu șase cazuri deja preluate. Verifică pe fiecare fișă punctul fictiv, precizia și întârzierea afișată. Nu scrie în raport coordonate, coduri de asociere, pachete sau identificatori de caz.

[Pagina participantului](../web/index.html), [Mesh](../web/mesh.js), [FastBLE](../network/fast/fast.js) și schimbul HTTP al stației rulează din sursele proiectului. [Proba Android](phone-fix/android.cjs) compilează activitatea și extrage scriptul de captură a gestului pentru API 33 simulat. [Punțile de probă](late-flow/bridges.mjs) simulează accesul la GPS și transportul BLE. Chrome generează evenimentele tactile și de tastatură. Proba nu măsoară radioul, senzorii, dialogurile de permisiune sau comportamentul WebView pe aparat.

## Legătura și poziția după o întrerupere

Ambele moduri rulează [proba clientului GATT](../android/CENTRAL.md#un-refuz-temporar-și-două-alerte) și [preluarea A/B prin relee simulate](ble-stability/route.cjs). Verifică separat refuzul temporar al unei scrieri, o deconectare în timpul reîncercării, schimbarea releului și lipsa serviciului la revenire. Scriptul principal ignoră `BLE_CENTRAL_REF` pentru a testa clientul din copia curentă. Pentru comparația cu un client mai vechi, folosește comenzile individuale din ghidul GATT.

Cu `--browser`, [proba de reconectare](late-flow/README.md) controlează ceasul paginii și disponibilitatea canalului. După confirmarea primirii, punctul pregătit trebuie să poată pleca la reconectare, inclusiv la 51 000 ms sau 119 999 ms. O legătură absentă nu consumă încercările punctului. La 30 000 ms se închide căutarea. La 120 000 ms [se oprește și expedierea](../docs/adr/0006-punctul-la-reconectare.md). Doar răspunsul stației pentru punctul propriu îi confirmă salvarea.

## Cerințe

- Linux cu Bash 4 sau mai nou (`globstar`), utilitarele uzuale de shell, Node.js cu Web Crypto global, `fetch`, `node --test` și `--test-skip-pattern`, Python 3 cu `unittest` și un compilator C11 (`cc`) și un JDK 17 cu `java`, `javac`, `keytool` și antetele JNI. JDK-ul se caută în `JAVA_HOME`, apoi în `~/.local/opt/jdk-17.0.21+9`, apoi în `PATH`. Un `JAVA_HOME` explicit trebuie să indice un JDK valid.
- Git este opțional. Din ZIP, fără istoric, două [comparații](late-fix/compat.test.cjs) pot lipsi. Scriptul marchează cu `OMIS` comparația cu Mesh și FastBLE din `4365acd`. Node marchează separat `Lipsește istoricul Git local pentru 675c8eb` la comparația pentru revenirea la 51 s. Probele cu versiunea curentă și cu trei relee Android simulate rulează și fără Git. Scriptul nu descarcă istoricul.
- Permite porturi temporare pe `127.0.0.1`, scriere în copia de lucru și execuție în directorul temporar (`TMPDIR` sau `/tmp`). Probele își creează și șterg propriile clase, profiluri și jurnale. Pot rămâne directoare `build/` goale.
- Pentru `--browser`, folosește un executabil local Chrome sau Chromium cu mod headless. Poți indica o cale absolută prin `CHROME`. Implicit sunt căutate, în ordine, `google-chrome`, `chromium` și `chromium-browser`. Dacă lipsește browserul cerut, comanda eșuează.

## Ce rulează

| Grup | Probe incluse |
| --- | --- |
| Poziția după SOS | Toate probele [`tests/late-fix/*.test.cjs`](late-fix/README.md), cu excepția istorică descrisă mai sus, și [selecția pe harta simulată](../network/mac/maps/tests/selection.test.cjs). |
| Node și Java | `tests/mesh.test.cjs`, `BleRelay`, `Central`, `RelayChoice`, [receptorul desktop](../desktop/tests/receiver.test.cjs), `lab/*.test.mjs`, `hall/formulas.test.mjs`, [lanțul](../chain/tests/protocol/chain.test.cjs), [recuperarea serviciului](../chain/tests/service/README.md) și [jurnalul](../chain/tests/log/README.md), inclusiv `incidents.cjs`. |
| Alegerea traseului și cozile | [Selecția de pe telefon și tablete](../chain/tests/auto-central/README.md), [ramurile](../chain/tests/auto-server/README.md), [ordinea tabletelor](../chain/tests/topology/README.md), rafale, echitate, semnal variabil, [latență](latency/README.md), [răspuns imediat](../network/fast/README.md), [Mac BLE](../network/mac/radio/README.md) și modelele pentru sală și reluare. |
| JVM cu aserțiuni active | `Frames`, `Combined`, `NetworkRouteTest`. Dacă există `chain/wireless/hub/tests/HotspotTest.java`, se compilează și simularea hotspotului cu dublurile Android și serverul fictiv. |
| Ecran și revenire | [Semnal luminos](../chain/tests/signal/README.md), [recuperare A/B](../chain/tests/recovery/README.md) în modul strict, cu JNI și coada C a stației. |
| Repaus și reconectare | [Stația Mac](../network/mac/radio/resume/README.md), [telefonul și intermediarul](../chain/tests/central-resume/README.md), [intrarea Bluetooth](../chain/tests/relay-health/README.md), [25 de minute simulate](../chain/tests/desk-idle/README.md) și [încercarea unică de revenire pe T1](../chain/tests/t1-recovery/README.md). |
| HTTP pe același calculator | [Testele stației](../network/test_network.py) pornesc și `test_e2e.cjs`. `ios/Network/Tests/exercise.cjs --server-only` exercită stația prin Node, fără clientul Swift. |
| Python | Fișierele `test*.py` din `chain/collect`, `chain/report`, `chain/timing`, `tests/devices/{chain,auto,readiness,signal}`, `chain/wireless` și `chain/wired`, inclusiv subdirectoare. Ultimele două grupuri sunt opționale. [Cititorul wireless](../chain/wireless/reader/test_read.py) folosește jurnale fictive. |
| Numai cu `--browser` | `network/test_browser.cjs` prin suita Python, [reluarea consolei](../network/mac/relaunch/README.md), [harta și lista cu 1.000 de cazuri](../network/mac/continuity/README.md), apoi `tests/ui/{simulator,location,orbit}.test.mjs`, toate `tests/ui/range*.test.mjs`, probele SOS, [revenirea directă la SOS](next-trial/README.md), desktop, sală, traseu automat, fereastra pentru mentori și [reluarea](../presentation/replay/README.md). |
| Gest și poziție cu `--browser` | [Captura gestului Android](phone-fix/gesture.test.mjs), [revenirea pe aceeași alertă](phone-fix/renderer.test.mjs), [cele patru runde pe loopback](late-flow/flow.test.mjs) și toate fișierele `tests/ui/sos-late*.test.mjs` prezente. Dacă acestea lipsesc, apare `OMIS`, iar celelalte probe continuă. |

Probele folosesc fișiere locale și HTTP pe loopback. Chrome pornește cu profiluri temporare, rezoluția numelor externe blocată și un proxy inactiv în afara loopback. Testele pentru dispozitive folosesc dubluri pentru ADB. Scriptul pune în fața `PATH` comenzi care blochează `adb` și `ssh` și semnalează o tentativă chiar dacă testul a tratat eroarea. Aceste măsuri acoperă probele cunoscute. Verifică orice test adăugat în directoarele descoperite automat, în special apelurile prin căi absolute sau conexiunile directe.

Nu se instalează pachete, nu se construiesc sau semnează aplicații și nu sunt necesare exporturi generate. Rămân în afara comenzii Swift/Xcode, aparatele, rețelele externe, filmele și evaluarea separată. Timpii din simulare și de pe loopback nu măsoară latența sau acoperirea radio.

## Verificare din 12 decembrie 2026

Am rulat ambele moduri pe sursele din `0493a5d` și pe o copie temporară a surselor de produs din `f19c8d0`, fără exporturi ignorate. Ambele au trecut. Pe a doua versiune au trecut inclusiv `HotspotTest`, cele 22 de probe din grupul Chrome și cele două probe Chrome pornite separat de suita HTTP. În ambele alegeri A/B am observat stările din tabel. Raportul HTTP a indicat zero confirmări greșite și zero cazuri în plus.

Prima versiune nu conținea `HotspotTest`. Niciuna nu conținea `chain/wired`. Pe `5459c22` am repetat doar grupul afectat de schimbarea jurnalului, cu 29 de probe trecute pentru Mesh, protocol și jurnal.

Pe baza `86cbde2` am repetat `--browser` cu [recuperarea serviciului](../chain/tests/service/README.md) inclusă. Au trecut cele 84 de teste din primul grup Node, cele 24 din ultimul, probele Java, HTTP și toate grupurile Python, inclusiv cele 8 pentru [citirea prin al doilea laptop](../chain/wired/README.md). USB, SSH și Bluetooth au fost simulate.

În integrarea pentru Motorola 0.6 am adăugat probele din tabel. Testele pentru pagina împachetată a telefonului servesc resursele din repo în memoria procesului de test. Testul de ecran complet așteaptă și schimbarea etichetei accesibile înainte de a solicita ieșirea, iar cel al receptorului așteaptă încărcarea integrală a paginii.

## SOS geografic și revenire

Proba include [poziția Android](../tests/phone-fix/README.md), [pachetul geografic](geo-packet/README.md), [traseul cu unul și trei relee](../chain/tests/geo-route/README.md) și [întreruperea capătului](../chain/tests/root-loss/README.md). În modul browser, [pagina participantului](ui/sos-fix.test.mjs) și [harta operatorului](../network/test_browser.cjs) folosesc coordonate sintetice. Dacă [pachetul de hartă](../network/mac/README.md#pregătirea-hărții) există deja se verifică și afișarea locală a străzilor. Scriptul nu îl descarcă. Senzorul și radioul sunt simulate.

La integrarea pentru Lanț 0.12, comanda `./tests/run.sh --browser` a trecut cu pachetul de hartă prezent. Grupul inițial a raportat 599 de probe, iar grupul Chrome de la final 75. Separat, între ele, au trecut cele 68 de probe ale clientului, 64 ale releului, 28 de repaus și 48 pe trasee cu poziție. Pentru reluarea consolei au trecut cele trei probe, iar pentru continuitatea afișării au trecut cele patru verificări Python, inclusiv cele patru runde din Chrome. Numerele descriu grupuri din jurnal. Unele probe pornesc alte suite.

## Verificare din 13 decembrie 2026

Cele patru runde pe loopback au trecut în Chrome cu pagina Android BLE cu un singur buton din `e3d1a06`. Doar telefonul ales a afișat preluarea. După repetare, fiecare jurnal a confirmat punctul propriu. În lista cu șase cazuri anterioare au rămas opt cazuri în total, dintre care unul deschis.

Grupul pentru poziția ulterioară și selecția hărții a trecut cu 22 de teste în copia Git și 21 fără istoric. În copia fără Git a trecut și modul minimal.

La `1015adb` am rulat integral `bash tests/run.sh --browser` în copia Git, cu pachetul stradal local. Au trecut cele 22 de probe pentru poziția ulterioară și selecția hărții, cele 682 din grupul general, cele 120 de [recuperare a legăturii](../chain/tests/central-resume/README.md) și cele 147 din ultimul grup Chrome. Acesta include [revenirea pe aceeași alertă](phone-fix/renderer.test.mjs). Au trecut și verificările Java, Python și celelalte grupuri din script. Unele suite rulează în interiorul altora.

Separat, am extras pagina din APK-ul pentru [proba #50](../docs/PROBE.md#un-singur-sos-pe-motorola-și-poziția-pe-mac) și am verificat în Chrome ambele alegeri A/B cu 46 de fișe fictive anterioare, scriptul de gesturi al aplicației și harta stradală locală. În ambele runde, după pierderea primului răspuns pentru punct, stația avea 48 de cazuri, fiecare telefon a confirmat propriul punct și numai cel ales a afișat preluarea. Localizarea și transportul Bluetooth au fost simulate.

La `52c00c1` am rulat integral `bash tests/run.sh --browser`. Au trecut cele 29 de probe pentru poziție și hartă, 750 în grupul general, 132 la [reconectare](../chain/tests/central-resume/README.md) și 169 în ultimul grup Chrome. Au trecut și celelalte grupuri, inclusiv Java și Python. Aceste numere descriu grupuri din jurnal și pot include probe executate de alte suite. În [proba separată cu un releu revenit](../android/CENTRAL.md#când-mai-lipsește-doar-confirmarea-poziției) au trecut 22 de scenarii, dintre care șase verifică punctul după preluare.

În arhiva ZIP din `3ce43ef`, fără istoric Git, au trecut cele 27 de probe independente pentru poziție și hartă. Am verificat și [demonstrația offline](../README.md#încearcă-offline-într-un-minut) în Chrome din arhivă. La ambele alegeri, după reconectare, au rămas două cazuri și numai telefonul ales a primit confirmarea preluării. Transportul și pozițiile au fost simulate.

## Surse și contribuții

OpenAI Codex (GPT-6.3 Astra) a adăugat în proiect proba Chrome pe loopback, punctele fictive, [comanda Enter pentru Chrome](ui/chrome.mjs), integrarea în script și ghidul pe baza [deciziei despre punctul ulterior](../docs/adr/0004-sos-cu-locatie.md) și a [contractului Android](phone-fix/README.md). Proba folosește instrumentele de mai jos și codul proiectului, fără biblioteci sau date externe noi. Pentru comparația istorică am folosit Git 2.43.0 (GPLv2).

OpenAI Codex a scris în acest proiect [scriptul](run.sh) și ghidul la cererea lui Radu, pe baza [scenariului](../docs/PROMPT.md), a [deciziei despre confirmări](../docs/adr/0001-primire-si-preluare.md), a probelor din tabel și a documentației lor. Datele fictive provin din aceste suite. [Harta opțională](../network/mac/README.md#verificare-și-surse) are propriul inventar de date și biblioteci.

Mediul de verificare a folosit GNU Bash 5.2.21 și GNU coreutils 9.4 (GPLv3 sau ulterior), Node.js 26.14.0 (MIT și licențele componentelor incluse), CPython 3.12.3 (PSF License Version 2), Eclipse Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception), GCC 13.3.0 (GPLv3 sau ulterior și excepția GCC Runtime Library unde se aplică) și Google Chrome 158.0.8127.107 (licența Google Chrome). Executabilele rămân instalate local.
