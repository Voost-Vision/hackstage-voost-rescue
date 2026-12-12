# Automat · descoperirea traseului și confirmările A/B

**Simulare locală.** Din rădăcina proiectului, cu Node.js cu Web Crypto și JDK 17, rulează toate probele sau doar cele cu etichetele 3–2–1 și B preluat la revenirea capătului.

```sh
node --test chain/tests/topology/topology.test.cjs
TOPOLOGY_TIMES=1 node --test --test-name-pattern='321 preia B · capăt absent' chain/tests/topology/topology.test.cjs
```

[Compilarea](bridge.cjs) caută executabilele în `JAVA_HOME/bin`, implicit în `~/.local/opt/jdk-17.0.21+9/bin`, apoi pe `PATH`. Folosește sursele din copia de lucru. La ieșire șterge directorul temporar creat aici. Repetă comanda pentru resetare. Fiecare rundă are ceas, aplicații, conexiuni, coduri și alerte fictive noi. Proba nu cere Android SDK, rețea sau aparate.

## Cum se citește o rundă

Pozițiile fizice sunt **L** lângă telefon, **M** la mijloc și **R** la capăt. În `321`, L are eticheta 3, M are 2 și capătul R are **1**. Sufixul `linie MRL` arată ordinea pornirii, independentă de etichete. Telefoanele pornesc primele. X este un alt telefon, vizibil tuturor la −20 dBm, care anunță un serviciu fără legătură cu Voost. Verificăm că filtrul de scanare îl elimină.

- `echo` pornește un singur client Android P pentru A, B și dispeceratul de probă. Cererea ajunge prin tablete la capăt și se întoarce la dispeceratul de pe P. Răspunsul parcurge din nou traseul dus-întors.
- `desk` pornește două aplicații Android separate, A și B, către același L. Capătul folosește setarea USB. O dublură în memorie face legătura dintre acesta și dispecerat, fără conexiune IP. Răspunsul se întoarce la clientul de origine.

[Scenariile](topology.test.cjs) combină cele șase permutări ale etichetelor, ambele moduri și ambele alegeri ale operatorului cu următoarele 12 situații.

| Situație | Variante | Ce trebuie observat |
| --- | ---: | --- |
| Linie L–M–R | 6 | Toate ordinele de pornire la intervale de 1,5 s. M se înregistrează la R, apoi L la M. Ambele alerte parcurg L–M–R. |
| Scurtătură L–R | 2 | L găsește M la −45 dBm și R la −57 dBm. La egalitate după penalizarea de 12 dB câștigă R, indiferent dacă apare primul (`first`) sau ultimul (`last`). Traficul ocolește M. |
| Legătură directă slabă | 2 | Cu R la −58 dBm, L alege M în ambele ordini de descoperire. Verificăm trecerea prin M. |
| Capăt absent și revenire | 1 | În 15 s, fără R, nicio intrare, niciun caz și nicio confirmare. După pornirea lui R, ambele alerte primesc răspuns. Oprim R și verificăm retragerea celor trei anunțuri. Operatorul preia un caz în pauză. Încă 15 s ambele telefoane păstrează doar primirea. La repornirea lui R se refac automat legăturile. |
| Răspuns de scanare absent | 1 | R este pornit. M vede UUID-ul serviciului, dar timp de 15 s lipsește UUID-ul rutei. M și L nu publică intrări. După ce M vede și răspunsul de scanare se formează calea. |

A și B trimit de la același reper. La prima livrare ambele telefoane confirmă primirea. Operatorul preia doar cazul indicat în numele probei. Repetăm cererile în ordinea B, A și verificăm separat autentificarea ambelor răspunsuri, identificatorii, prima oră de primire și preluarea exclusiv pe telefonul ales. Dispeceratul trebuie să păstreze două cazuri distincte, unul preluat.

## Ce se execută

[Driver](radio/Driver.java) încarcă produsul separat pentru fiecare aparat, într-o singură JVM. Fiecare are propriile câmpuri statice pentru serviciul curent și limitarea scanărilor. [Adaptorul](app/DeviceApp.java) pornește [ChainService](../../src/ChainService.java) prin `configureAuto` și `onStartCommand`. Clientul [Central](../../../android/src/Central.java), inclusiv `AutoRoute`, [RelayChoice](../../../android/src/RelayChoice.java), [CentralChannel](../../../android/src/CentralChannel.java), [BleRelay](../../../android/src/BleRelay.java), [BleRelayProtocol](../../../android/src/BleRelayProtocol.java) și [Frame](../../../android/src/Frame.java) sunt clasele din produs. [Radio.Events](../../../android/src/Radio.java) este interfața clientului. [Mesh.Phone și Mesh.Desk](../../../web/mesh.js) creează și verifică pachetele cu Web Crypto.

[Scanerul simulat](radio/BluetoothDevice.java) transmite UUID-urile publicate de fiecare instanță reală de `BleRelay`, în limitele grafului. [Clientul GATT](radio/BluetoothGatt.java) descoperă caracteristicile și descriptorul oferite de [server](radio/BluetoothGattServer.java). Scrierile și notificările circulă fragment cu fragment. Urmărim ce vecin a ales aplicația, octeții înregistrării acceptate, calea anunțată după acceptare și adâncimea raportată. Pentru fiecare slot verificăm și ordinea tabletelor la primirea cadrelor și la punerea lor în coada de retur. Numai confirmarea autentificată la terminal dovedește că a sosit răspunsul. Nicio comandă a probei nu poate stabili părintele sau injecta o stare de conectare.

[API-urile Android](android.cjs), [ceasul și cozile](radio/Looper.java), activitatea, jurnalul și `NetworkRoute` sunt simulate. Ramurile executate corespund API 25 pentru tablete și API 33 pentru telefoane. Simulăm reîncercările terminalelor la 1,5 s și la observarea reconectării. Procesăm evenimentele la pași de 100 ms în așteptarea legăturii și la schimbul cu terminalele. După pornirea ultimului vecin necesar permitem 6 s pentru formarea traseului.

## Rezultate locale

Cu clientul Android 0.6, am activat alegerea automată în `desk` pentru ambele telefoane. Au trecut **288/288** de probe. În cele 144 cu dispecerat separat, prima primire a venit după 4 800 sau 6 200 ms, după 18 200 ms cu capăt absent și după 18 210 ms cu răspuns de scanare lipsă. La preluarea cu capătul oprit, telefonul ales a aflat după 18 200 ms. În celelalte probe, după 200 ms. Diferența de 200 ms față de clientul anterior include fereastra de 180 ms rotunjită la pasul simulării. Modul `echo` păstrează clientul de măsurare. Legătura finală cu dispeceratul este în memorie. Pentru o stație BLE separată vezi [proba de revenire](../recovery/README.md).

### Referința anterioară

Cu probele din `6b7edc6a2c59e73c6993809e51ff809757adfaa4` am obținut **288/288** pe fiecare dintre cele două versiuni de produs, `ca48247991695214028326fbc73cc98d4d07b9fb` și `412addd5f316e14f3a8bb42627fad0b8f95c021e`. Pe fiecare versiune au fost 96 de runde cu eticheta 1 la capăt. În toate rundele, după formarea căii, A și B au primit confirmarea primirii. Au rămas două cazuri și numai participantul ales a primit confirmarea preluării. Nicio alertă fără răspuns la final.

`TOPOLOGY_TIMES=1` raportează separat timpul de la trimitere până la confirmarea primirii pentru A și B, intervalul de la primirea la dispecerat până la acțiunea operatorului și timpul de la acea acțiune până la confirmarea preluării pe telefonul ales. Toate includ pauzele prevăzute de scenariu și rotunjirea la pasul simulării.

| Runde pe versiune | Primire A și B | Operator | Preluare pe telefon |
| ---: | ---: | ---: | ---: |
| 144 | 4 600 ms | 1 600 ms | 200 ms |
| 96 | 6 000 ms | 1 600 ms | 200 ms |
| 24 cu capăt absent | 18 000 ms | 1 610 ms | 18 000 ms |
| 24 fără răspuns de scanare la început | 18 010 ms | 1 600 ms | 200 ms |

Am verificat și sensibilitatea probei pe `412addd`. Într-o copie temporară a testului am schimbat exclusiv așteptarea pentru −57 dBm din R în M. Proba `desk 231 preia B · scurtătură last` a eșuat la alegerea părintelui lui L, cu R observat și M așteptat. Această verificare separată nu intră în total.

Pentru repetarea pe o versiune fixă, într-un Bash din rădăcina proiectului, alege `rev=412addd` sau `rev=ca48247`. Comenzile folosesc numai obiecte Git locale.

```bash
(
  set -euo pipefail
  rev=412addd
  tmp=$(mktemp -d chain/tests/topology/.snapshot-XXXXXX)
  trap 'rm -rf "$tmp"' EXIT
  git archive "$rev" chain/src/ChainService.java web/mesh.js \
    android/src/{Central,CentralChannel,RelayChoice,Radio,Frame,BleRelay,BleRelayProtocol}.java | tar -xf - -C "$tmp"
  git archive 6b7edc6 chain/tests/topology | tar -xf - -C "$tmp"
  TOPOLOGY_TIMES=1 node --test "$tmp/chain/tests/topology/topology.test.cjs"
)
```

## Limite

Presupunem că Android furnizează împreună UUID-urile din anunț și răspunsul de scanare, cu excepția probei de răspuns absent. Emitem observații la pornirea scanării sau a anunțului și la reapariția răspunsului. Legăturile au semnal prescris, operații serializate și întârzieri sintetice. Se verifică topologiile din tabel. Nu se măsoară latența ori acoperirea reală, coexistența radio pe Sunmi, concurența firelor, permisiunile, repausul, interfața, stocarea sau transportul HTTP/USB. Telefonul rămâne lângă L pe durata fiecărei probe.

## Surse și contribuții

Cerințele sunt ale echipei coordonate de Radu. Sursele de produs sunt cele indicate mai sus, împreună cu [contractul de transport](../../../docs/TRANSPORT.md), [descrierea modului Automat](../../README.md), [alegerea părintelui](../auto-central/README.md) și [formatul anunțului](../auto-server/README.md). OpenAI Codex (GPT-6.3 Astra) a scris aici dublurile, puntea, scenariile, datele fictive și documentația. Nu am importat cod, date sau biblioteci externe. Am folosit bibliotecile standard din Node.js 26.14.0 (MIT și licențele componentelor incluse) și Eclipse Temurin OpenJDK 17.0.21+9 cu `--release 8` (GPLv2 cu Classpath Exception).

Pentru extragerea locală a versiunilor am folosit Git 2.43.0 (GPLv2), GNU Bash 5.2.21, GNU tar 1.35 și GNU coreutils 9.4 (GPLv3 sau ulterior).
