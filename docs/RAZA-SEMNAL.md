# Cum citesc semnalul primei legături în sală?

Pe Motorola, în **Măsoară distanța BLE**, urmărește **RSSI · prima Sunmi**. Cifra în dBm arată puterea semnalului primit de telefon de la releul la care e conectat. De exemplu, −60 dBm înseamnă un semnal mai puternic decât −80 dBm. Din aceste valori nu poți deduce câți metri despart dispozitivele, ce se întâmplă între tablete sau dacă a ajuns alerta.

## O serie de probă

1. Pregătește [un releu](RAZA.md) sau [lanțul Sunmi](RAZA-LANT.md). Oprește celelalte relee din zonă. „Prima Sunmi” descrie montajul pregătit de tine. Ecranul nu verifică identitatea tabletei.
2. Selectează **1 releu**, **2 relee** sau **3 relee**. Introdu distanța măsurată separat până la **ultimul** releu ori alege **Pe masă**. RSSI se referă mereu la **primul** releu.
3. Apasă **Pornește 5 probe** și ține aplicația deschisă. Lângă starea BLE vezi ultima citire și câte secunde au trecut de când interfața a primit-o. **Fără date** apare înaintea primei citiri și la pierderea legăturii. După reconectare așteaptă o citire nouă.
4. Compară **RSSI în serie (dBm)** cu numărul de primiri confirmate. În **Detalii pe probe** vezi separat rezultatul, durata, numărul de citiri RSSI și valoarea sau mediana lor. O încercare scurtă poate avea primirea confirmată și **0 citiri**. Chiar și cu semnal puternic, o încercare poate expira.

## Ce intră în cifre

Sumarul se actualizează în timpul seriei. Include fiecare citire primită de la trimiterea alertei până la încheierea încercării, strict înainte de termenul de 10 s de la pornirea cronometrului. Păstrăm și citirile din încercări expirate sau oprite. După întrerupere, o citire pe noua legătură apare sus, dar nu intră în încercarea întreruptă. Citirile din pregătire și din pauze apar doar sus.

Numărăm toate citirile incluse, chiar și valorile repetate. Minimul, mediana și maximul folosesc aceste citiri împreună. O încercare cu mai multe citiri are astfel o pondere mai mare. Pentru un număr par de citiri, mediana este media celor două valori centrale după ordonare. Liniuța indică lipsa citirilor.

Notează sumarul înainte de o serie nouă, de ștergerea istoricului sau de **Resetare**. RSSI rămâne doar pe ecran. Istoricul local păstrează în continuare numărul declarat de relee, distanța declarată sau nulă, rezultatul și durata. Modulul nu cere coordonate sau identificatori de dispozitiv.

## Integrare și limite

[Modulul de măsurare](../web/range.js) expune `signal(dbm)` pe obiectul întors de `RangeProbe.mount`. Acceptă întregi între −127 și −1 inclusiv când `link` indică starea `ready` cu ambele porturi necesare. Ignoră valorile nevalide. `signal(null)` șterge ultima citire. Starea legăturii vine în continuare prin `link`, iar confirmările prin `frame`.

Apelul din [aplicație](../web/app.js) și citirea radio sunt integrate separat. Fără apeluri, ecranul arată **Fără date**. Interfața primește doar valoarea, deci nu poate măsura întârzierea dintre citirea radio și afișare. Sursa trebuie să elimine citirile vechi înainte de livrare, inclusiv după reconectare.

## Verificare și surse

Pe versiunea `5e9799c58a7ec546a8156f854142146e2672737a` au trecut 18 teste cu date fictive.

```sh
node --test tests/ui/range*.test.mjs tests/ui/simulator.test.mjs tests/ui/orbit.test.mjs
```

[Testele de măsurare](../tests/ui/range.test.mjs) simulează ceasul, citirile și livrarea cadrelor. Verifică și lipsa datelor, valori nevalide, întârzieri, pauze, întreruperi, reconectări și istoricul. La 320 × 640 și 390 × 820 px, selectorul și ambele butoane de pornire au încăput pe primul ecran. În proba separată cu două telefoane simulate, doar B a văzut preluarea când operatorul a preluat B. A a rămas la primire. [Simulatorul](../tests/ui/simulator.test.mjs) a verificat și cazul invers. Aceste teste nu măsoară radioul, acoperirea sau comportamentul pe dispozitive fizice.

Separat, am încărcat în memorie în Chrome și versiunea `3551a4b` a fișierului `web/app.js` împreună cu modulul din `5e9799c`. În simulare, `meshLink` a șters citirea la deconectare. La fiecare dintre cele cinci încercări, puntea simulată a trimis prin `meshSignal` −62 dBm la plecarea alertei și −64 dBm la plecarea confirmării. Ecranul a arătat 10 citiri, cu mediana −63 dBm.

OpenAI Codex a scris în acest proiect afișarea și calculul RSSI, [stilurile](../web/range.css), testele noi și acest ghid după cerințele lui Radu. Baza este versiunea `0493a5d`, inclusiv modulul de măsurare, [terminalele Mesh](../web/mesh.js) și [controlul Chrome](../tests/ui/chrome.mjs). Fără biblioteci sau date externe adăugate. Testele au folosit local Node.js 26.14.0 (MIT și licențele componentelor incluse) și Google Chrome 158.0.8127.107 (licența Google Chrome), fără redistribuire.
