# Jurnalul Sunmi pe Linux

Din rădăcina proiectului, cu Node.js cu Web Crypto global și JDK 17, rulează cele opt probe.

```sh
node --test chain/tests/log/log.test.cjs chain/tests/log/incidents.cjs
```

Am reprodus trei eșecuri în varianta de test `c63ea8d`, cu jurnalul de la `7387a54`. La versiunea 0.3 a APK-ului separat trec toate cele șapte probe în JVM. Pentru o singură reproducere, de exemplu coada plină, folosește `node --test --test-name-pattern='Șterge' chain/tests/log/incidents.cjs`.

Ștergerea confirmată elimină și scrierile încă în coadă. La citire, exportul omite orice final fără LF. La următoarea scriere se elimină doar acel final incomplet înainte de a adăuga rândul nou. Am verificat inclusiv prima scriere întreruptă și un fragment care depășește două blocuri de citire. Dialogul reunește ultimele evenimente din ambele generații. APK-ul folosit inițial pe tablete, versiunea 0.2, nu conține aceste corecții.

Runnerul caută Java în `JAVA_HOME/bin`, iar dacă variabila lipsește încearcă `~/.local/opt/jdk-17.0.21+9/bin`. Folosește `PATH` dacă executabilul lipsește. Compilează sursele din copia de lucru cu `--release 8`. Clasele, jurnalele și exporturile stau temporar sub acest director, în `.log-*`. Se șterg la sfârșitul rulării. Fiecare proces Java și compilarea au maximum 45 s. Sincronizările interne au limite de 5–20 s.

## Ce trece în [probele curente](log.test.cjs)

1. **A/B și repornire.** Două telefoane simulate cer ajutor la Podul Indigo. Ambele primesc confirmarea primirii. În pauză, operatorul preia doar A. Până la reluarea legăturii ambele telefoane păstrează doar primirea. Repetarea cererilor lasă două cazuri. După reconectare, A are primire și preluare, B doar primire. Verificarea se face în stările telefoanelor și ale dispeceratului. Jurnalul nu poate stabili cine a văzut confirmarea.

   Cele două treceri folosesc sesiuni diferite. După fiecare oprire, o JVM nouă citește același director și trebuie să obțină același export și aceleași evenimente recente. Secvențele reîncep la 1. Un apel întârziat și un al doilea `stop` nu lasă rânduri suplimentare. Verificăm câmpurile, direcțiile, duratele simulate, inclusiv deconectarea `gatt_133`, și referința calculată independent din primele 16 cifre hexazecimale SHA-256 ale pachetului ASCII. Căutăm în export și în textul recent pachetele brute, codurile fictive, identificatorii cazurilor, reperul și motivul. Referințele rămân corelabile între evenimente. Proba acoperă aceste date și codurile de eveniment folosite aici.

2. **Rotație, export și consimțământ.** Două fire produc evenimente în loturi până la două rotații reale pe disc. Rândul care atinge sau depășește 4 MiB rămâne întreg, următorul începe fișierul nou. După prima rotație, cititorul se oprește la primul bloc al exportului până când scriitorul încheie încă o rotație. Exportul lent trebuie să coincidă octet cu octet cu fișierele inițiale, iar exportul nou cu ultimele două generații. Se verifică UTF-8, LF final, fiecare obiect JSON, continuitatea secvențelor, ordinea și ultimele 40 de evenimente. În rularea de referință s-au generat 42 883 de rânduri și s-au păstrat 21 481. Numerele depind de lungimea rândurilor.

   După oprire, „Șterge…” urmat de „Renunță” păstrează exportul intact. Confirmarea „Șterge” elimină ambele fișiere. Exportul și lista rămân goale la următoarea pornire.

3. **Scriere refuzată.** Un director ocupă temporar locul fișierului curent. Eșuează `start`. După restabilirea destinației, dialogul arată un eveniment nesalvat și eroarea `scan_timeout`. În timpul rulării nu oferă ștergerea. Exportul conține secvențele 2 și 3, fără renumerotare.

4. **Durata legăturii după o eroare.** După o scriere eșuată și starea de reîncercare, o deconectare `gatt_133` fără conexiune reușită are durata necunoscută. Doar o nouă conectare pornește din nou cronometrul. O probă de semnal nu schimbă durata. Am introdus regresia după [observația de pe prima Sunmi](../../../docs/PROBE.md#ce-a-văzut-prima-tabletă). OpenAI Codex a scris proba și corecția în acest proiect.

## Defecte reproduse în [incidents.cjs](incidents.cjs)

| Condiția simulată | Rezultat observat la versiunea de referință |
|---|---|
| Scriitorul este ținut pe loc. `start`, 510 stări și `stop` ocupă cele 512 locuri. Utilizatorul confirmă ștergerea. | [clear](../../src/TraceLog.java#L190) aruncă `RejectedExecutionException` în acțiunea dialogului. Ștergerea nu intră în coadă. |
| Lipsesc ultimii patru octeți din ultimul `stop`. Serviciul repornește. | Citirea recentă sare peste finalul rupt, însă [append](../../src/TraceLog.java#L123) lipește noul `start` de el. Rândul 16 din export este invalid. Această întrerupere simulată este distinctă de exportul simultan din proba de rotație. |
| După rotație se păstrează în fișierul curent doar primul rând complet. Generația precedentă rămâne intactă. | [recent](../../src/TraceLog.java#L165) arată 1 eveniment din ultimele 40. Exportul are ambele generații. |

## Ce se execută și ce rămâne simulat

[LogProbe](LogProbe.java) folosește [TraceLog](../../src/TraceLog.java) și [Frame](../../../android/src/Frame.java) nemodificate. Accesează prin reflecție doar executorul `WRITER`, pentru a aștepta operațiile deja depuse, a reproduce blocarea și a închide firele. [Runnerul](probe.cjs) compilează metoda `showLog()` extrasă la fiecare rulare din [ChainActivity](../../src/ChainActivity.java) într-o [gazdă de test](DialogProbe.java.in). Se execută acțiunile originale ale dialogului. Interfața Android, starea serviciului, bateria și ceasul monoton sunt simulate. Dublura locală pentru `org.json` acoperă obiectele plate cu numere întregi și șiruri din probă. Node.js validează separat exportul cu `JSON.parse`.

[Mesh.Phone și Mesh.Desk](../../../web/mesh.js) generează, criptează și verifică pachetele de exercițiu. Proba furnizează evenimentele de releu și livrează în memorie răspunsurile. Procesul Java repornește pe Linux. Nu se rulează APK-ul, serviciul Android, furnizorul ADB, radio BLE sau un aparat Sunmi. Rămân de verificat pe dispozitive persistența după decuplarea cablului, repornirea Android, ecranele, notificarea, transportul și exportul ADB.

## Surse, licențe și contribuții

Cerința lui Radu, [glosarul](../../../GLOSSARY.md), [decizia despre confirmări](../../../docs/adr/0001-primire-si-preluare.md) și sursele proiectului de mai sus au stat la baza probelor. OpenAI Codex a scris în acest proiect instrumentarea, testele, simulările, datele fictive și documentul. Nu s-au importat seturi de date, biblioteci sau implementări externe. Am folosit bibliotecile standard din Eclipse Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception) și Node.js 26.14.0 (MIT pentru nucleu și licențele componentelor incluse). Uneltele nu se redistribuie.
