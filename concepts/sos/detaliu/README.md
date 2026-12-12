# Localizarea cazului · Voost Rescue Mesh

**Exercițiu · Simulare.** Deschide [index.html](index.html) direct din copia locală a proiectului în Chrome pe calculator. Funcționează fără internet, instalare sau server. Păstrează în aceeași structură [web/mesh.js](../../../web/mesh.js), componenta comună pe care pagina o citește. Datele rămân în memoria filei. Reîncărcarea începe o rundă nouă.

[Captură cu SOS A și ultima poziție la 26 m](detaliu.png) · [Captură pe laptop cu pozițiile suprapuse și doar B preluat](coincidenta.png)

## Ce citești pe hartă

- **Roșu** marchează măsurarea din alerta inițială. Rămâne fixă la retransmitere, la preluare și la primirea altor poziții. Direcțiile în metri pornesc de la Arcul de Mentă. Nordul este sus.
- **Albastru** marchează cel mai recent raport simulat, ales după ora măsurării. În panou vezi separat ora la care a ajuns. Vechimea se calculează de la măsurare. Cercurile indică precizia raportată la scara planului.
- Distanța punctată leagă cele două măsurări. Ea nu dovedește deplasarea sau drumul urmat. La **SOS B**, ambele centre coincid. Cercurile arată separat ±4 m și ±8 m. Planul mic localizează SOS-urile inițiale și încadrează porțiunea mărită.
- **Jurnal** păstrează pentru cazul ales orele trimiterii, primirii, preluării, confirmărilor și rapoartelor. Folosește **+**, **−** și butonul de încadrare pentru cele trei scări.

## Un minut la dispecerat

1. Alege **SOS A**. Ambele telefoane afișează **Alertă primită**. La A, compară măsurarea inițială de la 21:13:47 cu cea de la 21:14:28, primită la 21:14:30.
2. Apasă **Releu conectat** ca să întrerupi legătura. Apasă **Preiau cazul A** și apoi **Poziție nouă**. A este preluat la stație. Ambele telefoane păstrează primirea, iar raportul așteaptă în coadă.
3. Apasă **Releu oprit** ca să refaci legătura. Verifică noua poziție și centrul fix al SOS-ului. Rămân două cazuri.
4. Apasă **Scenarii → Raport întârziat**, apoi **Jurnal**. Măsurarea mai veche este consemnată și ignorată. Verifică ora ultimei poziții pe hartă.
5. Apasă săgeata circulară din antet, apoi **Reia cu două alerte primite**. Alege **SOS B** și **Preiau cazul B**. Compară ambele telefoane.

| Moment verificat în interfață | Telefon A | Telefon B |
| --- | --- | --- |
| A preluat la stație, releu oprit | Alertă primită | Alertă primită |
| Releu reconectat după preluarea lui A | Alertă preluată | Alertă primită |
| Rundă nouă, numai B preluat cu releul activ | Alertă primită | Alertă preluată |

## Alte probe

| Comandă | Rezultat |
| --- | --- |
| Poziție nouă | Avansează seria fictivă a cazului ales. Punctul inițial rămâne fix. |
| Scenarii → Aceeași poziție ca la SOS | Centre comune și două precizii. Distanța este 0 m. |
| Scenarii → Poziție fără precizie | Se afișează ora și marcajul, fără cerc albastru. |
| Scenarii → Fără poziție → Începe doar cu reperul | Confirmi ștergerea rundei. Lipsesc ambele puncte. O poziție ulterioară lasă originea necunoscută. |
| Scenarii → Date vechi | Trec 3 minute. Ultima măsurare rămâne vizibilă cu avertisment. Încercările active expiră. După o preluare apasă **Reia** doar pe telefonul ales. |
| Săgeata circulară → Pornește cu releul oprit | Zero cazuri și două telefoane în așteptare. Pornește releul pentru a vedea doar pozițiile inițiale. |

## Ce este simulat

Dispeceratul și telefoanele folosesc direct `Mesh.Desk` și două instanțe `Mesh.Phone`, cu Web Crypto și releu în memorie. Perechea formată din slot și identificator păstrează separat cazurile de la același reper. Preluarea schimbă întâi starea stației. Telefonul află prin răspunsul verificat la repetarea aceleiași alerte.

[Protocolul](../../../docs/TRANSPORT.md) transmite un reper și, opțional, un punct inițial pe o grilă fictivă de 2 m. Copiile păstrează pachetul. **Actualizările de poziție sunt o propunere simulată separat.** Nu există urmărire în timp real. Rapoartele de exercițiu au coordonate locale proprii, oră, precizie opțională și o coadă în memorie. Rapoartele vechi, egale ca oră sau din alt caz nu înlocuiesc poziția acceptată.

Ceasul avansează în pași la acțiunile de simulare. Ora trimiterii vine de la telefonul simulat. Ora primei măsurări se deduce din profilul Mesh, aici cu 5 s înainte de trimitere. Orele și duratele sunt fictive. Avertismentul la 120 s de vechime este o alegere vizuală a propunerii. Separat, Mesh permite reîncercări timp de 120 s de la trimitere sau reluare. Aici schimbul se execută la evenimente, fără o buclă radio.

Nu se citesc senzori, date personale sau hărți reale. Nu se contactează servicii de urgență. Preluarea arată că operatorul și-a asumat cazul. Sosirea unei echipe rămâne neconfirmată. Probele nu acoperă aparate fizice, Bluetooth, IP, persistență, acoperire sau timpi reali.

## Reproducerea verificărilor

Din acest director, pe Linux cu Node.js și Chrome disponibile local, rulează

```sh
node --test exercise.test.cjs
node ui.test.cjs
```

[Probele de logică](exercise.test.cjs) acoperă opt cazuri, inclusiv reconectări repetate, expirare fără confirmare, copii, rapoarte vechi și reluare cu același identificator. [Proba de interfață](ui.test.cjs) folosește [Chrome cu profil temporar și comunicare prin conducte locale](browser.cjs). Deschide fișierul cu rețeaua dezactivată, acționează comenzile și citește separat ambele telefoane. Pentru regenerarea celor două PNG-uri rulează `node ui.test.cjs --capturi`. Variabila `CHROME` poate indica executabilul local.

Verificat pe 12 decembrie 2026 cu Node.js 26.14.0 și Google Chrome 158.0.8127.107 pe Linux. Au trecut cele opt probe și testul interfeței. Am verificat încadrarea celor două cazuri la 1024 × 768, 1280 × 720, 1366 × 768, 1440 × 840, 1440 × 900, 1536 × 960 și 1920 × 1080. Proba de mărire și micșorare a rulat la 1024 × 768.

## Surse, licențe și AI

- Versiunea locală de bază este `a6b4d30091a4ff09fe66a4e3983013e5159dcb4b`. [Scenariul echipei](../../../README.md), [glosarul](../../../GLOSSARY.md), [deciziile](../../../docs/adr/), [cerințele](../../../docs/PROMPT.md), [simulatorul](../../../web/app.js) și [consola](../../../network/console.js) stabilesc comportamentul. [Mesh](../../../web/mesh.js) furnizează terminalele, reperele și motivele fictive. Aceste materiale aparțin proiectului și nu au o licență separată în această copie.
- Radu a cerut vederea de detaliu și planul de ansamblu. OpenAI Codex (GPT-6.3 Astra) a creat în acest director interfața, desenul Canvas, simbolurile SVG, datele și rapoartele fictive, simularea, testele, documentația și capturile prin rulare locală. Marca grafică pornește de la identitatea Voost din [pagina proiectului](../../../web/index.html).
- Fără pachete, fonturi, hărți sau imagini terțe incluse. Se folosesc API-uri ale browserului și fonturile sistemului, cu preferință pentru Inter și Inter Tight (SIL Open Font License 1.1). Instrumentele de test instalate local sunt Node.js 26.14.0 (MIT, cu licențele componentelor sale) și Google Chrome 158.0.8127.107 (termenii Google Chrome). Nu sunt redistribuite.
