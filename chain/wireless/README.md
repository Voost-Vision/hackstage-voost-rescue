# Jurnalele celor trei Sunmi prin Motorola

**EXERCIȚIU.** Această funcție este opțională și separată de transmisia alertei. Într-o probă exclusiv Bluetooth lasă diagnosticul Wi-Fi oprit și citește [jurnalele prin USB](../collect/README.md) după probă. Instalarea aplicațiilor nu pornește rețeaua.

## Pregătire pe o masă

1. Rulează `chain/build.sh` și `chain/wireless/build.sh` din rădăcina proiectului. Instalează `build/android/voost-sunmi.apk` pe V2 cu Android 7.1.1 și `build/android/voost-hub.apk` pe Motorola cu Android 13 sau mai nou. Folosește calculatorul autorizat prin USB. Pornește Lanț o dată cu etichete distincte 1, 2 și 3.
2. Verifică dacă Motorola partajează internet. Când alte persoane folosesc conexiunea, amână proba. Android poate refuza rețeaua locală sau întrerupe o conexiune existentă. Pornește [Voost · Diagnostic](hub/README.md) și așteaptă mesajul de rețea locală activă.
3. Cu Motorola pe cablu, conectează pe rând fiecare Sunmi. Pe Sunmi activează Wi-Fi fără a te conecta la altă rețea. Rulează `python3 -B chain/wireless/setup/setup.py 1` pentru prima. După confirmare scoate cablul tabletei. Repetă cu 2 și 3. Vezi [pregătire, stare și oprire individuală](setup/README.md).
4. Lasă numai Motorola pe USB. Rulează `python3 -B chain/wireless/reader/read.py` pentru [citirea concurentă](reader/README.md). Directorul nou din `build/chain/wireless/` păstrează capturile valide și raportul local. Verifică dacă apar toate cele trei înainte să interpretezi un traseu.
5. Oprește din notificarea de pe Motorola și de pe POS-uri. Pe POS mai ai **Oprește diagnosticul Wi-Fi** în Lanț. Durata sesiunii e limitată la 90 de minute. Verifică în setări dacă Android a reținut rețeaua temporară după o oprire forțată.

## Izolare și limite

[Serverul](server/HubServer.java) pornește pe o singură adresă IPv4 privată apărută odată cu punctul de acces local Android. [Clientul](client/LogLink.java) folosește [legătura Wi-Fi a V2](sunmiwifi/README.md) către gateway pe portul 38761. Pregătirea folosește o invitație temporară prin USB, criptată pentru tabletă. Conexiunile de probă folosesc TLS 1.2, verificarea amprentei certificatului și autentificarea sesiunii. Nu activa ADB prin TCP. Nu pune răspunsurile de configurare, cheile sau jurnalele brute în conversații.

[Proba locală](tests/run.sh) folosește trei conexiuni TLS pe loopback cu date fictive, citiri suprapuse, întrerupere, revenire și verificarea limitelor de mărime. Rulează și `chain/wireless/hub/tests/check.sh`, `chain/wireless/sunmiwifi/test.sh` și testele Python din directoarele de pregătire și citire. Placa Wi-Fi, descoperirea adresei, AndroidKeyStore, funcționarea pe baterie și durata reală trebuie verificate pe echipamente. Un rezultat al diagnosticului nu confirmă livrarea SOS.

## Surse și contribuții

Cod și probe create în proiect de OpenAI Codex (GPT-6.3 Astra) după cerințele lui Radu, cu date sintetice și bibliotecile standard. Fără dependențe externe instalate în aplicație. Instrumente locale folosite la integrare, fără redistribuire, Eclipse Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception), Android SDK 33 revizia 3 și Build Tools 34.0.0 (Android SDK License), CPython 3.12.3 (PSF License Version 2), GNU Bash 5.2.21 și GNU coreutils 9.4 (GPLv3+). Vezi și inventarele pentru [Motorola](hub/README.md#surse-și-contribuții), [Sunmi](sunmiwifi/README.md), [pregătire](setup/README.md) și [colector](reader/README.md).
