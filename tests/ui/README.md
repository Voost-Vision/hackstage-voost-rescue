# Probe în Chrome pentru simulatorul local

Din rădăcina proiectului, rulează comanda de mai jos. Ai nevoie de Node.js și Google Chrome instalate local. Dacă executabilul are alt nume, setează variabila de mediu `CHROME` la calea lui.

```sh
node --test tests/ui/simulator.test.mjs
```

Comanda deschide [simulatorul](../../web/index.html) direct prin `file://` în Chrome headless. Node comunică prin două fluxuri cu procesul Chrome, fără port de ascultare, server de conținut sau pachete npm. Fiecare probă folosește un profil temporar separat în acest director și îl șterge la final. Un eșec produce cod de ieșire nenul.

## Ce verifică probele

Aceeași rundă rulează cu atingere simulată la 320 × 640 și cu mouse la 1366 × 768, în pixeli CSS. Probele apasă controalele, citesc pagina și răspund la dialogul de resetare. Probele verifică persistența prin reîncărcarea paginii, fără acces direct la starea internă sau la datele salvate de aplicație.

1. Cu releul oprit, A trimite și oprește încercarea. Durata fără răspuns rămâne vizibilă după reîncărcare. A reia alerta, releul pornește și apare primirea.
2. B trimite din același loc. Cu răspunsurile blocate, dispeceratul are două cazuri. B oprește încercarea. Copia confirmării lui A ajunge la B înainte de confirmarea proprie. B trebuie să arate în continuare „Livrare neconfirmată”. După reluare, B vede primirea.
3. Cu releul din nou oprit, operatorul preia doar A. Ambele telefoane rămân la primire. După reconectare, numai A vede preluarea.
4. După oprirea reîncercărilor lui B, proba urmărește contorul de pachete pentru retransmiterea lui A. Verifică separat alerta duplicată, prima confirmare redată târziu pe A și copia trimisă din nou spre B. Cazurile, orele și confirmările trebuie să rămână identice.
5. Reîncărcarea și anularea resetării păstrează runda. Acceptarea resetării readuce două formulare și zero cazuri inclusiv după o nouă reîncărcare.

La fiecare etapă verificată, proba caută depășiri ale lățimii paginii și ale spațiului elementelor vizibile, cu toleranță de un pixel pentru rotunjiri. Verifică minimum 16 px pentru mesajele de stare și selectoare, 14 px pentru detaliile cronologiei, total și butoane, 44 px înălțime pentru butoane și selectoare. Verifică și dacă centrul fiecărui control apăsat poate fi atins după derulare. Aceste praguri sunt criterii locale de probă. Contrastul, lizibilitatea percepută și accesibilitatea completă cer verificări separate.

## Cum citești timpii

Node folosește un singur ceas monoton, de la începutul acțiunii de trimitere până la prima observare a fiecărei stări în pagină. Recitește starea la aproximativ 20 ms în timpul așteptării, cu o limită de 5 s pe schimbare. Timpii includ automatizarea, opririle, reîncărcarea și pauzele deliberate. Intervalul de la apariția cazului până la preluarea la dispecerat include acțiunile de test și o pauză de 2 s. Releul rămâne oprit încă cel puțin 1,7 s după preluare. Raportul separă întoarcerea confirmării după reconectare și păstrează duratele observațiilor fără răspuns.

Exemplu observat pe versiunea `adb93992a79add44e025a1d5a23c7cfbb28ef3f7`, în milisecunde, într-o singură rulare din 12 decembrie 2026.

| Interval observat | 320 × 640 | 1366 × 768 |
| --- | ---: | ---: |
| A până la oprirea fără răspuns | 1126 | 987 |
| A de la trimiterea inițială până la dispecerat | 1373 | 1168 |
| A de la trimiterea inițială până la primirea pe telefon | 1523 | 1315 |
| A de la trimiterea inițială până la preluarea pe telefon | 6767 | 6246 |
| A de la apariția cazului până la acțiunea operatorului | 3368 | 3072 |
| A de la acțiunea operatorului până la confirmarea pe telefon | 2026 | 2006 |
| A de la reconectare până la confirmarea pe telefon | 321 | 302 |
| B până la oprirea cu răspuns blocat | 616 | 587 |
| B de la trimitere până la primirea pe telefon | 1080 | 901 |
| B fără preluare până la finalul observației | 6156 | 5770 |

Ambele telefoane, releul și dispeceratul sunt simulate într-o singură pagină. Oprirea încercării este manuală. Expirarea automată, persistența după repornirea dispozitivului, telefoanele fizice, Bluetooth și acoperirea radio rămân neverificate aici.

## Surse și contribuții

OpenAI Codex a scris în acest proiect probele, controlul Chrome și acest ghid, pornind de la scenariul proiectului, deciziile din [docs/adr](../../docs/adr/), [cerințele demonstrației](../../docs/PROMPT.md) și interfața din [web](../../web/). Datele sunt opțiunile fictive din simulator. Rularea documentată a folosit biblioteca standard Node.js 26.14.0 (MIT, cu licențele componentelor incluse) și Google Chrome 158.0.8127.107 instalat local (licența Google Chrome). Niciunul dintre executabile nu este redistribuit.

## Un singur SOS pe Android prin Bluetooth

Rulează `node --test tests/ui/sos-late.test.mjs`. Pentru resurse extrase local dintr-un APK, setează `SOS_WEB_INDEX` la calea fișierului `assets/index.html`. Chrome încarcă fișierele prin [driverul local](chrome.mjs), fără server. Proba folosește Web Crypto și interfețele participantului și dispeceratului. Gesturile, tastatura, permisiunile, punctele, răspunsurile Android și transportul Bluetooth sunt simulate.

1. Alege motivul dacă vrei să îl schimbi. Ține apăsat **SOS** două secunde. Dacă ridici degetul mai devreme sau îl glisezi în afară, gestul se anulează. Cu tastatura sau tehnologia asistivă, activează același buton (Enter la tastatură), apoi alege **Trimite SOS**. La deschiderea dialogului este selectat **Renunță**.
2. Telefonul pornește alerta imediat. Dacă ai dat deja permisiunea, poate căuta un punct încă din timpul apăsării. Dacă are nevoie de permisiune, Android o cere după pornirea alertei. Alerta rămâne activă și când refuzi sau când telefonul nu obține poziția.
3. Telefonul include cel mult un punct, la trimiterea inițială sau obținut în primele 30 s de la SOS. Ține aplicația în prim-plan ca să poată trimite punctul pregătit până la 120 s de la SOS. **Oprește localizarea** sau **Oprește trimiterea poziției** închide doar această încercare de completare. Ieșirea din aplicație o închide definitiv.
4. Urmărește separat **Alertă primită** și **Alertă preluată**. La dispecerat, **Poziție după SOS** apare pe același caz, inclusiv după preluare. Deschide **Jurnal SOS** pe telefon pentru a vedea ce a plecat inițial și când a fost pregătit și confirmat punctul ulterior. Jurnalul se deschide la cerere și nu conține coordonate.

Proba A/B folosește câte o singură notificare de conectare pe telefon. Operatorul preia doar A, apoi doar B într-o rundă nouă. În ambele runde, primul răspuns livrat telefonului ales confirmă direct preluarea. A obține punctul după această confirmare. B îl are deja pregătit când primește confirmarea. În fiecare rundă, celălalt telefon rămâne la primire. Verificăm și pierderea răspunsului, expirarea pe ceasul monoton, revenirea în aplicație, schimbarea traseului și oprirea în timpul criptării. Verificăm dimensiunile și accesul la SOS, motiv, dialog și oprirea localizării de la 320 × 480 la 412 × 892 px, inclusiv 480 × 320 și 568 × 320 px pe orizontală.

OpenAI Codex (GPT-6.3 Astra) a scris în proiect modificările web, probele și aceste instrucțiuni pentru fluxul cu un singur buton cerut de Radu. Datele sunt fictive. Am folosit versiunile Node.js și Chrome de mai sus și, pentru împachetarea resurselor, Android SDK Build Tools 34.0.0 (`aapt2`, licența Android SDK). Dialogurile sistemului, TalkBack și transmiterea prin radio necesită verificări pe telefon.

## Compatibilitate cu puntea Android care oferă doar pregătire manuală

Rulează `node --test tests/ui/sos-fix.test.mjs`. Chrome încarcă pagina ambalată din memorie, în profiluri separate. Pagina, gesturile procesate de Chrome și criptarea Web Crypto folosesc codul aplicației. Atingerile, punctele, permisiunile, puntea Android și transportul sunt simulate. Nu se deschide un server.

1. La fiecare probă nouă, telefonul arată **Fără locație**. Apasă **Include locația** doar dacă vrei să adaugi un punct la acest SOS.
2. **Caut locația…** înseamnă că SOS poate pleca fără punct. **Oprește căutarea** retrage acordul. La **Locație pregătită**, telefonul are un punct pe care îl verifică din nou la trimitere. Îl poți elimina cu **Scoate locația**.
3. Ține SOS apăsat două secunde sau alege **Trimite în doi pași** și confirmă. Poți trimite oricând. Dacă starea se schimbă în timpul gestului sau în dialog, contează punctul disponibil la trimitere.
4. Verifică **Locație inclusă la SOS** sau **SOS fără locație**. Acest mesaj descrie conținutul alertei de pe telefon. Urmărește separat primirea la dispecerat și preluarea de către operator. **Reia aceeași alertă** păstrează conținutul inițial.

Proba A/B întrerupe legătura după ambele primiri și preia câte un singur caz. La reconectare, verifică preluarea doar pe telefonul ales, pe rând A și B. Verifică și o confirmare veche după începerea probei următoare. Alte probe acoperă refuzul, ieșirea din prim-plan, expirarea, datele invalide, salvarea eșuată și poziția butoanelor între 320 × 480 și 412 × 892 px, inclusiv 568 × 320 px pe orizontală.

Apelul local `SosFix.lastOutcome()` întoarce doar rezultatul ultimei citiri. Valoarea se șterge la o probă nouă. Un răspuns gol după **Locație pregătită** indică indisponibilitatea la trimitere. Telefonul nu poate deduce cauza exactă din acel răspuns.

Probele din 13 decembrie 2026 folosesc aceleași instrumente și licențe descrise mai sus. OpenAI Codex (GPT-6.3 Astra) a scris în proiect modificările interfeței, probele și acest ghid, cu date fictive și fără dependențe noi. Dialogul sistemului Android, TalkBack, poziția și legătura Bluetooth pe Motorola necesită o probă pe aparat.

## Orbită

Din rădăcină, `node --test tests/ui/orbit.test.mjs` deschide două profiluri Chrome temporare la 390 și 320 px. Web Crypto, stările telefonului, stocarea locală și dispeceratul folosesc codul aplicației. Puntea nativă, livrarea radio și întreruperea sunt simulate de probă. Verifică atingerea scurtă, alunecarea de pe buton, apăsarea timp de două secunde, alternativa în doi pași, o încercare oprită și reluată, confirmările greșite, duplicate și întârziate, preluarea doar pentru A și resetarea. A doua probă deschide interfața din panoul cu roluri grupate.

Pentru capturi locale opționale se poate prefixa comanda cu `ORBIT_SHOTS=build/verification/orbit`. Aceste capturi imită interfața nativă. Sunt obținute cu o punte de test și nu constituie măsurători ale radioului.

OpenAI Codex a adaptat aici cadranul, grafica SVG și gesturile din [propunerea Orbită](../../concepts/mobile/orbita/README.md) și a scris integrarea și testele. Fără biblioteci sau date suplimentare.
