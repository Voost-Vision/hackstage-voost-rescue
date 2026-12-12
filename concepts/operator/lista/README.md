# Lista de alerte · Voost Rescue Mesh

**EXERCIȚIU · SIMULARE** pentru dispecerat. Deschide [index.html](index.html) direct în browser, cu JavaScript activ. Funcționează offline prin `file://`, fără instalare sau server. Păstrează fișierele în același director. „Galerie” trimite la `../index.html` când propunerile sunt reunite.

## Demonstrație de un minut

1. Observă cele două alerte de la Arcada Luma, Sector 3. Ambele telefoane afișează „Primită la dispecerat”.
2. Apasă **Întrerupe releul**, apoi **Preia B**. La dispecerat, B apare „Preluată”, cu o confirmare în așteptare. A rămâne de preluat. Verifică fiecare telefon. Ambele arată încă doar primirea.
3. Apasă **Reconectează releul**. Se retransmit ambele alerte și rămân două cazuri. Telefonul B arată „Preluată de operator”. Telefonul A arată „Primită la dispecerat”.
4. Apasă **Resetează** pentru a reveni la cele două alerte inițiale, cu releul conectat. Repetă alegând A sau preia direct, cu releul conectat.

Poți atinge butoanele sau le poți selecta cu **Tab**, **A**, **B** ori **R** pentru releu. **Enter** activează butonul selectat. După preluare, selecția rămâne la același caz. Comutatorul „Taste rapide” dezactivează sau reactivează literele. Stările au etichete și simboluri, iar schimbările sunt anunțate printr-o regiune de stare.

## Ce verifică simularea

Stația păstrează câte un caz pentru fiecare identificator. A și B au același reper și rămân distincte. La reconectare, stația recunoaște copiile după identificator și păstrează preluările. Fiecare telefon are separat ultima stare confirmată. Aceasta se poate schimba doar cât releul este conectat.

Exercițiul începe după primire. Stația, releul și ambele telefoane sunt simulate în memoria aceleiași pagini. Reîncărcarea reia exercițiul. Orele sunt fictive. Livrarea cu releul activ este imediată în model. Nu se măsoară latența, distanța sau fiabilitatea radio. Nu se folosesc Bluetooth, localizare ori servicii de urgență. Preluarea nu confirmă sosirea ajutorului.

## Probă reproductibilă

Din acest director, cu Node.js și Google Chrome instalate local, rulează

```sh
node proba.mjs
```

Dacă executabilul are alt nume, indică-l prin variabila de mediu `CHROME`. [Proba](proba.mjs) folosește un profil temporar, dezactivează rețeaua pentru pagină și comunică direct cu procesul Chrome. Verifică textele vizibile, numărul și ordinea cazurilor, ambele alegeri, reconectări repetate, preluarea cu releul conectat și resetarea în timpul întreruperii. Verifică și cazul în care B are deja confirmarea preluării, iar confirmarea pentru A rămâne în așteptare.

Proba a trecut în Chrome 158.0.8127.107 cu Node.js 26.14.0, la 1440 × 900 cu taste, 1280 × 720 cu mouse și la 1024 × 768, 768 × 1024, 820 × 1180 și 1024 × 1366 cu atingere emulată. A verificat și marcajele după derulare la 320 px și dezactivarea tastelor rapide. Nu s-au testat dispozitive fizice, cititoare de ecran sau alte browsere.

## Surse și contribuții

Cerințele provin din atribuirea pentru „Lista de alerte”, [scenariul echipei](../../../README.md), [glosar](../../../GLOSSARY.md), [deciziile de produs](../../../docs/adr/) și [promptul proiectului](../../../docs/PROMPT.md). Reperul, sectorul, orele și mesajele sunt date fictive create aici.

OpenAI Codex (GPT-6.3 Astra) a proiectat interfața și a creat în acest director codul HTML, CSS și JavaScript, simbolul grafic, pictogramele, [ilustrația releului](releu.svg), textele, exemplele, proba și documentația. A rulat proba și a inspectat randările locale. Pagina folosește funcțiile browserului și fonturile instalate pe sistem, cu preferință pentru Inter. Proba folosește doar modulele standard Node.js și Chrome instalat local. Nu se distribuie biblioteci, fonturi, seturi de date sau materiale grafice de la terți.
