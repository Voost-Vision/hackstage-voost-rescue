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

Dacă instalezi fără `-g`, acordă pe Motorola `BLUETOOTH_CONNECT` și `BLUETOOTH_ADVERTISE`, iar pe Sunmi `ACCESS_FINE_LOCATION`. De exemplu, `adb -s "$S" shell pm grant ro.voost.blehop android.permission.ACCESS_FINE_LOCATION`. Pe Android 12+ în rol de client acordă `BLUETOOTH_CONNECT` și `BLUETOOTH_SCAN`. Pe API 25–30, `BLUETOOTH` și `BLUETOOTH_ADMIN` sunt declarate în manifest. Pachetul separat `ro.voost.blehop` nu are INTERNET, stocare partajată, acces la stația live sau servicii externe.

## Ce compari

`./hop.py series 5` rulează opt runde la distanța declarată de 5 metri. Alege A apoi B la rece, A apoi B la cald, apoi repetă cu cererea de prioritate mare. Variază un singur parametru odată. Un control simplu cu releul oprit este `./hop.py A 5 --timeout 5000`. La expirare fără legătură trebuie să rămână zero cazuri și ambele primiri neconfirmate.

Vezi [timpii, interpretarea PHY și comenzile ADB directe](PROBE.md). Pe API 25 citește PHY negociat din jurnalul Motorola. USB servește exclusiv pentru instalare, comenzi și observarea rezultatelor. Lasă un singur releu de laborator activ și verifică pe Motorola că ambele contoare cresc cu cinci pachete la o rundă reușită fără pierderi.

## Probe, surse și limite

[Proba JVM](tests/Probe.java) execută activitatea, clientul și releul pe [dubluri Android](tests/doubles.cjs) cu ceas virtual. Am verificat 48 de runde A/B la rece și la cald, implicit și cu cerere de prioritate mare, pe combinații de API 25, 26, 33 și 37. Separat am verificat lipsa releului, notificări pierdute, expirarea, preluarea manuală, oprirea, pachete modificate, repetate sau din altă rundă. [Probele Python](tests/test_hop.py) înlocuiesc ADB. **Nicio măsurătoare fizică** în aceste teste. Validarea pe hardware, semnarea și instalarea îi revin responsabilului. O probă de cameră nu stabilește raza într-o mulțime.

Cerințe de la Radu. OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect aplicația de laborator, controlul ADB, scenariile fictive, testele și ghidul. Reutilizăm din acest repo, baza `81f7f41`, [Frame](../../android/src/Frame.java), [CentralChannel](../../android/src/CentralChannel.java) și [BleRelayProtocol](../../android/src/BleRelayProtocol.java) cu pachetul schimbat la compilare. Doar testele folosesc [simulatorul topologiei](../../chain/tests/topology/). Nu adăugăm biblioteci externe în APK.

Instrumente locale fără redistribuire — Android SDK Platform 33 și Build Tools 34.0.0 (Android SDK License), Eclipse Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception), Bash 5.2.21, GNU sed 4.9 și coreutils 9.4 (GPLv3+), Info-ZIP Zip 3.0 (Info-ZIP License), Node.js 26.14.0 (MIT și licențele componentelor incluse), Python 3.12.3 (PSF License Version 2). Comenzile pentru aparate folosesc ADB din Android SDK Platform Tools.
