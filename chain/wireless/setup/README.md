# Configurarea unei Sunmi V2 pentru diagnostic

**Exercițiu.** Folosește un calculator de încredere cu Python 3.9+ și `adb` local în `PATH`. Aplicațiile trebuie să fie deja instalate. Pornește manual rețeaua locală în [Voost · Diagnostic](../hub/README.md) pe Motorola edge 50 ultra. Conectează prin USB la același calculator telefonul și o singură Sunmi V2. Autorizează ambele aparate și lasă cablurile conectate până se termină comanda.

Din rădăcina proiectului, pentru prima tabletă, rulează

```sh
python3 -B chain/wireless/setup/setup.py 1
```

Așteaptă mesajul **Motorola confirmă conexiunea.** Apoi schimbă doar tableta de la cablu. Folosește poziția `2` pentru a doua și `3` pentru a treia. Alege poziția după eticheta fizică a tabletei. Utilitarul nu o poate deduce din model. După configurare poți folosi [cititorul simultan](../reader/README.md) cu Motorola rămas la cablu.

## Verificare și oprire

```sh
python3 -B chain/wireless/setup/setup.py --status 1
python3 -B chain/wireless/setup/setup.py --stop 1
```

- Pentru **stare**, ajunge Motorola prin USB. Comanda întreabă o singură dată telefonul despre poziția indicată.
- Pentru **oprire**, conectează prin USB tableta corespunzătoare poziției. Doar ea primește cererea. Pentru oprirea rețelei locale folosește butonul din aplicația Motorola.
- Codul de ieșire este `0` pentru conexiune confirmată sau oprire confirmată, `1` pentru orice altă stare ori eroare, `2` pentru argumente invalide și `130` pentru întrerupere de la tastatură.

La o întrerupere, o comandă poate să fi avut efect chiar dacă răspunsul a lipsit. Verifică mai întâi starea pe Motorola și aplicația de pe tabletă. Utilitarul nu repetă automat nicio scriere și nu anulează pașii anteriori.

## Contract și limite

La început și înaintea fiecărui apel, `adb devices -l` trebuie să arate numai aparatele permise, autorizate în starea `device`, cu port `usb:` explicit și model exact, indiferent de majuscule. Sunt acceptate `motorola_edge_50_ultra` și una dintre formele `V2`, `SUNMI_V2`, `SUNMI-V2`. Selecția refuză dublurile și orice schimbare a seriei, modelului, portului sau a câmpului `transport_id` când este prezent. Inventarul ADB nu autentifică aparatul și verificarea nu este atomică față de următoarea comandă.

Singurul apel pe aparat are forma `adb -s SERIAL shell content call --uri URI --method METODĂ --arg VALOARE`. Pentru tabletă se folosește `content://ro.voost.chain.logs`, iar pentru Motorola `content://ro.voost.hub.logs`. Scriptul nu deschide conexiuni ADB prin rețea și nu folosește SSH.

1. Tableta primește `request` cu poziția N. Motorola primește prin `enroll` cererea publică `RQ1.N.…` întreagă.
2. Tableta primește prin `apply` invitația cifrată `JOIN1.N.…` întreagă și trebuie să confirme `STARTING`. Utilitarul cere un singur câmp `voost` într-un Bundle Android, cu prefixul `Result:` opțional. Verifică poziția și reprezentarea Base64URL canonică fără umplere, între 60 și 1024 de caractere după al doilea punct. Conținutul rămâne opac.
3. Motorola primește `state` cu N imediat, apoi la interval de o secundă între citiri pentru `AWAITING`, `STARTING` sau `OFFLINE`. Numai `CONNECTED` confirmă legătura. `FAILED` și `STOPPED` încheie așteptarea. Limita de 45 s începe după acceptarea invitației și include reinventarierea USB și citirile. Fiecare comandă ADB are cel mult 10 s din timpul disponibil.
4. Separat, `--stop` trimite `stop` cu N pe V2 și cere `STOPPED`.

Utilitarul păstrează datele doar în memoria procesului. Afișează mesaje locale fixe în română. Nu scrie fișiere și nu redă identificatori, argumente, răspunsuri sau erori brute. Seriile și valorile transferate apar temporar în argumentele proceselor ADB și pot fi vizibile altor procese cu acces pe calculator.

## Proba comună A/B

Trimite două alerte fictive, A și B, de pe telefoane diferite. Verifică primirea pentru ambele la dispecerat și pe telefoane. Întrerupe legătura de retur. Operatorul preia doar A. După reconectare trebuie să rămână două cazuri la dispecerat. Pe telefonul A verifică primirea și preluarea, iar pe B doar primirea. Repetă cu B ales. Verifică direct ambele ecrane. Starea conexiunii de diagnostic nu dovedește nicio confirmare de alertă.

## Verificări și surse

```sh
python3 -B -m unittest discover -s chain/wireless/setup -v
```

[Testele](test_setup.py) înlocuiesc ADB și ceasul. Acoperă ordinea și destinația apelurilor, schimbarea aparatelor, invitații corupte, stări, oprire, întreruperi, expirare și confidențialitatea mesajelor. Verificate pe Linux cu CPython 3.12.3 și biblioteca standard (PSF License Version 2), cu analiză de sintaxă pentru 3.9. Rămân de verificat execuția pe Python 3.9, furnizorii Android reali, USB, Wi-Fi și proba comună A/B pe produsul integrat.

Cerința de diagnostic și contractul de integrare provin de la echipa lui Radu. Denumirile modelelor urmează [cititorul](../reader/README.md) și [colectorul USB](../../collect/usb.py) din acest proiect, baza `cd1b9da`. OpenAI Codex a scris aici scriptul, dublurile, datele fictive, testele și ghidul. Fără date externe, biblioteci Python terțe sau executabile redistribuite. La folosirea pe aparate, `adb` se instalează separat din Android SDK Platform-Tools (Android SDK License pentru distribuția Google). Probele utilitarului nu au folosit nicio versiune reală de ADB.
