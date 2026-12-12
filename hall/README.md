# Câte Sunmi V2 ar trebui într-o sală?

**Exercițiu de geometrie offline.** Deschide [index.html](index.html) într-un browser cu JavaScript, pe laptop sau telefon. Acesta este singurul fișier necesar. Pe telefon, dacă previzualizarea de fișiere afișează doar text, alege deschiderea în browser. Nu ai nevoie de server, instalare, cont sau abonament.

## EXERCIȚIU · Fișă de teren

Fișa pentru [1–3 Sunmi](../chain/README.md) pornește goală. Completezi manual câte o serie din [Măsoară distanța BLE](../docs/RAZA-LANT.md). Fișa nu comunică cu Motorola sau cu tabletele. Nu cere nume, GPS sau alte date personale.

### Știu doar distanța până la prima Sunmi

1. Apasă **Fișă de teren** și **Adaugă serie**. În „Istoric local” pe Motorola, deschide seria individuală. Alege numărul de Sunmi, cele 5 sau 10 probe pornite și **În teren**.
2. La **Conexiune la pornire** alege **Conexiune pregătită** dacă legătura era stabilită înainte de serie, **Pornire de la distanță** dacă ai început căutarea de la reper sau **Necunoscută** dacă nu știi. Păstrează seriile separate chiar la același reper. Nu deduce starea inițială din durata răspunsului sau din expirări.
3. La **Motorola – S1** scrie **Distanță (m)** și alege **Estimare** sau **Măsurare**. S1 este prima Sunmi. Lasă goale distanțele dintre tablete și **Total Motorola – ultima Sunmi** când nu le cunoști. În fișă și pe hârtie apar ca necunoscute. Cu o singură Sunmi, prima este și ultima.
4. Dacă reperul a fost etichetat greșit, păstrează numărul vechi la **Etichetă inițială (m)**, apoi corectează **Distanță (m)** și sursa. Eticheta e opțională și nu intră în calcule. Corecția privește doar seria editată. Istoricul de pe Motorola rămâne intact.
5. Alege **Starea traseului** și condițiile fiecărui segment. Dacă îți lipsesc observațiile, alege **Neverificată** și **Necunoscute**. O expirare singură nu identifică segmentul. Alege **Întrerupere nelocalizată** dacă ai observat o întrerupere fără să știi unde. **S2 oprită** marchează ambele legături afectate într-un lanț de trei. Adaugă o serie separată **După repornirea S2**, chiar dacă legătura nu revine.
6. Copiază reușitele, toate expirările, câte dintre ele au fost fără legătură și opririle, inclusiv zerourile. Completează p50 și p95 în milisecunde doar când ai reușite. Procentul este `100 × reușite / (reușite + expirări)`. La oprirea în pauză rămân doar încercările deja încheiate. Fără reușite sau expirări, procentul este indisponibil.

**Exemplu fictiv.** Ai etichetat reperul cu 18 m. Ulterior măsori 11,7 m până la S1. Păstrezi 18 la etichetă și treci 11,7 la distanță, cu sursa **Măsurare**. Dacă seria pornită de la distanță a avut cinci expirări fără legătură, scrii 0 reușite, 5 expirate, 5 fără legătură și 0 oprite. Lași timpii goi. Dacă repeți cu conexiunea pregătită, adaugi o serie nouă.

### Alte așezări și tipărire

- Scrie distanțele cunoscute în metri, de la 0,1 la 999,9, cu cel mult o zecimală. Poți folosi virgula sau punctul. Alege sursa fiecărei valori. Totalul este distanța directă de la Motorola la ultima Sunmi. Schimbarea numărului de tablete golește câmpul separat de total.
- **În linie** presupune că tabletele sunt aliniate în ordine, începând de la telefon. Fișa compară suma segmentelor cu totalul doar când le-ai completat pe toate. Nu completează automat nicio valoare lipsă. **Pe masă** șterge eticheta și distanțele seriei, pentru o probă fără distanțe declarate.
- **Tipărește doar fișa** include toate seriile. Dacă ai mai puțin de patru, primești spații libere până la patru. Poți tipări și formularul gol. Pe hârtie încercuiește E pentru estimare sau M pentru măsurare. **Tipărește** include și planul, pe pagină separată.
- Salvează local ca PDF înainte de reîncărcare sau închidere. Dezactivează antetele și subsolurile browserului dacă afișează calea fișierului. **Șterge** scoate o serie, iar **Golește fișa** le elimină pe toate după confirmare. Resetarea planului păstrează fișa. Reîncărcarea paginii șterge ambele.

În modul **Măsoară**, participantul și stația de probă sunt pe Motorola, fără IP. Pentru fiecare mesaj, ultima Sunmi face returul. Alerta și confirmarea primirii cer împreună patru traversări pe segment, deci 4, 8 sau 12 traversări BLE pe ruta declarată. O întrerupere la dus ori la întors poate împiedica primirea confirmată înainte de 10 s. Un răspuns valid pe telefon nu dovedește prin ce tablete a trecut mesajul. Procentul și timpii descriu întreaga serie. Nu estimează șansa fiecărui segment sau raza. Preluarea de către operator se verifică separat.

## Simulare de un minut

Toate valorile inițiale din plan sunt **ipoteze editabile**. Sala de 320 × 120 m, stocul de 6 tablete, pozițiile, razele și rezerva de 20% sunt inventate pentru a explica metoda. Nu am dedus distanțe din filmări, specificații sau măsurători reale.

1. Pornește cu **B · Puncte cu IP**, pe un culoar. Pentru ipoteza de 25 m, după marjă rămân 20 m de fiecare parte. Planul cere 8 tablete cu IP individual. Cu 6 rămân neacoperiți ultimii 80 m, între 240 și 320 m.
2. Apasă **Potrivește stocul**, apoi **Oprește o tabletă**. Alege T2. Golul pe ax devine 40 m. Mută telefonul acolo. Selectează un obiect sub desen, apoi atinge sala sau scrie X și Y în metri din colțul stânga sus. În B poți muta și o tabletă după număr. **Refă grila** anulează mutările tabletelor.
3. Alege **Toată sala**. Cu aceleași ipoteze grila rezultată are 10 coloane × 5 rânduri, adică 50 de puncte. Verifică hașurile și schimbă raza. Mesele și oamenii sunt ilustrativi. Desenul nu modelează atenuarea.
4. Alege **A · O tabletă**. Mută operatorul. O singură Sunmi chiar lângă telefon ajunge în acest model dacă rețeaua locală permite schimbul IP cu dispeceratul din acel punct. Lungimea legăturii IP nu se împarte la raza Bluetooth.
5. În **C · Lanț BLE**, distanța între tablete este o ipoteză separată de 15 m, redusă la 12 m. La pozițiile inițiale sunt 256 m între capete și 23 de tablete incluzând capetele. O oprire întrerupe șirul. Acest exemplu este o proiecție geometrică. Depășește limita de trei tablete a fișei de teren.

Fișa nu schimbă niciun parametru din plan. Chiar și o serie cu toate primirile confirmate nu validează o rază. Compară serii repetate în condiții similare. Păstrează ipotezele telefon–Sunmi și Sunmi–Sunmi separate. Verifică pe teren și accesul IP la fiecare punct care îl presupune.

## Ipoteze și limite

În simulare, lungimea și lățimea pot fi între 1 și 1.000 m, distanțele între 1 și 500 m, cu o zecimală. Marja poate fi 0–75%. Stocul este întreg, între 0 și 10.000.000. Calculăm cu valorile nerotunjite, cu toleranță numerică la pragurile întregi. Dimensiunile și discurile folosesc aceeași scară pe ambele axe. Pictogramele, oamenii, mesele și traseul IP sunt simboluri. IP-ul punctat ilustrează calea presupusă de la cea mai apropiată tabletă activă.

- **A și B** folosesc `r = rază telefon–Sunmi × (1 − marjă / 100)`. A verifică un singur punct. B presupune rețea locală accesibilă separat pentru fiecare tabletă. Nu dimensionăm rețeaua IP.
- **B pe ax** folosește `ceil(lungime / (2r))` segmente egale, fiecare cu tableta în centru. Pentru goluri, scădem din ax reuniunea intersecțiilor discurilor active cu axul, inclusiv pentru tabletele deplasate lateral. Această estimare acoperă o linie, fără lățimea culoarului.
- **B pe suprafață** caută cea mai mică grilă dreptunghiulară de celule egale cu `(L / coloane)² + (l / rânduri)² ≤ (2r)²`. Centrele acoperă geometric colțurile. Alte așezări pot fi mai economice. Pe planuri incomplete sau mutate, aria liberă este aproximată pe 1.024 de secțiuni verticale. Golurile foarte mici pot scăpa estimării. Până la 800 de poziții, hașura folosește conturul geometric al discurilor. Peste acest prag, afișăm celule libere, fără estimare de arie sau mutare individuală. Poziția telefonului față de cea mai apropiată tabletă se calculează în continuare.
- **C** presupune un segment drept de lungime `D`, o tabletă la fiecare capăt și legături locale la capete. Cu pasul maxim `d = distanță Sunmi–Sunmi × (1 − marjă / 100)`, rezultă `1 + ceil(D / d)` tablete. La `D = 0` este una singură. Pentru `D > 0`, pasul este `D / ceil(D / d) ≤ d`. Nu presupunem ocolire. Peste 800 de tablete active se ascund contururile individuale.
- Stocul ocupă planul din stânga, pe coloane de sus în jos în B, și de la telefon în C. Surplusul rămâne rezervă. Nicio tabletă nu este înlocuită automat după o oprire. Pozițiile telefonului și operatorului sunt relative la dimensiunile sălii. Schimbarea geometriei, a marjei sau a scenariului reface grila și anulează pozițiile manuale ale tabletelor. Numărul din plan rămâne cel al așezării inițiale.

## Ce s-a verificat

Din rădăcina proiectului, pe Linux cu Node.js și Google Chrome local, rulează `sh hall/check.sh`. Variabila `CHROME` poate indica executabilul. Pentru geometrie singură, rulează `node --test hall/formulas.test.mjs`.

Pe baza locală `8b2de6b` cu modificările din acest director, au trecut 32 de teste cu date fictive.

- Șapte teste de geometrie și patru [teste în Chrome](browser.test.mjs) la 320, 390 și 1.366 px. Acoperă serii cu 1–3 Sunmi, corectarea distanței cu păstrarea etichetei, sursele, porniri diferite la același reper, segmente și total necunoscute, verificarea în linie, întreruperi, opriri, expirări, timpi imposibili, independența planului, pregătirea pentru tipărire și resetarea.
- Am inspectat capturi ale fișei și exporturi PDF A4 din Chrome. Fișa goală, cea cu o serie și trei spații libere și cea cu patru serii au ocupat fiecare câte o pagină. Opt serii au ocupat două pagini. Planul cu fișa unei serii a ocupat două pagini.
- Două teste ale [simulatorului](../tests/ui/simulator.test.mjs) la 320 × 640 și 1.366 × 768. Operatorul preia doar A cu releul întrerupt. După reconectare, A vede preluarea, B doar primirea. Cele 19 [teste ale măsurării](../tests/ui/range.test.mjs) includ și cazul invers. După preluarea lui B și reîncărcare, B vede preluarea, A doar primirea.
- Telefoanele, radioul și transportul sunt simulate. Aceste probe nu verifică dispozitive fizice, distanțe, timpi radio, acoperire, rețeaua IP sau imprimante.

## Surse și contribuții

Cerințele lui Radu, [scenariul proiectului](../README.md), [glosarul](../GLOSSARY.md), [deciziile](../docs/adr/), [promptul](../docs/PROMPT.md) și descrierea inițială din `docs/RAZA.md` la `608295a`. Prima versiune a fișei folosește [descrierea lanțului](../chain/README.md), [ghidul seriilor](../docs/RAZA-LANT.md) și [afișajul Motorola](../web/range.js) din același proiect la `64b2408`. Opțiunea de după repornire ține cont și de limita documentată în `chain/README.md` la `e0b8a94`. Pentru recalibrare am folosit cerințele lui Radu, fișa, ghidul seriilor și afișajul Motorola din acest proiect la `8b2de6b`. OpenAI Codex a scris aici pagina, geometria, ilustrațiile SVG, fișa, datele fictive de test, testele și ghidul. Fără materiale din filmări, seturi de date, fonturi incluse, biblioteci sau componente externe în pagină. Sunt folosite API-urile browserului și fonturile instalate.

Pentru teste am folosit [controlul Chrome al proiectului](../tests/ui/chrome.mjs), biblioteca standard Node.js 26.14.0 (MIT și licențele componentelor incluse) și Google Chrome 158.0.8127.107 (licența Google Chrome). Inspecția PDF a folosit Poppler 24.02.0 (GPL-2.0 sau GPL-3.0). La realizarea inițială a planului, capturile au fost redimensionate pentru inspecție cu ImageMagick 6.9.12-98 (licența ImageMagick). Executabilele nu sunt redistribuite.
