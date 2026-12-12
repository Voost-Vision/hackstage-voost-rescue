# Orbită în sală · probă de integrare cu releu simulat

Din rădăcina proiectului, cu Node.js și Google Chrome instalate local, rulează suita completă sau doar cele două cazuri de la limita de 120 s.

```sh
node --test tests/field-alert/field.test.mjs
node --test --test-name-pattern=Termen tests/field-alert/field.test.mjs
```

Dacă executabilul se numește altfel, setează `CHROME` la calea lui. O rulare completă durează aproximativ 21 s pe calculatorul folosit aici. Un eșec dă cod de ieșire nenul. Fiecare rulare pornește cu profiluri noi. Pentru a ține toate fișierele temporare aici, proba copiază [driverul Chrome din proiect](../ui/chrome.mjs) fără modificări într-un director unic sub `build/`. La final șterge copia și profilurile.

## Ce verificăm

[Pagina aplicației](../../web/index.html) se deschide la originea simulată `https://mesh.invalid/` în fiecare profil Chrome. Driverul furnizează local cele opt resurse ale paginii, cu ecran de 390 × 840 px CSS. Dispeceratul generează codurile, iar participanții le introduc în formular. A și B folosesc **Participant → Trimite în doi pași → Trimite alerta SOS** la Scena Licurici, cu același motiv și fără poziție suplimentară. Alerta rămâne activă până la 120 s pentru fiecare încercare. [Proba de distanță de 10 s](../../docs/RAZA.md) este separată.

1. **A și B, timp real.** Alegerea rolului și deschiderea dialogului lasă transportul în repaus. La trimitere, pagina cere pornirea prin `Voost.setActive`. Releul lipsește 11 s. La conectare, ambele alerte pleacă automat. Reîncercările păstrează același pachet criptat pentru fiecare telefon. La dispecerat apar exact două cazuri. După primire întrerupem legătura, preluăm doar B și mai așteptăm 1,8 s. Ambele telefoane arată în continuare doar primirea. După reconectare, B vede preluarea și telefonul oprește reîncercările. A continuă să aștepte. Repetăm răspunsurile târzii, apoi reîncărcăm cele trei pagini și verificăm iar stările.
2. **Releu absent toată încercarea.** Reîncărcăm la 60 s și după expirare. Termenul inițial se păstrează. La revenire, telefonul așteaptă reluarea fără să pornească transportul. Prima confirmare vine la 124 s de la trimiterea inițială.
3. **Caz la dispecerat, răspuns blocat.** Verificăm limita la 119 999 și 120 000 ms, păstrarea cazului, reluarea după reîncărcare și oprirea manuală. O confirmare târzie repetată actualizează dovada primirii fără să repornească transportul. La următoarea expirare telefonul păstrează primirea, fără să pretindă preluarea.
4. **Autentificare.** Un răspuns pentru alt caz cu același cod este ignorat. Un răspuns valid marcat IP poate confirma primirea, iar numai copia BLE validă în încercarea activă este raportată prin `Voost.confirmed`. Prima probă mai verifică un pachet de alertă și un răspuns modificate, direcția greșită, răspunsurile încrucișate A/B și copiile valide. O copie autentică în timpul încercării poate valida din nou legătura fără să schimbe ora primirii.
5. **Primire la 120,2 s** și **preluare la 120,2 s** sunt două probe separate. Livrăm primul răspuns valid după termen, înaintea următoarei verificări periodice. Telefonul trebuie să afișeze dovada nouă și să păstreze o singură oprire „Fără răspuns după 120,0 s”. Puntea nu mai primește o validare a legăturii.

## Rezultate din 12 decembrie 2026

Pe `d26978c4e25422aa03dbb711708b468c49a1d4d2` au trecut patru probe din șase. La primirea întârziată, istoricul indica „Fără preluare confirmată” la 120 s. Dacă primul răspuns confirma preluarea, oprirea lipsea complet. Ambele erori sunt reproductibile cu a doua comandă.

Cu remedierea din `e05556281cb979dcadfb9fa15502d0e9b6ccfe65` au trecut toate cele șase probe. Am repetat suita pe `953d9b22f5763522c5b0a020a5ea7ea350df4b61`, tot cu șase reușite. Am rulat aceleași teste cu fișierele din `web/` și driverul Chrome extrase prin `git archive` pentru fiecare dintre aceste două versiuni.

În rularea pe `953d9b2`, A a văzut primirea confirmată la 11 071 ms și încă nu avea preluare la 13 653 ms. B a primit confirmările la 11 073 ms și 13 644 ms. De la emiterea primului răspuns pentru B la apăsarea butonului de preluare au trecut 770 ms. Întoarcerea confirmării a durat 1 812 ms, inclusiv pauza impusă. Aceste intervale includ automatizarea. Folosim ceasul aceluiași calculator, începutul dedus din termenul comunicat punții minus 120 s, momentul apelului `confirmed` și o citire imediat după apăsarea operatorului. Verificăm separat mesajele afișate.

## Limite, surse și licențe

- Folosim interfața, stocarea locală, Web Crypto și [protocolul aplicației](../../web/mesh.js). Puntea nativă, evenimentele de legătură și transmiterea pachetelor sunt simulate. Nu pornim un server. Pagina afișează „Bluetooth” fiindcă folosește puntea de test. Rezultatele verifică apelurile paginii către punte. Pornirea radioului, aplicațiile native, persistența după repornirea unui telefon și acoperirea în sală cer probe pe aparate.
- Numai scenariul A/B așteaptă în timp real. Pentru celelalte probe controlăm `Date.now` și apelurile periodice de pe telefon. Fragmentul adresei locale păstrează ora simulată peste reîncărcare. Astfel putem livra o confirmare între termen și următoarea verificare fără a modifica starea salvată a alertei.
- OpenAI Codex a scris aici [probele](field.test.mjs), puntea de test și ghidul pe baza [scenariului](../../docs/PROMPT.md), [deciziilor de produs](../../docs/adr/) și componentelor acestui proiect. Datele sunt fictive, iar codurile și alertele sunt generate local de aplicație. Fără seturi de date externe sau pachete npm.
- Am folosit local Node.js 26.14.0 cu biblioteca standard (MIT și licențele componentelor incluse) și Google Chrome 158.0.8127.107 (licența Google Chrome). Nu redistribuim executabilele.
