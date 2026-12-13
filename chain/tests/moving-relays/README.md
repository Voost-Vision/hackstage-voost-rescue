# Când pleacă vecinul, mai ajunge confirmarea la telefonul potrivit?

**Simulare offline.** Din rădăcina proiectului, cu Node.js cu Web Crypto și un JDK 17 local, rulează toate probele sau doar schimbul de relee din exemplu. Repetă comanda pentru resetare. Pe Linux, compilarea folosește legături simbolice și caută JDK în `JAVA_HOME`, implicit în `~/.local/opt/jdk-17.0.21+9`, apoi pe `PATH`.

```sh
node --test chain/tests/moving-relays/moving.test.cjs
node --test --test-name-pattern='seed 17 ' chain/tests/moving-relays/moving.test.cjs
```

## Ce urmărești

A și B trimit SOS de la același reper fictiv. L și M sunt relee, iar R este releul de la dispecerat. După ambele confirmări de primire întrerupem calea. Peste o secundă operatorul preia doar A. Timp de încă 15 secunde ambele telefoane rămân la primire, deși repetă cererile la 1,5 secunde. La reconectare, fiecare retrimite același SOS. Ambele autentifică răspunsul, numai A vede preluarea. Reluăm de la zero cu **doar B**. Verificăm aceleași două cazuri, identificatorii și primele ore de primire la stație și pe telefoane.

- **L pierde R**. A și B rămân lângă L. Dispare legătura L–R, L își retrage anunțul, apoi îl vede pe M, deja legat de R. Urmărim trecerea de la LR la LMR.
- **Ordine inversă**. A și B pierd ambele intrări. Acestea reapar în ordine inversă la semnal simulat egal. Verificăm schimbarea intrării pe fiecare telefon.
- **Șase semințe fixe**. Permutăm pornirea celor cinci aplicații la intervale de 150 ms, etichetele L/M/R, apariția legăturilor spre R și ordinea anunțurilor percepute de A și B. După pauză fiecare vede numai celălalt releu față de cel folosit inițial. La `seed 17`, A trece de la MR la LR, iar B de la LR la MR. Titlul indică pornirile, etichetele și legăturile inițiale. Codurile și identificatorii se generează din nou la fiecare rulare.
- **Fără rută**. L și M nu pot ajunge la R. Urmărim întreaga fereastră de 120 000 ms simulate până la expirarea ambelor încercări, cu zero cazuri și zero confirmări.

## Cum citești rezultatul

Pe baza `81f7f41` au trecut **17/17** probe, inclusiv cele 16 cu preluare selectivă. În `A→MR / RM→A` ordinea provine din cadrele primite de relee și cozile de retur pe slotul A. Verificăm separat înregistrarea, pachetul ajuns la stație și răspunsul autentificat pe telefon. Un anunț sau o coadă de retur singură nu dovedește livrarea.

La `seed 17` cu A ales, primirea a apărut pe A/B după 235/225 ms **simulate**. Acțiunea a venit la 1 025 ms după primirea la stație. Prima secundă din pauza impusă de 16 000 ms se suprapune cu reacția operatorului. De la acțiune la confirmarea pe A au trecut 15 225 ms, din care 15 000 până la reapariția legăturilor, 210 pentru reconectare și repetarea cererii până la răspunsul stației și 15 pentru întoarcerea acestuia. Ceasul comun avansează în pași de 5 ms în timpul schimbului. SOS pleacă după pregătirea releelor, când facem vizibile intrările pentru telefoane.

## Limite și proveniență

[Proba](moving.test.cjs) folosește [Mesh.Phone și Mesh.Desk](../../../web/mesh.js), [ChainService](../../src/ChainService.java) și clasele Android ale proiectului Central, CentralChannel, RelayChoice, Radio, Frame, BleRelay și BleRelayProtocol. [Adaptorul](radio.cjs) reutilizează [topology](../topology/README.md) și [Mobility](../path-quality/Mobility.java). Numai copia temporară a driverului primește comanda de schimbare a legăturilor și API 33 pe toate instanțele. Fiecare aplicație își alege vecinul. Dublura schimbă vizibilitatea și întrerupe GATT la dispariție. Legătura R–stație este în memorie.

Scanarea, semnalul egal, callbackurile, operatorul și ritmul retrimiterilor sunt simulate. Întrerupem între schimburi complete. Rămân de verificat pe telefoane fizice pierderile în timpul fragmentării, funcționarea simultană în ambele roluri Bluetooth, ecranele, distanța și latența în mulțime. Din aceste runde nu rezultă o rază de acoperire sau o probabilitate de livrare.

OpenAI Codex (GPT-6.3 Astra) a scris aici proba, adaptorul, scenariile fictive și ghidul pentru cerința lui Radu. Fără date sau biblioteci externe adăugate. Unelte locale folosite fără redistribuire · Node.js 26.14.0 (MIT și licențele incluse), OpenSSL 3.5.9 (Apache-2.0), Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception).
