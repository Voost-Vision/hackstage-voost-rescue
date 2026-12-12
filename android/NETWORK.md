# Trimiterea opțională prin rețea

În exercițiu, telefonul poate trimite un pachet criptat direct la o stație configurată de organizator. Android alege rețeaua disponibilă. Clientul nu caută stații, nu pornește la conectarea la Wi-Fi și nu are o destinație implicită. Folosiți exclusiv alerte fictive.

## Configurare

`NetworkRoute.valid(endpoint)` verifică local o origine cu schemă, gazdă, port opțional între 1 și 65535 și cel mult un `/` final. Nu acceptă credențiale, alte căi, parametri sau fragmente. Constructorul `NetworkRoute(endpoint, listener)` nu face trafic. Cu o adresă absentă sau invalidă, `send` nu face nimic.

- Pentru internet folosiți HTTPS. Clientul păstrează verificările standard ale sistemului pentru certificat și numele gazdei.
- Pentru proba locală, HTTP cere o adresă numerică explicită din `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `fc00::/7` sau exact `127.0.0.1`. IPv4 folosește patru numere zecimale fără zerouri de umplere. IPv6 se scrie între paranteze drepte. HTTP ocolește proxy-ul și expune metadatele, inclusiv slotul. O adresă privată nu garantează folosirea Wi-Fi.

Gazda Android are nevoie de permisiunea `INTERNET`. Pentru HTTP, politica Android trebuie să permită traficul în clar către destinația de probă. Clientul nu modifică manifestul, politica TLS sau accesul WebView la rețea.

## Ce primește gazda

Apelați `send(slot, packet)` doar pentru portul telefonului care a emis alerta, cu `port == slot`. Clientul validează prin `Frame.data` slotul 0 sau 1 și formatul din [contract](../docs/TRANSPORT.md). Trimite asincron `POST /v1/alert/0` sau `POST /v1/alert/1` cu `Content-Type: text/plain` și exact cei 64 de octeți ASCII, fără separator. Nu urmărește redirectări.

| Eveniment | Semnificație |
| --- | --- |
| `reply(slot, packet)`, apoi `status("ready")` | HTTP 200 cu `text/plain` și un singur pachet de forma `[A-Za-z0-9+/]{62}==`. Răspunsul revine pe slotul cererii. |
| `status("retry")` | HTTP 202 cere o nouă încercare din partea telefonului. Același semnal acoperă orice alt cod fără răspuns utilizabil, erorile de format, de conexiune sau TLS și expirarea încercării. |
| Niciun eveniment | Configurare absentă sau invalidă, pachet ori slot invalid, slot deja ocupat sau rută închisă. |

**Niciuna dintre stări nu confirmă livrarea.** `status` descrie ultima încercare terminată pe oricare slot. Gazda trimite pachetul primit la `meshFrame(slot, slot, packet)`. Numai telefonul verifică autenticitatea, direcția, slotul și identificatorul alertei înainte să afișeze primirea sau preluarea.

Fiecare slot permite o cerere activă. Apelurile suprapuse pe același slot se ignoră, fără coadă. Telefonul controlează repetarea cu același pachet și oprirea încercărilor. Conectarea și fiecare citire au câte 1,5 s. La 3 s, clientul semnalează `retry`, cere deconectarea și ignoră orice răspuns tardiv. Dacă sistemul încă lucrează, de exemplu la rezoluția DNS, slotul rămâne ocupat până la ieșirea din operația de rețea.

Evenimentele sunt serializate pe fire de lucru. Listenerul trebuie să revină rapid și să trimită modificările de interfață pe firul UI. Apelați `close()` la oprirea sesiunii sau schimbarea adresei. Acesta oprește evenimentele viitoare și cere închiderea conexiunilor. Gazda trebuie să ignore evenimentele unei sesiuni vechi deja postate pe firul UI.

## Probă repetabilă

Din rădăcina proiectului, cu JDK 17 în `PATH`, rulați următoarele comenzi.

```sh
mkdir -p build/network-test
javac --release 8 -encoding UTF-8 -d build/network-test \
  android/src/Frame.java android/src/NetworkRoute.java tests/NetworkRouteTest.java
java -ea -cp build/network-test ro.voost.mesh.NetworkRouteTest
```

Serverul de probă ascultă exclusiv pe `127.0.0.1`, pe un port alocat de sistem. Testul verifică adresele fără a le contacta, cererile exacte, două sloturi simultane, retrimiterile suprapuse, răspunsurile întârziate sau invalide, redirectările, expirarea și închiderea. Pachetele sintetice reprezintă primirea pentru A și B și preluarea doar pentru A. Testul Java verifică transportul, fără decriptare.

Într-o probă manuală separată pe loopback, două instanțe `Mesh.Phone` au trimis alerte fictive din același loc prin clientul Java la un server local cu `Mesh.Desk` din [mesh.js](../web/mesh.js). După o cerere pe fiecare slot, operatorul simulat a preluat doar A. După încă o cerere pe fiecare slot au rămas două cazuri. A a confirmat preluarea, B doar primirea. Fiecare dintre cele patru răspunsuri a fost respins când a fost oferit și celuilalt telefon.

Probele au folosit OpenJDK Temurin 17.0.21, iar simularea manuală a folosit și Node.js 26.14.0. Clientul a fost compilat pentru Java 8 cu Android SDK 33 și D8 din Build Tools 34.0.0 pentru API minim 23. Rămân de verificat pe dispozitive conexiunea Wi-Fi, HTTPS, accesul prin internet și integrarea în aplicație.

OpenAI Codex a scris clientul, testul și acest ghid în proiect. Clientul folosește API-urile standard Java și Android și clasa locală `Frame`. Testul folosește JDK, inclusiv `com.sun.net.httpserver`. Nu au fost adăugate biblioteci sau date externe.
