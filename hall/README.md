# Câte Sunmi V2 ar trebui într-o sală?

**Exercițiu de geometrie offline.** Deschide [index.html](index.html) într-un browser cu JavaScript, pe laptop sau telefon. Acesta este singurul fișier necesar. Pe telefon, dacă previzualizarea de fișiere afișează doar text, alege deschiderea în browser. Nu ai nevoie de server, instalare, cont sau abonament.

## Exemplu pentru un minut

Toate valorile inițiale sunt **ipoteze editabile**. Sala de 320 × 120 m, stocul de 6 tablete, pozițiile, razele și rezerva de 20% sunt inventate pentru a explica metoda. Nu am dedus distanțe din filmări, specificații sau măsurători reale.

1. Pornește cu **B · Puncte cu IP**, pe un culoar. Pentru ipoteza de 25 m, după marjă rămân 20 m de fiecare parte. Planul cere 8 tablete cu IP individual. Cu 6 rămân neacoperiți ultimii 80 m, între 240 și 320 m.
2. Apasă **Potrivește stocul**, apoi **Oprește o tabletă**. Alege T2. Golul pe ax devine 40 m. Mută telefonul acolo. Selectează un obiect sub desen, apoi atinge sala sau scrie X și Y în metri din colțul stânga sus. În B poți muta și o tabletă după număr. **Refă grila** anulează mutările tabletelor.
3. Alege **Toată sala**. Cu aceleași ipoteze grila rezultată are 10 coloane × 5 rânduri, adică 50 de puncte. Verifică hașurile și schimbă raza. Mesele și oamenii sunt ilustrativi. Desenul nu modelează atenuarea.
4. Alege **A · O tabletă**. Mută operatorul. O singură Sunmi chiar lângă telefon ajunge în acest model dacă rețeaua locală permite schimbul IP cu dispeceratul din acel punct. Lungimea legăturii IP nu se împarte la raza Bluetooth.
5. În **C · Lanț BLE**, distanța între tablete este o ipoteză separată de 15 m, redusă la 12 m. La pozițiile inițiale sunt 256 m între capete și 23 de tablete incluzând capetele. O oprire întrerupe șirul. **Produsul nu oferă acum acest lanț de Sunmi.**

Butonul de resetare din antet reface planul inițial și păstrează seriile din fișă. **Tipărește** deschide dialogul local pentru plan și fișă, inclusiv rânduri libere. Salvează local ca PDF dacă browserul permite. Reîncărcarea paginii șterge planul editat și fișa. Pagina nu transmite date, nu are câmpuri de identificare și nu solicită Bluetooth, poziția sau acces la dispozitive.

## Cum aleg raza după o probă?

Folosește **Fișă de probă**. Transferul este manual. În aplicația proiectului, proba „Măsoară distanța BLE” lucrează cu un singur releu și IP oprit. Alege o distanță declarată în metri. Ține separat „Pe masă”. Repetă serii de 5 sau 10 în aglomerație, inclusiv în zonele dificile, schimbând câte o condiție. O conexiune sau intensitatea semnalului (RSSI) nu dovedesc livrarea.

- Stația de probă este pe telefon. Alerta criptată trece prin releu spre stație. Confirmarea primirii revine prin același releu și se verifică pentru alerta corectă înainte de 10 s. Sunt patru treceri radio. Proba nu verifică IP-ul către operator sau preluarea.
- Notează distanța, confirmările, expirările inclusiv fără legătură și opririle. Procentul este `100 × confirmate / (confirmate + expirate)`. Opritele rămân vizibile separat. Fără probe încheiate nu există procent.
- **Folosește** copiază distanța unei serii complet confirmate, fără opriri, în perechea corespunzătoare. Acesta este un filtru de lucru ales aici. Nu certifică distanța și nu alege automat raza maximă. Poți scrie manual altă valoare. Copia rămâne independentă de editarea sau ștergerea seriei.
- Alege prudent o distanță repetabilă în mai multe serii și aplică rezervă. Verifică separat IP-ul fiecărei poziții și returul sub încărcare. Pentru C ar trebui o probă distinctă între două Sunmi, cu propria fereastră de observare. Nu reutiliza distanța telefon–Sunmi.
- Verifică separat două alerte fictive. După reconectare, numai telefonul cazului preluat trebuie să vadă preluarea. Celălalt rămâne la primire. Niciuna nu promite sosirea ajutorului.

## Ipoteze și limite

Lungimea și lățimea pot fi între 1 și 1.000 m, distanțele între 1 și 500 m, cu o zecimală. Marja poate fi 0–75%. Stocul este întreg, între 0 și 10.000.000. Calculăm cu valorile nerotunjite, cu toleranță numerică la pragurile întregi. Dimensiunile și discurile folosesc aceeași scară pe ambele axe. Pictogramele, oamenii, mesele și traseul IP sunt simboluri. IP-ul punctat ilustrează calea presupusă de la cea mai apropiată tabletă activă.

- **A și B** folosesc `r = rază telefon–Sunmi × (1 − marjă / 100)`. A verifică un singur punct. B presupune rețea locală accesibilă separat pentru fiecare tabletă. Nu dimensionăm rețeaua IP.
- **B pe ax** folosește `ceil(lungime / (2r))` segmente egale, fiecare cu tableta în centru. Pentru goluri, scădem din ax reuniunea intersecțiilor discurilor active cu axul, inclusiv pentru tabletele deplasate lateral. Această estimare acoperă o linie, fără lățimea culoarului.
- **B pe suprafață** caută cea mai mică grilă dreptunghiulară de celule egale cu `(L / coloane)² + (l / rânduri)² ≤ (2r)²`. Centrele acoperă geometric colțurile. Alte așezări pot fi mai economice. Pe planuri incomplete sau mutate, aria liberă este aproximată pe 1.024 de secțiuni verticale. Golurile foarte mici pot scăpa estimării. Până la 800 de poziții, hașura folosește conturul geometric al discurilor. Peste acest prag, afișăm celule libere, fără estimare de arie sau mutare individuală. Poziția telefonului față de cea mai apropiată tabletă se calculează în continuare.
- **C** presupune un segment drept de lungime `D`, o tabletă la fiecare capăt și legături locale la capete. Cu pasul maxim `d = distanță Sunmi–Sunmi × (1 − marjă / 100)`, rezultă `1 + ceil(D / d)` tablete. La `D = 0` este una singură. Pentru `D > 0`, pasul este `D / ceil(D / d) ≤ d`. Nu presupunem ocolire. Peste 800 de tablete active se ascund contururile individuale.
- Stocul ocupă planul din stânga, pe coloane de sus în jos în B, și de la telefon în C. Surplusul rămâne rezervă. Nicio tabletă nu este înlocuită automat după o oprire. Pozițiile telefonului și operatorului sunt relative la dimensiunile sălii. Schimbarea geometriei, a marjei sau a scenariului reface grila și anulează pozițiile manuale ale tabletelor. Numărul din plan rămâne cel al așezării inițiale.

## Ce s-a verificat

Din rădăcina proiectului, pe Linux cu Node.js și Google Chrome local, rulează `sh hall/check.sh`. Variabila `CHROME` poate indica executabilul. Pentru geometrie singură, rulează `node --test hall/formulas.test.mjs`.

- Șapte probe de geometrie, inclusiv praguri, colțuri, discuri suprapuse, căderi și cazul extrem de 1.000 × 1.000 m cu raza utilă de 0,25 m.
- Trei probe prin `file://` la 320, 390 și 1.366 px cu atingere simulată sau mouse. Acoperă interacțiunile, validarea, fișa, pregătirea tipăririi și resetarea. Inspecție vizuală în Chrome headless la 320, 390, 960 și 1.440 px. Tipărirea implicită în PDF a produs două pagini A4, planul și fișa goală.
- Pe baza locală `e64e8ef`, cele două probe [ale simulatorului](../tests/ui/README.md) au trecut la 320 × 640 și 1.366 × 768. Operatorul preia doar A cu releul întrerupt. După reconectare, A vede preluarea, B doar primirea. În total, 12 probe pe această bază.
- Separat, cu fișierele aceluiași proiect din `608295a`, au trecut și cele șase probe din `tests/ui/range.test.mjs`, inclusiv cazul în care operatorul preia doar B. În total au trecut 18 probe cu această versiune. Scriptul le include când sunt prezente. Telefoanele, radioul și transportul sunt simulate. Nu s-au verificat terminale fizice, raza în sală, rețeaua IP, aglomerația reală sau imprimante.

## Surse și contribuții

Cerințele lui Radu, [scenariul proiectului](../README.md), [glosarul](../GLOSSARY.md), [deciziile](../docs/adr/), [promptul](../docs/PROMPT.md) și descrierea probei din `docs/RAZA.md` la `608295a` în același proiect. OpenAI Codex a scris aici pagina, geometria, ilustrațiile SVG, datele fictive de probă, testele și ghidul. Fără materiale din filmări, seturi de date, fonturi incluse, biblioteci sau componente externe în pagină. Sunt folosite API-urile browserului și fonturile instalate.

Pentru teste am folosit [controlul Chrome al proiectului](../tests/ui/chrome.mjs), biblioteca standard Node.js 26.14.0 (MIT și licențele componentelor incluse) și Google Chrome 158.0.8127.107 (licența Google Chrome). Inspecția PDF a folosit Poppler 24.02.0 (GPL-2.0 sau GPL-3.0). Am redimensionat capturile pentru inspecție cu ImageMagick 6.9.12-98 (licența ImageMagick). Executabilele nu sunt redistribuite.
