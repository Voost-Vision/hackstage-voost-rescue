# Dispecerat pentru proiecție · Exercițiu

Din rădăcina proiectului, cu serverul obișnuit oprit, rulează

```sh
python3 -B network/mentor/show.py
```

1. **În privat**, deschide `http://127.0.0.1:8788/` în Chrome. Arată fiecărui participant doar propriul cod. Închide fila.
2. **În același profil**, deschide `http://127.0.0.1:8788/mentor`. Dacă folosești Web Bluetooth, apasă **Conectează releul** și alege dispozitivul. Începe proiecția după ce vezi **Exercițiu** și starea legăturilor. Proiectează doar fila respectivă.
3. Urmărește contorul și **Ultima alertă**. Alege după literă și număr. La o nouă primire, ordinea se schimbă. Folosește butonul galben al cazului dorit sau **Tab** și **Enter**. Verdele pe fișa cazului indică preluarea la stație. Verifică separat confirmarea pe telefon. Sosirea unei echipe rămâne neconfirmată.
4. La final, oprește proiecția și încercările telefoanelor. Cu serviciul activ confirmă **Resetare** și resetează telefoanele. Revino în privat la `/` pentru coduri noi. Oprește serverul cu **Ctrl+C**.

## Integrare

[show.py](show.py) adaugă trei rute în memorie pe portul operatorului din [serverul existent](../server.py). Adresa `/`, opțiunile de pornire și serviciul pentru telefoane rămân cele din [ghidul stației](../README.md). O singură filă poate deține consola. Reîncărcarea cere o nouă selecție a releului Web Bluetooth. Starea Bluetooth descrie legătura browserului cu releul. Un adaptor CoreBluetooth separat nu își raportează starea aici.

La `/mentor`, pagina originală include [mentor.css](mentor.css) după stilurile consolei și [mentor.js](mentor.js) cu `defer` după scripturile ei. Zona de configurare primește `hidden inert` înainte de afișare. Codurile rămân în DOM și în stocarea locală pentru consola de încredere. Protecția vizuală acoperă fila de proiecție. Nu proiecta instrumentele de dezvoltare, istoricul sau consola standard.

Scriptul mută elementele existente și marchează prima fișă din ordinea inversă a primirii. Păstrează butoanele și acțiunile originale. Nu citește codurile, nu stochează alerte și nu inițiază preluări. La 390 px, fișele se succed vertical. Pentru a doua, derulează.

## Proba vizuală și A/B

Cu Python 3, Node.js și Chrome instalate local, rulează din rădăcină

```sh
node network/mentor/test.cjs
```

Poți indica executabilul prin `CHROME`. [Proba](test.cjs) încarcă HTML-ul generat prin fișiere locale într-un profil temporar Chrome. Folosește două instanțe reale de `Mesh.Phone` cu date fictive, consola și stația proiectului. Înlocuiește doar comunicațiile cu serviciul IP și releul. Capturile marcate **Simulare** se generează în `network/mentor/build/`, ignorat de Git.

- Trimite A și B de la Arcul de Mentă, apoi repetă A. Ambele telefoane confirmă primirea. Rămân două cazuri, zero preluări, B primul.
- Întrerupe ambele căi simulate. Folosește Tab și Enter pentru o singură preluare. Stația arată **2 cazuri · 1 preluat**. Ambele telefoane păstrează doar primirea.
- Reia schimbul. În prima rundă numai A a confirmat preluarea. În a doua numai B a confirmat-o. În ambele au rămas două cazuri.
- Verifică și Bluetooth indisponibil, lipsa depășirilor orizontale, vizibilitatea acțiunilor și ascunderea codurilor inclusiv cu un detaliu deschis programatic. Exemple de capturi sunt `start-1440.png`, `focus-B-1280.png`, `taken-A-1440.png` și `pair-390.png`.

Verificat pe Linux în Chrome fără interfață, cu ferestre în pixeli CSS de 1280×660, 1280×720, 1280×800, 1366×768, 1440×900, 1512×982 și 390×844. Proba nu a pornit serverul HTTP. Nu am testat macOS, un MacBook, proiectorul, telefoane fizice, conectivitatea IP, Bluetooth real sau lizibilitatea din sală. Timpii din imagini provin din automatizare.

## Surse, licențe și contribuții AI

- Baza locală este commitul `23e9910`. Sunt reutilizate [pagina](../index.html), [stilurile](../console.css), [consola](../console.js), [stația](../desk.js), [serverul](../server.py), [stilul comun](../../web/style.css), [Mesh](../../web/mesh.js) și [adaptorul BLE](../../desktop/transport.js). Automatizarea Chrome adaptează [proba consolei](../test_browser.cjs) din același proiect. Reperele și motivele provin din Mesh. Poziția, succesiunea alertelor și întreruperile sunt date fictive ale acestei probe.
- OpenAI Codex (GPT-6.3 Astra) a realizat afișajul, integrarea opțională, datele probei, automatizarea, verificarea capturilor și textul acestui ghid. Fără biblioteci, fonturi sau imagini externe adăugate.
- Instrumente locale folosite fără redistribuire — Python 3.12.3 și biblioteca standard (PSF License Version 2), Node.js 26.14.0 și modulele integrate (MIT pentru proiectul Node.js), Google Chrome 158.0.8127.107 (licența Google Chrome).
