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
