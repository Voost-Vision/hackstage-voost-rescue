# Cât de departe e telefonul de fiecare capăt al lanțului?

În **Măsoară distanța BLE**, declară pe Motorola câte relee ai pregătit și ce distanțe cunoști. **Măsoară sau estimează în linie dreaptă, de la telefon.** De exemplu, poți fi la 5 m de prima Sunmi fără să știi cât e până la ultima. Nu aduna distanțele dintre tablete.

O primire confirmată arată că pe telefon a ajuns răspunsul verificat al stației de probă. Configurația declarată nu dovedește traseul alertei. [Semnalul RSSI](RAZA-SEMNAL.md) descrie doar prima legătură.

## O serie de aproximativ un minut

1. Pregătește [un releu](RAZA.md) sau [lanțul Sunmi](../chain/README.md). Pentru trei tablete alege același total pe toate. Pornește **3 din 3** în modul **Măsoară**, apoi **2 din 3** și **1 din 3**. Oprește celelalte relee Voost din apropiere.
2. Pe Motorola alege **Măsoară distanța BLE**. Verifică numărul de relee. La prima folosire este selectat **1 releu**. La redeschidere vezi configurația ultimei probe salvate în formatul nou. Nicio serie nu pornește singură.
3. Scrie distanțele în metri, de la 0,1 la 999,9, cu cel mult o zecimală. Sunt acceptate virgula și punctul. Butoanele în metri aleg distanța până la **prima Sunmi**. Pentru două sau trei relee, completează separat **Telefon → ultima Sunmi** dacă o cunoști. Schimbarea numărului de relee golește acest al doilea câmp.
4. Apasă **Pornește 5 probe** și ține aplicația deschisă. Fiecare încercare are 10 s pentru confirmare, cu 1 s pauză între încercări. Participantul și stația de probă rulează pe Motorola, fără IP și fără preluare de către operator. **Oprește** încheie seria mai devreme.
5. Pentru aceeași configurație apasă o dată **Repetă 5 probe** sau **Repetă 10 probe**, după lungimea seriei precedente. La alt reper, **Altă distanță** te duce la formular. După alegerea distanței, o apăsare pe **Pornește 5 probe** sau **Pornește 10 probe** începe seria. Verifică și celălalt câmp dacă ai mutat telefonul.

| Montaj | Ce alegi pe telefon | Ce apare în rezultat |
| --- | --- | --- |
| O tabletă la circa 7,5 m | 1 releu, 7,5 | 1 releu · 7,5 m. Prima și ultima sunt aceeași tabletă. |
| Trei tablete, cunoști doar primul reper | 3 relee, 5 în primul câmp, al doilea gol | Prima Sunmi · 5 m, ultima Sunmi · necunoscută |
| Trei tablete, cunoști ambele repere | 3 relee, 5 și 16 | Prima Sunmi · 5 m, ultima Sunmi · 16 m |
| Cunoști doar ultimul reper | 3 relee, primul câmp gol, 16 în al doilea | Prima Sunmi · necunoscută, ultima Sunmi · 16 m |

Dacă nu cunoști o distanță, lasă câmpul gol. Poți lăsa ambele câmpuri goale. În ele vei vedea **Nu știu**. Selectează **Pe masă** doar pentru un montaj pe masă fără distanțe declarate. Butonul golește câmpurile. O nouă apăsare sau introducerea unei distanțe dezactivează opțiunea.

## Cum citesc rezultatele?

**Detalii pe probe** arată fiecare încercare încheiată din seria curentă. Durata totală include așteptarea legăturii. Când există un răspuns verificat, vezi separat timpul până la trimitere, timpul de la trimitere până când stația pregătește răspunsul și timpul până la verificarea returului. Toate sunt măsurate pe telefon, în milisecunde. Includ procesarea în aplicație.

- **Expirată fără legătură** înseamnă că alerta nu a putut fi trimisă în cele 10 s.
- **Timp expirat** înseamnă că după trimitere a lipsit confirmarea validă la termen. Detaliile indică dacă stația a pregătit răspunsul și dacă s-a întrerupt legătura.
- **Oprită** marchează o încercare întreruptă înainte de termen. Oprirea între probe nu adaugă o încercare.

**Istoric local** grupează încercările după numărul de relee, cele două distanțe, opțiunea **Pe masă** și modul de căutare. Cu [căutarea la pornirea seriei](RAZA.md#ce-înseamnă-cifrele) se păstrează suplimentar `cold: true` și `foundMs`, intervalul în milisecunde până la prima legătură, încă necunoscut (`null`) pentru orice probă terminată înaintea conectării. Procentul de primiri include expirările și exclude încercările oprite. Timpii p50 și p95 folosesc doar primirile confirmate. Deschide o serie pentru rezultatele ei, chiar dacă ai repetat aceeași configurație. În fiecare grupă, seria cea mai recentă este prima. Pozițiile releelor intermediare nu sunt înregistrate.

## Ce rămâne după redeschidere?

Telefonul salvează fiecare încercare încheiată. Lista **Serii anterioare** se actualizează la încheierea seriei curente. Păstrăm cel mult 500 de încercări în total. Dacă limita elimină primele încercări ale unei serii, vezi **început șters**, iar cifrele folosesc numai încercările păstrate. **Resetare** păstrează istoricul. **Șterge istoricul** îl elimină după confirmare.

În `voost.range.1`, câmpul vechi `m` rămâne distanța până la ultima Sunmi. Fără câmpul `relays`, proba veche aparține unui singur releu. La mai multe relee distanța veche până la prima Sunmi rămâne necunoscută. Vechiul `m` nul putea însemna și o distanță nemăsurată în sală. Aceste probe apar separat cu mențiunea **format vechi**. Vezi rezultatele și duratele disponibile sub **Probe vechi**, fără a deduce limitele seriilor sau semnalul.

Formatul nou adaugă distanța până la prima Sunmi, opțiunea pentru masă, numărul încercării în serie, lungimea aleasă, momentele relative ale trimiterii și pregătirii răspunsului, întreruperea legăturii și frecvențele RSSI. Istoricul nu conține identificatori, ore calendaristice, coduri, pachete, date personale sau GPS. Probele nevalide sunt omise cu avertisment. Dacă întregul istoric este ilizibil, aplicația îl lasă intact și avertizează că probele noi rămân doar pe ecran.

## Verificare locală și surse

Pe versiunea `fc5d42c4922430adf6b7c334cc986983626104c6` au trecut 24 de teste locale cu date fictive.

```sh
node --test tests/ui/range*.test.mjs tests/ui/simulator.test.mjs tests/ui/orbit.test.mjs
```

[Probele de distanță](../tests/ui/range.test.mjs) verifică la 320 × 640 și 390 × 820 px vizibilitatea ambelor câmpuri și a butoanelor de pornire. Au trecut și combinațiile de distanțe lipsă, repetarea unei serii, reîncărcarea paginii, compatibilitatea cu ambele formate vechi, limita de 500, ștergerea și cazul unui istoric ilizibil.

În proba A/B, după o serie oprită și schimbarea rolului, operatorul a preluat doar B. B a văzut preluarea, A a rămas la primire, inclusiv după reîncărcare. Au rămas două cazuri, unul preluat. Istoricul distanțelor a rămas intact. [Simulatorul](../tests/ui/simulator.test.mjs) a verificat și cazul invers după reconectare. Nu am testat dispozitive fizice, APK-ul, traseul BLE sau acoperirea radio în această verificare.

OpenAI Codex a implementat aici separarea distanțelor, istoricul pe serii, stilurile, testele noi și actualizarea ghidurilor după cerințele lui Radu. Baza este versiunea `bb1c137` a proiectului, cu [modulul de măsurare](../web/range.js), [stilurile](../web/range.css), [terminalele Mesh](../web/mesh.js), [aplicația](../web/app.js) și [controlul Chrome](../tests/ui/chrome.mjs). Am folosit Node.js 26.14.0 (MIT și licențele componentelor incluse) și Google Chrome 158.0.8127.107 (licența Google Chrome), instalate local, fără redistribuire. Fără biblioteci sau date externe adăugate.
