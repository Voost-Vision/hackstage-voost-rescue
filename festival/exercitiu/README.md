# Voost Rescue Mesh · Exercițiu · Simulare SOS

[Deschide festivalul](https://voost-rescue-studio.ioan-cristian427.workers.dev/festival#sos) · [Deschide parcul](https://voost-rescue-studio.ioan-cristian427.workers.dev/#sos) · [Proba de un minut](../README.md#simulare-sos-în-3d)

Corturile M1, M2, S1 și S2, rolul de dispecerat, releele și cazurile sunt invenții pentru acest exercițiu. Datele rămân în fila browserului. Nu există comunicație între file sau dispozitive. Nu folosi imaginile pentru localizare, intervenție sau alegerea unui amplasament real.

## Cum se citește harta

- Turcoaz cu plus indică un cort medical. Albastru cu scut indică securitatea. Corturile oprite au marcaje gri. Selectează un marcaj ca să deschizi fișa cortului. Acolo îl poți desemna ca dispecerat. Poți și să păstrezi selecția automată.
- Roșu indică locul inițial al incidentului. O linie întreruptă indică legăturile pe care urmează să treacă mesajul. Punctele intermediare sunt relee simulate. Firul devine turcoaz la transmitere. Confirmările se întorc pe același lanț. Liniile descriu schimbul de mesaje între puncte din model.
- Fiecare caz are un telefon separat, de la A la H. Apasă pe un caz sau pe telefonul său pentru a reîncadra mesajul. **Plan** arată ansamblul. Apropierea poate scoate un alt caz din cadru. La suprapunere folosește fila **Cazuri**.
- După preluarea manuală, poți asocia unul sau mai multe echipaje prin **Alocă**. Indicativele lor apar deasupra SOS-ului. Nu este simulată deplasarea sau sosirea unui echipaj.
- **Alege locul** și **Mută** folosesc intersecția cu planul platoului, inclusiv când apeși deasupra unui obiect. Pentru precizie folosește **Plan**. Mutarea liberă previne suprapunerea strânsă a corturilor între ele. Nu verifică obstacole sau intersecții cu restul decorului. Un punct deja folosit de o alertă sau o alocare se poate muta după reluarea probei.

## Modelul de transmitere

La fiecare trimitere, [figurația](../sectors/crowd/index.js) furnizează un instantaneu al pozițiilor fictive după aplicarea densității și a transformărilor grupurilor, independent de cameră. Comanda rapidă alege un figurant din apropierea unei ținte de compoziție, alternativ pe două părți ale publicului. În parc folosește Arena. Alegerea manuală pornește de la coordonatele indicate în platoul local de 520 × 400 m.

[Motorul](releu.js) reține cel mult un candidat din public per celulă de 8 × 8 m. Opțiunea de sprijin, pornită inițial, adaugă puncte fictive la pas de 20 m în celule libere. Nu reprezintă un inventar de telefoane. Plecarea cere un intermediar chiar dacă punctul final este alături. Limita geometrică de 28 m pe legătură și întârzierea uniformă aleasă din meniu sunt ipoteze de scenariu. Automat se preferă numărul minim de legături, apoi lungimea geometrică mai mică. Se ignoră obstacolele, propagarea electromagnetică, interferența, pierderile, încărcarea, timpul de descoperire și mișcarea ulterioară a figuranților. Nicio estimare de acoperire sau de performanță Bluetooth.

- Dacă un cort se oprește în timpul trimiterii automate, se caută alt punct activ, de la sursă. În modul fix mesajul așteaptă punctul ales. După primire cazul rămâne la dispeceratul inițial. La întreruperea releului, progresul transmisiei se păstrează și ceasul observației continuă. Un operator poate prelua local un caz primit la un cort activ.
- Când nu există lanț, livrarea rămâne neconfirmată pe toată durata probei. Schimbarea parametrilor afectează următoarea trimitere. Pentru încă o încercare pornește un SOS nou.
- Reacția operatorului începe la primirea în dispecerat. Ceilalți timpi afișați se măsoară de la trimitere. Confirmările pentru primire și preluare sunt independente. Progresul alertei selectate se vede pe hartă. Timpul simulat urmează ceasul monoton al browserului cât modul este deschis. După o filă lăsată în fundal, la revenire pot apărea mai multe tranziții deodată.
- [Raportul cu două alerte](../build/exercitiu/selectiv.json) păstrează evenimentele, punctele, numărul de legături, orele relative și durata observării, în milisecunde. O valoare null înseamnă că evenimentul nu a fost observat. În [proba cu alegere pe hartă](../build/exercitiu/manual.json), timpul până la primire include așteptarea reactivării punctului.
- **Studio 3D** sau Esc închide exercițiul și restabilește camera și figurația. Cu o plasare armată, primul Esc o anulează. **Reia proba** păstrează configurația corturilor și parametrii pentru comparații. Schimbarea ediției resetează cazurile. O reîncărcare reface toate valorile inițiale. Stratul de exercițiu este separat de regia JSON și de exporturile PNG, video și GLB ale decorului.

## Probe, surse și contribuții

Din directorul festival, după instalarea documentată în [ghidul studioului](../README.md#refacerea-locală), rulează comenzile următoare.

```sh
node --test exercitiu/*.test.mjs exercitiu/corturi/*.test.mjs
node publicare/pachet.mjs --candidat
SOFTWARE_GL=1 node exercitiu/verifica.mjs build/publicare/candidat/public/index.html
```

La 12 decembrie 2026 au trecut opt teste de transmisie și șapte pentru corturi. [Proba în Chrome](verifica.mjs) pe HP Forge, cu SwiftShader și accesul la rețea oprit, a acoperit festivalul și parcul la 1280 × 820, 390 × 844 și verificarea încadrării comenzilor la 320 × 650. Două alerte au rămas la primire în timpul întreruperii, apoi doar A a primit preluarea. S-au verificat și mutarea unui cort, toate punctele oprite, pornirea unuia, [figurația zero fără sprijin](../build/exercitiu/fara-relee.jpg), filtrele, ieșirea din exercițiu și marcajul de filmare. Nicio probă pe telefon fizic sau MacBook.

OpenAI Codex a realizat aici implementarea, testele, pictogramele și documentația după cerințele lui Radu. [Geometria și materialele corturilor](corturi/NOTES.md) au fost create procedural într-o contribuție separată. [Componentele, versiunile și licențele](../README.md#origine-licențe-și-ai) sunt ale studioului. Exercițiul nu adaugă dependențe, materiale preluate sau date de localizare reale.
