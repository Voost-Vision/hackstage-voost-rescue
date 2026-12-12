# Poziția opțională la SOS pe Android

În exercițiu, participantul poate pregăti poziția reală înainte de SOS. Refuzul, lipsa unui punct recent sau pierderea semnalului GPS lasă disponibilă trimiterea fără poziție. **Poziția disponibilă pe telefon nu dovedește primirea alertei.** Numai răspunsul dispeceratului confirmă primirea și numai operatorul poate prelua cazul.

Acest ghid acoperă [activitatea Android](../../android/src/MainActivity.java) și [pregătirea poziției](../../android/src/PhoneFix.java). Conectarea butoanelor și folosirea punctului în mesajul criptat aparțin integrării web separate.

## Probă după integrarea paginii

1. Pe un Android 12 sau mai nou alege **Participant** și codul individual A sau B. Alege **Doar Bluetooth**. În modul avion reactivează Bluetooth. Lasă aplicația în prim-plan. Simularea locală, măsurarea distanței, rolurile grupate, releul, dispeceratul și telefonul cu rută IP rămân fără acces la poziție prin această funcție.
2. Înainte de SOS, alege explicit pregătirea poziției. Dacă Android cere acordul, poți permite accesul precis, accepta doar poziția aproximativă sau refuza. Un punct aproximativ poate acoperi o zonă mare. GPS poate funcționa fără internet. În interior sau la prima pornire e posibil să lipsească un punct recent.
3. Trimite SOS când ai nevoie în exercițiu. Poți continua și fără să aștepți localizarea. La trimitere, telefonul folosește cel mult un punct disponibil atunci, vechi de cel mult 30 de secunde. Reia aceeași alertă cu mesajul inițial.
4. Pentru a renunța înainte de SOS, anulează pregătirea sau ieși din aplicație. La revenire e necesară o acțiune nouă. Dialogul de permisiune Android poate întrerupe ecranul. După răspuns, pregătirea poate începe numai în prim-plan, dacă cererea e încă valabilă. După 120 de secunde de la pregătire, aceasta expiră.
5. În proba A/B, refuză localizarea pe B. Trimite două alerte. După ambele primiri întrerupe legătura, preia doar A și reconectează. Verifică **Alertă preluată** pe A, **Alertă primită** pe B și două cazuri la stație. Repetă cu B preluat. Folosește [resetarea exercițiului](../../android/README.md) la final. Evită capturile sau jurnalele cu coordonate.

## Contract pentru pagina ambalată

Numai pagina locală `https://mesh.invalid/index.html` are fluxul de pregătire. WebView blochează încărcările din rețea și geolocalizarea web. Lista de scripturi permise include și `trial-log.js` și `sos-fix.js`. Păstrează politica paginii care exclude cadrele și scripturile externe. Obiectul Android este vizibil tuturor cadrelor încărcate în WebView.

| Apel | Efect |
| --- | --- |
| `Voost.prepareFix(slot)` | Apelează direct din acțiunea explicită a participantului, înainte de gestul SOS. Doar slotul individual configurat, 0 sau 1, este eligibil. WebView trebuie să raporteze o acțiune recentă prin `navigator.userActivation.isActive`. Nu porni la încărcare, la reluare sau în timpul unei alerte. |
| `window.meshFix(slot, state)` | Funcție opțională definită de pagină. Primește doar slotul și starea. `preparing` include dialogul sau așteptarea unui punct. `ready` indică un punct disponibil care poate expira. `denied` arată refuzul, `unavailable` indisponibilitatea, `expired` expirarea pregătirii și `idle` oprirea sau consumul. |
| `Voost.takeFix(slot)` | Apelează o dată la trimiterea unui SOS nou, inclusiv în timpul pregătirii, înainte de `setActive`. Întoarce sincron un șir JSON cu exact patru numere, `lat` și `lon` în grade, `accuracy` în metri și `ageMs` în milisecunde. Șirul gol înseamnă trimitere fără punct. Apelul încheie pregătirea chiar și la slot greșit. |
| `Voost.cancelFix()` | Renunță fără citire. Schimbarea rolului, alegerea IP, activarea alertei, părăsirea paginii și pauza unei localizări active o anulează și nativ. |

Interfața alege explicit gestul de consimțământ și momentul SOS. Verificarea activării în WebView semnalează o interacțiune recentă, fără să identifice butonul apăsat. Folosește răspunsul sincron direct la construirea alertei. Păstrează coordonatele în afara jurnalelor și a stocării web. Menține ruta exclusiv Bluetooth și la repetarea unei alerte cu poziție. După predarea punctului, modulul nativ de localizare nu controlează pachetul criptat, retransmisiile și configurarea releelor.

## Precizie și limite

Telefonul solicită activ doar GPS. Poate folosi și actualizări pasive sau puncte pe care Android le are deja în memorie pentru furnizorii GPS, pasiv, combinat sau de rețea. Modulul nu pornește localizarea prin rețea, nu contactează un serviciu extern și nu cere permisiune de localizare în fundal. Disponibilitatea GPS și a poziției aproximative depinde de Android, aparat și mediu.

În timpul pregătirii, codul nativ reține în memorie numai valorile necesare ale punctelor încă utile. Alege precizia raportată în metri cu valoarea cea mai mică, apoi punctul cel mai recent la egalitate. Verifică din nou vechimea la SOS cu ceasul monoton, inclusiv dacă temporizatorul interfeței întârzie. Respinge marcajele de timp nule sau viitoare, vechimea peste 30 s, coordonatele în afara limitelor, precizia absentă, nepozitivă sau infinită, valorile nenumerice și punctele marcate de Android ca simulate. Marcajul platformei nu dovedește autenticitatea unui punct.

La consum sau anulare, modulul invalidează cererea și golește lista înainte să întoarcă rezultatul. Dezabonarea de la furnizori se execută pe firul interfeței. Răspunsurile întârziate nu pot reactiva cererea. Nu există istoric pe disc sau jurnal de poziții în acest modul. Memoria internă a furnizorilor Android rămâne sub controlul sistemului.

## Verificare locală cu date inventate

Din rădăcina proiectului, cu JDK 17 și Node.js cu Web Crypto, rulează

```sh
node --test --test-concurrency=1 tests/phone-fix/phone-fix.test.cjs tests/mesh.test.cjs tests/Central.test.cjs tests/BleRelay.test.cjs
```

[Proba Java](PhoneFixTest.java) pornește activitatea din proiect cu [dubluri Android](android.cjs). Verifică pagina și scripturile, rolurile, gestul, ruta IP, refuzul, permisiunea aproximativă, dezactivarea localizării, pierderea acordului, dialogul în ambele ordini față de reluare, anularea, consumul unic, selecția punctului, limitele de timp și repornirea Bluetooth. Dublurile înlocuiesc inclusiv ceasul, WebView, permisiunile și radioul. [Probele A/B](phone-fix.test.cjs) folosesc separat terminalele din [Mesh](../../web/mesh.js) și trimit fără poziție, cu transport în memorie.

Pe 12 decembrie 2026 au trecut cele 12 teste ale comenzii. În ambele alegeri A/B numai participantul ales a primit preluarea după reconectarea simulată. Au trecut și compilarea surselor Android cu SDK 33, probele Java `Frames` și `Combined`, conversia DEX pentru API minim 23 și împachetarea resurselor cu AAPT2. Manifestul verificat păstrează versiunea 0.6, cod 6.

Probele nu au accesat aparate, o rețea locală sau date personale. Nu au verificat pe un telefon dialogul Android, recepția GPS offline, WebView sau BLE fizic. Transmiterea unui punct până la dispecerat și reluarea după repornire cu un astfel de pachet necesită integrarea web și o probă separată.

## Surse și contribuții

OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect integrarea Android, testele, datele sintetice și ghidul la cererea lui Radu. Fără biblioteci sau date externe adăugate. Verificarea locală a folosit Eclipse Temurin OpenJDK 17.0.21+9 cu `--release 8` (GPLv2 cu Classpath Exception), Android SDK Platform 33 revizia 3 și Build Tools 34.0.0 cu D8 8.2.2-dev și AAPT2 (Android SDK License) și Node.js 26.14.0 (MIT și licențele componentelor incluse).

Documentație oficială consultată pe 12 decembrie 2026, fără preluare de cod sau texte

- Android Developers, Android 12 și 13, API 31–33. [Permisiuni în prim-plan](https://developer.android.com/develop/sensors-and-location/location/permissions/runtime), [LocationManager](https://developer.android.com/reference/android/location/LocationManager), [LocationRequest.Builder](https://developer.android.com/reference/android/location/LocationRequest.Builder), [Location](https://developer.android.com/reference/android/location/Location) și [WebView](https://developer.android.com/reference/android/webkit/WebView). [Licența documentației](https://developer.android.com/license) este Apache 2.0 cu excepțiile indicate acolo.
- Chrome for Developers, Mustaq Ahmed și Joe Medley, [Making user activation consistent across APIs](https://developer.chrome.com/blog/user-activation), 14 ianuarie 2019, User Activation v2 în Chrome 72. Text CC BY 4.0, exemple Apache 2.0.
