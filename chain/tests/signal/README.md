# Semnalul de exercițiu pe Sunmi V2

**Verde → MESAJ** arată că pe acest POS a ajuns un mesaj complet. **Albastru ← RĂSPUNS** arată un răspuns în sens invers, inclusiv în proba cu retur local. T1, T2 sau T3 identifică aparatul. Numai participantul poate verifica pe telefon primirea la dispecerat și preluarea de către operator.

Primul semnal apare imediat. Pentru a evita pâlpâirea, ecranul păstrează fiecare sens cel puțin 700 ms în timpul traficului și grupează repetările. Din versiunea 0.8, semnalul acoperă tot ecranul în timpul traficului. Dispare după 4 s fără cadre. Atingerea îl ascunde timp de 6 s pentru acces la comenzi, fără a apăsa accidental un buton. Ieșirea din prim-plan restabilește barele de sistem și luminozitatea ferestrei. Setarea globală de luminozitate rămâne neschimbată.

## Probă locală

Rulează din rădăcina proiectului cu JDK 17 și, pentru a doua comandă, Node.js cu Web Crypto.

```sh
chain/tests/signal/run.sh
node --test chain/tests/protocol/chain.test.cjs
```

Pe versiunea 0.9, [proba ecranului](SignalProbe.java) a trecut cu [componenta reală](../../src/SignalScreen.java), o fereastră și un ceas simulate. Verifică textele, culorile, contrastul, săgețile, returul imediat, rafalele, atingerea și restabilirea luminozității inclusiv la dezactivare și închidere. AWT aproximează fontul la mai multe dimensiuni, inclusiv 720 × 1440 și 720 × 1296 la densitate 2. Componenta a trecut separat compilarea Java 8 cu SDK 33 și conversia D8 pentru API minim 24.

Cele 15 [probe separate de protocol](../protocol/README.md) au trecut. După reconectare, doar telefonul ales vede preluarea, iar celălalt păstrează primirea, în ambele variante A/B. Aceste probe nu pornesc interfața. Pe aparate rămân de verificat legarea la cadrele complete, luminozitatea și lizibilitatea din sală, atingerea comenzilor și revenirea la ieșirea din prim-plan.

În proba fizică [Mac BLE](../../../docs/PROBE.md#dispecerat-mac-prin-bluetooth), pe capturile Sunmi T3, [validatorul PNG](../../../tests/devices/signal/README.md) a găsit culoarea pe aproximativ 81% dintre pixeli și în toate benzile de margine. În Lanț 0.10 textul secundar este ridicat deasupra barei de navigație care putea acoperi primul cadru. Capturile nu măsoară luminozitatea panoului sau lizibilitatea de la distanță.

## Surse și contribuții

OpenAI Codex (GPT-6.3 Astra) a scris în proiect componenta, probele, datele fictive și ghidul după cerințele lui Radu și [distincția dintre primire și preluare](../../../docs/adr/0001-primire-si-preluare.md). Fără biblioteci sau date externe. Instrumente locale folosite conform [inventarului Android](../../README.md) și [inventarului probelor](../../../tests/OFFLINE.md) — Android SDK Platform 33 rev. 3 și Build Tools 34.0.0 (Android SDK License), Eclipse Temurin OpenJDK 17.0.21+9 cu AWT (GPLv2 cu Classpath Exception), Bash 5.2.21 și GNU coreutils 9.4 (GPLv3 sau ulterior), Node.js 26.14.0 (MIT și licențele componentelor incluse).
