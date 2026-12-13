# Voost · Probă BLE cu două aparate

**Exercițiu cu SOS-uri fictive.** Sunmi V2 (API 25) grupează terminalele A și B și dispeceratul. Motorola (API 37) trebuie să retransmită fiecare cerere și fiecare răspuns. O rundă completă înseamnă două cereri, două primiri și o preluare, fiecare cu dus și întors prin radio. Dacă scoți releul din probă, Sunmi nu poate deschide singură cazurile.

## Compilare și pornire

Din acest director, pe Linux, rulează `./test.sh` și `./build.sh`. Prima comandă simulează ambele aparate, fără ADB. A doua produce doar `build/ble-hop-unsigned.apk` și îi afișează SHA-256. Pentru build folosește JDK 17, Android SDK Platform 33 și Build Tools 34.0.0. Testele folosesc și Node.js și Python 3. Căile implicite și variabilele `JAVA_HOME`, `ANDROID_HOME`, `ANDROID_SDK_ROOT`, `ANDROID_API` și `BUILD_TOOLS` apar în [script](build.sh).

Responsabilul semnează local o copie și o instalează pe ambele aparate. Variabilele locale `M` și `S` selectează țintele ADB, iar `APK` indică **exemplarul semnat**. Nu activa trasarea comenzilor. Lasă Bluetooth pornit, ecranele deblocate și aplicația în prim-plan. Pe Sunmi activează și comutatorul de localizare pentru scanarea Android 7.1. Aplicația nu citește poziția.

```bash
adb -s "$M" install -r -g "$APK"
adb -s "$S" install -r -g "$APK"
ANDROID_SERIAL="$M" ./hop.py relay
# După „releu activ” pe Motorola
export ANDROID_SERIAL="$S"
./hop.py A 2
./hop.py B 2 --warm
# Mută aparatele de la 2 la 5 metri pentru seria următoare
./hop.py series 5 --repeat 2
./hop.py stop
ANDROID_SERIAL="$M" ./hop.py stop
```

Așteaptă **releu activ** pe Motorola. După A verifică două cazuri, **Alertă preluată** pe A și **Alertă primită** pe B. După B stările se inversează. Pe ecran, **Trimite SOS A și B** deschide o rundă manuală. Așteaptă ambele primiri și apasă **Preiau A** sau **Preiau B**. La fiecare rundă se schimbă cazurile și cheile. Oprirea închide legătura. Ieșirea din prim-plan oprește proba.

Dacă instalezi fără `-g`, acordă [permisiunile Bluetooth](https://developer.android.com/develop/connectivity/bluetooth/bt-permissions) potrivite rolului. Pe Android 12+ acordă `BLUETOOTH_CONNECT` pe ambele aparate, `BLUETOOTH_ADVERTISE` pe releu și `BLUETOOTH_SCAN` pe client. Pe API 25–30, `BLUETOOTH` și `BLUETOOTH_ADMIN` sunt declarate în manifest. Pentru scanare acordă clientului `ACCESS_FINE_LOCATION`. De exemplu, pe Sunmi folosește `adb -s "$S" shell pm grant ro.voost.blehop android.permission.ACCESS_FINE_LOCATION`. Pachetul separat `ro.voost.blehop` nu are INTERNET, stocare partajată, acces la stația live sau servicii externe.

## Ce compari

`./hop.py series 5` rulează opt runde la distanța declarată de 5 metri. Alege A apoi B la rece, A apoi B la cald, apoi repetă cu cererea de prioritate mare. Variază un singur parametru odată. Un control simplu cu releul oprit este `./hop.py A 5 --timeout 5000`. La expirare fără legătură trebuie să rămână zero cazuri și ambele primiri neconfirmate.

Vezi [timpii, interpretarea PHY și comenzile ADB directe](PROBE.md). Pe API 25 citește PHY negociat din jurnalul Motorola. USB servește exclusiv pentru instalare, comenzi și observarea rezultatelor. Lasă un singur releu de laborator activ și verifică pe Motorola că ambele contoare cresc cu cinci pachete la o rundă reușită fără pierderi.

## Descoperire Coded la rece

Poate clientul să găsească releul direct la distanța aleasă și să încheie acolo schimbul A/B? Pentru această probă opțională folosește **două aparate Android cu API 26+**, ambele cu suport declarat pentru LE Coded și anunțuri extinse. Pe clientul modern sunt grupate A, B și dispeceratul. Releul rulează aceeași aplicație de laborator. Păstrează Sunmi API 25 pentru proba obișnuită de mai sus.

Pune aparatele la distanța declarată **înainte de pornire**. Oprește alte legături între ele. Nu le apropia pentru conectare. Folosește variabilele locale `R` pentru releu și `C` pentru client. Aici 5 înseamnă o distanță aleasă ca exemplu, în metri.

```bash
ANDROID_SERIAL="$R" ./hop.py relay --coded-discovery
# Așteaptă pe releu mesajul „releu=activ anunț=extins”
ANDROID_SERIAL="$C" ./hop.py A 5 --coded-discovery
# Lasă cel puțin 7 s între pornirile scanărilor
ANDROID_SERIAL="$C" ./hop.py B 5 --coded-discovery
ANDROID_SERIAL="$C" ./hop.py stop
ANDROID_SERIAL="$R" ./hop.py stop
```

În prima rundă verifică două primiri și preluare numai pe A. În a doua, numai B trebuie să confirme preluarea. Fiecare rundă închide legătura. Cu `./hop.py series 5 --coded-discovery` pe client obții patru runde la rece, A și B la prioritatea implicită, apoi A și B cu prioritate mare cerută. Opțiunea exclude `--warm`, `--phy 1M` și `--phy 2M`.

Pentru control pornește din nou releul fără opțiune. Cu `--coded-discovery` pe client, un anunț obișnuit trebuie să lase zero cazuri. Revino apoi la comenzile obișnuite pe ambele aparate. Butoanele și [lanțul cu mai multe relee](../ble-route/README.md) păstrează traseul implicit. **`--phy Coded` folosit singur** cere preferința abia după descoperirea obișnuită. Un succes în acel mod verifică schimbul A/B. Consultă [dovezile pentru proba la rece](PROBE.md#ce-a-raportat-android-la-descoperirea-coded) înainte de orice concluzie despre Coded.

## Probe, surse și limite

[Proba JVM](tests/Probe.java) execută activitatea, clientul și releul pe [dubluri Android](tests/doubles.cjs) cu ceas virtual. Am verificat 48 de runde A/B la rece și la cald, implicit și cu cerere de prioritate mare, pe combinații de API 25, 26, 33 și 37. Separat am verificat lipsa releului, notificări pierdute, expirarea, preluarea manuală, oprirea, pachete modificate, repetate sau din altă rundă. [Probele Python](tests/test_hop.py) înlocuiesc ADB. **Nicio măsurătoare fizică** în aceste teste. Validarea pe hardware, semnarea și instalarea îi revin responsabilului. O probă de cameră nu stabilește raza într-o mulțime.

Pentru descoperirea Coded, [dublurile suplimentare](tests/coded.cjs) permit valori diferite pentru cerere, raportul scanării și legătură. Am verificat pe JVM ambele alegeri pe API 26 → 33 și 37 → 26 simulate, lipsa capabilităților sau a permisiunii, anunțuri incompatibile ori vechi, refuzul, schimbarea PHY într-un singur sens, lipsa citirilor, pierderea ultimei notificări și revenirea.

Au trecut cele 8 teste Python cu ADB înlocuit, inclusiv citirea celor patru rezultate A/B Coded produse de JVM. Am repetat A și B la rece și la cald pe API 25 simulat după eliminarea claselor `AdvertisingSet*` din mediul de test. Au trecut și [testele de compatibilitate](../ble-route/test.sh) cu 32 de scenarii de traseu și 8 probe cu terminalul grupat.

**Observația separată din emulator.** În proba comunicată de coordonator pe două instanțe Android 13 API 33 cu `netsimd` comun, anunțul extins a fost acceptat. Clientul nu a primit niciun raport al scanării filtrate. A și B au expirat fiecare după 10 s la `a17ea7c` și după 12 s la `ee5b8a0`, fără conexiune, cazuri sau confirmări. La `ee5b8a0` controlul cu anunț obișnuit a trecut în ambele runde, cu 10 intrări și 10 retururi în total. Cauza lipsei rapoartelor rămâne necunoscută. **Descoperirea Coded pe aparate fizice, raza și acoperirea într-o mulțime rămân neverificate.**

Cerințe de la Radu. OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect aplicația de laborator, controlul ADB, scenariile fictive, testele și ghidul. Extensia pentru descoperire Coded a pornit de la `a58f171`. Reutilizăm din acest repo, baza `81f7f41`, [Frame](../../android/src/Frame.java), [CentralChannel](../../android/src/CentralChannel.java) și [BleRelayProtocol](../../android/src/BleRelayProtocol.java) cu pachetul schimbat la compilare. Doar testele folosesc [simulatorul topologiei](../../chain/tests/topology/). Nu adăugăm biblioteci externe în APK.

Pentru extensie am verificat semnăturile și constantele publice din `android.jar`, Android SDK Platform 33 revizia 3, cu `javap` și prin compilare. Am consultat documentația Android Developers pentru [anunț](https://developer.android.com/reference/android/bluetooth/le/AdvertisingSetParameters.Builder), [scanare](https://developer.android.com/reference/android/bluetooth/le/ScanSettings.Builder), [raport](https://developer.android.com/reference/android/bluetooth/le/ScanResult), [conectare](https://developer.android.com/reference/android/bluetooth/BluetoothDevice) și [PHY pe legătură](https://developer.android.com/reference/android/bluetooth/BluetoothGatt), API 26–33, [licența documentației](https://developer.android.com/license) Apache 2.0 cu excepțiile indicate acolo. Nu am preluat cod din exemple. Datele radio din testele JVM sunt fictive, create aici.

Instrumente locale fără redistribuire — Android SDK Platform 33 și Build Tools 34.0.0 (Android SDK License), Eclipse Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception), Bash 5.2.21, GNU sed 4.9 și coreutils 9.4 (GPLv3+), Info-ZIP Zip 3.0 (Info-ZIP License), Node.js 26.14.0 (MIT și licențele componentelor incluse), Python 3.12.3 (PSF License Version 2). Comenzile pentru aparate folosesc ADB din Android SDK Platform Tools.
