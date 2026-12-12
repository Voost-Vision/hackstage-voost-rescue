# Sunmi V2 · Automat în Voost · Lanț 0.5

[Utilitarul](configure.py) verifică o tabletă de exercițiu prin USB. Cu `--apply` selectează pe ecran rolul, destinația și eticheta jurnalului. **Releul rămâne oprit dacă era oprit.** Lanț salvează selecția abia la **Pornește releul**. Pornirea și oprirea sunt manuale.

## Cum îl folosești

Pe Linux sau macOS folosește Python 3.9+ cu biblioteca standard și ADB în `PATH`. Conectează o singură Sunmi V2 deja autorizată prin USB. Deschide aplicația de exercițiu deja instalată `ro.voost.chain`, versiunea 0.5 (5). Ține tableta deblocată, în portret, pe tot ecranul, cu pagina la început, fără tastatură, dialoguri sau suprapuneri. Lasă ecranul neatins pe durata comenzii.

Din rădăcina proiectului poți citi starea sau verifica o configurație așteptată. Ambele comenzi sunt fără gesturi.

```sh
python3 -B tests/devices/auto/configure.py
python3 -B tests/devices/auto/configure.py --role releu --label 2
```

Pentru a face selecția, lasă vizibil **Pornește releul** și alege o singură comandă pe tabletă.

```sh
python3 -B tests/devices/auto/configure.py --apply --role capat --label 1
python3 -B tests/devices/auto/configure.py --apply --role releu --label 2
python3 -B tests/devices/auto/configure.py --apply --role releu --label 3
```

- `capat` alege **Automat → Capăt → Măsoară**. `releu` alege **Automat → Releu → Retur de probă**. Alege un singur capăt și etichete distincte 1, 2 sau 3, în orice ordine fizică. Utilitarul vede numai tableta conectată.
- Un rezultat ca `OK · Automat · Releu · Jurnal T2 · Retur de probă · oprit · selecție pe ecran` confirmă selecția vizibilă. Închiderea aplicației înainte de pornire o poate pierde. Pentru [proba autorizată](../../../chain/README.md#automat--de-la-versiunea-05), după pornirea manuală repetă verificarea fără `--apply`. Verifică **Jurnal T2**, **Intrare** și **Spre capăt**. La capăt verifică **Măsurare · retur local**. Starea serviciului și legăturile locale nu dovedesc livrarea alertei.
- La o configurație deja corectă nu se apasă nimic. Un releu pornit rămâne neatins chiar și cu `--apply`. Dacă rolul, destinația sau numărul diferă, comanda eșuează. Un ecran prea scurt pentru toate dovezile simultan poate da un rezultat incomplet în modul fără gesturi. Verifică atunci manual ce lipsește.

## Ce verifică și când se oprește

[Accesul USB](sunmi_usb.py) păstrează o singură sesiune `adb -d shell -T` la serverul local, fără listarea dispozitivelor sau citirea serialelor. Verifică producătorul, modelul, versiunea, fereastra exactă a activității și serviciul Lanț. Filtrează pe tabletă pachetul și marcajul de exercițiu. Refuză câmpurile de introducere, inclusiv adresa din **Rețea**. Nu instalează, nu pornește aplicații, nu acordă permisiuni, nu schimbă setări Android și nu activează conexiuni radio. Nu deschide, nu exportă și nu șterge jurnalul. Nu scrie capturi sau fișiere de stare. XML-ul și mesajele brute ale uneltelor nu apar în raport.

[Citirea ecranului](screen.py) confruntă titlul, explicația, grupurile de butoane și selecțiile cu stările posibile din aplicație. În **Ordine fixă** verifică și totalul, și poziția. Nu apasă niciunul dintre acele rânduri numerice. În **Automat** apasă numărul numai sub **Etichetă pentru jurnal · orice ordine**. La nevoie, cu `--apply` și releul oprit, derulează în marginea liberă a paginii, în cel mult opt pași pe sens la fiecare căutare. Vederile succesive trebuie să se suprapună. O apăsare folosește centrul unui buton vizibil și activ, calculat din limitele lui. Verifică din nou fereastra și conținutul chiar înaintea gestului, apoi recitește formularul după fiecare apăsare.

Ieșirea este 0 la confirmare, 1 la refuz, nepotrivire sau eroare, 2 pentru argumente invalide și 130 la Ctrl+C. Fiecare răspuns USB are o limită de 20 s. O configurație ambiguă, o schimbare a ferestrei, o derulare blocată ori o întrerupere opresc comanda. Nu se reia automat conexiunea sau gestul. **O selecție parțială poate rămâne pe ecran.** Verifică întâi tableta. O nouă comandă pornește din starea vizibilă.

Verificarea și gestul sunt succesive. O schimbare de fereastră între ele rămâne posibilă. Folosește numai o tabletă supravegheată. Compatibilitatea cu implementarea Sunmi a UI Automator, redeschiderea conductei prin `/proc/self/fd/1`, ieșirea `dumpsys`, geometria și gesturile fizice rămân de probat.

## Probe, surse și licențe

```sh
python3 -B -m unittest discover -s tests/devices/auto -v
node --test tests/mesh.test.cjs chain/tests/protocol/chain.test.cjs
```

Pe Linux au trecut 20 de teste Python cu [ecrane construite local](test_configure.py) și [comenzi Android fictive într-un shell local](test_sunmi_usb.py). Acoperă ambele roluri, toate numerele, derularea, etichete repetate, selecții contradictorii, comenzi fără efect, schimbarea ferestrei, întreruperi și refuzul răspunsurilor necunoscute. Una dintre probe repetă 720 de combinații de dimensiuni în portret, poziții de derulare și configurații. Fără echipamente sau ADB real. Separat, au trecut cele 22 de teste [Mesh](../../mesh.test.cjs) și [protocol](../../../chain/tests/protocol/README.md). Cu una, două și trei tablete simulate, după reconectare rămân două cazuri. Numai telefonul ales vede preluarea, celălalt păstrează primirea, în ambele alegeri A/B. Aceste probe nu validează traseul radio automat.

OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect utilitarul, datele fictive, testele și ghidul pe baza cerințelor lui Radu. Contractul local din `ca48247991695214028326fbc73cc98d4d07b9fb` provine din [manifest](../../../chain/AndroidManifest.xml), [ChainActivity](../../../chain/src/ChainActivity.java), [ChainService](../../../chain/src/ChainService.java) și [proba USB din proiect](../chain/README.md). Fără date sau biblioteci terțe adăugate.

Verificări locale cu CPython 3.12.3 și biblioteca standard (PSF License Version 2), dash 0.5.12 (BSD-3-Clause, domeniu public și GPL-2.0-or-later pentru componente), GNU coreutils 9.4, grep 3.11 și sed 4.9 (GPLv3 sau ulterior), Node.js 26.14.0 (MIT și licențele componentelor incluse) și Temurin OpenJDK 17.0.21+9 (GPLv2 cu Classpath Exception). [Mediul de referință din proiect](../README.md) indică ADB 37.0.3 din Android SDK Platform-Tools (Android SDK License) și Android 7.1.1 pe V2. Comenzile de sistem `getprop`, `dumpsys`, `uiautomator` și `input` au fost simulate aici. Uneltele nu sunt redistribuite.
