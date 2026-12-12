# Trimiterea opțională prin rețea

În [aplicația Android](README.md), un participant poate trimite direct la [stația pe calculator](../network/README.md). Un releu poate transmite și el la aceeași stație pachetele criptate primite prin Bluetooth. Android alege rețeaua disponibilă. Clientul nu caută stații, nu pornește la conectarea la Wi-Fi și nu are o destinație implicită. Folosește exclusiv alerte fictive.

## Pornirea stației și a telefoanelor

1. Din rădăcina proiectului, `python3 network/server.py` pornește serviciul doar pe calculator. Pentru telefoane din aceeași rețea privată, pornește-l cu adresa IPv4 a calculatorului din acea rețea, de exemplu `python3 network/server.py --lan 192.168.10.8`. Înlocuiește adresa din exemplu și pe telefoane. Serviciul proiectului nu oferă acces public prin internet.
2. Pe calculator deschide consola afișată la pornire, implicit `http://127.0.0.1:8788/`. Ține fila deschisă. Folosește o singură consolă pentru rundă. Pe fiecare aparat alege **Participant**, introdu propriul cod de 16 cifre din consolă și apasă **Continuă**. A și B au coduri diferite.
3. Pe aparatul care trebuie să ajungă prin IP la stație, deschide **Stație prin Wi-Fi sau internet** din lista rolurilor, de sub Orbită sau din ecranul releului. Introdu doar adresa de bază pentru telefoane, în exemplu `http://192.168.10.8:8787`. Apasă **Salvează adresa**. Pe telefon, `127.0.0.1` indică telefonul însuși. Portul consolei rămâne local pe calculator.
4. Verifică **BLE + IP**. Adresa se salvează local. Conexiunea se verifică la trimitere. Dacă o înlocuire e respinsă, adresa anterioară poate rămâne activă. **Doar Bluetooth** elimină ruta IP de pe acel aparat. Folosește comanda pe participanți și pe releu înainte de o probă exclusiv BLE.

### Alege traseul pe care îl verifici

- **IP direct.** Configurează adresa pe ambele telefoane. Lasă releele oprite. Ruta directă se încearcă în prim-plan cât timp alerta e activă, inclusiv dacă Bluetooth este indisponibil.
- **A prin B.** Lasă A pe **Doar Bluetooth**. Configurează adresa doar pe B și apasă **Permite retransmiterea** pe B. A folosește BLE până la B și necesită Android 12 sau ulterior. B trimite la calculator atât pachetele lui A, cât și propria alertă. Răspunsurile pentru A se întorc prin BLE. Nu introduce codul lui A pe B.
- **Ambele căi.** Cu o adresă salvată, participantul și [releul](BLE.md) pot încerca IP în paralel cu BLE. Oprirea unui singur traseu poate lăsa celălalt activ. **Probă cu două dispozitive** grupează deja dispeceratul cu A și B și nu folosește IP direct. **Simulare locală** nu folosește stația.

### Probă de un minut prin IP direct

Trimite A și B de la același reper fictiv. Așteaptă două cazuri la stație și **Alertă primită** în Orbită pe ambele telefoane. Pe A apasă **Oprește încercarea**, apoi în consolă **Preiau cazul A**. Ambele telefoane trebuie să păstreze primirea. Apasă **Reia aceeași alertă** pe A. Verifică **Alertă preluată** numai pe A, **Alertă primită** pe B și exact două cazuri la stație.

Pentru resetare, oprește încercările și retransmiterea. Confirmă **Resetare** în consolă cât timp serviciul rulează. Pe fiecare telefon apasă **Resetare** și **Șterge**. Folosește codurile noi pentru următoarea rundă. La final oprește serviciul cu Ctrl+C. Oprirea singură păstrează datele din browser.

## Contractul adresei

`NetworkRoute.valid(endpoint)` verifică local o origine cu schemă, gazdă, port opțional între 1 și 65535 și cel mult un `/` final. Nu acceptă credențiale, alte căi, parametri sau fragmente. Constructorul `NetworkRoute(endpoint, listener)` nu face trafic. Cu o adresă absentă sau invalidă, `send` nu face nimic.

- Pentru HTTPS, clientul păstrează verificările standard ale sistemului pentru certificat și numele gazdei. [Stația locală](../network/README.md) acceptă configurarea unui certificat al organizatorului.
- Pentru proba locală, HTTP cere o adresă numerică explicită din `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `fc00::/7` sau exact `127.0.0.1`. IPv4 folosește patru numere zecimale fără zerouri de umplere. IPv6 se scrie între paranteze drepte. HTTP ocolește proxy-ul și expune metadatele, inclusiv slotul. O adresă privată nu garantează folosirea Wi-Fi.

[Manifestul](AndroidManifest.xml) declară `INTERNET` și permite traficul HTTP în clar. [MainActivity](src/MainActivity.java) blochează încărcările de rețea din WebView. [NetworkRoute](src/NetworkRoute.java) face cererile nativ, fără să modifice politica TLS.

## Ce primește gazda

Pentru trimitere directă, gazda apelează `send(slot, packet)` doar pentru portul telefonului care a emis alerta, cu `port == slot`. [RelayService](src/RelayService.java) are propria instanță și trimite doar cadrele destinate dispeceratului. Clientul validează prin `Frame.data` slotul 0 sau 1 și formatul din [contract](../docs/TRANSPORT.md). Trimite asincron `POST /v1/alert/0` sau `POST /v1/alert/1` cu `Content-Type: text/plain` și exact cei 64 de octeți ASCII, fără separator. Nu urmărește redirectări.

| Eveniment | Semnificație |
| --- | --- |
| `reply(slot, packet)`, apoi `status("ready")` | HTTP 200 cu `text/plain` și un singur pachet de forma `[A-Za-z0-9+/]{62}==`. Răspunsul revine pe slotul cererii. |
| `status("retry")` | HTTP 202 cere o nouă încercare din partea telefonului. Același semnal acoperă orice alt cod fără răspuns utilizabil, erorile de format, de conexiune sau TLS și expirarea încercării. |
| Niciun eveniment | Configurare absentă sau invalidă, pachet ori slot invalid, slot deja ocupat sau rută închisă. |

**Niciuna dintre stări nu confirmă livrarea.** `status` descrie ultima încercare terminată pe oricare slot. Pentru o cerere directă, gazda trimite răspunsul la `meshFrame(slot, slot, packet, "ip")`. Pentru o cerere retransmisă, releul îl oferă portului BLE al participantului. Numai telefonul verifică autenticitatea, direcția, slotul și identificatorul alertei înainte să afișeze primirea sau preluarea.

Fiecare slot permite o cerere activă. Apelurile suprapuse pe același slot se ignoră, fără coadă. Telefonul controlează repetarea cu același pachet și oprirea încercărilor. Conectarea și fiecare citire au câte 1,5 s. La 3 s, clientul semnalează `retry`, cere deconectarea și ignoră orice răspuns tardiv. Dacă sistemul încă lucrează, de exemplu la rezoluția DNS, slotul rămâne ocupat până la ieșirea din operația de rețea.

Evenimentele sunt serializate pe fire de lucru. Listenerul trebuie să revină rapid și să trimită modificările de interfață pe firul UI. Apelează `close()` la oprirea sesiunii sau schimbarea adresei. Acesta oprește evenimentele viitoare și cere închiderea conexiunilor. Gazda trebuie să ignore evenimentele unei sesiuni vechi deja postate pe firul UI.

## Probă repetabilă

Din rădăcina proiectului, cu JDK 17 în `PATH`, rulează următoarele comenzi.

```sh
mkdir -p build/network-test
javac --release 8 -encoding UTF-8 -d build/network-test \
  android/src/Frame.java android/src/NetworkRoute.java tests/NetworkRouteTest.java
java -ea -cp build/network-test ro.voost.mesh.NetworkRouteTest
```

Serverul de probă ascultă exclusiv pe `127.0.0.1`, pe un port alocat de sistem. Testul verifică adresele fără a le contacta, cererile exacte, două sloturi simultane, retrimiterile suprapuse, răspunsurile întârziate sau invalide, redirectările, expirarea și închiderea. Pachetele sintetice reprezintă primirea pentru A și B și preluarea doar pentru A. Testul Java verifică transportul, fără decriptare.

Într-o probă manuală separată pe loopback, două instanțe `Mesh.Phone` au trimis alerte fictive din același loc prin clientul Java la un server local cu `Mesh.Desk` din [mesh.js](../web/mesh.js). După o cerere pe fiecare slot, operatorul simulat a preluat doar A. După încă o cerere pe fiecare slot au rămas două cazuri. Pe A s-a confirmat preluarea, pe B doar primirea. Fiecare dintre cele patru răspunsuri a fost respins când a fost oferit și celuilalt telefon.

**Ce s-a verificat pe aparate.** În [proba din `fe19b40`](../docs/PROBE.md) A era pe Motorola, B pe Sunmi V2. A folosea BLE fără asociere până la B. B comunica prin HTTP cu stația folosind o [legătură USB temporară](../tests/devices/README.md#două-dispozitive-ca-participanți-cu-operator-pe-calculator). În pauza USB, BLE a rămas conectat. După reconectare, numai A a confirmat preluarea. La 120 s B avea doar primirea. Wi-Fi, HTTPS pe telefon și accesul prin internet rămân neverificate în acest montaj.

## Surse și contribuții

Probele au folosit OpenJDK Temurin 17.0.21, iar simularea manuală a folosit și Node.js 26.14.0. Clientul a fost compilat pentru Java 8 cu Android SDK 33 și D8 din Build Tools 34.0.0 pentru API minim 23. Proba Java pe loopback a trecut din nou pe sursele `afa59dd`.

OpenAI Codex a scris clientul, testul și acest ghid în proiect. Clientul folosește API-urile standard Java și Android și clasa locală `Frame`. Testul folosește JDK, inclusiv `com.sun.net.httpserver`. Nu au fost adăugate biblioteci sau date externe.
