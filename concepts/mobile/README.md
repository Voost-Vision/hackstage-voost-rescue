# Voost Rescue Mesh · patru propuneri pentru participant

**Exercițiu local, integral simulat.** Fiecare propunere folosește același reper fictiv, Scena Lunei, cu precizie de ±18 m și vechime de 12 s. Nicio alertă nu este transmisă în afara paginii. Aceste interfețe sunt propuneri pentru demonstrație.

## Pornire

Deschide [galeria](index.html) direct din directorul local. Păstrează fișierele alături de ea. Atinge o captură pentru a folosi propunerea pe tot ecranul sau alege „Compară două”. Pe desktop poți acționa cele două ecrane alăturate. Pe telefon, comută între numele din partea de sus. Schimbarea propunerii din lista derulantă repornește doar acel ecran. „Deschide” pornește separat varianta aleasă.

Pentru un singur fișier pe telefon, rulează `node pachet.mjs` în acest director și deschide `build/Voost-Rescue-Mesh.html` într-un browser cu JavaScript activ. Poți muta fișierul singur. Vizualizatoarele de documente care dezactivează JavaScript permit cel mult citirea capturilor. Ambele forme funcționează local, fără server.

| Propunere | Cum pornești alerta | Detalii |
| --- | --- | --- |
| [Orbită](orbita/index.html) | Ține apăsat SOS două secunde sau alege două atingeri separate. | [Ghid](orbita/README.md) |
| [Atlas](atlas/index.html) | Identifică reperul pe hartă și glisează. | [Ghid](atlas/README.md) |
| [Bilet](bilet/index.html) | Folosește talonul biletului. Urmărește cele două ștampile. | [Ghid](bilet/README.md) |
| [Ecou](ecou/index.html) | Alege un răspuns în conversație, fără tastare. | [Ghid](ecou/README.md) |

## Demonstrație de un minut

1. Trimite alerta fictivă fără semnal mobil. Așteaptă câteva secunde. Observă că primirea rămâne neconfirmată.
2. Din comenzile de simulare, confirmă primirea. Dispeceratul are alerta. Verifică dacă e clar că preluarea încă așteaptă confirmarea.
3. Simulează separat acțiunea operatorului. Preluarea confirmată nu dovedește sosirea ajutorului.
4. Resetează, trimite din nou și alege încercarea fără răspuns. Verifică ce rămâne necunoscut, reîncearcă și resetează.

În **Orbită**, folosește meniul „Telefon A” pentru proba cu două persoane. Trimite pe A și pe B, confirmă primirea ambelor și preia doar A. Revino pe B pentru a verifica faptul că acolo apare doar primirea. [Ghidul Orbită](orbita/README.md) descrie și întreruperea returului. Ferestrele galeriei sunt simulări independente, fiecare cu propria stare.

## Verificare

Pe Linux, folosește Node.js și Google Chrome instalate local. Rulează comenzile din acest director. Proba Atlas caută `google-chrome`. Celelalte probe acceptă și calea din variabila `CHROME`.

```sh
node tests/orbita.mjs
node tests/mobile.mjs
node pachet.mjs
node tests/pachet.mjs
node atlas/test.mjs
node bilet/probe.mjs
node ecou/test.mjs
```

[Manifestul](variants.json) descrie fiecare propunere prin identificator, titlu, descriere, pagină și captură. Căile sunt relative la acest director. Galeria folosește legături HTML directe ca să poată porni și când browserul restricționează citirea JSON prin `file://`. Proba comună confruntă legăturile cu manifestul și verifică dimensiunile capturilor. Rezultatele generate local se găsesc în `build/`.

Pe 12 decembrie 2026, în Chrome headless pe Linux cu rețeaua paginii dezactivată, proba comună a trecut la 320 × 568, 360 × 740, 390 × 844, 430 × 932 și 1280 × 800. Pentru fiecare dintre cele patru propuneri s-au verificat primirea, preluarea, expirarea, reîncercarea și resetarea. Două apăsări succesive în centrul comenzii de primire au lăsat preluarea neconfirmată. Capturile inițiale sunt PNG de 390 × 844, fiecare sub 350 KB.

În fișierul portabil s-a verificat încărcarea imaginilor cu accesul la resursele alăturate blocat. La fiecare propunere, ambele ferestre au afișat primirea la dispecerat. Numai prima a primit confirmarea preluării. Aceasta este o probă de izolare a interfețelor. În Orbită s-a verificat separat și întârzierea confirmării între stația simulată și cele două telefoane fictive din aceeași pagină.

## Surse și limite

Scenariul și distincția dintre primire și preluare provin din documentele acestui proiect și din cerințele lui Radu. OpenAI Codex (Astra 6.3) a generat aici codul, textele, desenele, datele fictive, probele și documentația. Trei subagenți Codex au realizat separat Atlas, Bilet și Ecou. Agentul care a integrat propunerile a ales reperul, precizia și vechimea comune. A realizat Orbită, galeria, pachetul și verificările comune și a separat comenzile de primire și preluare în Orbită, Atlas și Ecou după proba cu atingere dublă. Capturile reproduc interfețele locale. Ghidurile individuale de mai sus precizează contribuțiile și instrumentele fiecărei variante.

Galeria, Orbită și generatorul nu distribuie biblioteci, hărți, fonturi sau date de la terți. Paginile folosesc HTML, CSS, JavaScript, SVG și fonturi de sistem. Probele comune și generatorul folosesc modulele incluse în Node.js 26.14.0 (MIT, cu licențele componentelor sale). Google Chrome 158.0.8127.107 (licența Google Chrome) rulează local pentru capturi și probe. Aceste instrumente nu sunt incluse în livrare.

Poziția și vechimea ei sunt valori de scenariu. Probele în browser nu măsoară latențe sau acoperire și nu implică radio Bluetooth, dispecerat real, dispozitive fizice ori servicii de urgență. Interfețele sunt independente de aplicația comună și de APK.
