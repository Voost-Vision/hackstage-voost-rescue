# Verificare înainte de demonstrație

**Exercițiu.** Pe macOS sau Linux, folosește Python 3.9+, ADB local în `PATH` și cabluri USB deja autorizate. Din rădăcina proiectului rulează una dintre comenzi. Poți conecta un Motorola edge 50 ultra și până la trei Sunmi V2. Oricare poate lipsi.

```sh
python3 -B tests/devices/readiness/readiness.py
python3 -B tests/devices/readiness/readiness.py --operator-log /cale/locală/operator.log
```

- **Inventar.** Verifică numărul de V2 și etichetele distincte T1–T3. Ordinea cablurilor nu stabilește eticheta. Lanț răspunde la `state` pentru poziția salvată. Două răspunsuri `FAILED` și o singură stare cunoscută pentru cealaltă poziție permit atribuirea. Dacă eticheta lipsește, e duplicată sau diferă de jurnal, verific-o în aplicație.
- **Aplicație și radio.** Procesul și fereastra sunt citite înaintea jurnalului. Verifică separat serviciul releului și diagnosticul Wi-Fi opțional. Pe Motorola, participantul poate funcționa cu serviciul de releu oprit. Aplicația participantului nu exportă un jurnal BLE. Setările Android arată dacă Bluetooth și Wi-Fi sunt pornite. Stările T1–T3 de pe Motorola privesc doar diagnosticul.
- **Semnal luminos.** Pe V2, fereastra Lanț vizibilă, serviciul în prim-plan și cererea de menținere a ecranului aprins indică un mod luminos probabil activ. Cererea de luminozitate maximă apare separat când Android o expune. Verifică vizual semnalul la trecerea unui cadru. Un format necunoscut rămâne neconfirmat.
- **Jurnal Lanț.** Vezi ultimul `status` pe fiecare sens din ultima sesiune, cel mai recent la dreapta. `in` și `out` sunt legături BLE locale, `net` este ruta IP, `app` este starea aplicației. Chiar și `ready` poate fi vechi. Verifică separat opririle și golurile din jurnal.
- **Fișier opțional.** Folosește un fișier local obișnuit `operator.log`, UTF-8, de maximum 1 MiB. Se recunosc linii întregi precum `Bluetooth · Conectat` și `Dispecerat pregătit · cazuri 2 · preluate 1`. O nouă stare Bluetooth diferită anulează informațiile anterioare. Totalurile descriu doar fișierul. Verifică direct pe fiecare telefon cine a primit confirmarea.

Citirile sunt succesive. Codul de ieșire 0 indică inventar citit, inclusiv gol sau cu date parțiale. Codul 1 indică un inventar indisponibil ori ambiguu. Codul 2 indică argumente incorecte. Rulează din nou după o schimbare. Utilitarul nu modifică setări, nu pornește relee și nu salvează date. Android poate încărca procesul furnizorului la citire. Se folosesc numai transporturi `device` cu `usb:`, model acceptat și `transport_id` unic. Seriile, identificatorii de transport, răspunsurile brute și referințele cadrelor rămân în memorie. Fără capturi, logcat, SSH sau citire prin hotspot.

## Probe simulate și surse

```sh
python3 -B -m unittest discover -s tests/devices/readiness -v
node --test tests/mesh.test.cjs
node --test chain/tests/protocol/chain.test.cjs
```

Pe baza `23e9910`, cele 14 probe proprii cu ADB înlocuit, 7 probe Mesh și 15 [scenarii de protocol](../../../chain/tests/protocol/README.md) au trecut. Cu una, două și trei tablete simulate, în pauză ambele telefoane au păstrat primirea. După reconectare, doar telefonul ales a văzut preluarea, în ambele variante A/B. Au rămas două cazuri. Nu s-au verificat aparate, radio sau ADB reale.

OpenAI Codex (GPT-6.3 Astra) a scris utilitarul, datele fictive, testele și ghidul aici, la cererea lui Radu. Folosește [citirea USB limitată](../../../chain/collect/usb.py), [validarea TraceLog v1](../../../chain/collect/trace_v1.py), [Lanț 0.7](../../../chain/src/SignalScreen.java) și [contractul de diagnostic](../../../chain/wireless/setup/README.md) din proiect. Formatul operator.log provine din cerință. Fără biblioteci externe adăugate.

Verificat cu CPython 3.12.3 și biblioteca standard (PSF License Version 2), sintaxă verificată pentru 3.9, fără rulare pe acel interpretor. Proba comună a folosit Node.js 26.14.0 (MIT și licențele componentelor incluse) și Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception). [Mediul de referință](../README.md) folosește Android SDK Platform-Tools 37.0.3 (Android SDK License). ADB și comenzile Android au fost simulate aici. Uneltele nu sunt redistribuite.
