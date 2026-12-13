# Serii și măsurători BLE

[Compilare și pornire](README.md)

- `./hop.py series 5` rulează A apoi B la rece, A apoi B la cald și repetă cu cererea de prioritate mare. `--repeat 2` inversează ordinea priorităților în a doua serie. Numărul 5 reprezintă **metri declarați** între aparate. Fără distanță apare −1. Păstrează poziția, orientarea și obstacolele constante în serie. Mută aparatele între serii. Nu estima distanța din RSSI.
- La rece se închide GATT și se scanează din nou. Pe API 25 există o pauză de 750 ms între scanare și conectare. Scriptul lasă minimum 7 s între pornirile la rece din aceeași serie. La cald se cere o legătură deja deschisă cu aceleași opțiuni. Fără ea apare `indisponibil`, separat de încercările efective. Nu se reîncearcă automat o scriere pierdută.
- `./hop.py A 5 --high --timeout 15000 --delay 300 --phy 2M` cere prioritate mare, 15 s de observație și 300 ms de așteptare după ambele confirmări. Opțiuni PHY disponibile — `auto`, `1M`, `2M`, `Coded`. Cererea necesită API 26+ pe client și suport la ambele capete. API 25 anunță doar 1M în masca de compatibilitate. `priority=cerută` și `phy_request=cerut` indică solicitări. Doar evenimentele `phy=citire` și `phy=actualizare` cu `tx` și `rx` sunt observații ale legăturii, în sensul aparatului respectiv. În montajul cu Sunmi API 25, caută PHY în jurnalul Motorola. Nu măsurăm intervalul de conexiune negociat.
- Pentru control negativ oprește releul și rulează `./hop.py A 5 --timeout 5000`. La expirare fără legătură așteaptă zero cazuri și nicio confirmare. Un rezultat incomplet dă cod de ieșire 1. Scriptul continuă seria după expirări. Dacă lipsește rezultatul ADB, consemnează `observație_lipsă` și oprește seria. Nu atribui această lipsă radioului.

În jurnalul propriu, `START` și `rol=releu` arată capabilitățile publice. `RESULT` folosește un singur ceas monoton pe client (Sunmi în proba implicită). Momentele se măsoară în milisecunde de la începutul rundei. Câmpurile de durată măsoară intervalele indicate. −1 înseamnă că evenimentul nu a fost observat.

| Câmp | Ce măsoară |
| --- | --- |
| `link_ms`, `sent_ms` | Înregistrarea grupată încheiată (0 la cald), apoi inițierea comună A/B. Fragmentele se scriu în ordine. |
| `deskA_ms`, `deskB_ms` | Primele cereri autentificate la dispecerat. |
| `receiptA_ms`, `receiptB_ms` | Primele confirmări autentificate la terminale. Scade `sent_ms` pentru durata de la inițiere. |
| `action_ms`, `reaction_ms` | Momentul preluării și durata de la ultima confirmare de primire la acțiune. Operatorul este automat dacă nu ceri explicit comanda manuală. |
| `takenA_ms`, `takenB_ms`, `return_ms` | Doar terminalul ales poate confirma preluarea. Ultimul câmp este durata de la acțiune la confirmare. |
| `observed_ms`, `rejected` | Durata până la succes, întrerupere sau expirare și numărul de pachete complete respinse de terminale. |

Scriptul prezintă separat numărul de încercări observate, primirile lipsă din cele două planificate pe rundă și retururile lipsă după acțiune. Pentru mediane se păstrează doar succesele verificate, cu prioritatea cerută acceptată de API și preferința PHY transmisă când a fost selectată. Aceasta nu confirmă schimbarea parametrilor radio. `rssi_scan` provine din anunț, iar `rssi_legătură` este o citire opțională în dBm după succes. Un eșantion sosit după colectarea rezultatului poate apărea doar în jurnal.

## Ce a raportat Android la descoperirea Coded?

Pentru [opțiunea la rece](README.md#descoperire-coded-la-rece), urmărește `VoostHop` pe ambele aparate. Prin ADB direct adaugă `--ez codedDiscovery true` atât la `cmd relay`, cât și la `cmd run`. De exemplu, după ce aparatele sunt deja la distanța aleasă, cu permisiunile din ghid acordate, poți rula

```bash
adb -s "$R" shell am start -n ro.voost.blehop/.Main --es cmd relay --ez codedDiscovery true
# Așteaptă activarea anunțului extins pe R
adb -s "$C" shell am start -n ro.voost.blehop/.Main --es cmd run --ez codedDiscovery true --es pick A --ei round 101 --ei meters 5
adb -s "$C" logcat -d -v raw -s VoostHop:I '*:S'
```

Folosește câte un număr nou pentru fiecare rundă. Repetă cu `--es pick B --ei round 102`. Urmărește etapele în ordine.

| Etapă | Dovadă și limită |
| --- | --- |
| Cerere pe releu | `anunț=cerut legacy=false primary=Coded secondary=Coded` cere un anunț extins conectabil. `releu=activ anunț=extins` arată că Android a acceptat pornirea. `tx_dbm` este valoarea comunicată de API. Recepția se verifică pe client. |
| Cerere pe client | `START` cu `warm=false discovery=Coded` și `scanare=cerută legacy=false phy=Coded` indică opțiunile trimise. Capabilitățile `coded=true extended=true` permit încercarea. |
| Descoperire | `raport=acceptat` cere serviciul de laborator, raport conectabil din această scanare, `scan_legacy=false scan_primary=Coded scan_secondary=Coded`. Clientul ignoră inclusiv raportul cu secundar lipsă. Numai raportul ales intră în `RESULT`. Dacă valorile sunt `NA`, caută `raport=ignorat` între `START` și `RESULT` pentru a deosebi rapoartele respinse de absența unui raport în jurnal. |
| Conectare | Clientul refuză un dispozitiv deja raportat conectat prin GATT. `connect_phy_request=Coded` cere conectarea directă LE cu masca Coded. `initial_tx` și `initial_rx` provin din prima citire, înaintea descoperirii serviciilor și a preferinței ulterioare. |
| Înainte de SOS | După citirea măștii releului, `phy_request=cerut` indică transmiterea preferinței. Clientul cere o nouă citire `before_tx`, `before_rx` înainte de abonare. |
| Schimb A/B | După ambele primiri autentificate, `exchange_tx` și `exchange_rx` provin din încă o citire pe aceeași legătură. Abia apoi se permite preluarea. `reaction_ms` include și această citire. Legătura se închide la final, fără eșantionul RSSI ulterior. |

Cele trei citiri cer Coded în **ambele sensuri** pe client. Un răspuns în eroare sau o actualizare incompatibilă întrerupe runda. La o citire lipsă se așteaptă cel mult până la expirarea rundei. Dacă lipsește ultima citire, pot rămâne două primiri reale ale exercițiului, cu `action_ms=-1` și ambele preluări neconfirmate. Pentru operatorul manual așteaptă `primiri=2` înainte de `take`. Dacă se pierde returul preluării, acțiunea rămâne în jurnal și ambele valori `taken*_ms` rămân −1.

Scriptul separă aparatele indisponibile și refuzul permisiunilor de încercările observate. Păstrează și rândurile cu `phy_refuzat`, `phy_indisponibil`, `phy_neconfirmat` ori `expirat`. Clientul nu revine automat la scanarea obișnuită. După o eroare verifică pe releu dacă anunțul mai este activ, apoi pornește o rundă nouă la rece.

Un `result=ok` validat de script în modul opțional acoperă observațiile de mai sus și confirmarea exclusiv la terminalul ales. Android raportează eșantioane. Nu aflăm codarea fiecărui pachet, factorul S=2 sau S=8, ori distanța. Nicio comandă și nicio rundă izolată nu demonstrează o creștere a razei. Pentru o comparație păstrează aceleași aparate și poziții, repetă la rece și cu modul obișnuit și notează inclusiv eșecurile.

## ADB direct și contractul radio

ADB comandă proba și citește rezultatul. Niciun pachet SOS, răspuns sau cheie nu circulă pe USB. Pentru a compara numai cele două roluri urmărește pe fiecare aparat jurnalul cu filtrul de mai jos. Nu goli jurnalele sistemului.

```bash
adb -s "$M" shell am start -n ro.voost.blehop/.Main --es cmd relay
adb -s "$S" shell am start -n ro.voost.blehop/.Main --es cmd run --es pick A --ei round 1 --ei meters 2
# După RESULT ok
adb -s "$S" shell am start -n ro.voost.blehop/.Main --es cmd run --es pick B --ei round 2 --ez warm true
adb -s "$S" logcat -d -v raw -s VoostHop:I '*:S'
adb -s "$M" logcat -d -v raw -s VoostHop:I '*:S'
```

La `run` poți adăuga `--ez high true --es phy auto --ei delay 300 --ei timeout 20000`. Pentru preluare decisă în timpul probei adaugă `--ez manual true`, apoi trimite `--es cmd take --es pick B` aceleiași activități după `primiri=2`. Pentru oprire pe fiecare aparat folosește `--es cmd stop`.

Serviciul de laborator este `db714d70-4c12-4aa9-bcd1-60ce441a0de7`. Cu același sufix, `db714d71` permite citirea măștii PHY (1, 2, 4 pentru 1M, 2M, Coded) și scriere cu răspuns. `db714d72` notifică după abonarea CCCD 0x2902. Urmează înregistrarea `F0 04` și cele patru fragmente de 18 octeți ale [protocolului grupat](../../docs/TRANSPORT.md). Releul vede ruta, dimensiunea și temporizarea. Cererile și răspunsurile folosesc AES-256-GCM, câte o cheie aleatoare per slot și rundă și formatele Voost pentru reper fictiv și confirmare. Cheile rămân în memoria clientului. Dispeceratul este volatil. Nu se folosește codul unei stații live.

UUID-ul separă laboratoarele de demonstrație, dar nu autentifică aparatul fizic. Lasă un singur releu care anunță acest serviciu și verifică pe el creșterea contoarelor cu cinci pachete la o rundă reușită fără pierderi. Pentru al treilea aparat, un intermediar separat poate păstra acest contract către client și impune o a doua legătură. Această aplicație nu impune două relee și nu furnizează un dispecerat separat.
