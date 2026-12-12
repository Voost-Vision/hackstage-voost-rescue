# Voost · Variante

Galerie Android separată, pentru a putea compara pe telefon cele [patru propuneri](../mobile/README.md). Toate alertele din galerie sunt simulate. Aplicația nu cere permisiuni, nu are acces la Bluetooth sau la internet și nu modifică runda din **Voost · Exercițiu**. Pachetul Android este `ro.voost.galerie`.

Din rădăcina proiectului, cu Android SDK, JDK și instrumentele descrise în [ghidul Android](../../android/README.md), plus Node.js 24 sau mai nou, rulează

```sh
concepts/android/build.sh
adb -s "$DISPOZITIV" install -r build/android/voost-variante.apk
adb -s "$DISPOZITIV" shell am start -n ro.voost.galerie/.GalleryActivity
```

Alege Orbită, Atlas, Bilet sau Ecou. Apasă **Galerie** pentru a reveni. **Compară două** păstrează starea fiecărei simulări cât timp comuți între ele. În Orbită menține apăsat SOS două secunde sau alege trimiterea în doi pași. Derulează până la comenzile de simulare. Confirmă primirea. Repetă derularea și preia cazul. **Reset** reîncepe runda virtuală. Închiderea completă a procesului reia galeria de la început. Pe V2 încărcarea inițială a cadrului poate dura câteva secunde.

La 12 decembrie 2026 am instalat APK-ul de probă cu SHA-256 `018fbed2aff339036b4e298a833a5cefddbd27bc4a1d3ae95552d4d032f2d2d8` pe Motorola edge 50 ultra (Android 17, WebView 158) și Sunmi V2 (Android 7.1.1, WebView 106). Am observat randarea Orbită pe ambele. Pe Sunmi am acționat apăsarea lungă și am verificat întâi primirea simulată, apoi preluarea simulată. În Chrome, proba portabilă a verificat pentru toate cele patru interfețe două instanțe și preluarea individuală.

Activitatea Android, pictograma vectorială și pașii de compilare au fost scriși în proiect cu OpenAI Codex. Simbolul folosește grafica proprie din galeria de telefon. Pachetul include doar pagina portabilă și resursele sale, codul gazdei Android și pictograma. Folosește WebView furnizat de dispozitiv și semnătura locală de demonstrație. Vezi [surse și versiuni](../mobile/README.md#surse-și-limite).
