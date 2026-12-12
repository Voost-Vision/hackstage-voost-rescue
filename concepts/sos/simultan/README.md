# Alerte simultane · Voost Rescue Mesh

**Exercițiu · Simulare.** Deschide [index.html](index.html) direct în Chrome din copia acestui proiect. Păstrează structura directoarelor, fiindcă pagina folosește [web/mesh.js](../../../web/mesh.js). Merge offline, fără instalare sau server. Datele se păstrează în memorie până la reîncărcare.

[Dispecerat · 1440 × 900](dispecerat.png) · [Laptop · 1280 × 720](laptop.png)

## Ce citești pe hartă

- Alege litera unui SOS din listă sau de pe hartă. Eticheta mare, roșie, arată cazul selectat. Linia ei se termină în locul inițial. La Scena Licurici, A și B au coordonate identice, cu etichete separate. Marcajul verde cu bifă înseamnă preluare. Bifa se păstrează și pe eticheta roșie a unui caz deja preluat.
- Punctul albastru arată ultimul raport simulat al cazului selectat. Eticheta include litera și vechimea. Cercurile punctate indică precizia declarată, când există. Distanța este cea dintre punctele de pe plan, în linie dreaptă. Nu indică traseul persoanei.
- În fișă, ora SOS-ului este cea de trimitere. Vechimea lui se calculează de la trimitere. Pentru poziția ulterioară se folosește ora măsurării, inclusiv după reconectare. Jurnalul consemnează separat momentul primirii rapoartelor. Toate orele aparțin aceluiași ceas fictiv, care avansează la comenzi.
- Lista începe cu alertele nepreluate, în ordinea primirii la stație. **Ora primirii** inversează ordinea lor. Cazurile preluate sunt grupate dedesubt, cu ultima preluare prima. Butoanele **+** și **−** modifică scara în jurul cazului ales. Butonul cu patru colțuri readuce toate alertele în cadru.

## Demonstrație de un minut

1. Cu A selectat, apasă **SOS nou**. G apare în același loc. A rămâne selectat. Alege B pe hartă, inversează ordinea listei, apoi selectează A din listă.
2. Apasă **Poziție nouă**. Raportul albastru trece de la Aleea Iris la Grădina Nova. SOS-ul rămâne la Scena Licurici. Apasă **Mesaj întârziat**. Raportul mai vechi este ignorat. Verifică ora în **Jurnal**.
3. Alege C. Pătratul gol marchează doar reperul, lipsesc coordonatele. D are o poziție veche, iar E una fără precizie declarată. Al doilea **SOS nou** adaugă H la Fântâna Mira. Selectează B și apasă **Poziție nouă**. Inelul lui H înconjoară punctul albastru al lui B.
4. Apasă **Probă A/B** și **Începe din nou**. Sunt exact două cazuri. Ambele telefoane afișează **Alertă primită**. Oprește **Releu activ** și apasă numai **Preiau cazul A**. Stația arată o preluare. Ambele telefoane încă arată primirea.
5. Apasă **Releu oprit** pentru reconectare. Verifică fiecare telefon. Repetă cu **Resetare**, **Începe din nou** și preluare numai pe B. **Toate cazurile** revine la scenariul extins după confirmare.

| Alegerea operatorului | Telefon A după reconectare | Telefon B după reconectare | Dispecerat |
| --- | --- | --- | --- |
| Doar A | Alertă preluată | Alertă primită | 2 cazuri, 1 preluat |
| Doar B | Alertă primită | Alertă preluată | 2 cazuri, 1 preluat |

**Întrerupere mai lungă.** Oprește releul, generează un raport pentru A, preia A și apasă **+5 min**. La reconectare, poziția întârziată își păstrează vechimea. Încercările de confirmare au expirat după 120 s. Telefonul A păstrează primirea până la **Reia A**. Se folosește aceeași alertă. B rămâne la primire. Pragul vizual de 2 minute pentru o poziție veche este o alegere a machetei, independentă de durata încercărilor Mesh.

## Ce s-a verificat

Din acest director, pe Linux cu Node.js și Google Chrome local, rulează probele fără pachete suplimentare. Poți indica executabilul prin variabila `CHROME`.

```sh
node --test tests/exercise.test.cjs tests/interface.test.mjs
CAPTURI=1 node --test tests/interface.test.mjs
```

A doua comandă rescrie cele două PNG-uri din pagina inițială. Chrome pornește cu un profil temporar în acest director, comunică prin pipe și deschide pagina cu rețeaua dezactivată.

Pe 12 decembrie 2026 au trecut cele cinci probe de model și cele șase scenarii din proba Chrome. Am verificat tabelul în ambele sensuri, inclusiv după două reconectări, dubluri, o confirmare întârziată și una adresată celuilalt telefon. Probele verifică și selecția după reordonare, sosirea altui SOS, coincidența punctelor, un raport întârziat, datele lipsă, expirarea și reluarea. La 1024 × 680, 1280 × 720, 1366 × 768, 1440 × 900 și 1920 × 1080 am verificat încadrarea controalelor principale și accesul la marcajele inițiale.

## Ce rămâne simulat

- Numai A și B au terminale `Mesh.Phone` și o stație comună `Mesh.Desk`. Terminalele emit pachete de exercițiu distincte cu aceeași celulă din grilă, profilul de precizie ±4 m, măsurată cu 5 s înainte de SOS. Releul este o legătură în memorie. Schimbul se face la inițializare, preluare, reluare sau reconectare. Simularea nu reproduce cadența radio.
- C–H sunt fișe fictive de dispecerat, cu preluare locală. În scenariul extins sunt șase cazuri inițiale și cel mult două adăugate la comandă. Nu există alte telefoane simulate.
- [Protocolul](../../../docs/TRANSPORT.md) repetă pachetul inițial al SOS-ului. Toate pozițiile ulterioare sunt evenimente independente, inventate pentru această propunere. Nu există urmărire în timp real, GPS, Bluetooth fizic, comunicații externe sau contact cu serviciile de urgență. Preluarea confirmă asumarea cazului de către operator. Sosirea ajutorului rămâne neconfirmată.
- Timpii sunt prestabiliți pentru demonstrație. A și B primesc prima confirmare la 3 s de la trimitere. Pentru o preluare cu legătura activă, confirmarea ajunge după 1 s simulat. Aceste intervale nu măsoară latența sau acoperirea reală. Nu am testat dispozitive fizice ori alte browsere.

## Surse, licențe și contribuții AI

- Cerințele lui Radu, [scenariul](../../../README.md), [glosarul](../../../GLOSSARY.md), [promptul proiectului](../../../docs/PROMPT.md), [deciziile despre confirmări](../../../docs/adr/0001-primire-si-preluare.md) și [alerta fără semnal](../../../docs/adr/0002-alerta-fara-semnal.md) stau la baza propunerii.
- Baza locală este `a6b4d30091a4ff09fe66a4e3983013e5159dcb4b`. [Dispeceratul](../../../web/app.js) a servit drept referință de comportament. Singura dependență de cod la rulare în afara directorului este [Mesh](../../../web/mesh.js) din același proiect, folosit nemodificat. De acolo provin și motivele alertelor, Scena Licurici, Arcul de Mentă și Podul Indigo.
- OpenAI Codex (GPT-6.3 Astra) a proiectat și implementat această variantă, planul SVG, simbolurile, reperele suplimentare, datele fictive, testele și ghidul și a produs capturile din Chrome. Codul și materialele sunt ale proiectului. Nu s-au importat hărți, fișiere de font, seturi de pictograme, date sau biblioteci terțe. Fonturile se aleg dintre cele disponibile local.
- Instrumentele de verificare au fost Node.js 26.14.0 (MIT și licențele componentelor incluse) și Google Chrome 158.0.8127.107 (licența Google Chrome), instalate local și nedistribuite aici. Pagina folosește API-urile browserului, inclusiv Web Crypto.
