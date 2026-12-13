# Poziția la SOS pe Android

În [exercițiu](../../docs/adr/0005-un-singur-sos.md), telefonul poate transmite automat un singur punct pentru fiecare alertă. SOS-ul pleacă și când poziția lipsește. **Numai dispeceratul poate confirma înregistrarea punctului.** Primirea alertei, preluarea ei și confirmarea poziției ulterioare sunt trei informații distincte.

## Probă pe telefon

1. Pe Android 12 sau mai nou alege **Participant**, codul individual A sau B și **Doar Bluetooth**. Ține aplicația în prim-plan. Simularea, măsurarea distanței, rolurile grupate, releul, dispeceratul și participantul cu rută IP nu au acces la această funcție.
2. Ține apăsat **SOS** două secunde. Cu permisiunea deja acordată, căutarea poate începe chiar la apăsare. Dacă ridici degetul prea devreme, alerta nu pleacă. Cu tastatura, apasă Enter pe **SOS** și alege **Trimite SOS** sau **Renunță**.
3. La SOS telefonul poate folosi un punct vechi de cel mult 30 s. Dacă lipsește, încearcă să adauge primul punct nou în primele 30 s după SOS. Dialogul pentru locație poate apărea după trimitere. Poți accepta poziția precisă sau aproximativă ori refuza. Un punct aproximativ poate acoperi o zonă mare.
4. Dacă apare **Poziție pregătită**, căutarea s-a încheiat. Cu aplicația în prim-plan și acordul păstrat, telefonul poate reîncerca să trimită același punct până la **2 minute de la SOS**, inclusiv după preluarea cazului. De exemplu, un punct pregătit la 20 s mai are cel mult 100 s pentru trimitere. Dacă te deplasezi, punctul rămâne același.
5. Poți alege **Oprește localizarea** cât telefonul caută sau **Oprește trimiterea poziției** după pregătire. SOS-ul inițial continuă separat. Ieșirea din aplicație încheie completarea definitiv pentru acest SOS. Revenirea în aplicație și reluarea alertei nu repornesc căutarea sau trimiterea punctului ulterior. Un pachet deja expediat poate fi în tranzit.
6. În proba A/B, folosește două telefoane de test. Dacă Android cere permisiunea, poți lăsa dialogul deschis cât verifici primirile la stație. Întrerupe legătura și preia doar A. Permite localizarea pe A suficient de devreme pentru ca punctul să fie pregătit înainte de 30 s. Reconectează după 30 s și înainte de 120 s. Verifică pe A **Alertă preluată** și separat confirmarea poziției, pe B **Alertă primită**, iar la stație două cazuri. Repetă cu B preluat. Pentru momente exacte folosește [probele cu ceas simulat](#limitele-de-30-și-120-s). Folosește [resetarea exercițiului](../../android/README.md) la final. Evită capturile sau jurnalele cu coordonate.

## Contract pentru pagina ambalată

[Activitatea Android](../../android/src/MainActivity.java) servește pagina locală `https://mesh.invalid/index.html`. WebView blochează încărcările din rețea și geolocalizarea web. Păstrează politica paginii care exclude cadrele și scripturile externe. Obiectul Android este vizibil tuturor cadrelor încărcate în WebView.

La terminarea încărcării, activitatea instalează în pagina principală un ascultător pentru evenimentele de încredere ale browserului. Acesta verifică butonul activat, vizibilitatea paginii și atributul `data-sos-fix="1"` pe `#sos` și `#orbitSubmit` în modul automat. Prima atingere poate avea `navigator.userActivation.isActive` fals. Activarea accesibilă a `#sos` deschide dialogul `#orbitSheet`. Numai apăsarea efectivă a `#orbitSubmit` autorizează trimiterea prin dialog. Puntea recunoaște și `#alternative` pentru compatibilitate.

Ecranul curent pe Android BLE are un singur buton SOS. Pregătirea manuală de 120 s, `#fixToggle` și apelurile pentru pregătirea manuală descrise mai jos servesc doar compatibilității și testelor.

Pagina verifică și ea `event.isTrusted` și apelează direct puntea în același eveniment. Marcajul intern `fixInput` se schimbă la încărcare, este consumat o dată, se șterge după eveniment și este refuzat după 500 ms. Filtrul presupune integritatea paginii ambalate. Nu poate deosebi un dispozitiv automat care generează evenimente de încredere pentru sistem de o persoană.

| Apel | Efect |
| --- | --- |
| `Voost.prepareFix(slot)` | Opțional, în clicul explicit pe `#fixToggle` pentru pregătirea manuală de 120 s. Numai slotul configurat, 0 sau 1, este eligibil. Poate deschide dialogul Android. |
| `window.meshFix(slot, state)` | Starea pregătirii manuale. `ready` indică un punct și o pregătire care încă acoperă o apăsare de 2 s. `preparing` include dialogul și căutarea. Stările finale sunt `idle`, `expired`, `denied` și `unavailable`. |
| `Voost.takeFix(slot)` | Compatibilitate pentru pregătirea manuală. Citește o singură dată și încheie cererea, inclusiv la slot greșit. Nu deschide fereastra de completare. |
| `Voost.beginSosFix(slot, token)` | Apel sincron la `pointerdown` pe SOS sau la clicul de confirmare în doi pași, înainte de închiderea dialogului. Folosește un întreg pozitiv nou pentru fiecare gest, inclusiv după pregătirea manuală. Nu cere permisiune. |
| `Voost.cancelSosFix(token)` | La abandon, oprește doar căutarea începută pentru gest. Păstrează pregătirea manuală în termenul ei inițial. |
| `Voost.takeSosFix(slot, token)` | O dată, la finalul celor 2 s sau direct la confirmarea accesibilă, înainte de activarea BLE. Consumă punctul inițial. În lipsa lui, începe termenul de 30 s. Nu așteaptă interfața Android, GPS sau permisiuni. |
| `Voost.followSosFix(slot, token)` | Numai după SOS nou trimis fără punct și `setActive(slot, true, until)`. Permite dialogul Android și livrarea primului punct nou. Repetarea activării la preluare nu mută termenul. Oprirea BLE închide fereastra. |
| `window.meshSosFix(slot, token, state)` | Fără coordonate. `preparing` înseamnă căutare ori permisiune în așteptare. `ready` anunță primul punct nou, fixat definitiv. `denied` indică refuzul sau pierderea permisiunii, `unavailable` indisponibilitatea, `expired` termenul atins și `idle` oprirea. Ignoră notificările altui gest. |
| `Voost.takeLateFix(slot, token)` | La `ready`, consumă o singură dată punctul ulterior, strict înainte de 30 s de la SOS. Telefonul oprește cererile la primul punct valid. Un punct rămas necitit la 30 s expiră. |
| `Voost.isSosFixActive(slot, token)` | Verifică după citire, după criptare și înaintea fiecărei trimiteri a completării. După citirea unică, acordul poate rămâne valabil strict înainte de 120 s de la SOS. Oprirea, pierderea acordului sau ieșirea din prim-plan îl invalidează. |
| `Voost.sendLateFix(slot, token, packet)` | Numai pentru copia criptată a punctului ulterior. Verifică acordul la intrare și din nou pe firul interfeței, pentru aceeași cerere nativă, înainte de predarea către Bluetooth. Nu întoarce o confirmare. SOS-ul inițial folosește în continuare `Voost.send`. |
| `Voost.cancelFix()` | Închide imediat orice pregătire, căutare sau fereastră de retransmisie. Folosește la oprire, eroare de salvare, părăsirea paginii, schimbarea participantului, probei ori traseului. |

Cele trei citiri întorc un șir JSON cu exact patru numere, `lat` și `lon` în grade, `accuracy` în metri și `ageMs` în milisecunde. Șirul gol indică lipsa punctului. Nu păstra coordonatele în jurnal, notificări sau stocarea paginii.

### Oprirea după citire

În [Mesh](../late-fix/README.md), atât citirea, cât și criptarea trebuie să se încheie înainte de 30 s de la SOS. Numai după succesul `addLateGeo()` pagina poate folosi copia criptată până la 120 s. Dacă operatorul a preluat cazul mai devreme, pagina poate scurta termenul BLE de la 120 la 30 s și apoi restabili termenul inițial prin `setActive`. Activările ulterioare pentru aceeași completare nu îl pot depăși. Android măsoară timpul scurs de la `takeSosFix` cu ceasul monoton, independent de termenul calendaristic primit pentru radio.

Oprește sincron completarea cu `phone.stopLateGeo()` și `Voost.cancelFix()` dacă verificarea nativă este falsă după citire, la orice stare finală, la `document.hidden`, `pagehide`, la eșecul criptării, la confirmarea punctului și la oprire explicită. Abandonează inclusiv rezultatul unei criptări în curs. Păstrează separat SOS-ul inițial.

[PhoneFix](../../android/src/PhoneFix.java) șterge punctul la citire. Nu păstrează o copie a coordonatelor și nu mai citește furnizorii pentru acest SOS. Verifică permisiunea, inclusiv păstrarea accesului precis dacă l-a avut, și comutatorul general de localizare. Pe durata completării primește prin `MODE_CHANGED_ACTION` schimbările acestui comutator, fără date de poziție. O notificare de dezactivare închide acordul chiar dacă între timp localizarea a fost repornită.

Android notifică `idle` la oprire sau la o pauză din afara dialogurilor proprii de permisiune și `expired` la expirare, inclusiv după `takeLateFix`. O pagină dispărută poate pierde notificarea. La revenire nu restaura acordul sau pachetul suplimentar. Modulul de poziționare nu poate retrage un pachet deja predat radioului.

La prima utilizare, Android poate cere mai întâi acces la dispozitivele din apropiere, apoi acces la locație. Cât timp un dialog propriu de permisiune pune activitatea în pauză, furnizorii sunt opriți, iar `isSosFixActive` este fals. Dacă un punct nou sosise deja după SOS, chiar înainte de dialogul Bluetooth, telefonul îl poate păstra necitit în memorie. Pentru a-l folosi trebuie să primească răspunsul, să revină în prim-plan și să aibă în continuare permisiunea de localizare. Dialogul nu prelungește niciun termen. După citirea punctului, revenirea din dialog nu pornește furnizorii. La `onStop`, la anulare sau la expirare, completarea se închide definitiv.

Cu accesul Bluetooth deja acordat, SOS-ul inițial poate circula în timp ce Android cere permisiunea de localizare. Nu condiționa de `isSosFixActive` SOS-ul inițial sau așteptarea permisiunii. Fără acces Bluetooth, alerta rămâne neconfirmată pe acest traseu.

## Precizie și limite

Cu permisiune Android și aplicația în prim-plan, telefonul verifică întâi punctele memorate pentru furnizorul combinat (`FUSED_PROVIDER`), GPS, furnizorul pasiv și cel de rețea (`NETWORK_PROVIDER`). Cât timp caută un punct, verifică din nou memoria la circa 900 ms. Într-un gest de 2 s pot încăpea două recitiri. O poziție apărută doar în memorie după ultima citire poate lipsi din SOS.

Aplicația cere separat furnizorului combinat, GPS-ului și furnizorului de rețea o poziție curentă și actualizări continue. Cererea punctuală folosește precizia ridicată numai cu permisiunea precisă. În timpul gestului cere cel mult 2 s. După activarea completării cere numai timpul rămas din cele 30 s de la SOS. Între trimitere și activare poate primi un punct de la o cerere deja pornită. Pentru actualizări solicită un interval de 500 ms și acceptă observații mai apropiate în timp. Furnizorul pasiv rămâne doar în ascultare.

Dacă o cerere către un furnizor eșuează temporar, furnizorul lipsește sau răspunsul punctual nu oferă un punct utilizabil, aplicația poate încerca din nou la o recitire. După SOS, intervalele dintre încercări cresc de la 0,9 s la 1,8 s, 3,6 s și apoi 7,2 s. Aplicația păstrează abonamentele funcționale și cererile încă în așteptare. Când Android anunță dezactivarea unui furnizor, telefonul ignoră imediat răspunsurile lui vechi și îi poate verifica revenirea la următoarea recitire. Oprirea localizării la nivelul întregului sistem încheie căutarea când este detectată. Dacă telefonul a avut acces precis și îl pierde, închide încercarea chiar dacă accesul aproximativ rămâne acordat.

Android decide ce surse combină, cât de des răspunde și ce precizie permite. Modulul folosește doar serviciul Android `LocationManager`. Nu deschide conexiuni de rețea, nu cere permisiuni suplimentare și nu solicită acces în fundal. Furnizorul de rețea depinde de serviciile și setările telefonului. În interior sau în modul avion poate lipsi orice punct recent. O revenire scurtă între două verificări poate trece neobservată. Consumul suplimentar al cererilor pe telefon rămâne de măsurat.

Dacă pagina nu încheie gestul în 5 s, acesta nu mai poate autoriza o citire. Pregătirea manuală durează cel mult 120 s. O apăsare explicită începută spre sfârșitul pregătirii poate continua separat până la SOS.

Dacă singurul punct are 29 s, aplicația continuă să caute. Un SOS care se încheie peste o jumătate de secundă încă îl poate folosi. La 30 s exact, punctul rămâne valid. La 30 s și o nanosecundă este exclus. Dacă mai există un punct mai nou, chiar mai puțin precis, telefonul îl poate păstra pentru momentul trimiterii.

În timpul pregătirii, codul nativ reține în memorie numai valorile necesare ale punctelor încă utile. Alege precizia raportată în metri cu valoarea cea mai mică, apoi punctul cel mai recent la egalitate. Verifică din nou vechimea la SOS cu ceasul monoton, inclusiv dacă temporizatorul interfeței întârzie. Respinge marcajele de timp nule sau viitoare, vechimea peste 30 s, coordonatele în afara limitelor, precizia absentă, nepozitivă sau infinită, valorile nenumerice și punctele marcate de Android ca simulate. Marcajul platformei nu dovedește autenticitatea unui punct.

Modulul preia punctul primit de la Android înainte să ceară actualizarea interfeței. La SOS citește numai ce are deja, fără să aștepte GPS sau să interogheze furnizorii. Dacă nu există un punct la SOS, acceptă ulterior numai prima observație validă măsurată strict după SOS și primită înainte de împlinirea celor 30 s. Un punct mai precis sosit după aceasta nu o înlocuiește. La consum sau anulare golește lista înainte să întoarcă rezultatul. La oprire, modulul invalidează imediat căutarea. Același fir separat care a deschis cererile oprește recitirile, anulează cererile punctuale și încheie abonamentele. Un răspuns întârziat al unei cereri închise nu poate activa următoarea pregătire. Nu există istoric pe disc sau jurnal de poziții în acest modul. Memoria internă a furnizorilor Android rămâne sub controlul sistemului.

## Verificare locală cu date inventate

### Limitele de 30 și 120 s

Din rădăcina proiectului, cu Node.js și JDK 17, rulează `node --test tests/phone-fix/phone-fix.test.cjs`. Pentru a repeta numai cele cinci scenarii noi pe Android 12 și 13 simulate, folosește

```sh
node <<'JS'
const cleanup = [];
const run = require('./tests/phone-fix/android.cjs').compile({after(fn) { cleanup.push(fn); }});
try {
  for (const api of ['31', '33']) {
    for (const probe of ['retryLimits', 'unreadLimits', 'revokeAfterRead', 'queuedSession', 'dialogAfterRead']) {
      run(api, probe);
      console.log('OK', api, probe);
    }
  }
} finally {
  cleanup.forEach(fn => fn());
}
JS
```

La `6f2bcce`, pe 13 decembrie 2026, prima comandă a trecut **124/124 de teste**, iar proba restrânsă a trecut **10/10**. Au trecut și `bash android/build.sh --java-only` cu `Frames` și `Combined`, apoi conversia separată în DEX cu D8 și `--min-api 23`, fără semnare.

| Probă JVM | Rezultat observat pe ambele versiuni simulate |
| --- | --- |
| `retryLimits` | După preluare, termenul BLE scade de la 120 la 30 s. La 29 999 ms citim o dată și restabilim termenul inițial, fără reconectare. La 30 000 și 119 999 ms putem trimite copia. La 120 000 ms se respinge inclusiv expedierea pusă în coadă cu 1 ms mai devreme. Nu crește numărul de apeluri la furnizori după citire. |
| `unreadLimits` | La 30 000 ms nu mai putem citi sau trimite punctul. Am întârziat separat sosirea lui, notificarea paginii și citirea după `ready`. |
| `revokeAfterRead` | La 50 s, între apel și predarea la radio, am retras accesul aproximativ sau numai pe cel precis, am dezactivat localizarea ori am oprit completarea. Am încercat și pauza, fundalul, alt rol, ruta IP, oprirea BLE, reîncărcarea și închiderea. Nicio copie nu a plecat. Cu pagina disponibilă și ruta BLE restabilită, SOS-ul inițial a putut pleca. |
| `queuedSession` | O expediere în așteptare și un anunț întârziat de dezactivare au rămas fără efect asupra unei noi alerte care a refolosit același slot și același token. |
| `dialogAfterRead` | La 40 s am deschis un dialog Bluetooth. În ambele ordini ale răspunsului și revenirii, completarea a rămas blocată în pauză. Pierderea acordului precis, notificarea opririi scurte a localizării, fundalul ori expirarea au închis-o definitiv. Revenirea cu acord valabil nu a cerut o nouă poziție. |

Într-o verificare separată am folosit rezultatele JVM `networkSingle` pentru A și B și [Mesh](../../web/mesh.js) la `01408e9`, cu transport în memorie și ceas controlat. Am confirmat primirea ambelor alerte, am preluat doar una la 10 ms și am pregătit punctul acesteia la 40 ms. Am livrat cadrul la 51 s, am pierdut răspunsul și am repetat același cadru la 119 999 ms. În toate cele patru combinații de API și telefon ales, stația a păstrat două cazuri. Numai telefonul ales a primit preluarea și confirmarea punctului. Celălalt a păstrat doar primirea.

**Limite.** În JVM am impus ordinea evenimentelor și timpul monoton. Am verificat separat valoarea termenului calendaristic dat canalului BLE. Dublura radioului numără predările, iar proba Mesh verifică separat conținutul criptat. Aceste rezultate nu măsoară latența sistemului, livrarea notificărilor Android sau comportamentul unei legături fizice. Nu am folosit emulator, telefon, radio sau poziții reale pentru aceste probe. [Probele de sistem](#probe-în-emulatorul-android) de mai jos descriu versiunile indicate acolo.

### Suita extinsă

Din rădăcina proiectului, cu JDK 17 în `PATH`, Android SDK 33, Google Chrome, Node.js cu Web Crypto și istoricul local necesar [probei de compatibilitate](../late-fix/README.md), rulează

```sh
node --test --test-concurrency=2 tests/phone-fix/*.test.* tests/mesh.test.cjs tests/Central.test.cjs tests/BleRelay.test.cjs tests/geo-packet/*.test.cjs tests/late-fix/*.test.cjs
bash android/build.sh --java-only
```

La `89b8e31`, pe 13 decembrie 2026, au trecut cele 80 de teste din prima comandă și probele Java `Frames` și `Combined` din a doua. Am verificat separat conversia în DEX cu D8 și `--min-api 23`, fără semnare. În ambele alegeri A/B, telefonul ales a primit preluarea și confirmarea punctului ulterior. Celălalt a păstrat doar primirea. Stația a păstrat două cazuri.

[Proba Java](PhoneFixTest.java) pornește activitatea din proiect cu [dubluri Android](android.cjs). Verifică pagina și scripturile, rolurile, gestul, ruta IP, refuzul, permisiunea aproximativă, dezactivarea localizării, pierderea acordului, dialogul în ambele ordini față de reluare, anularea, consumul unic, selecția punctului, limitele de timp și repornirea Bluetooth. Dublurile înlocuiesc inclusiv ceasul, WebView, permisiunile și radioul. Pentru schimbul cu Mesh, Java verifică punctul fictiv și transmite către Node numai numărul probei, precizia și vechimea.

[Proba Chrome mobil](gesture.test.mjs) execută scriptul de captură extras din activitatea compilată pe o pagină de probă locală. Verifică prima apăsare cu activarea tranzitorie falsă, gesturile sintetice, atingerea în altă zonă, renunțarea și confirmarea în doi pași. Atingerile vin din Chrome DevTools Protocol. Nu verifică integrarea cu pagina finală sau un WebView Android real.

Pe API 31 și 33 simulate, [probele native și Mesh](phone-fix.test.cjs) verifică și punctul sosit după preluare. În două exerciții distincte operatorul alege A, apoi B. Pierdem prima confirmare a completării și retransmitem același pachet. Stația trebuie să păstreze două cazuri și o singură preluare, iar celălalt telefon să păstreze doar primirea. Restul probelor includ oprirea după citire, revenirea din dialog în ambele ordini, primul punct mai puțin precis decât al doilea și gestul început cu 100 ms înainte de expirarea pregătirii.

### Recuperarea punctului pe același SOS · 13 decembrie 2026

La `41aa2cd`, matricea existentă trecea 109/109. Am adăugat [probe JVM cu ceas și poziții fictive](PhoneFixTest.java). Am păstrat activitatea și dublurile identice între rulări și am schimbat doar [PhoneFix.java](../../android/src/PhoneFix.java). Pe fiecare dintre API 31 și 33 simulate, cele șase situații de mai jos au trecut de la **0/6 la 6/6**. Sunt cazuri alese pentru a reproduce pierderi. Rezultatele nu estimează probabilitatea obținerii poziției pe Motorola.

| Probă și singura sursă utilă | `41aa2cd` | `e58c2e5` |
| --- | --- | --- |
| `networkHold` · actualizare de rețea cu 1 ms înainte de SOS, interfață ocupată | Fără abonament de rețea | SOS cu punct vechi de 1 ms |
| `networkSingle` · răspuns de rețea doar la cerere, la 40 ms după SOS | Fără cerere punctuală de rețea | Completare unică |
| `singleDuration` · GPS răspunde la 7,5 s după SOS, fără abonament | Cererea expirase la 2 s | Completare unică |
| `singleRetry` · răspuns GPS inițial nul sau măsurat chiar la SOS | Lipsea a doua cerere | Completare cu punct nou la 2 s |
| `restored` · GPS dezactivat la gest și SOS, disponibil din nou după 0,5 s | Recitea numai memoria goală | Actualizare la 2 s |
| `failed` · citirile și cererile eșuează până la 0,5 s după SOS | Căutarea se închisese | Actualizare GPS la 2 s |

În a șaptea probă, `worker`, am amânat pornirea firului de lucru. La `41aa2cd` activitatea apela deja furnizorii pe firul interfeței. La `e58c2e5` SOS-ul a plecat cu zero apeluri la furnizori, iar oprirea înainte de pornire a păstrat numărul la zero. Dublura alege ordinea operațiilor. Nu măsoară latența sau concurența reală din Android.

Am verificat încă șapte situații. Cu toate cele 14 probe pe fiecare API, `7ca73da` trecea 9, `ba33225` trecea 12, iar `e58c2e5` trece toate 14.

- `pendingStart` și `pendingFollow` verifică o singură pornire la confirmarea accesibilă și lipsa cererilor noi până la activarea completării. După 400 ms de așteptare rămân 29,6 s.
- În `outage` și `queuedOutage`, Android anunță dezactivarea la 28,5 s. Furnizorul revine la 28,6 s. Am respins răspunsurile vechi inclusiv cât anularea aștepta în coadă, am consumat o dată punctul la 29,999 s și am verificat închiderea la 30 s în versiunea `e58c2e5`. [Proba actuală](#limitele-de-30-și-120-s) verifică după citire închiderea la 120 s.
- `budget` lasă 30 s fără punct. Am verificat 34 de citiri ale memoriei GPS inclusiv prima, un singur abonament GPS și cel mult șapte încercări pentru fiecare operație care eșuează continuu la furnizorul de rețea. Furnizorul combinat a primit o singură cerere punctuală și un singur abonament. La furnizorul pasiv au fost zero cereri punctuale.
- `changedPermission` și `revokeDuringRetry` verifică trecerea de la acces aproximativ la precis și înapoi, pierderea acordului, dezactivarea globală, oprirea, schimbarea paginii sau a rolului și pauza. Revenirea sau o nouă activare BLE nu redeschid căutarea închisă.

La `e58c2e5` au trecut **157/157 de teste** în prima comandă din secțiunea de verificare. Au reușit și compilarea Java cu SDK 33, probele `Frames` și `Combined` și conversia D8 cu `--min-api 23`. Pentru fiecare dintre cele cinci completări noi, [schimbul Mesh](phone-fix.test.cjs) a primit punctul fictiv din Java și a repetat preluarea numai pentru A, apoi numai pentru B. Chiar cu prima confirmare a punctului pierdută, stația a păstrat două cazuri, iar numai participantul ales a primit preluarea și confirmarea completării. Am verificat separat ambele alegeri când A trimite punctul direct și B nu are punct.

Comanda `node --test tests/late-flow/flow.test.mjs` a trecut 5/5 în Chrome cu stația locală, cu zero și șase cazuri anterioare. În această probă puntea de localizare și radioul sunt simulate. Nu am construit sau semnat un APK și nu am folosit emulator, telefon ori radio fizic pentru această comparație. Probele de sistem descrise mai jos aparțin versiunilor anterioare.

Pentru a repeta comparația JVM din rădăcina proiectului, cu Bash, Git, Node.js și JDK 17, folosește o copie temporară a surselor de test. Fiecare linie afișează versiunea, API-ul și numele probelor eșuate, fără coordonate.

```bash
(
  set -eu
  proba=$(mktemp -d)
  trap 'rm -rf "$proba"' EXIT
  git archive e58c2e5 android/src/{Frame,Radio,MainActivity}.java tests/phone-fix/{PhoneFixTest.java,android.cjs} | tar -x -C "$proba"
  for rev in 41aa2cd 7ca73da ba33225 e58c2e5; do
    git show "$rev:android/src/PhoneFix.java" > "$proba/android/src/PhoneFix.java"
    node - "$proba" "$rev" <<'JS'
const clean = [];
const run = require(process.argv[2] + '/tests/phone-fix/android.cjs').compile({after(fn) {clean.push(fn)}});
const cases = ['networkHold', 'networkSingle', 'singleDuration', 'singleRetry', 'restored', 'failed', 'worker'];
if (process.argv[3] !== '41aa2cd') cases.push('pendingStart', 'outage', 'queuedOutage', 'budget',
  'revokeDuringRetry', 'pendingFollow', 'changedPermission');
for (const api of ['31', '33']) {
  const failed = [];
  for (const name of cases) {
    try {run(api, name)} catch (error) {
      if (!error.stderr?.includes('java.lang.AssertionError')) throw error;
      failed.push(name);
    }
  }
  console.log(process.argv[3], api, cases.length - failed.length, '/', cases.length, failed.join(', '));
}
clean.forEach(fn => fn());
JS
  done
)
```

### Înainte și după corecție · 13 decembrie 2026

Înainte de `8378318`, pe API 31 și 33 simulate, primul dialog Bluetooth putea întrerupe definitiv căutarea începută cu permisiunea de localizare deja acordată. Am reprodus pierderea și cu un punct primit la 1 ms după SOS. După corecție am verificat ambele ordini ale răspunsului Android și revenirii în prim-plan, un dialog Bluetooth de 2 s, punctul primit înainte sau după dialog și reîncercarea Bluetooth când Android încă cere localizarea. Am verificat și că ieșirea din aplicație, oprirea, expirarea sau retragerea permisiunii nu lasă un punct disponibil la revenire. [Probele](PhoneFixTest.java) sunt independente de măsurătorile pe Motorola, unde ambele permisiuni existau deja.

La `2daf457` treceau cele 25 de teste inițiale. La `c812e34`, fără schimbarea codului aplicației, `node --test tests/phone-fix/phone-fix.test.cjs` reproduce cele șase eșecuri de mai jos atât pe API 31, cât și pe API 33 simulate. La `5dd823f` treceau toate cele 42 de teste ale suitei de atunci, înainte de adăugarea probelor pentru completare. Compilarea cu SDK 33 și probele Java `Frames` și `Combined` trec cu `bash android/build.sh --java-only`. Conversia în DEX cu D8 și `--min-api 23` a reușit fără semnare.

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

Ceasul, ordinea livrărilor și întârzierile sunt impuse de probe. Simularea aplică intervalul minim cerut fără variații și controlează separat actualizarea memoriei Android. În [probele fizice #47–#50](../../docs/PROBE.md#un-singur-sos-pe-motorola-și-poziția-pe-mac) am verificat WebView, localizarea și transportul Bluetooth cu permisiunea precisă deja acordată. Pe aparat rămân de verificat primele dialoguri de permisiune, disponibilitatea poziției în condiții diferite de recepție și în modul avion, precum și consumul.

## Probe în emulatorul Android

Pe 13 decembrie 2026 am folosit o instalare separată cu date de exercițiu, Android 13 API 33 și Android System WebView 101.0.4951.61. Android a afișat dialogurile sistemului și a controlat ciclul de viață al activității. Pozițiile au venit din simulatorul GPS. Nu a fost conectată o stație BLE. În acest montaj, un punct pregătit trebuie să rămână neconfirmat.

### Primul dialog Bluetooth

1. Într-un emulator de test, pornește cu o înscriere individuală nouă, fără rută IP. Acordă numai accesul precis la localizare. Lasă accesul la dispozitivele din apropiere la prima cerere.
2. Așteaptă ca orice punct anterior să fie mai vechi de 30 s. Ține apăsat **SOS** două secunde. Permite accesul la dispozitivele din apropiere.
3. Imediat după răspuns, trimite simulatorului GPS un punct fictiv de mai multe ori, la circa 600 ms, până la 12 actualizări. Deschide **Jurnal SOS**. Verifică separat ce s-a inclus la trimitere, ce s-a pregătit după și ce a confirmat stația.

Am comparat două pachete cu același manifest și aceleași fișiere ale paginii. Între `728b239` și `71819f0` s-au schimbat doar [activitatea](../../android/src/MainActivity.java) și [citirea poziției](../../android/src/PhoneFix.java) în codul aplicației. La prima versiune jurnalul a arătat **căutare oprită** la 0,360 s de la SOS. După corecție, a arătat **pregătită pe telefon** la 5,335 s. Într-o probă separată cu `e796ae3`, punctul a fost pregătit la 5,916 s. Aceste durate includ răspunsul la dialog și momentul în care am introdus poziția de test.

### Prima trimitere cu ambele permisiuni lipsă

La `e796ae3` am folosit **Enter** pe **SOS**, apoi **Trimite SOS**. Android a cerut întâi dispozitivele din apropiere și apoi locația. Cu acces precis, telefonul a pregătit punctul ulterior la 6,208 s. Într-o probă cu o înscriere nouă și numai acces aproximativ, l-a pregătit la 7,865 s. Duratele includ interacțiunile cu dialogurile și livrarea pozițiilor fictive. Într-o altă probă, refuzul localizării s-a văzut în jurnal la 2,456 s. Încercarea Bluetooth a continuat.

### Expirarea și oprirea căutării

La o apăsare de două secunde urmată de ambele acorduri, dar fără punct disponibil, jurnalul a afișat expirarea la 30,010 s. Timpul include afișarea rezultatului. Acceptarea punctului se închide la termenul de 30 s.

Am repetat exercițiul de două ori. În timpul căutării am revenit întâi la ecranul de pornire Android, iar în cealaltă probă am apăsat **Oprește localizarea**. Am introdus apoi poziții fictive și am verificat jurnalul. Căutarea s-a oprit la 3,283 s, respectiv 3,344 s de la SOS. În ambele cazuri, pozițiile sosite după oprire au rămas în afara alertei.

### Întreruperea paginii

Pe API 26 sau mai nou, [activitatea](../../android/src/MainActivity.java) înlocuiește pagina la prima oprire a procesului WebView. La o nouă oprire în aceeași activitate oferă redeschiderea manuală. Se păstrează ce era deja salvat pentru alertă. Un gest neîncheiat, căutarea poziției și retransmisia punctului ulterior se închid. Pierderea întregului proces Android sau a stocării locale rămâne în afara acestei probe.

Am folosit un instrument de test Android separat, construit local cu `android.app.Instrumentation`. În emulator, pe o alertă fără răspuns ajunsă la termen, am apelat `WebViewRenderProcess.terminate()` de două ori pe procesele succesive ale paginii. Am verificat prima redeschidere automată după 628 ms. După a doua oprire a apărut **Redeschide pagina**. Butonul a rămas vizibil 1,25 s până la apăsare. Am verificat redeschiderea manuală după încă 583 ms. Ambele durate includ o pauză de 350 ms introdusă de test înainte de citirea stării. Activitatea a rămas deschisă, ora inițială a rămas identică, primirea și preluarea au rămas neconfirmate, iar controlul de oprire a localizării nu a reapărut. Nu am provocat o întrerupere pe Motorola.

[Proba Chrome A/B](renderer.test.mjs) verifică după reîncărcare identitatea pachetului, termenul inițial, ignorarea evenimentelor vechi și confirmarea exclusiv pe telefonul ales. [Probele JVM](PhoneFixTest.java) includ dispariția paginii în timpul gestului, al dialogurilor și al completării, precum și pornirea pe API 23 și 25 fără interfața introdusă în API 26.

## Surse și contribuții

OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect integrarea Android, testele, datele sintetice și ghidul la cererea lui Radu. Fără biblioteci sau date externe adăugate. Verificarea locală a folosit Eclipse Temurin OpenJDK 17.0.21+9 cu `--release 8` (GPLv2 cu Classpath Exception), Android SDK Platform 33 revizia 3 și Build Tools 34.0.0 cu D8 8.2.2-dev (Android SDK License) și Node.js 26.14.0 (MIT și licențele componentelor incluse). Proba gesturilor a folosit Google Chrome 158.0.8127.107 (licența Google Chrome) și [instrumentul local al proiectului](../ui/chrome.mjs).

Pentru [limitele de 30 și 120 s](#limitele-de-30-și-120-s), OpenAI Codex (GPT-6.3 Astra) a modificat aici puntea, verificarea acordului, dublurile, testele și ghidul. A folosit interfețele locale din SDK, JDK și Node.js în versiunile de mai sus, Git 2.43.0 (GPLv2) și date fictive create aici. Nu a adăugat permisiuni sau surse externe.

Pentru comparația furnizorilor, OpenAI Codex (GPT-6.3 Astra) a extins integrarea, dublurile, probele A/B și ghidul cu date inventate aici. Comparația folosește și Git 2.43.0 (GPLv2), iar stația locală din proba Chrome folosește Python 3.12.3 (PSF License Version 2).

Probele de sistem au folosit Android Emulator 37.3.10 cu KVM, imaginea Android SDK System Image API 33 `default/x86_64` revizia 2 și Android SDK Platform Tools 37.0.3. Versiunile și licența Android SDK sunt cele din `source.properties` și `package.xml` ale pachetelor locale. Instrumentul separat și pozițiile fictive au fost create în acest proiect de OpenAI Codex (GPT-6.3 Astra). Nu fac parte din APK-ul pentru participant.

Documentație oficială consultată pe 12 și 13 decembrie 2026, fără preluare de cod sau texte

- Android Developers, Android 12 și 13, API 31–33. [Permisiuni în prim-plan](https://developer.android.com/develop/sensors-and-location/location/permissions/runtime), [LocationManager](https://developer.android.com/reference/android/location/LocationManager), [LocationRequest.Builder](https://developer.android.com/reference/android/location/LocationRequest.Builder), [Location](https://developer.android.com/reference/android/location/Location), [CancellationSignal](https://developer.android.com/reference/android/os/CancellationSignal), [HandlerThread](https://developer.android.com/reference/android/os/HandlerThread) și [WebView](https://developer.android.com/reference/android/webkit/WebView). [Licența documentației](https://developer.android.com/license) este Apache 2.0 cu excepțiile indicate acolo.
- Chrome for Developers, Mustaq Ahmed și Joe Medley, [Making user activation consistent across APIs](https://developer.chrome.com/blog/user-activation), 14 ianuarie 2019, User Activation v2 în Chrome 72. Text CC BY 4.0, exemple Apache 2.0.
