# Laborator local · Voost Rescue Mesh

**Simulare cu date fictive.** Poți vedea separat unde a ajuns o alertă și ce a aflat persoana care a trimis-o. Pagina lucrează cu pachete în memorie, fără acces la radio, locație, servicii de urgență sau servere.

## Pornire și resetare

Deschide [index.html](index.html) direct de pe disc, cu directorul `web/` alături de `lab/`. Ai nevoie de un browser cu Web Crypto. Nu trebuie instalat niciun pachet. Folosește o singură filă. **Pornește** avansează ceasul virtual automat. **+1 s** și **+6 s** îl opresc și execută pașii indicați.

După fiecare acțiune încheiată, pagina păstrează în `localStorage` starea celor două telefoane, codurile fictive, copiile de la relee, dispeceratul, conexiunile, generatorul de pierderi și ultimele 150 de evenimente. Reîncarcă pagina la aceeași adresă în același profil pentru a continua cu ceasul oprit. Dacă browserul blochează stocarea locală, pagina avertizează și progresul poate fi pierdut. **Resetare → Resetează** înlocuiește doar sesiunea laboratorului cu una nouă. Schimbarea scenariului păstrează alertele și ceasul.

## Demonstrație de un minut

1. După resetare, păstrează **Două relee**, pierdere 0% și ceasul oprit. Apasă **Trimite A** și **Trimite B**. Ambele alerte folosesc reperul fictiv Arcul de Mentă.
2. Apasă **+1 s**. R1 are o copie, iar la dispecerat sunt zero cazuri. După încă două apăsări apar două cazuri. Pe telefoane livrarea este încă neconfirmată.
3. Mai avansează trei secunde. A și B au confirmarea primirii. Oprește R1 de la comutatorul de lângă nume. Apasă numai **Preia B** și apoi **+6 s**. Operatorul vede B preluat. Ambele telefoane afișează încă doar primirea.
4. Reîncarcă pagina, pornește R1 și apasă **+6 s**. Verifică ambele telefoane. Numai B vede preluarea. Dispeceratul are tot două cazuri. În cronologia lui B apar primirea la 3 s, confirmarea ei la 6 s, acțiunea operatorului la 6 s și confirmarea preluării la 14 s. Copia de retur a putut ajunge la R2 cât timp R1 era oprit.

Alege **A** sau **B** pe hartă. Liniile întrerupte indică o posibilitate sau o întrerupere. Liniile continue arată primul traseu încheiat pentru mesajul indicat. După preluare, returul de pe hartă urmărește această veste. Jurnalul păstrează și traseul confirmării anterioare. **Trasee disponibile acum** descrie legăturile din prezent. O copie păstrată la releu poate ajunge mai târziu chiar dacă legăturile de la începutul drumului au dispărut.

## Ce poți întrerupe

| Probă după resetare | Ce poți observa |
| --- | --- |
| **Releu oprit**, trimite A, apoi activează R1 | Mesajul pleacă la următorul pas, fără rescriere. |
| **Internet direct** sau **Internet prin releu**, dezactivează serviciul internet | Accesul la internet al participantului ori al releului și al stației O trebuie completat de un serviciu disponibil. În al doilea scenariu primul salt este Bluetooth. |
| **Wi-Fi local**, mută O în rețeaua Mov | Dispozitivele comunică local numai dacă au Wi-Fi pornit în aceeași rețea. Serviciul internet poate rămâne oprit. |
| **Două relee**, elimină vecinătatea R1 ↔ R2 | Bluetooth cere două comutatoare pornite și o pereche de vecini selectată. Un releu oprit păstrează copia și suspendă transmisia. |
| **Rute concurente**, trimite A și avansează 2 s | La 0% pierderi ajung trei copii prin internet, Wi-Fi și Bluetooth. Operatorul vede un singur caz. |
| Debifează **Dispecerat conectat** | Toate căile către și dinspre O se opresc. Operatorul poate prelua local un caz deja primit. |
| **Internet direct**, trimite A, avansează 1 s, apoi pune pierderea la 100% | Cazul rămâne la operator. La 120 s de la trimitere încercarea se închide. Revino la 0%, apasă **Reia A** și avansează timpul. Se păstrează identificatorul alertei. |

### Ipoteze pentru două telefoane

- Un pas reprezintă o secundă virtuală și cel mult un salt pe fiecare ramură. Se încearcă în paralel căi fără bucle cu zero, unul sau două relee. A și B nu retransmit unul pentru celălalt. Internetul leagă un dispozitiv de O. Wi-Fi și Bluetooth permit și legături între relee.
- Un releu păstrează o copie opacă pentru fiecare drum parcurs. Încearcă fiecare ieșire până când reușește. O pierdere amână saltul. Copiile de pe ramurile active se opresc la confirmarea pe telefon. După expirare, **Reia** deschide încă 120 s și păstrează copiile de la relee.
- [Phone și Desk](../web/mesh.js) creează și verifică pachetele și separă cazurile. La preluarea explicită, simulatorul recitește local pachetul păstrat la O prin `Desk.receive` pentru răspunsul actualizat. Acesta înlocuiește eventuala confirmare de primire încă în drum. Dacă ajunge primul, telefonul află simultan de primire și preluare. Returul folosește conexiunile disponibile la fiecare pas.
- Pierderea este o probabilitate întreagă de la 0 la 100% pentru fiecare salt încercat în ambele sensuri. Un generator determinist pe 32 de biți pornește de la seed-ul ales. Pentru reproducere, resetează, alege același seed înainte de trimitere și repetă acțiunile în aceeași ordine. Schimbarea procentului păstrează poziția în secvență. Identificatorii și criptarea folosesc separat Web Crypto.

## Teste și mulțime

Din rădăcina proiectului, cu Node.js și fără instalări, rulează

```sh
node --test lab/*.test.mjs
node lab/crowd.mjs
node lab/crowd.mjs --seed=42 --loss=20 --apps=50 --ticks=12 --capacity=10000
node lab/crowd.mjs --apps=0
```

Rezultate din 12 decembrie 2026 pentru `ffdec95182296223b49c5e6762de95705364aa4f`, Node.js 26.14.0, **14 teste trecute**. [Testele de rețea](network.test.mjs) verifică numărul de trasee pentru toate cele 8⁵ = 32.768 de configurații ale celor trei comutatoare pe A, B, R1, R2 și O, pentru fiecare telefon și sens, cu serviciul internet pornit și oprit. Matricea presupune o rețea Wi-Fi comună și toate perechile vecine. Transportul parcurge și cele 8⁴ combinații distincte ale unui singur traseu cu patru dispozitive. [Testele cu Phone și Desk](experiment.test.mjs) acoperă separat rețele diferite, întreruperi, reluare, expirare, trasee mixte, duplicate, pierderi și preluarea selectivă.

În Chrome 158.0.8127.107, pagina deschisă local a trecut proba cu două alerte, întrerupere, reîncărcare și preluarea exclusivă a lui B. S-au verificat și resetarea, rețelele Wi-Fi diferite și reunite, pierderea totală urmată de recuperare pe rute concurente și afișarea la 320, 375 și 1.280 px. Pagina a solicitat doar fișiere locale.

### Ce modelează proba de mulțime

[crowd.mjs](crowd.mjs) folosește [același transport pe salturi](network.js), cu mesaje abstracte și un caz per sursă. Măsoară doar primirea și confirmarea ei. Criptarea, interfața, deduplicarea prin `Desk` și intervenția operatorului sunt testate separat în exercițiul cu două telefoane.

Persoanele sunt dispuse într-un cerc fictiv. Fiecare a zecea persoană are aplicația, trimite simultan cu celelalte surse și are numai Bluetooth. Un telefon poate vedea câte două poziții în fiecare sens. Dintre ceilalți, fiecare are probabilitatea `apps` de a avea aplicația și 25% șanse de internet. Telefoanele fără aplicație sunt excluse din transport. Fiecare alertă folosește doar sectorul aflat la cel mult două salturi Bluetooth de sursă. O are doar internet și poate încerca în total `capacity` salturi pe pas, inclusiv răspunsuri și pierderi. Ordinea de servire se rotește, iar excesul se amână. Prima sosire la O pornește returul în pasul următor.

Cu setările implicite, seed 42, 50% probabilitate de aplicație la ceilalți, 20% pierdere, 20 de încercări la O pe pas și 12 pași de observare, s-au obținut următoarele rezultate simulate.

| Persoane | Fără aplicație | Alerte | Cazuri la O | Primiri confirmate pe telefon | Fără confirmare | Retransmisii fără aplicație |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1.000 | 480 | 100 | 50 | 50 | 50 | 0 |
| 2.000 | 958 | 200 | 82 | 21 | 179 | 0 |

La 2.000 de persoane, 61 de cazuri au ajuns la O fără ca vestea să se întoarcă până la pasul 12. Schimbând numai capacitatea la 10.000, au ajuns și au fost confirmate 100 din 200 de alerte. Cu `--apps=0`, niciuna din cele 100 sau 200 de alerte nu a ajuns la O. Valorile depind de topologie, ordine, seed și limitele alese. Proba nu estimează acoperirea sau capacitatea unui festival.

## Limite și surse

Tot transportul este simulat. Lipsesc probele cu telefoane fizice și stație, inclusiv descoperirea Bluetooth, interferențele, permisiunile, funcționarea în fundal, izolarea clienților Wi-Fi și întârzierile reale. Proba fizică rămasă cere două alerte, un releu Bluetooth fără drum direct, întrerupere după primire și confirmarea pe un singur telefon după reconectare, cu timpi observați pe un reper comun.

Cerințele provin de la Radu și din [scenariul proiectului](../README.md), [glosar](../GLOSSARY.md), [deciziile de produs](../docs/adr/) și [prompt](../docs/PROMPT.md). Laboratorul folosește componenta internă [web/mesh.js](../web/mesh.js) din `0f2ba92`, inclusiv datele fictive. OpenAI Codex a scris în acest repo interfața, modelul de transport, mulțimea sintetică, testele și documentația și a executat probele. Se folosesc API-urile browserului și modulele standard Node.js `node:test`, `node:assert/strict` și `node:url`. Nu s-au adăugat biblioteci, active ori seturi de date externe.
