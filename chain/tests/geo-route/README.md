# SOS cu sau fără poziție prin unul și trei relee

**Simulare locală de exercițiu.** A și B trimit câte un SOS cu același motiv. Operatorul preia un singur caz. Pe telefonul ales trebuie să apară preluarea, iar pe celălalt să rămână doar primirea. La stație trebuie să rămână exact două cazuri.

## Rulare

Din rădăcina proiectului, pe Linux cu Bash, Node.js cu Web Crypto global, JDK 17 și un compilator C11, rulează suita după integrarea protocolului geografic.

```bash
bash chain/tests/geo-route/run.sh
```

Pentru o demonstrație scurtă cu trei relee, ambele alerte din același loc și doar B preluat, rulează cele trei variante de retur.

```bash
bash chain/tests/geo-route/run.sh --test-name-pattern='3 relee · același punct · preia B'
```

Pe baza inițială `92b6f8c`, care nu conține `Phone.sendGeo`, folosește commitul local al protocolului. [Scriptul](run.sh) citește numai `web/mesh.js` din versiunea indicată. Restul surselor provin din copia de lucru. Dacă lipsește metoda, proba se oprește explicit.

```bash
bash chain/tests/geo-route/run.sh --mesh-ref ab5ac3cb6f81ae3ca86d282db6ff0b6ea985eb1a
```

JDK-ul se caută în `JAVA_HOME`, implicit în `~/.local/opt/jdk-17.0.21+9`, apoi pe `PATH`. Compilarea folosește un director temporar aici, șters la ieșire. Repetă comanda pentru resetare. Fiecare scenariu pornește cu propriile terminale, coduri de exercițiu, conexiuni și ceas.

## Ce verifică cele 48 de scenarii

[Probele](route.cjs) combină două trasee, patru perechi de poziții, preluarea fie a lui A, fie a lui B și trei momente de livrare. Pozițiile sunt puncte sintetice alese în largul mării, fără citiri de pe dispozitive sau date despre oameni.

- A și B trimit același punct, două puncte diferite, numai A cu poziție sau ambele fără poziție. Coordonatele au șase zecimale, iar vechimile sunt 0 și 30 000 ms la SOS. Pentru razele întregi de 8 și 17 m, protocolul include la decodare o marjă de 0,1 m. La stație verificăm `place === null` și fiecare câmp din `geo`, inclusiv `geo === null` când poziția lipsește.
- [Traseul](GeoRoute.java) permite doar A/B → R → stație sau A/B → L → M → R → stație. Verificăm ordinea releelor pentru fiecare slot, porturile de destinație, egalitatea pachetelor Base64 de 64 de caractere la plecare și sosire, apoi starea autentificată pe fiecare telefon. La repetare verificăm pachetul inițial, identificatorii și orele primei primiri.
- **Retur imediat.** După confirmarea primirii pe ambele telefoane, operatorul preia un caz. Răspunsul suplimentar al stației traversează releele până la telefonul ales înainte de următoarea cerere.
- **Reluare după pauză.** După primire întrerupem legătura R–stație și golim rutele rapide ale stației. Operatorul preia un caz în pauză. Ambele repetări de la 1,5 s ajung până la R și se pierd acolo. Pe telefoane rămâne doar primirea. După reînregistrarea stației, repetările de la 3 s aduc doar preluarea aleasă și reconfirmă primirea celeilalte alerte.
- **Preluare înaintea primei confirmări.** Reținem la stație ambele răspunsuri inițiale. Operatorul preia imediat un caz. Telefonul ales află simultan primirea și preluarea. Livrăm apoi prin relee ambele răspunsuri întârziate și verificăm că primul telefon păstrează preluarea și celălalt află doar primirea.

## Rezultate și limite

Au trecut **48/48** pe sursele integrate din `53fcbe1e6427c3ba6484c7d0ea6abd77feb83a0b`, extrase local prin `git archive` și rulate împreună cu aceste probe. Pe baza inițială `92b6f8c` și pe `ec5cc4b`, fiecare cu protocolul din `ab5ac3c`, au trecut de asemenea câte 48/48. Fiecare rundă s-a încheiat cu două cazuri distincte, unul preluat, și cu preluarea confirmată exclusiv pe telefonul ales.

| Situație | SOS → primire pe telefon | Primire la stație → acțiunea operatorului | Acțiune → preluare pe telefon |
| --- | --- | --- | --- |
| Retur imediat | 200 ms pe ambele | 200 ms | 100 ms |
| Reluare după pauză | 200 ms pe ambele | 200 ms | 2 900 ms |
| Preluare înaintea primei confirmări | 200 ms pe cel ales, 300 ms pe celălalt | 0 ms | 100 ms |

**Timpii sunt impuși de simulare.** Pornim SOS după 6 s simulate pentru formarea traseului. Observăm fiecare transfer după 100 ms. Simulăm evenimentele Android și CoreBluetooth, operatorul, salvarea în memorie și programarea repetărilor. Proba nu solicită poziția unui telefon, nu testează permisiuni, ecrane, persistență pe disc sau hardware și nu măsoară latența ori acoperirea radio. Nu folosește rețea sau servicii externe.

## Surse, licențe și contribuții AI

Radu a stabilit cerințele. OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect scenariile, datele sintetice, adaptorul Java, scriptul și ghidul și a rulat probele. Nu am adăugat biblioteci sau date externe.

- [Terminalele Mesh](../../../web/mesh.js), [Station](../../../network/desk.js) și [FastBLE](../../../network/fast/fast.js) generează, salvează și verifică alertele și răspunsurile. Folosim [contractul de transport](../../../docs/TRANSPORT.md) și [decizia despre primire și preluare](../../../docs/adr/0001-primire-si-preluare.md).
- Rulăm [ChainService](../../src/ChainService.java), clasele Android din [lista de compilare](run.sh) și [DeskWire.h](../../../network/mac/radio/DeskWire.h) prin simulatoarele existente [topology](../topology/) și [recovery](../recovery/). Dublurile folosesc API 25 pentru relee și 33 pentru telefoane.
- Instrumente locale folosite fără redistribuire — Node.js 26.14.0 (MIT și licențele componentelor incluse), Eclipse Temurin OpenJDK 17.0.21+9 cu `--release 8` (GPLv2 cu Classpath Exception), GCC 13.3.0 (GPLv3 sau ulterior, cu GCC Runtime Library Exception pentru bibliotecile aplicabile), Git 2.43.0 (GPLv2), GNU Bash 5.2.21, GNU coreutils 9.4 și GNU tar 1.35 (GPLv3 sau ulterior).
