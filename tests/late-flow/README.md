# Când pleacă punctul dacă revine Bluetooth?

**SOS pleacă imediat.** Dacă telefonul a inclus deja poziția, nu o mai caută. Altfel, cu permisiunea ta, poate pregăti un singur punct în primele **30 de secunde de la SOS**. La 30 s căutarea s-a încheiat, chiar dacă poziția lipsește.

Dacă vezi **Poziție pregătită**, ține aplicația în prim-plan. Telefonul încearcă să trimită același punct criptat până la **2 minute de la SOS**, inclusiv după preluarea alertei. Nu îți urmărește deplasarea. Până când primește vestea că SOS-ul a ajuns la dispecerat, telefonul repetă doar alerta. Poate trimite punctul chiar la prima confirmare sau la revenirea legăturii.

- Dacă vrei să oprești căutarea, apasă **Oprește localizarea**. După pregătire, poți alege **Oprește trimiterea poziției**. Alerta și confirmările deja primite rămân pe ecran.
- Oprirea încercării, pierderea permisiunii sau ieșirea din aplicație încheie definitiv completarea. **Reia aceeași alertă** repetă numai SOS-ul inițial. Un punct deja ajuns la dispecerat rămâne acolo până la resetare.
- În [Jurnal SOS](../trial-log/README.md), **pregătită pe telefon** indică momentul obținerii punctului. **Trimitere în curs** apare după prima încercare de a-l trimite. Numai **confirmată de dispecerat** dovedește că a ajuns. Răspunsul poate sosi și după oprire.

## Două telefoane și un dispecerat în trei pagini Chrome

[Proba de reconectare](reconnect.test.mjs) folosește ceasuri simulate. În fiecare rundă operatorul preia un singur caz.

1. A și B trimit SOS la 0 ms. Stația primește ambele alerte la 100 ms. Telefoanele afișează **Alertă primită** la 200 ms, apoi pierd legătura.
2. La 500 ms, operatorul apasă **Preiau cazul A**. Ambele telefoane afișează încă doar primirea. A revine la 700 ms, repetă alerta și afișează **Alertă preluată** la 900 ms. Reacția operatorului și întoarcerea confirmării durează câte 400 ms în scenariu.
3. Ambele telefoane sunt deconectate când obțin punctele la 2 s. La 40 s, pe fiecare se văd punctul pregătit și butonul de oprire. Jurnalul încă nu arată nicio încercare de trimitere a punctului.
4. La 51 s, fiecare telefon trimite punctul la revenirea legăturii. La 51,5 s, dispeceratul afișează **2 cazuri · 1 preluat**. Pe ambele fișe apare **Poziție după SOS · întârziere 2 s**. Întârzierea arată când a obținut telefonul punctul.
5. La 51,9 s, repetarea preluării și răspunsul destinat celuilalt telefon lasă punctul neconfirmat. Numai răspunsul propriu, la 52 s, confirmă punctul. B rămâne la **Alertă primită**. În runda următoare, operatorul alege B și numai B vede preluarea.

## Limite verificate în Chrome pe 13 decembrie 2026

| Situație simulată | Rezultat observat |
| --- | --- |
| Punct pregătit la 29 999 ms. Prima confirmare a SOS-ului vine la 52 000 sau 119 999 ms | Telefonul predă punctul imediat punții. La 119 999 ms, prima confirmare include și preluarea. |
| Prima poziție disponibilă la 30 000 ms, după preluare | Căutarea s-a oprit. Nicio citire a punctului. |
| 40 de întreruperi rapide înainte sau după preluare, apoi reveniri la 51 000 și 119 999 ms | După primele 30 de încercări, ambele reveniri transmit din nou exact același pachet. O singură citire în fiecare serie. |
| Prima confirmare sau reconectarea la 120 000 ms | Nicio nouă trimitere a punctului. O dovadă pentru un punct trimis în termen poate fi afișată la 120 001 ms. |
| După preluare și o primă emisie, la 40 s oprim din buton, ascundem sau închidem pagina, retragem acordul ori simulăm o eroare a punții | Preluarea rămâne vizibilă. Nu apare confirmarea poziției și nu mai pleacă nicio completare până la sfârșitul observației, la 120 001 ms. |
| Reluăm după oprire la 40 s sau după expirare la 120 s | Până la 130 s circulă numai pachetul SOS inițial. |

## Repetă proba locală

Pentru datele de mai sus am folosit [pagina participantului](../../web/sos-fix.js) din `7d92a55`, [Mesh](../../web/mesh.js) din `43f497a` și probele din `0834542`. După integrarea acestor versiuni, rulează din rădăcina proiectului, cu Node.js, Chrome local (`google-chrome` sau calea din `CHROME`) și JDK 17 în `JAVA_HOME` sau în `PATH`.

```sh
node --test --test-concurrency=1 tests/late-flow/reconnect.test.mjs \
  tests/ui/sos-late.test.mjs tests/trial-log/panel.test.mjs
```

Dacă modificările paginii și ale Mesh sunt încă pe ramuri separate, poți reproduce combinația de resurse web din istoricul local. Din versiunea de teste `0834542`, comanda de mai jos folosește un dosar temporar pentru [reconectare](reconnect.test.mjs) și [interfața SOS](../ui/sos-late.test.mjs). [Panoul jurnalului](../trial-log/panel.test.mjs) citește fișierele din copia de lucru.

```sh
(
  set -eu
  snapshot=$(mktemp -d tests/late-flow/.paired-XXXXXX)
  trap 'rm -rf -- "$snapshot"' EXIT
  git archive 7d92a55 web | tar -xf - -C "$snapshot"
  git show 43f497a:web/mesh.js > "$snapshot/web/mesh.js"
  SOS_WEB_INDEX="$snapshot/web/index.html" node --test --test-concurrency=1 \
    tests/late-flow/reconnect.test.mjs tests/ui/sos-late.test.mjs tests/trial-log/panel.test.mjs
)
```

Cu această combinație, pe 13 decembrie 2026 au trecut toate cele 70 de verificări raportate de Node. Sunt 21 de scenarii de reconectare și grupul lor, 42 de teste pentru interfața SOS și 6 pentru panoul jurnalului. La șase dimensiuni de ecran, inclusiv 320 × 480 și 480 × 320 px, am verificat că butonul de oprire este vizibil și accesibil la atingere în timpul căutării. După pregătirea punctului am repetat verificarea și am apăsat butonul.

## Comparația anterioară cu termen de 30 s

În `41aa2cd`, Mesh alegea următorul pachet și număra încercarea înainte ca pagina să verifice legătura. Din `49f5498`, pagina îi spune lui Mesh dacă poate expedia punctul pe canalul telefonului. Lipsa canalului întrerupe alternarea fără a consuma încercări. Pe o legătură stabilă, punctul alternează cu SOS-ul cât timp participantul așteaptă preluarea. Astfel, o [stație care ignoră poziția](../late-fix/compat.test.cjs) poate răspunde în continuare.

Tabelul păstrează rezultatele versiunii de test `b3bf239`. În ambele versiuni comparate, atât căutarea, cât și trimiterea se opreau la 30 s.

| Scenariu | Pagina din `41aa2cd` | Pagina din `49f5498` |
| --- | --- | --- |
| Legătura cade în timpul pregătirii la 2 s și revine la 29 999 ms | SOS | Punct |
| Prima emisie la 1 s se pierde, legătura revine la 29 999 ms | SOS | Același pachet de poziție |
| Primirea se confirmă în pauză, apoi apare doar canalul vecin. Primele patru emisii după revenirea canalului propriu | SOS, punct, SOS, punct | Punct, SOS, punct, SOS |
| 40 de întreruperi înainte de preluare | 30 de emisii ale punctului | 30 de emisii ale punctului |
| 40 de întreruperi după preluare | 15 emisii ale punctului | 30 de emisii ale punctului |
| Două runde A/B, câte două alerte. Puncte văzute la dispecerat și confirmate pe telefon până la 30 100 ms | 2 din 4, doar pe cazurile preluate | 4 din 4 |

## Surse și limite

OpenAI Codex (GPT-6.3 Astra) a scris în proiect corecția, proba și ghidul pe baza cerinței lui Radu și a [deciziei pentru SOS](../../docs/adr/0005-un-singur-sos.md). Proba folosește [pagina locală](../../web/index.html), Web Crypto, [controlul Chrome](../ui/chrome.mjs), [scriptul gestului Android obținut pe JVM](../phone-fix/android.cjs) și [puntea de test](bridges.mjs). Datele sunt fictive. Raportul conține numărători, stări și intervale, fără coordonate, coduri sau pachete.

Am folosit Node.js 26.14.0 (MIT și licențele componentelor incluse), OpenSSL 3.5.9 (Apache-2.0), Google Chrome 158.0.8127.107 (licența Google Chrome), Eclipse Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception), Git 2.43.0 (GPLv2), GNU tar 1.35 și GNU coreutils 9.4 (GPLv3+). Nu am adăugat biblioteci.

[Proba cu harta Mac](../OFFLINE.md#poziția-care-apare-după-sos) este separată. Aici, Chrome deschide paginile din memorie, iar testul transmite cadrele fără server sau rută IP. Sunt simulate permisiunea, poziția și transportul BLE. În cele două runde la 51 s, telefonul ales folosește metoda simulată `sendLateFix`, iar celălalt folosește `send` din puntea veche. Când există metoda dedicată, SOS-ul continuă prin `send`. O emisie înseamnă un apel primit de punte. Predarea la 119 999 ms nu garantează livrarea prin radio în ultima milisecundă. Proba nu măsoară Android WebView, permisiunile sistemului sau timpul radio pe aparate.
