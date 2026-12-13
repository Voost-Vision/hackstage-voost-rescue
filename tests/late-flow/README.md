# Când pleacă punctul dacă revine Bluetooth?

Dacă telefonul a primit confirmarea SOS-ului, [pagina participantului](../../web/app.js) poate trimite punctul pregătit chiar la revenirea canalului său. Nu trebuie să aștepte verificarea următoare, care are loc la fiecare 1,5 s. Până la confirmarea primirii, telefonul transmite numai SOS-ul.

În `41aa2cd`, [Mesh](../../web/mesh.js) alegea următorul pachet și număra încercarea înainte ca pagina să verifice legătura. Dacă alegea punctul în timpul pauzei, la reconectare putea fi rândul SOS-ului. După preluare, chiar și notificarea pierderii legăturii consuma o încercare de poziție.

Din `49f5498`, pagina îi spune lui Mesh dacă poate expedia punctul pe canalul telefonului. Lipsa canalului întrerupe alternarea fără a consuma încercări. Dacă legătura rămâne activă după trimiterea punctului, telefonul repetă SOS-ul la următoarea verificare cât timp așteaptă preluarea. Astfel, o [stație care ignoră poziția](../late-fix/compat.test.cjs) poate răspunde în continuare. Rămân valabile limita de 30 de încercări pentru același pachet și termenul inițial de 30 s.

## Repetă proba locală

Rulează din rădăcina proiectului, cu Node.js, Chrome local (`google-chrome` sau calea din `CHROME`) și JDK 17 în `JAVA_HOME` sau în `PATH`.

```sh
node --test tests/late-flow/reconnect.test.mjs
```

Pentru comparație, rulează același test cu pagina din istoricul local. Comanda extrage numai directorul web într-un dosar temporar și îl șterge la ieșire. La versiunea inițială, șase dintre cele zece scenarii eșuează. Node raportează separat și eșecul grupului.

```sh
(
  set -eu
  snapshot=$(mktemp -d tests/late-flow/.baseline-XXXXXX)
  trap 'rm -rf -- "$snapshot"' EXIT
  git archive 41aa2cd web | tar -xf - -C "$snapshot"
  SOS_WEB_INDEX="$snapshot/web/index.html" node --test tests/late-flow/reconnect.test.mjs
)
```

## Ce am observat pe 13 decembrie 2026

[Proba](reconnect.test.mjs) din `b3bf239` controlează ceasurile paginilor și execută verificările periodice dintre evenimente. Timpii sunt valori impuse în simulare. O emisie înseamnă un apel primit de puntea simulată a telefonului.

| Scenariu | Pagina din `41aa2cd` | Pagina din `49f5498` |
| --- | --- | --- |
| Legătura cade în timpul pregătirii la 2 s și revine la 29 999 ms | SOS | Punct |
| Prima emisie la 1 s se pierde, legătura revine la 29 999 ms | SOS | Același pachet de poziție |
| Primirea se confirmă în pauză, apoi apare doar canalul vecin. Primele patru emisii după revenirea canalului propriu | SOS, punct, SOS, punct | Punct, SOS, punct, SOS |
| 40 de întreruperi înainte de preluare | 30 de emisii ale punctului | 30 de emisii ale punctului |
| 40 de întreruperi după preluare | 15 emisii ale punctului | 30 de emisii ale punctului |
| Două runde A/B, câte două alerte. Puncte văzute la dispecerat și confirmate pe telefon până la 30 100 ms | 2 din 4, doar pe cazurile preluate | 4 din 4 |

La 30 000 ms, pe cazurile fără preluare pleacă numai SOS-ul. În seria cu 40 de întreruperi am repetat fiecare semnal de cădere și de revenire. Am văzut o singură citire și un singur pachet distinct de poziție în fiecare serie. Oprirea localizării, ascunderea paginii și revocarea accesului în pauză au lăsat să circule numai alerta.

### Două telefoane și un dispecerat în trei pagini Chrome

1. A și B trimit SOS la 0 ms. Stația primește ambele alerte la 100 ms. Telefoanele afișează **Alertă primită** la 200 ms, apoi pierd legătura.
2. La 500 ms, operatorul apasă **Preiau cazul A**. Ambele telefoane afișează încă doar primirea. A revine la 700 ms, repetă alerta și afișează **Alertă preluată** la 900 ms. Reacția operatorului și întoarcerea confirmării durează câte 400 ms în scenariu.
3. Ambele telefoane sunt din nou deconectate când obțin punctele la 2 s. Legăturile revin la 29 800 ms. La 29 900 ms, în versiunea corectată, apare **Poziție după SOS** pe fiecare fișă. Dispeceratul păstrează **2 cazuri · 1 preluat**.
4. Redarea preluării și răspunsul destinat celuilalt telefon lasă punctul neconfirmat. Numai răspunsul propriu, livrat la 30 100 ms, confirmă punctul trimis în termen. B rămâne la **Alertă primită** până la sfârșitul observației. Într-o rundă nouă operatorul alege B și numai B vede preluarea.

## Surse și limite

OpenAI Codex (GPT-6.3 Astra) a scris în proiect corecția, proba și ghidul pe baza cerinței lui Radu și a [deciziei pentru SOS](../../docs/adr/0005-un-singur-sos.md). Proba folosește [pagina locală](../../web/index.html), Web Crypto, [controlul Chrome](../ui/chrome.mjs), [scriptul gestului Android obținut pe JVM](../phone-fix/android.cjs) și [puntea de test](bridges.mjs). Datele sunt fictive. Raportul conține numărători, stări și intervale, fără coordonate, coduri sau pachete.

Am folosit Node.js 26.14.0 (MIT și licențele componentelor incluse), OpenSSL 3.5.9 (Apache-2.0), Google Chrome 158.0.8127.107 (licența Google Chrome), Eclipse Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception), Git 2.43.0 (GPLv2), GNU tar 1.35 și GNU coreutils 9.4 (GPLv3+). Nu am adăugat biblioteci.

[Proba cu harta Mac](../OFFLINE.md#poziția-care-apare-după-sos) este separată. Aici, Chrome deschide paginile din memorie, iar testul transmite cadrele fără server sau rută IP. Sunt simulate permisiunea, poziția și transportul BLE. Rămâne de verificat pe Motorola dacă legătura reală rezistă suficient pentru transmiterea cadrului, înregistrarea la stație și întoarcerea răspunsului. O emisie la 29 999 ms arată ce a ales pagina. Nu garantează livrarea în ultima milisecundă.
