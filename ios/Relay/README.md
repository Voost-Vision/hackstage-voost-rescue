# Releu BLE pe iPhone · exercițiu

Telefonul voluntarului poate retransmite mesaje între două telefoane și dispecerat fără pagina web deschisă. Cu ecranul blocat, iOS decide când trezește aplicația pentru evenimente Bluetooth. **Funcționarea pe iPhone blocat rămâne de verificat pe dispozitive fizice.**

## Integrarea în aplicație, deja inclusă în ținta Voost

1. Pe lângă Channel.swift din ținta comună, adaugă [RelayService.swift](RelayService.swift) și [RelayRouter.swift](RelayRouter.swift) la ținta iOS 16 sau ulterioară. Folosește un compilator Swift 6, inclusiv în modul Swift 5. Lasă `Tests/` în afara țintei.
2. În Xcode, activează **Background Modes → Acts as a Bluetooth LE accessory**. În `Info.plist` completează intrările existente, păstrând celelalte moduri ale aplicației.

   ```xml
   <key>NSBluetoothAlwaysUsageDescription</key>
   <string>În exercițiu folosim Bluetooth pentru alerte și confirmări între dispozitive apropiate. Dacă activezi releul, telefonul le poate retransmite și cu ecranul blocat.</string>
   <key>UIBackgroundModes</key>
   <array>
       <string>bluetooth-peripheral</string>
   </array>
   ```

3. Păstrează o singură instanță `RelayService(onStatus:)` în `AppDelegate`, pe firul principal. Inițializarea nu deschide Bluetooth. Cere acordul explicit pentru rolul de releu în prim-plan. La activare, salvează local alegerea și apelează `start()`. Prima pornire poate declanșa cererea de acces Bluetooth a sistemului.
4. Dacă alegerea este încă activă, apelează `start()` și în `application(_:didFinishLaunchingWithOptions:)`, inclusiv la relansarea pentru Bluetooth. Nu aștepta crearea paginii sau deblocarea ecranului. Apelurile repetate întorc starea curentă prin callback. La intrarea în fundal păstrează serviciul pornit.
5. Oferă o comandă vizibilă **Oprește releul**. La oprire sau schimbarea rolului, șterge alegerea salvată și apelează `stop()`. Acesta oprește anunțul, retrage serviciul când Bluetooth este activ și golește starea locală. Afișează separat oprirea voluntară, întrucât valoarea `disabled` acoperă și Bluetooth oprit.

Callbackul `(mask, count, status)` rulează pe firul principal. Păstrează ultima valoare dacă interfața lipsește. Biții 0, 1 și 2 indică porturile înregistrate A, B și dispecerat. `listen` indică publicitatea activă, iar `ready` indică cel puțin un port înregistrat. Masca 7 indică toate cele trei porturi. Celelalte stări sunt `dial`, `retry`, `permission`, `disabled` și `unsupported`. Contorul numără pachetele pentru care CoreBluetooth a acceptat toate cele patru notificări în sesiunea curentă. **Numai răspunsurile dispeceratului pot confirma primirea sau preluarea.**

## Ce se întâmplă cu ecranul blocat

- Pentru proba de bază conectează terminalele înainte de blocare. În fundal, iOS ignoră numele local și mută UUID-urile în zona „overflow”. Numai un dispozitiv iOS care caută explicit UUID-ul serviciului le poate descoperi acolo. Frecvența anunțurilor poate scădea. Pentru Android sau calculator, readu releul în prim-plan dacă trebuie redescoperit.
- Dacă procesul rămâne în memorie, poate răspunde la scrieri și abonări când sistemul îl trezește. După eliminarea procesului din memorie, o operațiune Bluetooth activă și un eveniment corespunzător pot permite relansarea. Identificatorul stabil `voost.rescue.relay.ble.v1` permite recuperarea serviciului GATT, a caracteristicilor și a abonamentelor. Releul reia anunțul dacă lipsește.
- Porturile, fragmentele, coada și contorul există numai în memoria procesului. După restaurare, fiecare terminal, inclusiv dispeceratul, trebuie să retrimită `[0xF0, port]` după abonare. Reconectează terminalele care nu repetă înregistrarea. Un abonament restaurat singur nu identifică rolul. Ordinea abonaților nu determină destinația.
- Dacă voluntarul închide forțat aplicația din selector, redeschide-o manual. Componenta nu folosește AccessorySetupKit, deci excepția din iOS 26 nu i se aplică. După repornirea unui iPhone cu cod, deblochează-l cel puțin o dată. Permisiunea Bluetooth nu garantează rularea continuă.

## Transport și limite

[Contractul BLE al proiectului](../../docs/TRANSPORT.md) definește UUID-urile și cadrele. Releul anunță doar serviciul. Acceptă câte o scriere cu răspuns, după abonarea la notificări, și un singur client pe port. Verifică portul, slotul, ordinea celor patru fragmente de 18 octeți și formatul ASCII. Trimite aceleași cadre către un singur abonat. Nu deține chei, nu decodează conținutul și nu cere poziție, nume sau adrese. Folosește temporar identificatorii CoreBluetooth ai abonaților, fără jurnal sau stocare pe disc. Opțional, aplicația transmite pachetul criptat și prin [clientul IP](../Network/README.md). Un răspuns IP valid ca format revine ca patru notificări BLE pe slotul solicitant. Contactarea stației și primirea unui răspuns nu sunt garantate în fundal. Numai telefonul verifică autenticitatea.

Un pachet fără destinație înregistrată se pierde. În caz de congestie, coada păstrează cel mult 12 pachete și reia exact fragmentul refuzat când CoreBluetooth semnalează disponibilitatea. La depășirea limitei, ultima scriere primește o eroare ATT. Dezabonarea elimină fragmentele și pachetele asociate. Portul declarat stabilește ruta, fără să autentifice persoana. Terminalele verifică mesajele și repetă cererile.

## Probe locale și probă de făcut pe telefoane

Din rădăcina proiectului rulează `ios/Relay/Tests/run.sh` și `node --test tests/mesh.test.cjs`. Pe Linux cu Swift 6.1.2 în modul Swift 5 și Node.js 26.14.0 au trecut următoarele probe.

- Serviciul și routerul Swift cu un substitut local pentru CoreBluetooth au verificat stările radio, abonarea, publicarea, înregistrările concurente, fragmentele greșite, reluarea după blocarea cozii, suprasarcina, deconectarea, oprirea și restaurarea simulată cu abonați în altă ordine.
- [Proba cu terminalele proiectului](Tests/exercise.cjs) a trecut pachetele fictive din [mesh.js](../../web/mesh.js) prin serviciul Swift, cu o instanță nouă și porturi reînregistrate la fiecare traversare. Ambele telefoane simulate au înregistrat confirmarea primirii. După pauza în care operatorul a preluat A, numai A a primit preluarea. Dispeceratul a păstrat două cazuri. Cele cinci teste existente ale terminalelor au trecut separat.

**Pe dispozitive reale**, compilează mai întâi cu SDK-ul Apple. Conectează A, B și dispeceratul la iPhone-ul releu, verifică masca 7 și blochează doar releul. Trimite două alerte fictive de la același reper. Verifică primirea pe ambele telefoane, preia doar A și verifică preluarea exclusiv pe A. Repetă cu legătura întreruptă după primire și cu preluarea în pauză. La revenire trebuie să rămână două cazuri. Încearcă separat o conectare nouă după blocare, oprirea din aplicație și închiderea forțată. Notează modelele, versiunile iOS, durata și orice confirmare absentă. Ținta completă a fost compilată cu Xcode 27.2 pentru simulator. Trezirea în fundal, relansarea și radioul BLE rămân de verificat pe un iPhone fizic.

## Surse și contribuții

OpenAI Codex a scris componenta, probele, datele sintetice și acest ghid în proiect. Aplicația folosește Swift, Foundation, Dispatch și CoreBluetooth din SDK-ul Apple, sub acordul Xcode și Apple SDKs. Nu adaugă pachete externe. Pentru teste s-au folosit distribuția oficială [Swift 6.1.2 pentru Ubuntu 24.04](https://www.swift.org/install/linux/tarball/) (Apache 2.0 cu excepția Swift Runtime Library) și module standard [Node.js 26.14.0](https://nodejs.org/) (MIT). Aceste instrumente nu se livrează în aplicație.

Documentație Apple consultată pentru [accesul Bluetooth](https://developer.apple.com/documentation/bundleresources/information-property-list/nsbluetoothalwaysusagedescription), [execuția în fundal și restaurare](https://developer.apple.com/library/archive/documentation/NetworkingInternetWeb/Conceptual/CoreBluetooth_concepts/CoreBluetoothBackgroundProcessingForIOSApps/PerformingTasksWhileYourAppIsInTheBackground.html), [anunțurile BLE](https://developer.apple.com/documentation/corebluetooth/cbperipheralmanager/startadvertising(_:)), [serviciile restaurate](https://developer.apple.com/documentation/corebluetooth/cbperipheralmanagerrestoredstateserviceskey), [scrierile ATT](https://developer.apple.com/documentation/corebluetooth/cbperipheralmanagerdelegate/peripheralmanager(_:didreceivewrite:)), [notificările](https://developer.apple.com/documentation/corebluetooth/cbperipheralmanager/updatevalue(_:for:onsubscribedcentrals:)), [abonații caracteristicii](https://developer.apple.com/documentation/corebluetooth/cbmutablecharacteristic/subscribedcentrals), [erorile ATT](https://developer.apple.com/documentation/corebluetooth/cbatterror-swift.struct/code) și [regulile de relansare TN3115](https://developer.apple.com/documentation/technotes/tn3115-bluetooth-state-restoration-app-relaunch-rules) cu [precizarea Apple privind iOS 26](https://developer.apple.com/forums/thread/806013).
