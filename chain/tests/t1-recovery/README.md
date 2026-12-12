# O singură încercare pe T1 · Lanț 0.12

Dacă Mac-ul caută, iar T1 afișează în continuare o stație conectată, verifică ora ultimului contact. O alertă este primită numai când stația o confirmă telefonului. Starea legăturii, marcajul verde de pe tabletă și comenzile de verificare nu sunt confirmări de primire.

## Cum se folosește

Doar pentru capătul dedicat Sunmi V2 cu Android 7.1.1, pe care operatorul îl ține lângă MacBook, se construiește pachetul separat. În rădăcina proiectului, cu [uneltele Android](../../../android/README.md), rulează

```sh
bash chain/build.sh --t1
```

Instalează `build/android/voost-sunmi-t1.apk` **numai pe T1**. Pachetul obișnuit se construiește fără opțiune și nu are marcajul dedicat. Nu copia varianta T1 pe alte aparate. Varianta, modelul, versiunea Android, rolul și eticheta limitează accesul la comandă. Ele nu reprezintă un identificator fizic al aparatului.

1. Pornește **Automat → Capăt → Mac BLE** cu eticheta 1, în modul avion cu Bluetooth reactivat. Păstrează aplicația în prim-plan. Pe Mac folosește [stația care verifică legătura în repaus](../../../network/mac/radio/resume/README.md).
2. Așteaptă **Mac BLE · conectat · verificat**. Dacă accepți întreruperea tuturor legăturilor Bluetooth ale acestui POS la un blocaj, apasă **T1 · Permite o repornire Bluetooth**, apoi **Permite o dată**. Poți renunța din **T1 · Anulează repornirea automată** înainte de intervenție.
3. Urmărește **contact neconfirmat**, apoi numărul verificării. Dacă apare **Verifică manual Bluetooth**, verifică pe T1 dacă Bluetooth este pornit. Așteaptă un nou contact verificat. Nu trimite o alertă reală prin acest exercițiu.

Închiderea serviciului pierde acordul. Oprirea manuală a Bluetooth observată de aplicație îl anulează. O încercare consumă acordul chiar dacă ultima verificare oprește intervenția sau Android refuză comanda. Nu se acordă automat permisiunea la relansare.

## Ce verifică aplicația

- [Serviciul](../../src/ChainService.java) cere două intervale consecutive între înregistrările acceptate de la stație, fiecare între 7,5 și 18 s. [Releul](../../../android/src/BleRelay.java) semnalează separat contactul cu Mac-ul și traficul din restul ramurilor.
- După cel puțin 30 s fără contact și fără trafic, începe o serie de trei verificări la minimum 10 s distanță. La fiecare, stația trebuie să fie încă înregistrată și prezentă în lista Android, fără notificare în zbor. O citire incertă, o pauză de peste 15 s între verificări, o verificare întârziată cu peste 2,5 s sau trafic nou invalidează seria. O deconectare normală lasă reconectarea în sarcina aplicațiilor.
- [Controlul T1](../../src/T1Recovery.java) verifică din nou aparatul, modul avion, radioul pornit și lipsa traficului înaintea comenzii. Intervenția poate începe cel mai devreme după 50 s de liniște. În jurnal, `desk_stale` semnalează lipsa contactului, `desk_cycle` acceptarea opririi de către Android, iar `desk_failed` o încercare neconfirmată sau refuzată. Numai o nouă înregistrare justifică `desk_ready`.
- După acceptare se retrage serverul vechi. Când Android raportează Bluetooth oprit, aplicația cere pornirea de cel mult trei ori, la minimum 3 s între încercări. Acest pas continuă și dacă se închide serviciul, cât timp procesul Android trăiește. La revenire se deschide un server nou dacă serviciul rămâne activ. După aproximativ 30 s fără confirmare a revenirii, operatorul vede avertizarea și serviciul reia deschiderea normală. Nu se repetă oprirea.

## Verificare și limite

```sh
node --test chain/tests/t1-recovery/recovery.test.cjs
node --test tests/mesh.test.cjs chain/tests/protocol/chain.test.cjs
bash chain/tests/relay-health/run.sh
```

Cele 28 de [probe](recovery.test.cjs) execută serviciul și controlul T1 cu un [ceas, adaptor și evenimente simulate](Guard.java). Includ 25 de minute de legătură sănătoasă, anulare, SOS repetat, fragment în ultima verificare, oprire refuzată, revenire între două sondări, callbacks de la serverul vechi și oprirea serviciului. Verificarea A/B separată cere două cazuri și preluare exclusiv pe telefonul ales, inclusiv după întrerupere. [Probele de sănătate](../relay-health/README.md) păstrează martorul fără intervenție.

Un Mac oprit fără semnal de deconectare și o legătură înghețată pot arăta identic. Lipsa unui contact inițial repetat, o listă Android incertă ori traficul continuu împiedică această intervenție. O oprire forțată a procesului între OFF și ON sau un refuz Android poate lăsa Bluetooth oprit. Un mesaj în tranzit poate necesita retransmitere. Nu există garanție de livrare sau de restabilire. [Observațiile pe aparate](../../../docs/PROBE.md) sunt separate de aceste simulări.

## Surse și contribuții

Radu a aprobat o singură repornire pe capătul T1 după verificări repetate. OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect controlul, integrarea cu serviciul, probele și ghidul. Referințe publice Android pentru [BluetoothAdapter](https://developer.android.com/reference/android/bluetooth/BluetoothAdapter) și [BluetoothManager](https://developer.android.com/reference/android/bluetooth/BluetoothManager). Folosim Android SDK Platform 33 și Build Tools 34.0.0 (Android SDK License Agreement), Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception), Node.js 26.14.0 (MIT și licențele componentelor incluse) și Python 3.12.3 (PSF License Version 2). Fără biblioteci sau date externe adăugate.
