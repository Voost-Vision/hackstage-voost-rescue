# Probă BLE prin ADB USB pe Motorola și Sunmi

Scriptul [android_ble.py](android_ble.py) apasă comenzile interfeței de exercițiu de pe două aparate de test. Șterge numai runda Voost de pe Motorola după verificarea ecranului. Aplicația trebuie să fie instalată, Bluetooth pornit, permisiunile acordate și aparatele deblocate. Asigură-te că între dispozitive nu există o asociere. Deconectează orice alt releu Voost din apropiere. Nu introduce coduri sau date reale.

1. Pe Sunmi V2, Android 7.1.1 la 720 × 1440, deschide **Releu**. Lasă pagina în partea de sus, fără tastatură, cu ruta IP oprită. WebView 106 nu oferă noduri de accesibilitate prin ADB pe modelul verificat, de aceea butonul se apasă la coordonatele ecranului de probă. Scriptul verifică serviciul Android la fiecare comutare.
2. Pe Motorola edge 50 ultra, Android 17 la 1220 × 2712 cu WebView 158, deschide **Alege rolul** cu ruta IP oprită sau **Probă cu două dispozitive**. Începe de la începutul paginii. Scriptul citește textele Voost prin UI Automator și apasă doar în fereastra aplicației.
3. Cu Python 3 și ADB disponibile pe calculatorul conectat prin USB, indică identificatorii locali ai aparatelor în locul valorilor de mai jos. Nu-i publica.

```sh
python3 tests/devices/android_ble.py --motorola "$MOTOROLA" --sunmi "$SUNMI" --reset-exercise
python3 tests/devices/android_ble.py --motorola "$MOTOROLA" --sunmi "$SUNMI" --reset-exercise --screen-off
```

Varianta `--screen-off` trimite comenzile Android de stingere și aprindere pe V2, verifică `Asleep` și existența serviciului, apoi verifică revenirea în aplicație. Folosește o tabletă de test care se poate trezi fără deblocare manuală. Scriptul nu schimbă protecția dispozitivelor. La eșec verifică ecranele și reia de la pasul 1. La final rămâne ecranul cu rezultate. Pentru oprire, apasă **Oprește releul** pe V2 și apoi **Resetare** pe Motorola.

Raportul include apăsările și citirile pe ceasul monoton al calculatorului. Duratele afișate la fiecare confirmare sunt ale aplicației de pe Motorola. Telefonul găzduiește ambele identități și stația. Numai legătura cu releul este fizic separată. Comenzile ADB nu transportă pachete ale aplicației în această probă. [Rezultate și limite](../../docs/PROBE.md).

Cod original de exercițiu și probe realizate cu OpenAI Codex în acest proiect. Instrumente pe MacBook, Python 3.9.6 și biblioteca sa standard sub licență PSF, ADB 37.0.3 din Android SDK Platform Tools sub licența Android SDK, instrumentele integrate Android UI Automator, input și dumpsys. Nicio bibliotecă suplimentară.

## Două dispozitive ca participanți, cu operator pe calculator

Acest al doilea montaj folosește un client BLE real pe Motorola (A), un participant pe Sunmi (B) care retransmite și cadrele cifrate ale lui A, plus consola reală din Chrome pe calculator. Numai B folosește HTTP prin USB, cu port temporar prin ADB reverse. A nu are ruta IP configurată. Bluetooth rămâne neasociat. Verifică separat Wi-Fi și internetul înainte să faci afirmații despre ele.

Pregătește Node.js 24+, Chrome, Python 3 și ADB pe același calculator. Deschide Voost pe ambele dispozitive și folosește **Resetare** pentru a încheia rundele vechi. Verifică local variabilele `MOTOROLA` și `SUNMI` pentru identificatorii ADB. Folosește exclusiv dispozitive de probă. Ambele trebuie să rămână în aplicație în timpul configurării.

```sh
export MOTOROLA SUNMI
# Pe macOS, dacă executabilul lipsește din PATH
export CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
node tests/devices/operator.mjs
```

1. Așteaptă mesajul „Stație pe loopback”. Apasă **Participant** pe ambele. Cu cursorul în caseta de cod pe fiecare aparat, tastează în terminal `code A`, apoi `code B`. Scriptul înscrie direct codurile generate în această rundă. Apasă **Continuă** pe fiecare. Nu salva capturi cu codurile.
2. Numai pe B deschide **Stație prin Wi-Fi sau internet**. Cu cursorul în câmpul gol al adresei, rulează `address B`, apoi apasă **Salvează adresa**. Rulează `connect B`. Legătura explicită este de la portul 18787 al lui B la portul temporar al serviciului, exclusiv prin USB. Dacă portul e deja ocupat, scriptul refuză înlocuirea.
3. Cu retransmiterea oprită pe B, trimite A. Verifică „Livrare neconfirmată” și `show` cu zero cazuri. Apasă **Permite retransmiterea** pe B, în pagina participantului. Trimite și alerta B de la același reper. Așteaptă două confirmări de primire și două cazuri.
4. Tastează `disconnect B` și așteaptă „USB B întrerupt”. Tastează `take A`. Citește separat ambele ecrane. Doar consola arată preluarea. Păstrează consola deschisă. Opțional, stinge ecranul releului B, cu serviciul activ.
5. Tastează `connect B`. Verifică preluarea pe A. Reaprinde B. Pe B trebuie să fie doar primirea. Repetă `show` după câteva retrimiteri, apoi `save` pentru o captură locală în `build/station.png`. Dacă încercarea expiră după 120 s, poți relua aceeași alertă.
6. Cu `quit` se închid consola, profilul Chrome temporar și serviciul și se retrag legăturile create. Cu **Resetare** încheie exercițiul pe ambele aparate. Verifică starea releului. În caz de terminare brutală, verifică `adb -s "$SUNMI" reverse --list` și elimină doar legătura acestei probe, dacă a rămas, cu `adb -s "$SUNMI" reverse --remove tcp:18787`.

[operator.mjs](operator.mjs) folosește consola și serviciul din [network](../../network/README.md), cu profil Chrome izolat și API standard DevTools pe pipe. Ceasul de la începutul fiecărei linii este cel monoton al calculatorului. Fișierele și codurile sunt locale. Terminalul execută explicit comanda de preluare dată de persoana care conduce proba. Nu introduce date reale. Cod original asistat de OpenAI Codex. Probă pe macOS cu Node.js 24.22.3 (MIT), Google Chrome 158.0.8127.108 (licența Google Chrome) și instrumentele deja menționate. Fără dependențe npm.
