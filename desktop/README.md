# Dispecerat pentru calculator · EXERCIȚIU

Folosește doar alerte fictive. Consola nu contactează servicii de urgență. Preluarea arată că operatorul și-a asumat un caz. Nu promite sosirea unei echipe.

## Pornire

Păstrează `desktop/` și `web/mesh.js` în aceeași copie a proiectului. Nu este necesară compilarea sau instalarea unor pachete. Pentru legătura radio ai nevoie de un calculator cu BLE, Chrome sau Edge cu Web Bluetooth disponibil, permisiunea browserului și un releu Android care anunță serviciul din [contract](../docs/TRANSPORT.md).

1. Din rădăcina proiectului, rulează `python3 desktop/serve.py`. Pe Windows poți folosi `py -3 desktop/serve.py`.
2. Deschide [consola locală](http://127.0.0.1:8765/desktop/) în Chrome sau Edge. Păstrează terminalul deschis. Ctrl+C oprește serverul. Dacă portul e ocupat, alege altul cu `python3 desktop/serve.py 8766` și folosește adresa afișată.
3. Deschide **Coduri de configurare**. Introdu cele 16 cifre de la A pe telefonul A și cele de la B pe B, fără spații. Închide secțiunea. Nu da codurile voluntarului cu releul.
4. Pornește releul Android, apasă **Conectează releul** și selectează dispozitivul în fereastra browserului. Așteaptă **Conectat**. Dacă scrie **Bluetooth indisponibil**, verifică suportul Web Bluetooth al browserului și al sistemului sau folosește **Test simulat**.

Serverul ascultă exclusiv pe `127.0.0.1` și oferă numai fișierele statice ale consolei și modulul comun. Alertele nu trec prin HTTP. Pentru un test rapid poți deschide și [index.html](index.html) direct din fișiere. Accesul la Bluetooth și stocarea pentru `file:` depind de browser. Păstrează aceeași adresă, același port și același profil pentru a regăsi datele.

## Proba de un minut cu două telefoane

1. **0–15 s** · Cu releul oprit, trimite o alertă de pe fiecare telefon, din aceeași zonă. Verifică pe ambele că primirea rămâne neconfirmată.
2. **15–30 s** · Pornește releul, conectează consola și verifică două cazuri distincte. Așteaptă confirmarea primirii pe ambele telefoane.
3. **30–45 s** · Oprește releul. La cazul telefonului B alege **Preia cazul**. Verifică numărul, telefonul, motivul și reperul înainte să apeși **Confirmă preluarea**. Pe ambele telefoane trebuie să rămână doar primirea.
4. **45–60 s** · Pornește releul. Lasă consola să se reconecteze sau alege **Reconectează acum**. Verifică pe B confirmarea preluării și pe A doar primirea. La **Toate** trebuie să fie tot două cazuri.

Poți naviga cu Tab și Shift+Tab și activa comenzile cu Enter. În dialog, focusul începe pe **Anulează**. Escape închide dialogul fără modificări. Filtrele afișează cazurile în așteptare sau cele deja preluate.

### Același scenariu fără radio

Alege **Test simulat**. Verifică marcajele **EXERCIȚIU** și **SIMULARE**. Folosește **Trimite alerta** pe cele două telefoane din pagină și **Pornește releul** sau **Oprește releul** la pașii de mai sus. Aceste comenzi trec pachetele prin memorie. Simulatorul nu deschide Bluetooth, nu folosește codurile stației și nu-i modifică stocarea. Intrarea în test închide conexiunea curentă după confirmare. **Consolă Bluetooth** revine la datele stației. Selectează din nou releul.

Pentru o încercare fără răspuns, reîncarcă simularea, trimite o alertă și lasă releul oprit două minute. Telefonul păstrează durata până la oprire. Alege **Reia trimiterea** și pornește releul. Se repetă aceeași cerere. Expirarea pe telefon nu șterge un caz deja ajuns la stație.

## Ce arată consola

- **Primire** indică momentul înregistrării la dispecerat. **Preluare** indică acțiunea confirmată de operator. Durata de reacție este diferența dintre cele două momente de pe calculator.
- Stația răspunde pe canalul de pe care a primit cererea. Dacă legătura cade, poți prelua cazul. Telefonul trebuie să repete cererea prin releu pentru a afla starea actuală. O scriere acceptată de releu nu dovedește că telefonul a primit confirmarea.
- Verifică fiecare confirmare pe telefonul respectiv. În simulare duratele pornesc la trimiterea inițială și includ eventualele pauze. Pentru observații fizice între dispozitive folosește un singur observator sau ceasuri sincronizate și verificate. Notează și încercările fără răspuns, cu durata observației. Schimbarea ceasului local poate afecta timpii.

## Reconectare, stocare și resetare

După o întrerupere involuntară, pagina reîncearcă pe același dispozitiv după 1, 2, 4, 8, apoi 16 secunde între încercări. Fila trebuie să rămână deschisă. **Oprește reconectarea** permite alegerea altui releu. După deconectare manuală, închidere sau reîncărcare, selectează din nou releul. Suspendarea browserului sau a calculatorului poate întârzia legătura.

Codurile și cazurile, inclusiv reperele, motivele și orele, rămân în clar în `localStorage` sub cheia `voost.desktop.v1`. Folosește un profil dedicat exercițiului și o singură filă de dispecerat. Dacă salvarea eșuează, consola oprește legătura. Verifică stocarea și reîncarcă pagina înainte de a continua. Ștergerea datelor browserului sau închiderea unui profil temporar poate pierde cazurile.

**Resetează exercițiul** cere confirmare, întrerupe legătura, șterge cazurile locale și generează două coduri noi. Reconfigurează ambele telefoane. Resetarea nu șterge datele de pe telefoanele fizice. În simulare resetarea și reîncărcarea șterg doar proba din memorie.

## Verificări și limite

Din rădăcina proiectului rulează separat sau împreună cele două suite.

```sh
node --test desktop/tests/receiver.test.cjs
node --test desktop/tests/browser.test.cjs
```

A doua suită pornește Chrome fără interfață, într-un profil temporar, și serverul local pe un port liber. Variabilele `CHROME` și `PYTHON` permit alegerea executabilelor. Valorile implicite sunt `google-chrome` și `python3`.

Probele automate proprii au trecut pe Linux cu Node.js 26.14.0, Python 3.12.3 și Google Chrome 158.0.8127.107. Acoperă fragmente întrerupte, ordinea abonării și a scrierilor, reconectarea, pierderea unei scrieri, salvarea eșuată, reîncărcarea, expirarea, tastatura, anularea, resetarea și preluarea selectivă. Chrome fără interfață a raportat Bluetooth indisponibil. Proba de integrare a folosit un dispozitiv GATT simulat în pagina de test. Rămân de verificat Edge, selecția unui releu Android fizic și traseul complet pe două telefoane reale. Aceste teste nu măsoară latența sau acoperirea radio.

## Surse și contribuții

Consola folosește [modulul intern Mesh](../web/mesh.js) din `0f2ba92`, prezent la `6038f73`, cu `Desk` pentru operator și `Phone` pentru simulare. Transportul urmează [contractul BLE](../docs/TRANSPORT.md) din `6038f73`. Experiența urmează [scenariul](../docs/PROMPT.md) și [deciziile proiectului](../docs/adr/).

OpenAI Codex a scris în acest proiect interfața, grafica SVG, adaptorul Web Bluetooth, salvarea, simulatorul, serverul local, probele și ghidul. Datele fictive provin din listele interne Mesh și din probele create aici. Aplicația folosește API-urile browserului. Serverul și testele folosesc bibliotecile standard Python și Node.js. Nu sunt incluse biblioteci, active grafice sau seturi de date externe.
