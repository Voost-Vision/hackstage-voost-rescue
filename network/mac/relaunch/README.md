# Când revine consola de pe Mac?

Lasă deschisă aplicația [Dispecerat](../README.md) în timpul exercițiului. Dacă pagina se închide singură sau serviciul local lipsește la pornire, fereastra anunță următoarea încercare. Repornește serviciul de afișare pe același Mac și pe același port dacă s-a oprit. Aplicația reîncarcă adresa de la pornire în același profil WebKit. Nu deschide încă o stație.

- Dacă lipsește doar serviciul de afișare și consola funcționează, recepția BLE poate continua. La revenirea serviciului, verifică în Chrome numărul cazurilor și starea releului.
- Cu `--bluetooth`, consola pornește din nou recepția după ce își citește runda. **Anulează conectarea** sau **Deconectează releul** păstrează radioul oprit la revenire. Îl poți porni explicit cu **Conectează releul**. Fără `--bluetooth` sau cu `--backup`, pornirea rămâne manuală.
- `--participant-a` permite o singură configurare pe pagina inițială, când nu există cazuri deschise. O încărcare eșuată ori o reîncărcare anulează cererea rămasă în așteptare. Pentru o configurare nouă urmează [pașii de la bancul USB](../README.md#configurare-opțională-pe-bancul-usb).
- **Resetare** urmată de **Șterge runda** elimină intenționat cazurile și codurile. Închiderea ferestrei oprește încercările. Redeschiderea automată acoperă procesul paginii cât timp aplicația nativă rulează. Recuperarea depinde de stocarea locală intactă.

[Operator](../Operator.m) folosește un singur temporizator, cu verificare la fiecare secundă. Dacă pagina nu se inițializează în 15 s sau o citire a stării rămâne blocată timp de 15 s după inițializare, aplicația încearcă din nou. Cât timp operatorul are deschis dialogul de confirmare a resetării, citirea paginii poate aștepta. Operatorul decide dacă se șterge runda. După o eroare așteaptă cel puțin 1, 2, 4, apoi 8 s între încercări. După 10 s de funcționare a paginii, următoarea pauză începe din nou de la 1 s. O pagină nouă are propria punte către radio. La retragerea paginii, stația oprește legătura și ignoră răspunsurile întârziate. Un mesaj aflat în tranzit poate necesita retransmitere.

## Verificare offline pe Linux

Din rădăcina proiectului, cu un compilator C11, Node.js cu Web Crypto, Python 3 și Google Chrome instalate local, rulează comanda de mai jos. Poți indica executabilele prin `CC` și `CHROME`.

```sh
node --test network/mac/relaunch/relaunch.test.cjs
```

[Proba C](probe.c) execută funcțiile de temporizare din aplicație cu un ceas simulat. Verifică și expirarea la 15 s a unei citiri blocate, reînceperea citirilor după reîncărcare, două erori pentru aceeași cădere, întreruperi succesive imediat după inițializare, anularea, închiderea în pauză și dezactivarea înscrierii. [Proba Chrome](relaunch.test.cjs) încarcă scriptul din același fișier și pagina reală `/mentor#bluetooth` într-un profil temporar. Pornește și oprește serviciul Python doar pe `127.0.0.1`, pe un port liber. Simulează mesajele native, radioul și telefoanele. Nu rulează utilitarul de înscriere.

1. Cu un script lipsă, consola nu solicită pornirea. Un clic manual urmat de verificări repetate produce o singură pornire. Anularea produce o singură oprire.
2. Fără serviciul de afișare, A și B trimit din același loc. Ambele primesc confirmarea primirii. La revenirea serviciului, acesta vede două cazuri.
3. Cu legătura simulată întreruptă, operatorul preia doar unul. Ambele telefoane păstrează doar primirea. Proba închide pagina, încearcă din nou fără serviciu și redeschide consola după repornirea lui.
4. Cele două telefoane repetă alertele. Fiecare validează răspunsul propriu și îl respinge pe celălalt. Verificăm și că runda salvată înaintea închiderii rămâne identică după retransmitere.

Pe 12 decembrie 2026 au trecut toate cele trei probe, atât pe baza `32ee679`, cât și cu resursele consolei și serverul din `7be5481`. În ambele serii au rămas două cazuri și o preluare. La alegerea lui A doar A a primit preluarea. La alegerea lui B doar B a primit-o. Proba C separată cu AddressSanitizer și UndefinedBehaviorSanitizer a trecut.

**Limite.** Chrome închide și redeschide pagina la comanda probei. Temporizarea nativă și scriptul paginii sunt verificate separat. Verificarea inițială de sintaxă Objective-C a folosit declarații locale temporare. În integrarea cu termenul de 15 s pentru citire am compilat și semnat local o copie separată pe MacBook cu SDK-ul Apple. Am verificat și sintaxa cu avertismentele tratate ca erori, exceptând API-urile depreciate și parametrii nefolosiți. Stația activă a rămas pe versiunea curentă din sală. Rămân de verificat pe Mac oprirea efectivă a procesului WebKit, persistența după o astfel de oprire, ordinea evenimentelor, reconectarea CoreBluetooth și configurarea inițială USB. Pentru proba pe Mac repetă cele două alegeri după întrerupere și verifică separat fiecare telefon. Verifică și că închiderea în timpul așteptării nu redeschide consola.

## Surse și contribuții

Radu a cerut revenirea autonomă. OpenAI Codex (GPT-6.3 Astra) a scris în proiect modificarea, probele, datele fictive și ghidul și a rulat probele Linux. Am folosit [consola](../../console.js), [Mesh](../../../web/mesh.js), [serviciul de afișare](../screen.py) și [puntea radio](../radio/DeskRadio.h) din acest repo. Integrarea folosește Cocoa, WebKit și CoreBluetooth din SDK-ul macOS al proiectului, documentat în [inventarul Mac](../README.md#verificare-și-surse). Fără biblioteci sau date externe adăugate.

Instrumentele locale au fost GCC 13.3.0 (GPLv3+ și GCC Runtime Library Exception unde se aplică), libclang 18.1.3 (Apache-2.0 cu excepții LLVM), Node.js 26.14.0 (MIT și licențele componentelor incluse) cu OpenSSL 3.5.9 (Apache-2.0), Python 3.12.3 (PSF License Version 2), Google Chrome 158.0.8127.107 (licența Google Chrome), Git 2.43.0 (GPLv2), Bash 5.2.21, GNU tar 1.35 și coreutils 9.4 (GPLv3+).
