# Două alerte prin trei relee Sunmi

[Proba](probe.py) comandă din MacBook două ecrane Android de exercițiu prin USB. Motorola găzduiește participanții A și B și dispeceratul. Alertele fictive și confirmările circulă prin BLE. Scriptul apasă butoanele aplicațiilor, inclusiv preluarea operatorului. ADB nu injectează pachete în protocol.

**Stadiu** · [Probele fizice cu trei Sunmi](../../../docs/PROBE.md#preluare-selectivă-prin-trei-tablete-în-ambele-sensuri) au trecut pe MacBook cu releul 1 oprit în pauză, mai întâi cu A preluat și apoi cu B. Rolurile A, B și operator sunt grupate pe Motorola. Prima încercare pe Lanț 0.2 s-a oprit la citirea ecranului. Pe 1 am trecut la 0.4. Întreruperea pe 2 în proba automată A/B rămâne de verificat.

## Pregătire

1. Folosește Python 3.9 cu biblioteca standard și `adb` în `PATH`. Conectează prin USB numai Motorola edge 50 ultra (1220 × 2712) și o Sunmi V2 (720 × 1440). Autorizează dinainte calculatorul. Ține ambele aparate deblocate, în portret, cu aplicațiile pe tot ecranul, fără tastatură, dialoguri sau suprapuneri. Nu interveni pe ecrane în timpul probei.
2. Pregătește [lanțul BLE](../../../chain/README.md) cu Bluetooth și permisiunile acordate, câte o tabletă la fiecare poziție și fără alte relee Voost active. Pornește întâi **3 din 3** în **Măsoară**, apoi **2 din 3**, apoi **1 din 3**. Lasă pe baterie cele două tablete fără cablu. Verifică manual setările lor. Tableta cu cablu trebuie să arate **Releu 1 din 3** sau **Releu 2 din 3** în **Voost · Lanț** (`ro.voost.chain`). Lasă vizibile titlul și starea legăturilor.
3. Pe Motorola deschide **Voost · Exercițiu** (`ro.voost.mesh`). Cu ruta IP oprită, alege **Probă cu două dispozitive**. Începe sus pe pagină, cu **BLUETOOTH**, A și B pregătiți, reperul implicit **Arcul de Mentă** și zero cazuri. Dacă există o rundă veche, păstrează întâi rezultatele, apoi folosește manual **Resetare** și alege din nou proba. Scriptul refuză o rundă începută.

## Rulare din rădăcina proiectului

```sh
python3 -B tests/devices/chain/probe.py --run
```

Implicit se preia doar A. Pentru cealaltă alegere sau pentru diagnostic, pregătește o rundă nouă înaintea fiecărei comenzi.

```sh
python3 -B tests/devices/chain/probe.py --run --take B
python3 -B tests/devices/chain/probe.py --run --no-interruption
```

- Fără `--run` nu se execută ADB. Dacă tableta cu cablu este deja configurată și oprită, adaugă `--start-relay` pentru pornirea inițială. Cu `--no-interruption` nu se comandă nicio oprire. Diagnosticul verifică selecția cazului și confirmările, fără să demonstreze efectul pauzei.
- Pentru un jurnal local al pașilor, în Bash sau Zsh folosește `set -o pipefail` și adaugă `| tee -a proba-lant.log` la comandă. Timpii din stânga sunt citiri pe ceasul monoton al MacBook-ului, inclusiv așteptarea și comenzile UI. Duratele „după … s” sunt cele calculate de Motorola de la trimiterea fiecărei alerte, când timpii etapelor confirmate sunt lizibili. Pauza și intervenția operatorului intră în timpul până la confirmarea preluării.
- Ieșirile sunt 0 la succes, 1 la eșec, 2 pentru argumente invalide și 130 la întrerupere de la tastatură. Păstrează și eșecurile cu durata observării. Nu relansa aceeași rundă.

## Ce trebuie să se vadă

| Etapă | Dispecerat | Participant A | Participant B |
|---|---|---|---|
| Ambele alerte primite | Caz A și Caz B, zero preluări | Primire | Primire |
| Releul oprit, după comanda pentru A | Două cazuri, doar A preluat | Primire | Primire |
| După reluare și la reverificare | Aceleași două fișe, doar A preluat | Preluare | Primire |

Cu `--take B` se inversează rolurile la preluare. Proba citește separat fiecare secțiune și fiecare fișă, indiferent de ordinea cazurilor. Verifică totalul, butonul rămas și marca preluării. Orice confirmare de preluare observată înainte de reluare sau la alt participant oprește proba.

Înainte de oprire, ambele legături locale ale tabletei trebuie să fie conectate și ambele contoare să fi crescut. După **Oprește releul**, proba cere butonul **Pornește releul** și absența serviciului Lanț. La oprirea releului 1 trebuie să dispară și legătura Motorola. La oprirea releului 2, legătura Motorola cu primul releu poate rămâne activă. După preluarea la stație, două citiri la cel puțin trei secunde distanță verifică ambele telefoane și serviciul oprit.

La reluare, scriptul verifică serviciul în prim-plan, legăturile spre ambii vecini și trafic în ambele sensuri pe Sunmi. Verifică și participanții în timpul așteptării. Confirmarea pe telefon și cele două cazuri trebuie să treacă încă o citire după cel puțin trei secunde. Contorul de retur indică doar intrarea într-o coadă.

Sunt alocate până la 60 s pentru legăturile inițiale, 60 s pentru ambele primiri, 75 s pentru legături și trafic după preluare, 40 s pentru confirmarea selectivă și câte 20 s pentru celelalte așteptări. O citire în curs poate prelungi timpul total. O citire încheiată după termen nu validează etapa. Fiecare comandă ADB are limita de 16 s. Proba reîncearcă citirile UI incomplete sau întârziate, fără să repete apăsarea. Încercarea unui participant se oprește în aplicație după 120 s. Scriptul nu o reia.

## Oprire și limite

La final rămân rezultatele pe Motorola și releul pornit. La un eșec în pauză, scriptul încearcă o singură reluare pe aceeași tabletă, numai dacă o poate identifica în continuare în starea oprită. Verifică manual starea fiecărui releu și oprește-l din aplicație după probă. Repornirea resetează contoarele și începe o sesiune nouă în jurnalul Lanț. Scriptul nu deschide, nu exportă și nu șterge jurnalul. Pentru păstrarea lui înainte de rotația automată folosește separat [colectorul](../../../chain/collect/README.md).

[Accesul USB](chain_usb.py) cere două intrări autorizate, fiecare cu marcaj USB explicit, model permis și transport distinct. Revalidează perechea înainte de fiecare comandă țintită. Folosește numai serverul ADB local, verifică producătorul, modelul și dimensiunea, apoi pachetul și fereastra. Fiecare gest verifică din nou activitatea în aceeași comandă Android. Schimbarea ferestrei între verificare și gest rămâne posibilă. Nu folosi aparatele în paralel. Nu se introduc coduri, nu se pornesc alte aplicații și nu se schimbă setări Android. Lista ADB, serialele, XML-ul și mesajele brute rămân în memorie și nu intră în raport.

Citirile sunt eșantioane. Pot lipsi evenimente între ele. Nu se poate verifica prin acest cablu modul ultimei tablete, identitatea radio a fiecărui vecin sau absența altor relee din zonă. Nu se măsoară latența pură BLE, distanța sau acoperirea în mulțime. Cele două identități de participant și stația folosesc același Motorola.

## Verificări și surse

```sh
python3 -B -m unittest discover -s tests/devices/chain -v
node --test tests/mesh.test.cjs chain/tests/protocol/chain.test.cjs
```

Au trecut cele 14 teste Python și cele 21 de teste Mesh și protocol. [Simulările proprii](test_probe.py) înlocuiesc apelurile ADB și ceasul și verifică filtrul ferestrei într-un shell local cu funcții fictive. Acoperă ambele poziții, preluarea lui A sau B, diagnosticul fără pauză, citiri întârziate, lipsa reconectării, confirmări greșite, duplicate, serviciul neclar și refuzul țintelor nesigure. [Proba comună de protocol](../../../chain/tests/protocol/README.md) folosește terminalele și protocolul din proiect cu legăturile simulate.

Contractele folosite provin din acest repo, versiunea `64b2408db9341f240a0dae675c12e9d82bd36556`. [Panoul](../../../web/app.js), [stările terminalelor](../../../web/mesh.js), [Android 0.2](../../../android/AndroidManifest.xml), [Lanț 0.3](../../../chain/AndroidManifest.xml), [ecranul nativ](../../../chain/src/ChainActivity.java) și [serviciul](../../../chain/src/ChainService.java) definesc probele. Am adaptat convenții locale din [proba cu un releu](../android_ble.py) și [selecția USB a colectorului](../../../chain/collect/usb.py). Radu a stabilit cerințele. OpenAI Codex a scris în acest proiect scriptul, datele fictive, simulările și ghidul. Fără seturi externe de date sau biblioteci Python terțe.

Verificări locale pe Linux cu CPython 3.9.25 și 3.12.3, biblioteca standard (PSF License Version 2), Node.js 26.14.0 (MIT și licențele componentelor incluse) și Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception). Pentru verificarea locală a compatibilității, `uv` 0.13.12 (MIT sau Apache-2.0) a furnizat temporar CPython 3.9.25. [Configurația MacBook de referință](../README.md) folosește Python 3.9.6, ADB 37.0.3 din Android SDK Platform-Tools (Android SDK License) și instrumentele sistemului Android, UI Automator, input, dumpsys, getprop și wm. Nu se redistribuie uneltele.
