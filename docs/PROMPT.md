# Voost Rescue Mesh · A ajuns alerta mea?

Contribuie în `hackstage-voost-rescue` la un prototip pentru HACKSTAGE 2026. Un participant fără semnal mobil trimite o alertă de exercițiu printr-un dispozitiv Bluetooth intermediar. Trebuie să poată spune ce știe sigur despre soarta mesajului.

Citește [regulile echipei](../AGENTS.md), [numele responsabilului](../README.md) și [deciziile de produs](adr/). Există un singur responsabil pentru întreaga experiență. Urmează sarcina stabilită de acesta. Exemplele de mai jos sunt scenarii propuse pentru a testa produsul.

Construiește în acest proiect folosind numai munca făcută aici în timpul concursului. Cerințele sintetizează cercetarea echipei și observații din exerciții anterioare. Alege și explică soluția tehnică. Nu consulta alte proiecte ale echipei, conversații de pregătire, materiale de repetiție sau implementări vechi. Creează aici codul, textele, datele fictive și testele. Poți consulta documentație publică și folosi biblioteci cu licențe compatibile. Respectă instrucțiunile aplicabile proiectului.

## Prima demonstrație

Pune un voluntar cu telefonul între participant și stația organizatorului. Elimină posibilitatea livrării directe în această probă. Folosește un reper inventat. Cu releul oprit, trimite alerta și arată ce vede participantul. Pornește releul. Stația trebuie să poată primi alerta fără ca participantul să o rescrie. Lasă operatorul să aștepte câteva secunde, apoi să preia cazul.

Pe telefon trebuie să se vadă ce s-a schimbat după fiecare pas. Un telefon din apropiere poate auzi alerta fără ca ea să fi ajuns la stație. Numai operatorul poate confirma preluarea. Preluarea nu dovedește sosirea ajutorului.

## Ce trebuie să reziste

- Întrerupe legătura după primire. Operatorul preia cazul în pauză. Telefonul arată numai ultima stare confirmată până când primește vestea. La revenire rămâne un singur caz.
- Două persoane raportează din aceeași zonă. O confirmare întârziată pentru prima nu schimbă starea celeilalte. O copie a aceluiași mesaj nu creează un al treilea caz.
- Dacă nu există un releu disponibil, omul vede că livrarea rămâne neconfirmată și ce opțiuni are în exercițiu. Dacă expiră încercarea de trimitere, un caz primit deja rămâne vizibil operatorului.
- Nu afișa voluntarului conținutul privat al alertei. Nu cere poziția reală sau date personale. Etichetează permanent exercițiul și nu contacta servicii de urgență.

## Cum verifici o îmbunătățire

Pornește cu o versiune simplă. Într-un exercițiu cu alerte fictive, urmărește separat momentul trimiterii, primirea la stație, acțiunea operatorului și cele două confirmări văzute pe telefon. Notează dacă o confirmare ajunge la alt participant sau dacă o alertă creează mai multe cazuri. Include și încercările fără confirmare până la sfârșitul observației.

Verifică dacă scurtezi așteptarea fără a crește numărul de cazuri dublate sau de confirmări greșite. Modifică un singur lucru odată. Repetă proba în aceleași condiții, apoi schimbă poziția releului ori întrerupe conexiunea. Separă timpul de reacție al operatorului de timpul de întoarcere al confirmării. Pentru măsurători între dispozitive folosește un reper de timp comun verificat sau un singur observator.

## Ce livrezi

Măsoară separat timpul până la confirmarea primirii și până la confirmarea preluării pe telefon. Raportează și încercările fără răspuns, cu durata observării. Precizează pe ce dispozitive și pe ce cale ai demonstrat fiecare pas. Dacă nu ai acces la radio fizic, livrează o simulare verificabilă și explică ce probă Bluetooth mai lipsește. Nu deduce acoperirea unui festival dintr-o probă de cameră.

Livrează un flux funcțional și repetabil. Scrie în română pentru participant, cu text lizibil pe telefon. Marchează simulările chiar pe ecran. Documentează în proiect pornirea, resetarea, un demo de un minut și limitele. Rulează teste noi, inclusiv o situație de eșec aleasă de tine. Notează ce ai verificat, ce rămâne ipoteză, sursele, bibliotecile, instrumentele AI și contribuția lor. Păstrează istoricul real al lucrului. Folosește numai date fictive, fără publicare sau servicii plătite.
