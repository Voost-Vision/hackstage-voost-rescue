# Lanț BLE pentru tabletele de test

**Voost · Lanț** este un APK separat pentru exercițiu, cu 1, 2 sau 3 tablete Android. Nu cere asociere între oameni. Alege **Ordine fixă** pentru a verifica un traseu anume sau **Automat** pentru a lăsa tabletele să caute o cale spre un singur capăt. Am verificat fizic și legătura automată dintre două Sunmi și conectarea unui capăt la MacBook.

## Pornire

Din rădăcina proiectului, cu același SDK și JDK ca la [APK-ul participantului](../android/README.md), rulează `chain/build.sh`. Rezultă `build/android/voost-sunmi.apk`, semnat local. Pe câte o tabletă de test autorizată prin cablu instalează cu `adb install -r build/android/voost-sunmi.apk` și deschide **Voost · Lanț**. Cele două aplicații au pachete diferite. Oprește întâi releul din **Voost · Exercițiu**. Niciun alt releu Voost obișnuit nu trebuie să fie activ în zonă.

### Demonstrație prin Bluetooth cu un MacBook

Alege pe o singură Sunmi **Automat → Capăt → Mac BLE** și pornește releul. [Pornește dispeceratul Mac și harta în Chrome](../network/mac/README.md). Pe celelalte alege **Automat → Releu → Dispecerat**. După pornire poți scoate cablurile. Verifică „Mac BLE · conectat” pe capăt și numărul de pași pe celelalte. Păstrează aplicațiile în prim-plan, cu **Semnal luminos · pornit**. Un ecran verde marchează un mesaj complet pe această tabletă, iar albastrul marchează răspunsul local. [Atingerea semnalului](tests/signal/README.md) redă accesul la comenzi.

În modul avion reactivează Bluetooth pe fiecare aparat și lasă Wi-Fi oprit. Pe V2 care caută vecini verifică și Locația sistemului pentru scanarea Android 7.1.1. Tabletele releu nu citesc coordonate. Cu permisiunea Android, telefonul participantului poate transmite [un singur punct la SOS sau în următoarele 30 s](../tests/phone-fix/README.md). Dacă pe capăt apare că Mac-ul lipsește, așteaptă reconectarea. Nu lua un anunț de traseu drept dovadă că stația a primit ceva.

Pe participantul configurat ține **SOS** două secunde. Pe Mac apasă **Preiau cazul** pentru cazul dorit. Lasă telefonul în prim-plan până la încheierea localizării, chiar dacă vezi deja „Alertă preluată”. Apoi poți folosi **Altă probă**. Cazurile anterioare rămân pe Mac. În timpul demonstrației păstrează aceeași stație. Resetarea ei schimbă datele necesare configurării.

**Probă dirijată cu toate cele trei POS-uri.** Pentru a obliga un intermediar să treacă prin încă un releu, alege pe el **Prin releu** în loc de **Dispecerat**. Lasă celălalt intermediar pe **Dispecerat** și capătul pe **Mac BLE**. Pe Motorola alege **Test cu exact 3 POS-uri**. O scurtătură funcțională va fi ignorată. După probă, oprește intermediarul restricționat, alege iar **Dispecerat** și repornește-l. Verifică **Traseu Bluetooth · Automat** pe telefon. Cu alegerea liberă, numai POS-urile care au văzut un cadru complet luminează.

Pe Sunmi V2 cu Android 7.1.1 am observat o excepție în apelul Android `sendResponse` la reconectare. Din versiunea 0.9 jurnalul o marchează prin `response_lost`. Aplicația închide intrarea afectată și încearcă din nou după două secunde. [Probele simulate](tests/auto-server/ServerProbe.java) acoperă eroarea la abonare și pe ultimul fragment. Timpul până la reconectarea efectivă depinde de dispozitive.

### Revenire pe capătul dedicat T1

În Lanț 0.13, pachetul dedicat T1 reînnoiește anunțul de conectare și când Android încă raportează toate legăturile active. Sunt necesare cel puțin 50 s de liniște și trei verificări favorabile. Serverul și cozile rămân deschise. În jurnal, `desk_readvertise` indică doar încercarea. Verifică revenirea pe ambele ecrane. Pe un controler blocat, anunțul poate rămâne invizibil.

**Schimbarea capătului.** Oprește releul din Voost pe vechiul capăt înainte să pornești altul. Pe un singur POS alege **Automat → Capăt → Mac BLE**. Pe celelalte alege **Automat → Releu → Dispecerat**. Un POS poate rămâne oprit ca rezervă. Verifică în Chrome **Bluetooth · Releu conectat** și pe capăt **Mac BLE · conectat · verificat**. Dacă pe telefon a expirat o probă, apasă **Reia aceeași alertă**.

Începând cu Lanț 0.12, **Mac BLE · conectat · verificat** apare după contacte periodice reușite. După 30 s fără contact apare avertizarea. [Varianta dedicată T1](tests/t1-recovery/README.md) permite o singură repornire a Bluetooth cu acord pe ecran, numai în modul avion și după cel puțin 50 s fără trafic și trei verificări favorabile. Intervenția întrerupe temporar toate legăturile Bluetooth de pe T1. Opțiunea este absentă din pachetul obișnuit. Dacă Android refuză revenirea, verifică manual Bluetooth.

### Automat · de la versiunea 0.5

1. Actualizează toate tabletele, păstrând jurnalele. Oprește releul înainte să îi schimbi modul. Activează Bluetooth și, pentru scanarea pe Sunmi V2, Locația sistemului. Nu este necesară asocierea. Folosește o singură configurație de test în zonă.
2. Pe oricare dintre tablete alege **Automat → Capăt → Măsoară** pentru retur la stația de probă de pe Motorola. Pentru o stație separată alege **Mac BLE**, **USB** sau **Rețea** pe acest capăt. Setările sunt cele de la pasul 4 din modul fix.
3. Pe celelalte alege **Automat → Releu** și **Retur de probă** pentru Măsoară sau **Dispecerat** pentru Mac BLE, USB și Rețea. Folosește etichetele de jurnal 1, 2 și 3 o singură dată fiecare. Poți pune orice număr lângă telefon. Pornește releele. O tabletă afișează câți pași BLE mai are până la capăt după ce s-a legat de un vecin. Poate găsi o scurtătură.
4. Pe Motorola alege **Măsoară distanța BLE** cu distanțele cunoscute sau **Probă cu două dispozitive** pentru A/B prin ecou. Dacă ai un dispecerat separat, alege **Participant** cu codul lui și oprește ruta IP directă a telefonului. Verifică primirea și preluarea pe telefon. Un retur la o singură tabletă dovedește numai că a pus un cadru în coadă.
5. Întrerupe un releu intermediar, apoi verifică revenirea cu telefonul și cu [jurnalele](report/README.md). Pentru comparație schimbă locurile celor două relee și păstrează capătul în același loc. Notează [numărul fiecărei serii](../docs/RAZA-SERII.md). Pentru a verifica trecerea prin toate cele trei tablete, corelează cadrele din jurnale. Poți folosi ordinea fixă la măsurare sau proba dirijată de mai sus cu un operator pe Mac.

Modul automat este experimental. Un număr de tablete declarat pe Motorola nu obligă telefonul să le traverseze. Releele caută doar vecini care anunță aceeași destinație, preferă o cale scurtă cu semnal bun și pot schimba vecinul după deconectare. O cale poate avea maximum trei tablete, inclusiv capătul. Telefonul folosește serviciul comun. La proba cu retur ține oprite celelalte exerciții din apropiere. Un dispecerat devenit inaccesibil dincolo de un capăt rămas conectat poate să nu declanșeze altă alegere. Nicio estimare de rază nu rezultă din aceste reguli.

Vezi [alegerea vecinului](tests/auto-central/README.md), [ramurile și returul](tests/auto-server/README.md) și [probe de integrare a serviciului](tests/service/README.md). Codul de integrare și probele au fost scrise în acest proiect de OpenAI Codex (GPT-6.3 Astra), la cererea lui Radu, cu uneltele și licențele descrise mai jos. Datele și conexiunile din aceste probe sunt simulate.

### Ordine fixă

1. Pornește Bluetooth. Pentru scanare pe Android 7.1.1, activează și Locația sistemului și acordă permisiunea la cerere pe tabletele intermediare. Numai aplicația de test declară permisiunea de locație pentru API 24–30. Nu citește coordonate. APK-ul obișnuit rămâne fără această permisiune.
2. Selectează același total pe toate tabletele. Începe cu **3 din 3**, opțiunea **Măsoară**, apoi **Pornește releul**. Lasă tableta pe baterie. Alege **2 din 3** pe următoarea și **1 din 3** pe cea de lângă telefon. Verifică legăturile pe fiecare. ADB este doar pentru pregătire și citirea ulterioară a probelor. Nu folosi ADB prin TCP pe rețeaua evenimentului.
3. Pe Motorola alege [proba de distanță](../docs/RAZA.md) și selectează numărul de relee și **Pe masă**. Alertele și confirmările parcurg întregul lanț în ambele sensuri. Oprește releul 2, repetă și verifică expirările. Repornește și așteaptă reconectarea. Păstrează seriile cu geometrii diferite separat. Pentru proba A/B, alege **Probă cu două dispozitive** pe Motorola. Preia doar A cu releul din mijloc oprit, apoi repornește-l. Verifică fiecare participant și numărul de cazuri.
4. Pentru o stație separată folosește pe ultima tabletă **USB** cu `adb reverse tcp:18787 tcp:8787` către [stația locală](../network/README.md) sau **Rețea** cu adresa stației de exercițiu accesibile pe LAN privat ori prin HTTPS. Configurează codul fictiv al stației pe telefonul participantului. Oprește IP pe telefon pentru a izola ruta BLE. Scoate tunelul după test cu `adb reverse --remove tcp:18787`. Stația prin USB necesită cablu doar la ultimul releu.
5. Oprește fiecare releu din aplicație sau din notificarea Android. Următoarea pornire reia setările selectate cu contoarele la zero. Închide separat rolul de pe Motorola prin **Resetare**. Serviciul de pe tabletă este în prim-plan cu notificare și poate fi oprit de sistem. Afișarea „conectat” este locală acelei legături. Nici conectarea, nici acceptarea unui pachet într-o coadă nu confirmă primirea la dispecerat.

## Ce rămâne pe fiecare tabletă

**Jurnal pe tabletă** arată ultimele 40 de evenimente, începând cu cel mai recent. Funcționează pe baterie, fără cablu și fără internet. După oprire se pot șterge prin **Șterge…** și confirmare. Repornirea resetează contoarele de pe ecran și începe o sesiune nouă în jurnal. Dacă vrei să păstrezi probele, exportă înainte de ștergerea datelor aplicației sau dezinstalare.

- `in` este legătura spre telefon sau tableta precedentă. `out` este legătura spre următorul nivel. `net` este legătura cu stația IP. Numerele 1, 2 și 3 reprezintă poziții în modul fix sau etichete de jurnal în modul automat. Nu identificăm aparate după nume sau adresă.
- Urmărește `scan`, `found`, `connect`, `discover`, `subscribe`, `register`, apoi `ready`. La o întrerupere caută `disconnect`, `error` și `drop`. De exemplu, `gatt_133` înregistrează codul raportat de Android. Cauza exactă poate rămâne necunoscută.
- În modul automat, `release` marchează eliberarea unei căi de întoarcere după plecarea unui telefon. Un releu poate rămâne conectat pentru alt telefon. [Probele cu două ramuri](tests/auto-server/README.md#plecarea-unui-participant) arată și când o schimbare poate întârzia.
- Urmărește referința aceluiași pachet prin `receive`, `send`, `write`, `reply`, `return` și `notify`. Cererea și confirmarea criptată sunt două pachete distincte. Un mesaj acceptat în coada de retur se poate pierde ulterior. Verifică rezultatul pe telefon.
- `t` arată milisecundele de la pornirea acelei sesiuni. `ms` arată durata locală a etapei când se poate determina. La `status` este intervalul de la starea anterioară a acelei legături. La deconectare este timpul de la conectare dacă există această măsurătoare. `-1` indică lipsa unei durate. Nu scădea timpi de pe două aparate diferite.

Jurnalul JSONL v1 stă în spațiul privat al aplicației. Păstrăm fișierul curent și generația precedentă, cu rotație la aproximativ 4 MiB fiecare. O coadă de 512 operații protejează transmisia de întârzierile scrierii. Umplerea cozii, închiderea bruscă sau lipsa de spațiu pot lăsa goluri. Lista afișează numărul scrierilor ratate în procesul curent. În versiunea 0.3 exportul omite o ultimă linie neterminată, iar lista folosește ambele generații. Vezi [testele de întrerupere](tests/log/README.md).

Datele includ sesiune aleatoare, poziție, mod, număr de ordine, ora aparatului în milisecunde de la epoca Unix, timp monoton, starea bateriei citită la primul eveniment și apoi cel mult o dată pe minut, coduri tehnice, port, slot și primele 16 cifre hexazecimale SHA-256 ale cadrului cifrat. Această referință permite corelarea. Nu se scriu conținutul, cheia, pachetul, numele, identificatorii ADB, adresele radio sau IP ori coordonatele. Ține exporturile și rapoartele locale.

Pentru o rundă de diagnostic separată, vezi [citirea simultană prin Motorola](wireless/README.md). Lasă această opțiune oprită când testezi doar Bluetooth.

## Raport cu un singur cablu

După probă, conectează pe rând câte o V2 la calculatorul autorizat. Rulează prima comandă o dată pentru fiecare tabletă. A doua generează un [raport HTML offline](report/README.md) în `build/chain/collect/`. În lipsa unui marcaj inițial se include istoricul complet disponibil. Pentru a separa seriile, vezi [colectorul](collect/README.md).

```sh
python3 -B chain/collect/collect.py read 1
python3 -B chain/collect/collect.py report 1
```

Cu o singură tabletă autorizată disponibilă și fără alt dispozitiv USB, poți exporta și direct, într-un fișier nou pentru fiecare aparat. Furnizorul acceptă numai citirea locală de către ADB autorizat. Nu este necesar acces root.

```sh
mkdir -p build/chain
adb -d exec-out content read --uri content://ro.voost.chain.logs/events > build/chain/t1.jsonl
```

## Cum se probează traseul

În modul fix, primul releu anunță serviciul obișnuit `63c31e00-0b15-4f20-99e9-2b473c4e6300`. Nivelurile 2 și 3 folosesc prefixele `63c31e12` și `63c31e13`, cu restul identic. Fiecare tabletă intermediară ascultă ca periferic și caută în rol central numai serviciul următor. Filtrul identifică un nivel și nu autentifică un anumit aparat. Folosește o singură tabletă pe nivel. Înregistrarea grupată transportă porturile A, B și dispecerat cu aceleași cadre de 64 de caractere, patru fragmente BLE per cadru. Numai ultima tabletă întoarce pachetele în modul de măsurare. Participantul și stația sunt pe același Motorola în acest mod. Sunt patru traversări de legătură pentru fiecare tabletă, deci 12 în total pentru o primire confirmată cu trei tablete. În modul USB sau Rețea, ultima trimite cererile stației, iar numai răspunsul stației revine pe lanț. La pierdere se încearcă reluarea legăturii. [Probele pe masă](../docs/PROBE.md#trei-tablete-în-lanț) includ și o reconectare nereușită. Terminalele sunt responsabile de repetarea mesajului. Măsurarea de distanță are o singură încercare la fiecare probă.

OpenAI Codex a scris în proiect aplicația de test, adaptarea conectorului comun pentru API 25 și probele Android simulate pe baza cerințelor lui Radu și a protocolului [Voost](../docs/TRANSPORT.md). Date fictive. Fără biblioteci terțe adăugate. [Permisiunile BLE](https://developer.android.com/develop/connectivity/bluetooth/bt-permissions) și [API-ul GATT](https://developer.android.com/reference/android/bluetooth/BluetoothDevice) din Android Developers, consultate pentru sistemul Sunmi. Android SDK Platform 33 revizia 3 și Build Tools 34.0.0 (Android SDK License), Java 8 prin Temurin 17.0.21+9 (GPLv2 cu Classpath Exception), instrumentele de test descrise în [CENTRAL.md](../android/CENTRAL.md). Nu distribuim uneltele.

### Ce se întâmplă dacă dispare vecinul

În versiunea de test **0.4**, la pierderea ieșirii BLE o tabletă oprește intrarea și așteaptă traseul. La reconectare publică din nou serviciul. Ignoră notificările întârziate ale intrării vechi. Asta permite telefonului să observe căderea și să caute din nou. Se pot pierde pachete din coadă. La alertă, terminalul reîncearcă în fereastra activă. O probă individuală de distanță se trimite o dată.

Pe API 24 și 25 solicităm procesorul activ cel mult 45 s la pornirea căutării sau la pierderea unei rute valide. Eliberăm resursa la refacere, oprire, refuz sau Bluetooth dezactivat. Încercările eșuate repetate nu extind singure fereastra. Este o alegere de test care consumă baterie. Nu se aprinde ecranul.

La fiecare 2,5 s de trafic actualizăm contoarele și ultimul [semnal BLE](../android/RSSI.md) disponibil de la vecinul următor. Stările de legătură se actualizează imediat. Scopul este să putem citi ecranul inclusiv în timpul retransmisiilor. Fiecare eveniment se înregistrează separat în jurnal. O mostră din domeniul −127…−1 dBm are `side=out`, `event=signal` și, de exemplu, `code=rssi_-62`. Ultima mostră se șterge de pe ecran la deconectare. Valoarea afișată poate fi veche dacă nu sunt cadre noi. Nu reprezintă o distanță.

Codul și textul sunt contribuții OpenAI Codex în acest proiect. Referințe pentru administrarea energiei din Android Developers, [PowerManager.WakeLock](https://developer.android.com/reference/android/os/PowerManager.WakeLock), SDK 33, documentație sub licența indicată de [Android Developers](https://developer.android.com/license). Nu se distribuie cod extern.

[Rezultate pe Motorola și trei Sunmi](../docs/PROBE.md#preluare-selectivă-prin-trei-tablete-în-ambele-sensuri) cu versiunea 0.4 pe prima tabletă. După oprirea și repornirea ei, numai participantul ales a văzut preluarea în ambele runde. Într-o serie separată am măsurat simultan semnalul de la 1 pe Motorola și de la 2 pe 1. Distanța nu a fost măsurată.
