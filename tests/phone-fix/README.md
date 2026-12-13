# Poziția opțională la SOS pe Android

În exercițiu, participantul poate pregăti poziția reală înainte de SOS. Refuzul, lipsa unui punct recent sau pierderea semnalului GPS lasă disponibilă trimiterea fără poziție. **Poziția disponibilă pe telefon nu dovedește primirea alertei.** Numai răspunsul dispeceratului confirmă primirea și numai operatorul poate prelua cazul.

Acest ghid acoperă [activitatea Android](../../android/src/MainActivity.java) și [pregătirea poziției](../../android/src/PhoneFix.java). Vezi și [butonul din pagină](../../web/sos-fix.js) și [formatul mesajului criptat](../geo-packet/README.md).

## Probă pe telefon

1. Pe un Android 12 sau mai nou alege **Participant** și codul individual A sau B. Alege **Doar Bluetooth**. În modul avion reactivează Bluetooth. Lasă aplicația în prim-plan. Simularea locală, măsurarea distanței, rolurile grupate, releul, dispeceratul și telefonul cu rută IP rămân fără acces la poziție prin această funcție.
2. Înainte de SOS, apasă **Include locația**. Dacă Android cere acordul, poți permite accesul precis, accepta doar poziția aproximativă sau refuza. Un punct aproximativ poate acoperi o zonă mare. GPS poate funcționa fără internet. În interior sau la prima pornire e posibil să lipsească un punct recent.
3. Trimite SOS când ai nevoie în exercițiu. Poți continua și fără să aștepți localizarea. La trimitere, telefonul folosește cel mult un punct disponibil atunci, vechi de cel mult 30 de secunde. Reia aceeași alertă cu mesajul inițial.
4. Pentru a renunța înainte de SOS, apasă **Renunță la locație** sau ieși din aplicație. La revenire e necesară o acțiune nouă. Dialogul de permisiune Android poate întrerupe ecranul. După răspuns, pregătirea poate începe numai în prim-plan, dacă cererea e încă valabilă. Pregătirea expiră la 120 de secunde de la cerere, inclusiv timpul petrecut în dialog.
5. În proba A/B, refuză localizarea pe B. Trimite două alerte. După ambele primiri întrerupe legătura, preia doar A și reconectează. Verifică **Alertă preluată** pe A, **Alertă primită** pe B și două cazuri la stație. Repetă cu B preluat. Folosește [resetarea exercițiului](../../android/README.md) la final. Evită capturile sau jurnalele cu coordonate.

## Contract pentru pagina ambalată

Numai pagina locală `https://mesh.invalid/index.html` are fluxul de pregătire. WebView blochează încărcările din rețea și geolocalizarea web. Lista de scripturi permise include și `trial-log.js` și `sos-fix.js`. Păstrează politica paginii care exclude cadrele și scripturile externe. Obiectul Android este vizibil tuturor cadrelor încărcate în WebView.

| Apel | Efect |
| --- | --- |
| `Voost.prepareFix(slot)` | Apelează direct din acțiunea explicită a participantului, înainte de gestul SOS. Doar slotul individual configurat, 0 sau 1, este eligibil. WebView trebuie să raporteze o acțiune recentă prin `navigator.userActivation.isActive`. Nu porni la încărcare, la reluare sau în timpul unei alerte. |
| `window.meshFix(slot, state)` | Funcție opțională definită de pagină. Primește doar slotul și starea. `ready` indică un punct și o pregătire care, la verificare, mai acoperă o apăsare de 2 s. `preparing` include dialogul, căutarea și situația în care termenul e prea apropiat pentru o nouă apăsare. `denied` arată refuzul, `unavailable` indisponibilitatea, `expired` expirarea pregătirii și `idle` oprirea sau consumul. |
| `Voost.takeFix(slot)` | Apelează o dată la trimiterea unui SOS nou, inclusiv în timpul pregătirii, înainte de `setActive`. Întoarce sincron un șir JSON cu exact patru numere, `lat` și `lon` în grade, `accuracy` în metri și `ageMs` în milisecunde. Șirul gol înseamnă trimitere fără punct. Apelul încheie pregătirea chiar și la slot greșit. |
| `Voost.cancelFix()` | Renunță fără citire. Schimbarea rolului, alegerea IP, activarea alertei, părăsirea paginii și pauza unei localizări active o anulează și nativ. |

Interfața alege explicit gestul de consimțământ și momentul SOS. Verificarea activării în WebView semnalează o interacțiune recentă, fără să identifice butonul apăsat. Folosește răspunsul sincron direct la construirea alertei. Păstrează coordonatele în afara jurnalelor și a stocării web. Menține ruta exclusiv Bluetooth și la repetarea unei alerte cu poziție. După predarea punctului, modulul nativ de localizare nu controlează pachetul criptat, retransmisiile și configurarea releelor.

## Precizie și limite

După **Include locația**, cu permisiune Android și aplicația în prim-plan, telefonul verifică mai întâi punctele memorate pentru furnizorul combinat (`FUSED_PROVIDER`), GPS, furnizorul pasiv și cel de rețea. Pentru `NETWORK_PROVIDER` citește doar memoria. Cât timp caută un punct, verifică din nou memoria pe un fir separat, la intervale de circa 900 ms. Într-un gest de 2 s pot încăpea două recitiri, chiar când un furnizor nu trimite notificări. O poziție apărută doar în memorie după ultima citire poate lipsi din SOS.

Aplicația cere separat furnizorului combinat și GPS-ului o poziție curentă și actualizări continue. Cererea punctuală durează cel mult 2 s și folosește opțiunea de precizie ridicată doar cu permisiunea precisă. Pentru actualizări solicită un interval de 500 ms. Acceptă și observații mai apropiate în timp, inclusiv de la furnizorul pasiv. Toate cererile se încadrează în cele 120 s de pregătire. Dacă o cerere eșuează, celelalte rămân independente.

Android decide ce surse combină, cât de des răspunde și ce precizie permite. Aceste intervale sunt cele solicitate de aplicație. În interior sau în modul avion poate lipsi orice punct recent. Cererile mai dese și precizia ridicată pot consuma mai multă energie. Modulul nu deschide conexiuni de rețea și nu solicită acces în fundal.

Dacă singurul punct are 29 s, aplicația continuă să caute. Un SOS care se încheie peste o jumătate de secundă încă îl poate folosi. La 30 s exact, punctul rămâne valid. La 30 s și o nanosecundă este exclus. Dacă mai există un punct mai nou, chiar mai puțin precis, telefonul îl poate păstra pentru momentul trimiterii.

În timpul pregătirii, codul nativ reține în memorie numai valorile necesare ale punctelor încă utile. Alege precizia raportată în metri cu valoarea cea mai mică, apoi punctul cel mai recent la egalitate. Verifică din nou vechimea la SOS cu ceasul monoton, inclusiv dacă temporizatorul interfeței întârzie. Respinge marcajele de timp nule sau viitoare, vechimea peste 30 s, coordonatele în afara limitelor, precizia absentă, nepozitivă sau infinită, valorile nenumerice și punctele marcate de Android ca simulate. Marcajul platformei nu dovedește autenticitatea unui punct.

Modulul preia punctul primit de la Android înainte să ceară actualizarea interfeței. La SOS citește numai ce are deja, fără să aștepte GPS sau să interogheze furnizorii. La consum sau anulare invalidează cererea și golește lista înainte să întoarcă rezultatul. Firul interfeței oprește recitirile, anulează cererile punctuale și încheie abonamentele. Un răspuns întârziat nu poate modifica alerta trimisă sau activa următoarea pregătire. Nu există istoric pe disc sau jurnal de poziții în acest modul. Memoria internă a furnizorilor Android rămâne sub controlul sistemului.

## Verificare locală cu date inventate

Din rădăcina proiectului, cu JDK 17 și Node.js cu Web Crypto, rulează

```sh
node --test --test-concurrency=1 tests/phone-fix/phone-fix.test.cjs tests/mesh.test.cjs tests/Central.test.cjs tests/BleRelay.test.cjs tests/geo-packet/*.test.cjs
```

[Proba Java](PhoneFixTest.java) pornește activitatea din proiect cu [dubluri Android](android.cjs). Verifică pagina și scripturile, rolurile, gestul, ruta IP, refuzul, permisiunea aproximativă, dezactivarea localizării, pierderea acordului, dialogul în ambele ordini față de reluare, anularea, consumul unic, selecția punctului, limitele de timp și repornirea Bluetooth. Dublurile înlocuiesc inclusiv ceasul, WebView, permisiunile și radioul.

### Înainte și după corecție · 13 decembrie 2026

La `2daf457` treceau cele 25 de teste inițiale. La `c812e34`, fără schimbarea codului aplicației, `node --test tests/phone-fix/phone-fix.test.cjs` reproduce cele șase eșecuri de mai jos atât pe API 31, cât și pe API 33 simulate. La `5dd823f` trec toate cele 42 de teste ale comenzii extinse de mai sus. Compilarea cu SDK 33 și probele Java `Frames` și `Combined` trec cu `bash android/build.sh --java-only`. Conversia în DEX cu D8 și `--min-api 23` a reușit fără semnare.

| Situație simulată | Înainte | După |
| --- | --- | --- |
| Observație validă la 100 ms după una respinsă | Intervalul minim de 1 s exclude a doua observație | Punctul intră în SOS |
| Android livrează cu 1 ms înainte de SOS, interfața e ocupată | Punctul așteaptă în coada interfeței | SOS folosește punctul |
| Memoria furnizorului se actualizează după 1,7 s, fără notificare | Aplicația citește doar la început | Recitirea surprinde punctul |
| Punctul are 28,001 s | Apare pregătit | Aplicația caută un punct mai nou |
| Mai sunt exact 2 s din pregătire | Apare pregătit | Aplicația revine la căutare |
| Furnizorul poate răspunde punctual, dar refuză abonarea | Aplicația nu cere răspunsul punctual | Primește poziția oferită după 40 ms |

Probele mai verifică expirarea unui punct între recitiri, memoria de rețea disponibilă fără abonamente, răspunsul la dialog cu 500 ms înaintea expirării și revenirea din altă aplicație. A doua probă începe numai după o nouă alegere. Răspunsurile din prima probă sunt ignorate.

[Probele A/B](phone-fix.test.cjs) folosesc rezultatele activităților Android simulate și [Mesh](../../web/mesh.js) cu transport în memorie. A primește punctul combinat cu 1 ms înainte de SOS, B refuză permisiunea. Repetăm cu punctul de pe A vechi de exact 30 s și cu ambele alerte fără punct. După primire întrerupem legătura. Operatorul preia numai A, apoi numai B într-un exercițiu separat. După reconectare, doar telefonul ales primește preluarea. Celălalt păstrează primirea, iar stația păstrează două cazuri. Separat, cele 48 de [probe prin unul și trei relee](../../chain/tests/geo-route/README.md) au trecut cu `bash chain/tests/geo-route/run.sh`. Ele verifică traseul pachetelor cu date sintetice.

Ceasul, ordinea livrărilor și întârzierile sunt impuse de probe. Simularea aplică intervalul minim cerut fără variații și controlează separat actualizarea memoriei Android. Pe aparat rămân de verificat dialogul și WebView, disponibilitatea poziției în interior și în modul avion, timpii reali, consumul și transportul Bluetooth.

## Surse și contribuții

OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect integrarea Android, testele, datele sintetice și ghidul la cererea lui Radu. Fără biblioteci sau date externe adăugate. Verificarea locală a folosit Eclipse Temurin OpenJDK 17.0.21+9 cu `--release 8` (GPLv2 cu Classpath Exception), Android SDK Platform 33 revizia 3 și Build Tools 34.0.0 cu D8 8.2.2-dev (Android SDK License) și Node.js 26.14.0 (MIT și licențele componentelor incluse).

Documentație oficială consultată pe 12 și 13 decembrie 2026, fără preluare de cod sau texte

- Android Developers, Android 12 și 13, API 31–33. [Permisiuni în prim-plan](https://developer.android.com/develop/sensors-and-location/location/permissions/runtime), [LocationManager](https://developer.android.com/reference/android/location/LocationManager), [LocationRequest.Builder](https://developer.android.com/reference/android/location/LocationRequest.Builder), [Location](https://developer.android.com/reference/android/location/Location), [CancellationSignal](https://developer.android.com/reference/android/os/CancellationSignal), [HandlerThread](https://developer.android.com/reference/android/os/HandlerThread) și [WebView](https://developer.android.com/reference/android/webkit/WebView). [Licența documentației](https://developer.android.com/license) este Apache 2.0 cu excepțiile indicate acolo.
- Chrome for Developers, Mustaq Ahmed și Joe Medley, [Making user activation consistent across APIs](https://developer.chrome.com/blog/user-activation), 14 ianuarie 2019, User Activation v2 în Chrome 72. Text CC BY 4.0, exemple Apache 2.0.
