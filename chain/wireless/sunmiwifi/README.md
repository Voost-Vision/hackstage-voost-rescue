# Legătura locală Sunmi V2 → hotspot Motorola

[LocalWifi](src/LocalWifi.java) deschide un socket TCP de pe o tabletă de exercițiu cu Android 7.1.1, API 25. Cele trei tablete folosesc instanțe independente. Componenta nu deschide porturi de ascultare, nu folosește ADB, nu scrie date pe socket și nu implementează TLS sau autorizare.

## Integrare în aplicația de pe tabletă

Includeți în compilarea Java 8 cu SDK 33 numai `src/LocalWifi.java`, în pachetul `ro.voost.mesh`. Dublurile din `tests/` aparțin exclusiv probei de pe calculator. În manifestul gazdei sunt necesare următoarele permisiuni pentru API 25.

```xml
<uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
<uses-permission android:name="android.permission.CHANGE_WIFI_STATE" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
<uses-permission android:name="android.permission.INTERNET" />
```

Componenta nu solicită poziția, nu citește coordonate și nu cere rezultate de scanare. Dacă firmware-ul ascunde datele rețelei necesare verificării, conexiunea este refuzată.

1. Porniți hotspotul de exercițiu. Pe fiecare V2, Wi-Fi trebuie să fie pornit și deconectat. Folosiți un nume nou la fiecare sesiune. Nu editați profilurile în paralel.
2. Creați `new LocalWifi(context)` și apelați o singură dată `join(ssid, pskHex)` pe un fir de fundal. Numele neîncadrat în ghilimele are 1–32 de octeți UTF-8, fără ghilimele duble, bară inversă sau caractere de control. Cheia WPA2-PSK conține exact 64 de cifre hexazecimale, fără ghilimele. Gazda furnizează cheia deja derivată. La eroare de inițializare, închideți instanța.
3. Revenirea din `join` indică acceptarea cererii de activare. Asocierea și DHCP sunt asincrone. Apelați `connect(38761)` pe firul de fundal și, la `IOException`, reîncercați cu o pauză până la oprirea sesiunii. Durata maximă a încercării TCP este de 2 secunde. Apelurile către serviciile Android sunt separate. La pierderea legăturii, o nouă încercare poate reactiva același profil cel mult o dată la 15 secunde și numai când Wi-Fi este liber.
4. Folosiți socketul returnat pentru TLS și verificați identitatea și autorizarea în gazdă înainte de orice diagnostic. Închideți fiecare socket după utilizare. Evitați afișarea excepțiilor de transport și a obiectelor Android, care pot conține detalii private.
5. Apelați `close()` în `finally` și la oprire. Poate fi apelat concurent. Închide și socketurile active sau în curs de conectare. După închidere, o nouă sesiune folosește o instanță nouă.

## Limite și resetare

- Codul acceptă numai API 25. Verifică dacă Wi-Fi este liber înainte de adăugare și activare, refuză un nume deja configurat și cere `enableNetwork(id, false)`. Android alege rețeaua și poate prefera un alt profil sau poate părăsi hotspotul fără internet. Componenta nu deconectează utilizatorul, nu dezactivează celelalte profiluri și nu schimbă ruta procesului.
- Conexiunea cere profilul activ al sesiunii, adresa locală din DHCP și o singură rețea Wi-Fi conectată, fără VPN, cu adresa și ruta IPv4 corespunzătoare. Gateway-ul trebuie să fie privat, în același subnet, distinct de adresa tabletei și de adresele de rețea și difuzare. Dacă hotspotul omite gateway-ul DHCP sau ruta implicită IPv4, conectarea eșuează. Socketul folosește `Proxy.NO_PROXY` și `Network.bindSocket` înainte de TCP. Identitatea rețelei și ruta se verifică din nou după conectare.
- Aplicația nu persistă datele de conectare și componenta nu scrie jurnale. Android gestionează profilul Wi-Fi și poate păstra date în propriile fișiere. API 25 nu oferă adăugare și ștergere atomică după proprietar. Verificăm lista înainte de adăugare, refuzăm un ID preexistent și verificăm ID-ul, numele, WPA-PSK și RSN înainte de ștergere. O înlocuire externă cu aceleași valori nu poate fi distinsă. Un profil schimbat sau imposibil de verificat este lăsat intact.
- Dacă Android refuză ștergerea sau lista e indisponibilă, un nou `close()` poate reîncerca verificarea. După oprirea forțată a aplicației sau o eroare de curățare, opriți hotspotul și verificați în setările tabletei dacă a rămas profilul temporar. Eliminați manual numai profilul de exercițiu confirmat.

## Verificare locală

Din rădăcina proiectului, cu Bash, JDK 17, Python 3 și platforma Android 33 instalată, rulați următoarele comenzi. Scriptul folosește `JAVA_HOME` și `ANDROID_HOME` sau `ANDROID_SDK_ROOT` și are aceleași căi locale implicite ca proiectul.

```sh
chain/wireless/sunmiwifi/test.sh
node --test chain/tests/protocol/chain.test.cjs
```

Prima comandă compilează clasa cu `--release 8` și `android.jar`. Avertismentul despre API-uri învechite pe Android mai nou este așteptat. [Verificarea API](tests/api25.py) compară referințele compilate și lista constantelor înlocuite de compilator cu istoricul public din SDK. [Probele JVM](tests/LocalWifiTest.java) încarcă aceleași clase compilate, cu dubluri Android și TCP, fără rețea. Sunt acoperite profilurile existente, activarea eșuată, reîncercarea, portul unic, DHCP incorect, VPN, schimbarea legăturii înainte și în timpul conectării, erorile fără detalii sensibile și închiderea concurentă. O probă ține deschise trei socketuri simulate și verifică dacă oprirea tabletei din mijloc lasă celelalte două sesiuni active. Am verificat separat conversia D8 cu `--min-api 25`.

[Proba comună A/B](../../tests/protocol/README.md) a trecut în toate cele 15 scenarii pe baza `ec17c30`. Cu una, două și trei tablete simulate, după reconectare, numai telefonul ales vede preluarea. Celălalt păstrează primirea, iar dispeceratul are două cazuri. Această probă rulează separat de componenta Wi-Fi. Asocierea radio, DHCP pe Motorola, trei conexiuni simultane reale, comportamentul firmware-ului și curățarea pe V2 nu au fost verificate pe echipamente.

## Surse și contribuții

OpenAI Codex a scris în acest director componenta, dublurile, probele, datele sintetice și documentația pentru contractul cerut de Radu. Fără biblioteci adăugate, date externe sau cod copiat. Pentru API și comportamentul platformei am consultat documentația din sursele publice AOSP, ediția `android-7.1.1_r1`, sub Apache-2.0 pentru framework și serviciul Wi-Fi.

- [WifiManager](https://android.googlesource.com/platform/frameworks/base/+/android-7.1.1_r1/wifi/java/android/net/wifi/WifiManager.java), [WifiConfiguration](https://android.googlesource.com/platform/frameworks/base/+/android-7.1.1_r1/wifi/java/android/net/wifi/WifiConfiguration.java) și [WifiInfo](https://android.googlesource.com/platform/frameworks/base/+/android-7.1.1_r1/wifi/java/android/net/wifi/WifiInfo.java)
- [Network](https://android.googlesource.com/platform/frameworks/base/+/android-7.1.1_r1/core/java/android/net/Network.java) și [ordinea octeților IPv4](https://android.googlesource.com/platform/frameworks/base/+/android-7.1.1_r1/core/java/android/net/NetworkUtils.java)
- [Serviciul Wi-Fi](https://android.googlesource.com/platform/frameworks/opt/net/wifi/+/android-7.1.1_r1/service/java/com/android/server/wifi/) pentru permisiuni, profiluri și activare, [Socket în libcore](https://android.googlesource.com/platform/libcore/+/android-7.1.1_r1/ojluni/src/main/java/java/net/Socket.java) pentru proxy (GPLv2 cu Classpath Exception)

Instrumentele folosite local au fost Android SDK Platform 33 revizia 3 și Build Tools 34.0.0 (Android SDK License Agreement și licențele din NOTICE), Eclipse Temurin 17.0.21+9 (GPLv2 cu Classpath Exception), Bash 5.2.21 (GPLv3+), Python 3.12.3 (PSF License) și, pentru proba comună, Node.js 26.14.0 (MIT și licențele componentelor incluse).
