# Ruta IP opțională pentru iPhone · Exercițiu

Folosește numai alerte fictive. Ruta leagă un participant de [stația pe PC](../../network/README.md) și este concepută să funcționeze simultan cu Bluetooth. Un răspuns al serviciului HTTP arată doar că serviciul a răspuns. Primirea la dispecerat și preluarea de către operator se verifică separat pe telefon.

## Configurare și integrare

Adaugă numai [NetworkRoute.swift](NetworkRoute.swift) la ținta aplicației, cu iOS 16 sau ulterior. Integrarea în Xcode, configurarea accesului la rețeaua locală, politica de transport iOS și interfața aparțin aplicației gazdă. Sistemul poate bloca HTTP sau accesul la LAN.

- Lasă ruta neconfigurată pentru proba exclusiv prin Bluetooth. Pentru IP, folosește adresa de bază a portului pentru telefoane, de exemplu `http://192.168.10.8:8787` în rețeaua privată de exercițiu. Pe iPhone, `127.0.0.1` indică telefonul însuși.
- Verifică `NetworkRoute.valid(endpoint)`. HTTP acceptă IPv4 zecimal canonic din 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16 sau 127.0.0.0/8 și adresa de loopback `[::1]`. HTTPS acceptă și nume DNS ASCII sau alte IPv4, cu verificarea obișnuită a certificatului de către sistem. Nu sunt acceptate date de autentificare, căi în afară de `/`, parametri sau fragmente. HTTP lasă vizibile metadatele și permite copierea pachetelor criptate.
- Pe `MainActor`, păstrează o instanță `NetworkRoute(endpoint:onReply:onStatus:)`. La fiecare încercare a participantului, apelează `send(slot:packet:)` cu același pachet criptat ca pe BLE. Sunt acceptate doar sloturile 0 și 1. Gazda alege slotul participantului. O încercare nouă pentru un slot ocupat este ignorată. Celălalt slot poate trimite simultan.
- Trimite `onReply(slot, packet)` către verificarea obișnuită a telefonului din acel slot, prin `Mesh.Phone.confirm`. Un răspuns întârziat, duplicat sau străin nu justifică schimbarea stării fără această verificare. Continuă încercările după primire pentru a putea afla preluarea.
- `onStatus` descrie numai ruta IP. `ready` apare pentru 202 gol sau 200 cu un pachet de format valid și tipul `text/plain`. Numai al doilea produce `onReply`. Erorile de transport și răspunsurile neconforme produc `retry`. Gazda programează încercările. Termenele configurate sunt 3 secunde pentru cerere și 4 secunde pentru resursă.
- Apelează `close()` la oprire, resetare sau schimbarea rolului ori adresei. Închiderea anulează cererile și ignoră rezultatele rămase. Creează o instanță nouă la revenire. Sesiunea este efemeră, fără cookie-uri, stocare de credențiale sau cache. Clientul refuză redirectările și nu scrie jurnale.

## Probă pe loopback

Din rădăcina proiectului, cu un compilator Swift 6, Node.js cu Web Crypto și Python 3, rulează

```sh
ios/Network/Tests/run.sh
```

Scriptul compilează în modul Swift 5. Folosește porturi temporare pe `127.0.0.1` și date de probă noi la fiecare pornire. Consola și acțiunile operatorului sunt simulate. Nu se deschide un browser.

1. Două telefoane simulate trimit A și B de la același reper fictiv. Fără operator conectat, răspunsul 202 lasă ambele alerte neconfirmate.
2. Stația verifică pachetele. La repetare, fiecare telefon verifică primirea. Proba încearcă fiecare răspuns și pe celălalt telefon, care trebuie să îl respingă.
3. Cu ruta închisă, operatorul preia doar A. Până la reconectare, ambele telefoane au doar primirea. La reluarea acelorași pachete printr-o instanță nouă, numai A confirmă preluarea. Dispeceratul păstrează două cazuri.
4. Un server separat ține deschise cererile A și B până când sosesc ambele. Verifică forma POST, dublurile și absența cookie-urilor. Simulează redirectare, corp sau tip greșit, eroare HTTP, lipsă de răspuns, revenire și răspuns după închidere.

Pentru a verifica doar stația și scenariul A/B, cu Node.js în locul transportului Swift, rulează

```sh
node ios/Network/Tests/exercise.cjs --server-only
```

Pe Linux a trecut această probă separată cu serviciul Python și două instanțe `Mesh.Phone`. Au rămas două cazuri, cu primire pe A și B și preluare numai pe A după reconectare. Compilatorul Swift lipsea pe această mașină. Compilarea, proba cu `URLSession` și serverul de erori, integrarea iOS, LAN, HTTPS, rularea simultană cu BLE și telefoanele fizice rămân de verificat. Rezultatul local nu măsoară latența sau acoperirea radio.

## Surse și contribuții

- Clientul, probele și ghidul au fost create aici cu OpenAI Codex (GPT-6.3 Astra), după [contractul IP](../../network/README.md) din `3b02089`, [formatul de transport](../../docs/TRANSPORT.md) din `1a572c8` și deciziile de produs ale echipei. Fără date reale, cod preluat din alte proiecte sau pachete externe.
- Clientul folosește Swift 5 și Foundation din SDK Apple pentru iOS 16+, sub acordul Xcode și Apple SDKs. Pentru compilatoare cu FoundationNetworking, sursa importă și modulul standard Swift cu același nume (Apache 2.0 cu excepția Swift Runtime Library).
- Proba folosește direct [serviciul proiectului](../../network/server.py) din `3b02089` și [Mesh.Phone și Mesh.Desk](../../web/mesh.js) din `0f2ba92`. Codurile și pachetele fictive sunt generate local. Mediul de test verificat a inclus Node.js 26.14.0 cu modulele integrate (MIT) și Python 3.12.3 cu biblioteca standard (PSF License Version 2). Aceste instrumente nu sunt incluse în aplicație.
