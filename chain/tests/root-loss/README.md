# Când poate stația să regăsească tableta de capăt?

**Simulare locală pe produsul `a6b4d30091a4ff09fe66a4e3983013e5159dcb4b`.** Pe teren, după o legătură funcțională, Mac și o altă tabletă nu au mai găsit capătul. Lipsește jurnalul capătului. Am reprodus simptomul în condiții impuse, fără a stabili ce s-a întâmplat pe aparate.

Din rădăcina proiectului, pe Linux cu JDK 17, Node.js cu Web Crypto și un compilator C11, rulează [proba](run.sh). Fiecare rundă pornește într-o JVM nouă. Scriptul șterge fișierele temporare la ieșire.

```bash
chain/tests/root-loss/run.sh
ROOT_LOSS_STRICT=1 chain/tests/root-loss/run.sh
```

Prima comandă verifică reproducerea rezultatelor de mai jos, inclusiv blocajele (22/22). A doua cere revenire automată în 120 s și eșuează în 10 din 22 de runde pe această versiune.

## Ce au văzut clienții

A și B trimit prin tabletele L, M și R la stația Mac simulată. După confirmarea primirii pe ambele telefoane, [proba](root-loss.cjs) retrage anunțul și închide serverul GATT al capătului R. [Radioul simulat](RootRadio.java) pierde înregistrările la oprire. La revenire permite aplicației să le refacă. Rămâne pornit serviciul aplicației.

Timpii sunt în **ms simulate de la disponibilitatea completă a radioului**. Prima coloană folosește ceasul de la pornire. Clienții caută UUID-urile serviciului și rutei. Înregistrarea cere abonare și scriere GATT acceptată. O liniuță indică lipsa evenimentului timp de 120 s după revenire.

| Defect injectat la R | Anunț | Văzut de ambii | Mac înregistrat | M înregistrată |
| --- | ---: | ---: | ---: | ---: |
| OFF 5 000–5 400 | — | — | — | — |
| OFF 5 800–6 200 | 1 802 | 1 807 | 1 813 | 3 163 |
| OFF 5 000–20 100 | 1 902 | 1 907 | 1 913 | 3 263 |
| Serviciu pierdut 5 000–20 100, adaptor mereu ON | — | — | — | — |
| OFF 5 000–7 800, server GATT indisponibil până la 8 200 | 1 802 | 1 807 | 1 813 | 3 163 |
| OFF 5 000–7 800, anunțare indisponibilă până la 8 200 | — | — | — | — |

Am repetat prima și a treia situație fără evenimente de deconectare la R, apoi cu ambii clienți plecați cu 100 ms înainte de defect și readuși la revenire. Timpii au rămas aceiași. La pauza scurtă fără evenimente, ultima stare a stației la R era încă `desk_ready`, deși ambii clienți scanau.

- [BleRelay, liniile 193–242](../../../android/src/BleRelay.java#L193) verifică adaptorul la fiecare 2 s. Citirea de la 6 001 ms surprinde doar a doua dintre pauzele de 400 ms. Deconectarea [eliberează clientul](../../../android/src/BleRelay.java#L263) fără să repornească anunțul.
- La 8 001 ms, [redeschiderea](../../../android/src/BleRelay.java#L140) cu `openGattServer() == null` produce `retry`. Cu `getBluetoothLeAdvertiser() == null` produce `unsupported`. În acest ultim caz nu s-a mai verificat adaptorul în fereastra observată.
- **10/20 întreruperi** au permis reconectarea automată. În celelalte 10, după 120 s, am oprit și repornit doar serviciul aplicației pe R. Anunțul a reapărut la +1 ms, Mac s-a înregistrat la +12 ms și M între +1 156 și +1 661 ms de la repornire. În ambele controale fără defect, legăturile au rămas active 300 s fără trafic de alerte, apoi au transportat iar mesaje fără reînregistrare.
- **22/22 verificări A/B** au păstrat două cazuri și o preluare. În timpul întreruperii, operatorul a preluat doar A, apoi doar B în runda pereche. Ambele telefoane au păstrat primirea. Am retrimis explicit aceleași alerte după restabilirea traseului, cu reluare după expirare. Doar telefonul ales a primit preluarea. Cele 10 reporniri manuale sunt incluse.

## Surse și limite

[ChainService](../../src/ChainService.java#L297) în modul `ROOT_BLE`, [BleRelay](../../../android/src/BleRelay.java), [Central](../../../android/src/Central.java), [DeskWire](../../../network/mac/radio/DeskWire.h) și [Mesh.Phone și Mesh.Desk](../../../web/mesh.js) rulează din repo. [Adaptările temporare](doubles.cjs) ating numai dublurile [topology](../topology/README.md) și [recovery](../recovery/README.md). Tabletele folosesc API 25 simulat (Android 7.1.1), telefoanele API 33. CoreBluetooth, întârzierile, pierderea serviciului și operatorul sunt simulate. Nu am măsurat radio fizic, interfața sau ritmul reîncercărilor aplicației.

OpenAI Codex (GPT-6.3 Astra) a scris proba, datele fictive și raportul pentru cerința lui Radu, fără componente externe adăugate. Unelte locale folosite fără redistribuire · Node.js 26.14.0 (MIT și licențele incluse), OpenSSL 3.5.9 (Apache-2.0), Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception), GCC 13.3.0 (GPLv3+ și GCC Runtime Library Exception unde se aplică), GNU Bash 5.2.21 și coreutils 9.4 (GPLv3+).
