# Cum verific alegerea unui releu pe iPhone?

## Conectarea gazdei

Pe firul principal, gazda apelează `radio.confirmed(port: port, packet: packet)` după ce pagina a autentificat răspunsul BLE din `onFrame` și a verificat că aparține alertei curente. Argumentul `packet` este șirul primit de la releu. Se semnalează și un nou răspuns autentic care repetă primirea. La baza `310ee3a`, rezultatul boolean din `Phone.confirm` indică doar schimbarea stării afișate. Gazda are nevoie separat de rezultatul validării, inclusiv pentru o stare neschimbată.

Se exclud răspunsurile IP, cadrele nevalidate și scrierile GATT. Clientul acceptă semnalul numai pentru portul propriu și unul dintre ultimele trei răspunsuri BLE ale încercării de pe legătura curentă. Semnalul oprește căutarea alternativelor. Nu modifică starea alertei. În lipsa integrării, clientul continuă să caute și pe o cale care răspunde.

Pagina decide când repetă sau oprește alerta. La schimbarea releului, clientul anunță masca zero, apoi `ready` după înregistrarea pe noua legătură. Pagina retrimite aceeași alertă numai dacă mai este activă. Configurarea inițială a rolului și reconectarea după o eroare radio rămân cele existente. Pentru oprirea completă a clientului gazda folosește `configure(-1)`.

## Ce se întâmplă fără răspuns

- După 6 s de trimiteri repetate pe portul 0 sau 1, clientul caută serviciul Voost timp de cel mult 4 s. Păstrează legătura curentă. O pauză de peste 4 s între trimiteri sau o alertă diferită reîncepe așteptarea.
- Un alt releu descoperit poate fi încercat la următoarea retransmitere, între două pachete complete. Sunt preferate releele încă neîncercate. Lista celor mai recente opt relee părăsite se păstrează doar în memoria încercării. Nu se afișează identificatori și nu se folosesc nume, poziții sau asociere.
- Fără alternativă, legătura rămâne deschisă. Următoarea căutare poate începe la 12 s de la începutul celei precedente. Fiecare răspuns validat amână o nouă căutare cu 12 s. Continuă retransmiterea pentru a afla dacă operatorul a preluat cazul.
- Fără noi trimiteri, expiră căutarea în curs. Ceasul singur nu schimbă releul și nu pornește căutări. Dispeceratul de pe portul 2 nu își schimbă releul pentru lipsa unei confirmări.

Aceste intervale sunt alegeri de implementare pentru exercițiu. Durata reală a descoperirii, înregistrării și livrării prin Bluetooth rămâne de măsurat.

## Probe locale pe Linux

Din rădăcina proiectului, cu Swift, `plutil` și Node.js cu Web Crypto, rulează

```sh
ios/Tests/run.sh
node ios/Tests/exercise.cjs "$PWD/ios/build/radio-checks"
node --test tests/mesh.test.cjs
```

Prima comandă verifică porturile și trece prin [clientul iOS](../Voost/RelayCentral.swift) cu [CoreBluetooth simulat](RadioDouble.swift). [Probele radio](RadioChecks.swift) controlează ceasul, evenimentele GATT și semnalul de validare dat de gazdă. Pe Mac, scriptul omite partea cu radioul simulat și nu produce `radio-checks`.

Cu o trimitere la fiecare 1,5 s și scrieri acceptate, dar fără răspuns, la `310ee3a` primele șase încercări au scris 24 de fragmente pe primul releu. Cu schimbarea, primele cinci scriu 20 de fragmente pe primul. În proba în care al doilea devine vizibil la 6 s, clientul îl alege la 7,5 s. La înregistrare, pagina simulată retrimite cele patru fragmente identice. Sunt verificate și un singur releu, o a treia cale, răspunsul întârziat, confirmarea care oprește schimbarea, pierderea ulterioară a răspunsului, coada ocupată continuu și oprirea.

A doua comandă folosește [exercițiul comun](exercise.cjs) cu pachete cifrate de [terminalele web](../../web/mesh.js) și o legătură simulată nouă pentru fiecare transfer. Numai al doilea releu ajunge la dispecerat. Au rămas două cazuri. Ambele telefoane au primit confirmarea primirii la 3 s pe ceasul exercițiului. Operatorul a preluat A la 6 s. Numai A a primit preluarea la 9 s. Ceasul exercițiului este independent de cel al selecției releului. A treia comandă verifică separat cele șase scenarii comune.

Rămân de verificat validarea în gazda reală, SDK-ul Apple și proba fizică. Cu ruta IP directă oprită, conectează A și B inițial la un releu izolat, apoi pornește un al doilea cu acces la dispecerat. Verifică ambele primiri și exact două cazuri. Preia numai A și verifică ambele ecrane. Repetă cu un singur releu și oprește o alertă în timpul căutării.

## Proveniență

Cod și teste noi scrise cu OpenAI Codex (GPT-6.3 Astra) în acest proiect, pe baza [contractului BLE](../../docs/TRANSPORT.md) și a clientului de la `310ee3a`. Date fictive create în probe. Fără dependențe noi în produs. Foundation și CoreBluetooth fac parte din SDK-ul Apple pentru ținta iOS 16, sub acordul Xcode și Apple SDKs. Verificări locale cu [Swift 6.1.2 pentru Ubuntu 24.04](https://www.swift.org/install/linux/tarball/) în modul Swift 5, licență Apache 2.0 cu excepția Swift Runtime Library, și [Node.js 26.14.0](https://nodejs.org/), licență MIT. Compilatorul Swift temporar a fost verificat prin semnătura de distribuție Swift 6.x.
