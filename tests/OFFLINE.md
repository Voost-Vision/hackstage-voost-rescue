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

## Cerințe

- Linux cu Bash 4 sau mai nou (`globstar`), utilitarele uzuale de shell, Node.js cu Web Crypto global, `fetch` și `node --test`, Python 3 cu `unittest` și un compilator C11 (`cc`) și un JDK 17 cu `java`, `javac`, `keytool` și antetele JNI. JDK-ul se caută în `JAVA_HOME`, apoi în `~/.local/opt/jdk-17.0.21+9`, apoi în `PATH`. Un `JAVA_HOME` explicit trebuie să indice un JDK valid.
- Permite porturi temporare pe `127.0.0.1`, scriere în copia de lucru și execuție în directorul temporar (`TMPDIR` sau `/tmp`). Probele își creează și șterg propriile clase, profiluri și jurnale. Pot rămâne directoare `build/` goale.
- Pentru `--browser`, folosește un executabil local Chrome sau Chromium cu mod headless. Poți indica o cale absolută prin `CHROME`. Implicit sunt căutate, în ordine, `google-chrome`, `chromium` și `chromium-browser`. Dacă lipsește browserul cerut, comanda eșuează.

## Ce rulează

| Grup | Probe incluse |
| --- | --- |
| Node și Java | `tests/mesh.test.cjs`, `BleRelay`, `Central`, `RelayChoice`, [receptorul desktop](../desktop/tests/receiver.test.cjs), `lab/*.test.mjs`, `hall/formulas.test.mjs`, [lanțul](../chain/tests/protocol/chain.test.cjs), [recuperarea serviciului](../chain/tests/service/README.md) și [jurnalul](../chain/tests/log/README.md), inclusiv `incidents.cjs`. |
| Alegerea traseului și cozile | [Selecția de pe telefon și tablete](../chain/tests/auto-central/README.md), [ramurile](../chain/tests/auto-server/README.md), [ordinea tabletelor](../chain/tests/topology/README.md), rafale, echitate, semnal variabil, [latență](latency/README.md), [răspuns imediat](../network/fast/README.md), [Mac BLE](../network/mac/radio/README.md) și modelele pentru sală și reluare. |
| JVM cu aserțiuni active | `Frames`, `Combined`, `NetworkRouteTest`. Dacă există `chain/wireless/hub/tests/HotspotTest.java`, se compilează și simularea hotspotului cu dublurile Android și serverul fictiv. |
| Ecran și revenire | [Semnal luminos](../chain/tests/signal/README.md), [recuperare A/B](../chain/tests/recovery/README.md) în modul strict, cu JNI și coada C a stației. |
| Repaus și reconectare | [Stația Mac](../network/mac/radio/resume/README.md), [telefonul și intermediarul](../chain/tests/central-resume/README.md), [intrarea Bluetooth](../chain/tests/relay-health/README.md), [25 de minute simulate](../chain/tests/desk-idle/README.md) și [încercarea unică de revenire pe T1](../chain/tests/t1-recovery/README.md). |
| HTTP pe același calculator | [Testele stației](../network/test_network.py) pornesc și `test_e2e.cjs`. `ios/Network/Tests/exercise.cjs --server-only` exercită stația prin Node, fără clientul Swift. |
| Python | Fișierele `test*.py` din `chain/collect`, `chain/report`, `chain/timing`, `tests/devices/{chain,auto,readiness,signal}`, `chain/wireless` și `chain/wired`, inclusiv subdirectoare. Ultimele două grupuri sunt opționale. [Cititorul wireless](../chain/wireless/reader/test_read.py) folosește jurnale fictive. |
| Numai cu `--browser` | `network/test_browser.cjs` prin suita Python, [reluarea consolei](../network/mac/relaunch/README.md), [harta și lista cu 1.000 de cazuri](../network/mac/continuity/README.md), apoi `tests/ui/{simulator,location,orbit}.test.mjs`, toate `tests/ui/range*.test.mjs`, probele SOS, [revenirea directă la SOS](next-trial/README.md), desktop, sală, traseu automat, fereastra pentru mentori și [reluarea](../presentation/replay/README.md). |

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

## Surse și contribuții

OpenAI Codex a scris în acest proiect [scriptul](run.sh) și ghidul la cererea lui Radu, pe baza [scenariului](../docs/PROMPT.md), a [deciziei despre confirmări](../docs/adr/0001-primire-si-preluare.md), a probelor din tabel și a documentației lor. Datele fictive provin din aceste suite. [Harta opțională](../network/mac/README.md#verificare-și-surse) are propriul inventar de date și biblioteci.

Mediul de verificare a folosit GNU Bash 5.2.21 și GNU coreutils 9.4 (GPLv3 sau ulterior), Node.js 26.14.0 (MIT și licențele componentelor incluse), CPython 3.12.3 (PSF License Version 2), Eclipse Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception), GCC 13.3.0 (GPLv3 sau ulterior și excepția GCC Runtime Library unde se aplică) și Google Chrome 158.0.8127.107 (licența Google Chrome). Executabilele rămân instalate local.
