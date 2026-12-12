# Terminal Android prin BLE

Un dispozitiv joacă un singur rol în prim-plan. Rolurile 0 și 1 sunt telefoanele A și B, iar 2 este dispeceratul. Pentru exercițiu porniți un singur releu care anunță serviciul din [contract](../docs/TRANSPORT.md). Clientul încearcă primul rezultat conectabil pentru acest UUID. Nu cere asociere și nu selectează dispozitive după nume sau adresă. UUID-ul singur nu autentifică releul.

## Integrare

Gazda declară și solicită pe Android 12 sau mai nou (API 31+) doar `BLUETOOTH_SCAN` cu `android:usesPermissionFlags="neverForLocation"` și `BLUETOOTH_CONNECT` pentru acest client. Clientul nu folosește locația. Manifestul, dialogul de permisiuni și alegerea transportului în activitate țin de gazdă.

În pachetul `ro.voost.mesh`, gazda creează `new Central(context, role, events)`, apelează `start()` și transmite prin `send(port, slot, packet)`. Apelează `close()` la ieșirea din prim-plan sau schimbarea rolului. La revenire creează o instanță nouă. Gazda trimite evenimentele `Radio.Events` către pagina activă pe firul interfeței.

- `dial` acoperă căutarea, conectarea și abonarea. Clientul activează local notificările, așteaptă scrierea CCCD, apoi înregistrează rolul. Abia după răspunsul GATT la înregistrare emite `status(1 << role, 0, "ready")`. Numărul de pachete retransmise rămâne zero la terminal.
- `packet(role, slot, packet)` livrează numai pachete complete, valide ca format și destinație. Terminalele din [mesh.js](../web/mesh.js) verifică autenticitatea și identificatorul alertei. Nici conectarea, nici scrierea cu succes nu confirmă primirea sau preluarea.
- `disabled` și `retry` duc la o nouă încercare. Pentru `permission`, gazda poate reporni clientul după acordarea accesului. `unsupported` indică versiunea, rolul sau suportul BLE incompatibil.

Clientul așteaptă cel mult 12 secunde pentru fiecare operație sau rundă de scanare și lasă cel puțin 7 secunde între pornirile scanării în aceeași instanță. Scrie câte un fragment cu răspuns. Păstrează cel mult opt pachete, inclusiv cel în curs. Pachetele oferite înainte de conectare sau peste limită se pierd. Deconectarea șterge coada și fragmentele primite parțial. Telefonul repetă cererea cu același identificator cât timp încercarea e activă.

## Verificare din rădăcina proiectului

```sh
android/build.sh --java-only
node --test tests/Central.test.cjs tests/mesh.test.cjs
```

Prima comandă compilează clientul cu SDK 33 și Java 8 și rulează testul comun de cadre. A doua rulează și [probele Java](../tests/CentralTest.java) pentru înregistrare, scrieri succesive, coadă plină, întreruperi, sloturi greșite și date invalide. [Proba cu două alerte](../tests/Central.test.cjs) folosește terminalele din proiect și canalele Java. Un releu simulat copiază fragmentele între canale, care sunt recreate la fiecare transfer. Ambele telefoane primesc confirmarea primirii. După pauză numai A vede preluarea, iar dispeceratul păstrează două cazuri.

**Rămâne de verificat pe dispozitive fizice.** Cu Bluetooth activ și locația oprită, trimiteți de pe A și B două alerte fictive din același loc. Porniți releul și urmăriți primirea pe ambele telefoane. Opriți releul, preluați numai A și verificați că ambele afișează încă doar primirea. Reporniți releul în fereastra de retransmisie și verificați rezultatul de mai sus. Repetați pe API 31–32 și 33+ pentru cele două variante ale apelurilor GATT. Simularea nu măsoară latența, distanța sau fiabilitatea radio.

## Surse și contribuții

OpenAI Codex a scris clientul, aceste probe și documentul în acest proiect, pe baza contractului, a claselor `Frame` și `Radio.Events` și a terminalelor locale din versiunea `6038f73`. Datele de exercițiu sunt fictive. Nu s-au adăugat biblioteci sau date externe. Interfețele Android au fost verificate în `android.jar` din Android SDK Platform 33 revizia 3 (Android SDK License). Instrumentele locale folosite sunt OpenJDK Temurin 17.0.21+9 cu `--release 8` (GPLv2 cu Classpath Exception), Android Build Tools 34.0.0 (Android SDK License) și Node.js 26.14.0 (MIT și licențele componentelor incluse).
