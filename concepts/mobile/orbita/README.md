# Orbită · propunere pentru Voost Rescue Mesh

Deschide [index.html](index.html) local. Banda de sus identifică exercițiul și telefonul fictiv. Harta este desenată pentru Scena Lunei, cu precizie de ±18 m și o vechime fixă de 12 s. Nicio alertă nu părăsește pagina.

## Un minut de probă

1. Ține apăsat SOS două secunde. Dacă ridici degetul mai devreme sau îl deplasezi în afara cadranului, rămâi pe ecranul inițial. Poți folosi și „Trimite în doi pași”, apoi „Trimite alerta SOS”. Tasta Enter pe SOS deschide aceeași confirmare.
2. Apasă „Confirmă primirea”. Doar rândul dispeceratului primește bifa. Alege „Întrerupe returul”, apoi „Operatorul preia cazul”. Panoul de simulare indică acțiunea de la stație. Mesajul participantului continuă să arate doar primirea.
3. Din „Telefon A” treci la B, trimite și alege „Fără răspuns”. Încearcă din nou și confirmă primirea. Identificatorul din simulare rămâne același.
4. Revino la A și alege „Reconectează”. A vede preluarea. Revino la B și verifică primirea fără preluare. „Reset” șterge doar cazul curent. Meniul de sus permite și resetarea ambelor telefoane.

## Verificare și limite

Din directorul părinte, rulează `node tests/orbita.mjs` cu Google Chrome disponibil ca `google-chrome` sau indicat prin variabila `CHROME`. Proba locală cu Node.js 26.14.0 și Chrome 158.0.8127.107 pe Linux a verificat pașii de mai sus, anularea tactilă, tastatura și resetarea în mod offline. Capturile se generează în `build/`.

Cele două telefoane și registrul stației sunt în memoria aceleiași pagini. Reîncărcarea o golește. Controalele simulează evenimentele la cerere, inclusiv expirarea. Poziția, timpul și legătura sunt fictive. Nu s-au verificat transportul Bluetooth, latențele, dispozitive fizice sau serviciile de urgență.

## Contribuții

Radu a stabilit cerințele. OpenAI Codex (Astra 6.3) a creat aici propunerea, textele, desenele SVG, HTML, CSS, JavaScript și testele, pe baza scenariului, glosarului și deciziilor din acest proiect. Captura este produsă de pagina locală în Chrome. Nu se distribuie biblioteci, fonturi, hărți sau seturi de date externe. Se folosesc fonturile instalate pe dispozitiv. Node.js (licență MIT, cu componentele sale) și Google Chrome (licența Google Chrome) sunt unelte locale de test, fără redistribuire.
