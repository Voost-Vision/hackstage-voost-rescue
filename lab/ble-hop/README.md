# Voost · Probă BLE cu două aparate

**Exercițiu cu SOS-uri fictive.** Sunmi V2 (API 25) grupează terminalele A și B și dispeceratul. Motorola (API 37) trebuie să retransmită fiecare cerere și fiecare răspuns. O rundă completă înseamnă două cereri, două primiri și o preluare, fiecare cu dus și întors prin radio. Dacă scoți releul din probă, Sunmi nu poate deschide singură cazurile.

## Compilare și pornire

Pe Linux, din acest director, rulează `./test.sh` pentru proba offline cu JDK 17, Node.js și Python 3. Pentru compilare setează `JAVA_HOME` la JDK 17 și `ANDROID_HOME` la rădăcina SDK-ului care conține directoarele `platforms` și `build-tools`. Ambele variante păstrează **minimul API 25** pentru Sunmi și același pachet `ro.voost.blehop`.

| Variantă | Comandă | APK nesemnat |
| --- | --- | --- |
| Android 16 · compilare și țintă 36 | `ANDROID_API=36 BUILD_TOOLS=36.0.0 ./build.sh` | `build/ble-hop-api36-unsigned.apk` |
| Android 13 · compilare și țintă 33 | `ANDROID_API=33 BUILD_TOOLS=34.0.0 ./build.sh` | `build/ble-hop-unsigned.apk` |

Pentru proba Android 16 alege explicit **36**. Fără variabile de versiune, [configurația comună](sdk.sh) caută mai întâi platforma 36 și AAPT2 din Build Tools 36.0.0, apoi varianta 33. Caută în `ANDROID_HOME`, în lipsa lui în `ANDROID_SDK_ROOT`, apoi în `$HOME/.local/opt/android-sdk`. O versiune cerută explicit și absentă oprește compilarea. [Scriptul](build.sh) verifică alinierea și cele trei niveluri API din APK, apoi afișează numele și SHA-256. Pe calculator poți păstra ambele fișiere. Pe același telefon se instalează o singură variantă.

Responsabilul semnează local o copie și o instalează pe ambele aparate. Variabilele locale `M` și `S` selectează țintele ADB, iar `APK` indică **exemplarul semnat**. Nu activa trasarea comenzilor. Lasă Bluetooth pornit, ecranele deblocate și aplicația în prim-plan. Pe Sunmi activează și comutatorul de localizare pentru scanarea Android 7.1. Aplicația nu citește poziția.

```bash
adb -s "$M" install -r "$APK"
adb -s "$S" install -r "$APK"
ANDROID_SERIAL="$M" ./hop.py relay
# Acceptă permisiunile pe Motorola și așteaptă „releu activ”.
export ANDROID_SERIAL="$S"
# La prima rundă, acceptă pe Sunmi cererea de locație pentru scanarea BLE.
./hop.py A 2
./hop.py B 2 --warm
# Mută aparatele de la 2 la 5 metri pentru seria următoare
./hop.py series 5 --repeat 2
./hop.py stop
ANDROID_SERIAL="$M" ./hop.py stop
```

Așteaptă **releu activ** pe Motorola. După A verifică două cazuri, **Alertă preluată** pe A și **Alertă primită** pe B. După B stările se inversează. La fiecare rundă se schimbă cazurile și cheile. Oprirea închide legătura. Ieșirea din prim-plan oprește proba.

La prima folosire acordă din dialogul Android [permisiunile Bluetooth](https://developer.android.com/develop/connectivity/bluetooth/bt-permissions) potrivite rolului. Pe Android 12+ aplicația cere `BLUETOOTH_CONNECT` pe ambele aparate, `BLUETOOTH_ADVERTISE` pe releu și `BLUETOOTH_SCAN` pe client, cu `neverForLocation`. Pe API 25–30, `BLUETOOTH` și `BLUETOOTH_ADMIN` sunt declarate în manifest. Doar clientul cere `ACCESS_FINE_LOCATION` pentru scanare. Dacă dialogul a întârziat prima rundă, verifică starea pe ecran și repetă proba la rece după oprire. Pachetul nu are INTERNET, stocare partajată, acces la stația live sau servicii externe.

## Cum compari prioritățile din butoane

1. Pe Motorola apasă **Pornește releul**. Când apare **releu activ**, pe Sunmi lasă **Obișnuită** bifată. Aceasta este alegerea inițială. Apasă **Trimite SOS A și B · la rece**.
2. După cele două primiri apasă **Preiau A**. Verifică **Alertă preluată** numai pe A. Apasă **Repetă pe legătura deschisă** și preia B. De data aceasta A rămâne la **Alertă primită**.
3. Alege **Mare**. Rezultatul anterior rămâne pe ecran. Pentru noua opțiune pornește **la rece**, apoi repetă pe legătura deschisă. Dacă revii la opțiunea legăturii înainte de a porni la rece, poți repeta direct. În timpul rundei alegerea este blocată.
4. Notează distanța măsurată separat, poziția aparatelor, rezultatul cererii și timpii, inclusiv încercările fără confirmare. Repetă la aceeași distanță în ordinea inversă a priorităților. Mută aparatele abia după ce ai încheiat comparația. Pentru a verifica descoperirea la o distanță mai mare, pornește acolo la rece.

**Ce a acceptat Android?** La prioritatea obișnuită aplicația nu cere o schimbare. La **Mare**, Android poate accepta cererea (`priority=cerută` în jurnal) sau o poate refuza (`priority=refuzată`). Ecranul distinge o eroare de o cerere încă netrimisă, de exemplu când lipsește releul. La repetare vezi răspunsul de la deschiderea legăturii. Un refuz permite continuarea probei. Compară separat aceste runde. Acceptarea nu confirmă intervalul negociat, PHY, o așteptare mai scurtă sau o rază mai mare.

**Ce timp citesc?** Primirile A/B și confirmarea preluării sunt în milisecunde de la începutul rundei. La rece includ și pregătirea legăturii. **Retur** măsoară doar timpul dintre apăsarea **Preiau** și confirmarea pe terminalul ales. Semnul **—** indică o primire neconfirmată. Dacă proba se întrerupe sau expiră, **Observare** arată cât a durat. Dispeceratul poate arăta preluarea chiar dacă terminalul încă așteaptă confirmarea.

La revenirea din fundal verifică ultimele stări A/B și pornește o rundă nouă la rece. Dacă Android reface ecranul din starea salvată, recuperezi rezumatul de la salvare și opțiunea manuală. Proba nu repornește singură. Comenzile ADB își păstrează propriii parametri.

**Control vizual pe Android 7.1 și 16.** Pe ecranul de 480 × 960 px la 240 dpi, cu navigare prin trei butoane, citește ora sistemului, titlul și stările A/B. Încearcă ambele priorități și toate cele șase butoane. Derulează până poți citi și selecta ultima linie din jurnal. Repetă după rotire în ambele sensuri și la revenirea în portret. Pe Android 16 verifică și cu navigare prin gesturi.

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

[Proba JVM](tests/Probe.java) execută activitatea, clientul și releul pe [dubluri Android](tests/doubles.cjs) cu ceas virtual. Am verificat 48 de runde A/B la rece și la cald, implicit și cu cerere de prioritate mare, pe combinații de API 25, 26, 33 și 37. Separat am verificat lipsa releului, notificări pierdute, expirarea, preluarea manuală, oprirea, pachete modificate, repetate sau din altă rundă. [Probele Python](tests/test_hop.py) înlocuiesc ADB. Pentru măsurătorile fizice am folosit separat versiunea `d0f6aeb`, cu prioritatea aleasă la pornirea rundei prin ADB. Vezi [probele pe masă](../../docs/PROBA-RELEE-BLE.md#ce-am-măsurat-pe-masă) și [deplasarea în sală](../../docs/PROBA-RELEE-BLE.md#ce-s-a-întâmplat-în-sală-cu-motorola-pe-baterie). O probă de sală nu stabilește raza într-o mulțime.

Pentru descoperirea Coded, [dublurile suplimentare](tests/coded.cjs) permit valori diferite pentru cerere, raportul scanării și legătură. Am verificat pe JVM ambele alegeri pe API 26 → 33 și 37 → 26 simulate, lipsa capabilităților sau a permisiunii, anunțuri incompatibile ori vechi, refuzul, schimbarea PHY într-un singur sens, lipsa citirilor, pierderea ultimei notificări și revenirea.

Au trecut cele 8 teste Python cu ADB înlocuit, inclusiv citirea celor patru rezultate A/B Coded produse de JVM. Am repetat A și B la rece și la cald pe API 25 simulat după eliminarea claselor `AdvertisingSet*`, `Insets`, `WindowInsets.Type` și `WindowInsetsController` din mediul de test. Au trecut și [testele de compatibilitate](../ble-route/test.sh) cu 48 de scenarii de traseu și 12 probe cu terminalul grupat.

**Verificare offline a variantelor 33 și 36.** Am compilat ambele APK-uri și am verificat în manifestul împachetat nivelurile API, pachetul, activitatea și permisiunile. Comenzile explicite și selecția automată au dat local aceeași amprentă pentru fiecare variantă. Cu rolurile client și releu pe API 25 → 36 și 36 → 25 simulate, am acționat butoanele și am verificat textul pentru două primiri și o singură preluare, mai întâi A, apoi B. Proba pentru [cadrul comun](src/LabScreen.java) verifică marginile pe patru laturi la rotire, aplicarea repetată fără acumulare și cererea de pictograme închise pe fond deschis. JVM nu desenează ecranul. Lizibilitatea, atingerea, dialogurile Android și schimbul radio pe această versiune rămân de verificat separat.

**Alegerea manuală a priorității.** Pornind de la `ccecf64`, OpenAI Codex (GPT-6.3 Astra) a adăugat selectorul, rezumatul pe ecran, probele și ghidul la cererea lui Radu. Am folosit codul existent al acestui laborator și interfețele publice din SDK-urile locale 33 și 36, fără biblioteci noi. Am compilat ambele variante nesemnate. Pe JVM, la 25 → 36, 36 → 25 și 25 → 25, am verificat ambele opțiuni la rece și pe legătura pregătită, schimbarea în ambele sensuri, apăsări succesive A/B, timpii față de jurnal și refacerea ecranului. Pe 25 → 36 am simulat separat refuzul permisiunii, refuzul priorității, eroarea la cerere, pierderea ultimei notificări, oprirea după alegerea B și lipsa releului. Aceste probe folosesc date fictive și ceas virtual. Nu dau o măsurătoare fizică a latenței sau a acoperirii.

**Observația separată din emulator.** În proba comunicată de coordonator pe două instanțe Android 13 API 33 cu `netsimd` comun, anunțul extins a fost acceptat. Clientul nu a primit niciun raport al scanării filtrate. A și B au expirat fiecare după 10 s la `a17ea7c` și după 12 s la `ee5b8a0`, fără conexiune, cazuri sau confirmări. La `ee5b8a0` controlul cu anunț obișnuit a trecut în ambele runde, cu 10 intrări și 10 retururi în total. Cauza lipsei rapoartelor rămâne necunoscută. Vezi și [comparația între emulatoarele API 33 și 36](../../docs/PROBA-RELEE-BLE.md#ce-a-verificat-emulatorul). Descoperirea Coded pe aparate fizice și acoperirea într-o mulțime rămân neverificate.

Cerințe de la Radu. OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect aplicația de laborator, controlul ADB, scenariile fictive, testele și ghidul. Extensia pentru descoperire Coded a pornit de la `a58f171`. Reutilizăm din acest repo, baza `81f7f41`, [Frame](../../android/src/Frame.java), [CentralChannel](../../android/src/CentralChannel.java) și [BleRelayProtocol](../../android/src/BleRelayProtocol.java) cu pachetul schimbat la compilare. Doar testele folosesc [simulatorul topologiei](../../chain/tests/topology/). Nu adăugăm biblioteci externe în APK.

Pentru extensie am verificat semnăturile și constantele publice din `android.jar`, Android SDK Platform 33 revizia 3, cu `javap` și prin compilare. Am consultat documentația Android Developers pentru [anunț](https://developer.android.com/reference/android/bluetooth/le/AdvertisingSetParameters.Builder), [scanare](https://developer.android.com/reference/android/bluetooth/le/ScanSettings.Builder), [raport](https://developer.android.com/reference/android/bluetooth/le/ScanResult), [conectare](https://developer.android.com/reference/android/bluetooth/BluetoothDevice) și [PHY pe legătură](https://developer.android.com/reference/android/bluetooth/BluetoothGatt), API 26–33, [licența documentației](https://developer.android.com/license) Apache 2.0 cu excepțiile indicate acolo. Nu am preluat cod din exemple. Datele radio din testele JVM sunt fictive, create aici.

Pentru Android 16, OpenAI Codex (GPT-6.3 Astra) a adăugat în acest proiect, pornind de la `bdb1f51`, alegerea SDK-ului, adaptarea ecranului, probele și ghidul. Sursele tehnice au fost interfețele publice din SDK-urile locale (`android.jar`, `android-stubs-src.jar` pentru API 36) și opțiunile afișate de `aapt2 link -h`. Datele despre margini sunt fictive.

Instrumente locale fără redistribuire — Android SDK Platform 33 revizia 3 și 36 revizia 2, Build Tools 34.0.0 și 36.0.0 (Android SDK License), Eclipse Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception), Bash 5.2.21, GNU sed 4.9, grep 3.11 și coreutils 9.4 (GPLv3+), Info-ZIP Zip 3.0 (Info-ZIP License), Node.js 26.14.0 (MIT și licențele componentelor incluse), Python 3.12.3 (PSF License Version 2). Comenzile pentru aparate folosesc ADB din Android SDK Platform Tools.
