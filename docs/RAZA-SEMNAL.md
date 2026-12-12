# Cum citesc semnalul primei legături în sală?

Pe Motorola, în **Măsoară distanța BLE**, urmărește **RSSI · prima Sunmi**. Cifra în dBm arată puterea semnalului primit de telefon de la releul la care e conectat. De exemplu, −60 dBm înseamnă un semnal mai puternic decât −80 dBm. Din aceste valori nu poți deduce câți metri despart dispozitivele, ce se întâmplă între tablete sau dacă a ajuns alerta.

## O serie de probă

1. Pregătește [un releu](RAZA.md) sau [lanțul Sunmi](RAZA-LANT.md). Oprește celelalte relee din zonă. „Prima Sunmi” descrie montajul pregătit de tine. Ecranul nu verifică identitatea tabletei.
2. Verifică numărul de relee și distanțele pe care le-ai declarat. Dacă telefonul este la aproximativ 5 m de prima Sunmi, alege **5 m**. La două sau trei relee, completează distanța de la telefon la ultima Sunmi numai dacă o cunoști. Câmpul gol înseamnă **necunoscută**. **Pe masă** se alege separat.
3. Apasă **Pornește 5 probe** și ține aplicația deschisă. Lângă starea BLE vezi ultima citire și câte secunde au trecut de când interfața a primit-o. **Fără date** apare înaintea primei citiri și la pierderea legăturii. După reconectare așteaptă o citire nouă.
4. Compară **RSSI în serie (dBm)** cu numărul de primiri confirmate. În **Detalii pe probe** vezi separat rezultatul, durata, etapele parcurse, numărul de citiri RSSI și valoarea sau mediana lor. O încercare scurtă poate avea primirea confirmată și **0 citiri**. Chiar și cu semnal puternic, o încercare poate expira.
5. Pentru o serie nouă în același loc apasă **Repetă 5 probe**. După redeschidere, găsești în **Istoric local** fiecare serie nouă sub distanțele declarate la pornire. Deschide seria pentru a compara timpii și semnalul fiecărei încercări.

## Ce intră în cifre

Sumarul se actualizează în timpul seriei. Include fiecare citire primită de la trimiterea alertei până la încheierea încercării, strict înainte de termenul de 10 s de la pornirea cronometrului. Păstrăm și citirile din încercări expirate sau oprite. După întrerupere, o citire pe noua legătură apare sus, dar nu intră în încercarea întreruptă. Citirile din pregătire și din pauze apar doar sus.

Numărăm toate citirile incluse, chiar și valorile repetate. Minimul, mediana și maximul folosesc aceste citiri împreună. O încercare cu mai multe citiri are astfel o pondere mai mare. Pentru un număr par de citiri, mediana este media celor două valori centrale după ordonare. Liniuța indică lipsa citirilor.

Pentru cel mult 500 de încercări, telefonul păstrează de câte ori a apărut fiecare valoare RSSI în fiecare încercare. Există cel mult 127 de valori distincte pe încercare. Regăsești aceleași statistici după redeschidere, fără ordinea și momentele citirilor individuale. **0 citiri** înseamnă că nu avem nicio citire validă în acea încercare. **RSSI · neînregistrat** înseamnă că formatul vechi nu păstra semnalul. Ultima citire de sus nu se restaurează din istoric.

**Resetare** păstrează rezultatele. **Șterge istoricul** le elimină după confirmare. [Ghidul pentru lanț](RAZA-LANT.md) descrie timpii, gruparea și compatibilitatea cu istoricul anterior. Modulul nu cere coordonate, date personale sau identificatori de dispozitiv.

## Integrare și limite

[Modulul de măsurare](../web/range.js) expune `signal(dbm)` pe obiectul întors de `RangeProbe.mount`. Acceptă întregi între −127 și −1 inclusiv când `link` indică starea `ready` cu ambele porturi necesare. Ignoră valorile nevalide. `signal(null)` șterge ultima citire. Starea legăturii vine prin `link`, iar confirmările prin `frame`.

[Aplicația](../web/app.js) transmite prin `meshSignal` doar valoarea. Interfața nu poate măsura întârzierea dintre citirea radio și afișare. Sursa trebuie să elimine citirile vechi înainte de livrare, inclusiv după reconectare. Fără apeluri, ecranul arată **Fără date**.

## Verificare și surse

Pe versiunea `fc5d42c4922430adf6b7c334cc986983626104c6` au trecut 24 de teste cu date fictive.

```sh
node --test tests/ui/range*.test.mjs tests/ui/simulator.test.mjs tests/ui/orbit.test.mjs
```

[Testele de măsurare](../tests/ui/range.test.mjs) simulează ceasul, citirile și livrarea cadrelor. Într-o probă, 200 de citiri la −65 dBm și una la −88 dBm au dat mediana −65 dBm, inclusiv după redeschidere. Așteptarea de 180 ms, pregătirea răspunsului în 270 ms de la trimitere și returul de 135 ms au însumat 585 ms. Seria repetată la aceeași distanță a avut zero citiri și a rămas separată. Alte probe verifică pauzele, expirarea, întreruperea legăturii, lipsa RSSI și reîncărcarea aplicației.

[Verificarea A/B](RAZA-LANT.md#verificare-locală-și-surse) a separat primirea de preluare pe două telefoane simulate. Aceste rulări nu măsoară radioul, acoperirea sau comportamentul pe dispozitive fizice.

OpenAI Codex a scris în proiect calculul și păstrarea frecvențelor RSSI, [stilurile](../web/range.css), testele noi și actualizarea acestui ghid după cerințele lui Radu. Baza este versiunea `bb1c137`, inclusiv modulul de măsurare, [terminalele Mesh](../web/mesh.js) și [controlul Chrome](../tests/ui/chrome.mjs). Am folosit Node.js 26.14.0 (MIT și licențele componentelor incluse) și Google Chrome 158.0.8127.107 (licența Google Chrome), instalate local, fără redistribuire. Fără biblioteci sau date externe adăugate.
