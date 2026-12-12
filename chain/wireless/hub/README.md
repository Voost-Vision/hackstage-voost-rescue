# Voost · Diagnostic

**EXERCIȚIU** pe Motorola edge 50 ultra, Android 17 (API 37). Aplicația separată arată starea celor trei tablete. Doar Voost afișează confirmările de primire și de preluare ale alertelor.

## Probă de un minut cu aplicația integrată

1. Deschide **Voost · Diagnostic** și apasă **Pornește**. Permite accesul la dispozitive din apropiere și notificările. Dacă refuzi, aplicația rămâne oprită. Rețeaua locală nu oferă internet. Aplicația nu cere locația și nu schimbă setările Wi-Fi salvate.
2. Așteaptă **Rețea locală activă**. Folosește câte o poziție diferită pe cele trei tablete pregătite pentru probă. Verifică fiecare rând. „Fără date” înseamnă că aplicația nu are o stare de afișat.
3. Treci în Voost, stinge ecranul câteva secunde, apoi revino prin notificare. Verifică dacă stările continuă să se actualizeze. Rețeaua locală este destinată diagnosticului. O conexiune la o tabletă nu confirmă o alertă.
4. Apasă **Oprește** în aplicație sau în notificare. Eliminarea aplicației din Recente încheie și ea proba. Pentru resetarea afișajului și o sesiune nouă, așteaptă oprirea și apasă din nou **Pornește**. Nu există repornire automată.

Serviciul așteaptă cel mult 30 s răspunsul de pornire Wi-Fi. Cere oprirea la 90 min de la pornirea serviciului, pe baza timpului scurs inclusiv în repaus. Păstrează procesorul activ cu o blocare parțială limitată la 90 min, ceea ce consumă baterie. O alarmă inexactă oferă o a doua cale de oprire. Android poate suspenda aplicația, întârzia alarma, întrerupe o conexiune Wi-Fi existentă sau opri rețeaua locală. În caz de eroare, verifică mesajul și reia proba manual.

## Integrare

Se folosesc [manifestul](AndroidManifest.xml) și numai `src/*.java` din acest director, cu SDK 33, min și target 33, Java 8. Activitatea este `ro.voost.hub.MainActivity`, iar serviciul privat `ro.voost.hub.HubService` rulează în prim-plan ca `connectedDevice`. Nu sunt necesare resurse suplimentare. Serverul TLS, furnizorul de jurnale și construirea APK-ului instalabil sunt externe acestui director.

În pachetul `ro.voost.hub`, [Hotspot](src/Hotspot.java) folosește direct următoarele metode statice din `HubServer` pe un singur fir separat de interfață.

```java
static void prepare(android.content.Context context) throws java.io.IOException
static void start(android.content.Context context, android.net.wifi.SoftApConfiguration ap)
        throws java.io.IOException
static boolean alive()
static String state(int node)
static void stop()
```

- `prepare` reține adresele locale dinaintea cererii de rețea. [Serverul integrat](../server/HubServer.java) acceptă o singură adresă nouă. Vezi [procedura completă](../README.md).
- O rezervare validă WPA2 sau WPA2/WPA3 în mod de tranziție permite apelul sincron `start` cu contextul aplicației. Configurația ajunge la server exclusiv în memorie. Aplicația de aici nu distribuie accesul la rețea și nu transferă date.
- După revenirea din `start`, serviciul verifică `alive()` și citește `state(1)`, `state(2)`, `state(3)` imediat, apoi aproximativ o dată pe secundă. Fiecare stare este un text scurt în română, fără numărul tabletei, date de conectare sau detalii interne. Metodele trebuie să revină prompt. Un apel blocat întârzie și oprirea.
- Oprirea, pierderea rețelei sau a serverului și erorile duc la `stop()` și eliberarea rezervării. `stop()` trebuie să fie sigur și la o pornire eșuată ori incompletă.
- Manifestul declară furnizorul extern `ro.voost.hub.LogProvider` exportat cu autoritatea `ro.voost.hub.logs` și permisiunea `android.permission.DUMP`. Nu include niciun fișier din `tests/` în aplicația livrată.

## Verificări și limite

Din rădăcina proiectului, cu Android SDK și JDK locale, rulează separat probele.

```sh
chain/wireless/hub/tests/check.sh
node --test tests/mesh.test.cjs
node --test chain/tests/protocol/chain.test.cjs
```

[Verificarea locală](tests/check.sh) a compilat sursele cu dubluri pentru server și furnizor, a generat DEX și a legat manifestul temporar. [Simularea Java](tests/HotspotTest.java) a verificat modurile de protecție, pornirea repetată, citirea celor trei stări, oprirea, expirarea cu ceas simulat, erorile și răspunsurile întârziate inclusiv după o nouă pornire.

În probele comune de pe baza `ad6636ccaf41c6515c864d69064e45c4375cd127` au trecut 6 teste [Mesh](../../../tests/mesh.test.cjs) și 15 teste ale [lanțului](../../tests/protocol/README.md). În simularea A/B, după reconectare, doar telefonul ales a primit confirmarea preluării. Celălalt a păstrat doar primirea. La dispecerat au rămas două cazuri. Aceste probe rulează independent de diagnostic.

Nu am instalat aplicația și nu am folosit aparate fizice. Rămân de verificat pe Motorola permisiunile, afișajul, notificarea, oprirea din Recente, funcționarea în Voost și cu ecranul stins, durata reală, compatibilitatea cu tabletele și integrarea cu serverul și furnizorul reale.

## Surse și contribuții

OpenAI Codex a scris aici codul aplicației, textele, dublurile, datele fictive, probele și documentația după cerințele lui Radu. Fără seturi de date externe, biblioteci terțe adăugate sau cod copiat. Probele comune folosesc codul existent al acestui proiect.

- Documentație Google Android Developers pentru [rețea locală](https://developer.android.com/develop/connectivity/wifi/localonlyhotspot), [WifiManager](https://developer.android.com/reference/android/net/wifi/WifiManager), [SoftApConfiguration](https://developer.android.com/reference/android/net/wifi/SoftApConfiguration), [serviciul în prim-plan](https://developer.android.com/develop/background-work/services/fgs/service-types), [blocarea procesorului](https://developer.android.com/develop/background-work/background-tasks/awake/wakelock/set) și [limitele în repaus](https://developer.android.com/training/monitoring-device-state/doze-standby), consultată la 12 decembrie 2026 pentru API 33 și Android 17. [Licențele Google](https://developer.android.com/license) includ Apache 2.0 pentru majoritatea documentației și exemplele de cod și CC BY 2.5 pentru alte materiale, cu excepțiile indicate acolo.
- Instrumente locale folosite fără redistribuire. Android SDK Platform 33 revizia 3 și Build Tools 34.0.0 (Android SDK License), Eclipse Temurin OpenJDK 17.0.21+9 cu `--release 8` (GPLv2 cu Classpath Exception), Node.js 26.14.0 pentru probele comune (MIT și licențele componentelor incluse).
