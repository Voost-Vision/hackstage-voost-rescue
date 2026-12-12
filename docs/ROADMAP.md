# Ce am verificat și ce mai avem de probat

Stare la 12 decembrie 2026. Folosim numai alerte fictive. Pașii rămași sunt propuneri de probă. [Deciziile de produs](adr/) privesc trimiterea fără semnal și distincția dintre primire și preluare.

## Proba comună A/B

Urmează [demonstrația de un minut](../README.md#încearcă-offline-într-un-minut). Fără rută directă și cu releul oprit, trimite A și B de la același reper. Pornește releul. După ambele primiri întrerupe legătura, așteaptă deconectarea și preia un singur caz. Verifică fiecare telefon înainte și după revenire.

| Moment | A | B | Dispecerat |
| --- | --- | --- | --- |
| În pauză, după preluarea unui caz | Doar primire | Doar primire | 2 cazuri, 1 preluat |
| După revenire, dacă ai ales A | **Preluare** | Doar primire | Doar A preluat |
| După revenire, dacă ai ales B în altă rundă | Doar primire | **Preluare** | Doar B preluat |

În simulare, deschide **Testează o întârziere sau o copie**. Cu releul pornit, apasă **Retrimite alerta A**, **Redă prima confirmare A** și **Trimite copia A spre B**. Verifică din nou ambele telefoane și cele două cazuri. În altă rundă, pornește releul și apasă **Blochează răspunsurile** înainte de trimitere. Cazul apare la stație în timp ce telefonul încă așteaptă. După oprire sau expirare, apasă **Permite răspunsurile** și **Reia aceeași alertă**. Verifică dacă primirea se confirmă fără un caz în plus.

## Probe fizice consemnate de echipă

| Montaj și versiune | Ce s-a observat | Limita probei |
| --- | --- | --- |
| [Motorola și Sunmi V2](PROBE.md#ble-fără-asociere-două-dispozitive-versiunea-91378e4), `91378e4` | BLE fără asociere, fără adresă IP în aplicație. Doar A a văzut preluarea. Releul a transmis inclusiv cu ecranul stins. | A, B și operatorul împărțeau Motorola. Rețeaua celulară a rămas activă. Releul era pe USB, cu serviciu în prim-plan, pentru perioade scurte. |
| [Doi participanți pe aparate distincte](PROBE.md#două-alerte-de-pe-două-aparate-o-singură-preluare-pe-calculator), `fe19b40` | A a transmis prin BLE către B. B a trimis ambele alerte la calculator prin HTTP pe USB. După reconectare, [A a primit preluarea](probe-ble/after-A.png), [B doar primirea](probe-ble/final-B.png). [Stația a păstrat două cazuri](probe-ble/station.png). | Pauza a fost pe USB. BLE a rămas conectat. Stația nu a folosit Wi-Fi sau Web Bluetooth. |
| [Trei Sunmi în lanț](PROBE.md#preluare-selectivă-prin-trei-tablete-în-ambele-sensuri), Motorola `22f7290` și `cd1b9da`, prima tabletă cu Lanț 0.4 | Cu prima tabletă oprită în pauză, au trecut ambele variante A/B. [Prima încercare](PROBE.md#prima-rulare-ab-prin-trei-tablete) se oprise după primiri, înainte de preluare. | Roluri grupate pe Motorola, ultima tabletă în ecou. În [serii separate](PROBE.md#trei-tablete-în-lanț), oprirea tabletei din mijloc a întrerupt traseul. Prima serie după repornire a expirat integral. |
| [Dispecerat Mac prin Bluetooth](PROBE.md#dispecerat-mac-prin-bluetooth), Motorola 0.5 și 0.6 | Pe traseul impus cu trei POS-uri s-au confirmat primirea și preluarea. Într-un control cu mod avion pe telefon și la capăt, primirea a venit după 2,1 s. Pe traseul automat au ajuns șapte cazuri la stație, apoi o altă alertă a rămas fără răspuns. | Un singur participant fizic. T1 indica greșit conectarea după pierderea stației. Nu avem confirmările de pe telefon pentru fiecare caz. |

## Probe locale și simulări

- Pe sursele `8b2de6b`, [interfața în Chrome](../tests/ui/README.md), [terminalele Mesh](../tests/mesh.test.cjs) și [protocolul cu 1–3 tablete](../chain/tests/protocol/README.md) au păstrat două cazuri și au confirmat preluarea numai pe telefonul ales. Am repetat ambele alegeri în interfață și prin lanț. [Oprirea tabletei din mijloc în timpul preluării lui A](../chain/tests/service/README.md) a trecut cu servicii Android simulate.
- [Stația IP](../network/README.md#probe-și-măsurători) a rulat prin HTTP pe același calculator. Raportul A/B a indicat zero cazuri în plus și zero confirmări greșite. În Chrome, aceeași stație a primit copii prin IP și printr-un releu GATT simulat. Telefoanele, radioul și intervenția operatorului au fost simulate.
- În [iOS Simulator](../ios/UITests/README.md#verificare-orbită-pe-mac-mini-din-12-decembrie-2026), la `22f7290`, testul a repetat o atingere după SOS. Echipa a consemnat în `d26978c` [reverificarea](PROBE.md#ios-în-simulator) pe sursele `8b2de6b`. Panoul s-a deschis din prima, preluarea a apărut numai pe A și au rămas două cazuri. Transportul a fost simulat. VoiceOver și iPhone-ul fizic rămân de verificat.
- [Laboratorul](../lab/README.md) simulează Wi-Fi, internet, vecinătatea Bluetooth, pierderile și copiile păstrate la relee. În [modelul de mulțime](../lab/README.md#ce-modelează-proba-de-mulțime), la setările implicite, după 12 pași au revenit 50 de confirmări de primire din 100 de alerte la 1.000 de persoane. La 2.000 de persoane au ajuns 82 din 200 de alerte la stație, iar 21 de confirmări au revenit la sursă. Telefoanele fără aplicație nu retransmit. Modelul folosește mesaje abstracte, fără operator sau măsurători radio.

Pentru reproducere, vezi [probele offline](../tests/OFFLINE.md) și rulează `node lab/crowd.mjs` din rădăcina proiectului pentru cele două mulțimi.

## Probe rămase

1. **Traseu exclusiv BLE.** Repetă [proba cu stația Mac](../network/mac/README.md#demonstrație-de-un-minut) cu doi participanți fizici. Verifică revenirea T1 după pierderea stației, după o perioadă fără trafic și la oprirea temporară a Bluetooth. Păstrează cele două alerte și observă ambele telefoane. Separă A, B, releul și stația pe patru aparate. Verifică ambele alegeri cu stație mobilă, apoi cu Web Bluetooth pe calculator. Include un iPhone fizic și perechi Android–iOS. În [lanțul fix](../chain/README.md), repetă A/B cu tableta din mijloc oprită în pauză și verifică recuperarea fără intervenție manuală.
2. **Rețele alternative.** Încearcă pe rând Wi-Fi privat fără internet, IP direct și IP numai pe releu, apoi BLE și IP în paralel către aceeași stație. Întrerupe separat dusul și returul. Izolează clienții Wi-Fi și verifică lipsa confirmării când toate căile sunt întrerupte. Pentru internet direct sau prin releu lipsește o stație accesibilă pe această cale. Serverul proiectului oferă acces local. Verifică și trecerea de la un releu izolat la altul conectat, simulată pe [Android](../android/CENTRAL.md) și [iOS](../ios/Tests/RELEE.md).
3. **Fundal și permisiuni.** Ține participanții și stația în prim-plan. Cu acordul voluntarului, compară releul în prim-plan, în fundal și cu ecranul blocat. Separă legătura deja stabilită de descoperirea după blocare. Repetă pe baterie, în repaus prelungit, cu economisire, după retragerea accesului, oprire forțată și repornire. Verifică separat [restaurarea pe iPhone](../ios/Relay/README.md) și consumul.
4. **Mulțime și întreruperi.** Variază separat proporția telefoanelor cu aplicație, pierderile, încărcarea stației și durata observării. Include [cozi pline și preluări târzii](../chain/tests/burst/README.md). Verifică apoi cu voluntari, pe aparate reale, ce se întâmplă cu ambele confirmări. În [fișa de teren](../hall/README.md) separă căutarea inițială de o legătură deja stabilită. În [primele două amplasări depărtate](PROBE.md#primele-două-amplasări-cu-tabletele-depărtate), am avut 0/5 și 0/5. Distinge lungimea traseului de distanța față de calculator. Încearcă și o probă fără poziții impuse, cu alegerea unei rute disponibile, ordini diferite și pierderea vecinului. Verifică traseul în jurnale.
5. **Poziție fictivă.** Repetă pe fiecare tip de stație [proba cu reper, precizie și vechime](../tests/ui/location.test.mjs), inclusiv doar cu reper. Verifică dacă voluntarul vede numai informații despre legătură și trafic. Acordul, păstrarea și interpretarea unei poziții reale rămân întrebări deschise.

Pentru fiecare rundă notează versiunea, aparatele, rolurile grupate, ruta, întreruperile și durata observației. Măsoară pe fiecare telefon timpul de la trimitere până la fiecare confirmare și la stație reacția operatorului. Pentru comparații între aparate folosește un singur observator sau ceasuri sincronizate și verificate. Include încercările fără răspuns, cazurile în plus și orice confirmare ajunsă la alt participant.
