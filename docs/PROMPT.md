# Voost Rescue · A ajuns alerta mea?

Contribuie în `hackstage-voost-rescue` la un prototip pentru HACKSTAGE 2026. Un participant fără semnal mobil trimite o alertă de exercițiu printr-un dispozitiv Bluetooth intermediar. Trebuie să poată spune ce știe sigur despre soarta mesajului.

Citește [regulile echipei](../AGENTS.md) și [deciziile de produs](adr/). Acesta este un scenariu propus pentru demonstrația comună. Exemplele noi sunt ipoteze de verificat cu echipa. Dezvoltă doar componenta care ți-a fost atribuită. Pentru partea cealaltă poți folosi o simulare marcată până la integrare.

Construiește în acest proiect folosind numai munca făcută aici în timpul concursului. Cerințele sintetizează cercetarea echipei și observații din exerciții anterioare. Alege și explică soluția tehnică. Nu consulta alte proiecte ale echipei, conversații de pregătire, materiale de repetiție sau implementări vechi. Creează aici codul, textele, datele fictive și testele. Poți consulta documentație publică și folosi biblioteci cu licențe compatibile. Respectă instrucțiunile aplicabile proiectului.

## Prima demonstrație

Pune un voluntar cu telefonul între participant și stația organizatorului. Elimină posibilitatea livrării directe în această probă. Folosește un reper inventat. Cu releul oprit, trimite alerta și arată ce vede participantul. Pornește releul. Stația trebuie să poată primi alerta fără ca participantul să o rescrie. Lasă operatorul să aștepte câteva secunde, apoi să preia cazul.

Pe telefon trebuie să se vadă ce s-a schimbat după fiecare pas. Un telefon din apropiere poate auzi alerta fără ca ea să fi ajuns la stație. Numai operatorul poate confirma preluarea. Preluarea nu dovedește sosirea ajutorului.

## Ce trebuie să reziste

- Întrerupe legătura după primire. Operatorul preia cazul în pauză. Telefonul arată numai ultima stare confirmată până când primește vestea. La revenire rămâne un singur caz.
- Două persoane raportează din aceeași zonă. O confirmare întârziată pentru prima nu schimbă starea celeilalte. O copie a aceluiași mesaj nu creează un al treilea caz.
- Dacă nu există un releu disponibil, omul vede că livrarea rămâne neconfirmată și ce opțiuni are în exercițiu. Dacă expiră încercarea de trimitere, un caz primit deja rămâne vizibil operatorului.
- Nu afișa voluntarului conținutul privat al alertei. Nu cere poziția reală sau date personale. Etichetează permanent exercițiul și nu contacta servicii de urgență.

## Ce livrezi

Măsoară separat timpul până la confirmarea primirii și până la confirmarea preluării pe telefon. Raportează și încercările fără răspuns, cu durata observării. Precizează pe ce dispozitive și pe ce cale ai demonstrat fiecare pas. Dacă nu ai acces la radio fizic, livrează o simulare verificabilă și explică ce probă Bluetooth mai lipsește. Nu deduce acoperirea unui festival dintr-o probă de cameră.

Livrează un flux funcțional și repetabil. Scrie în română pentru participant, cu text lizibil pe telefon. Marchează simulările chiar pe ecran. Documentează lângă componentă pornirea, resetarea, un demo de un minut și limitele. Rulează teste noi, inclusiv o situație de eșec aleasă de tine. Notează ce ai verificat, ce rămâne ipoteză, sursele, bibliotecile, instrumentele AI și contribuția lor. Păstrează istoricul real al lucrului. Folosește numai date fictive, fără publicare sau servicii plătite.
