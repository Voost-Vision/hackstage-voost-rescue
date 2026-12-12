# Punctul SOS · Voost Rescue Mesh

**Exercițiu · Simulare.** Trei propuneri de dispecerat cu repere inventate. Niciuna nu contactează serviciile de urgență.

## Deschidere pe MacBook

Alege o singură arhivă și dezarhiveaz-o complet în Finder. În dosarul **Voost-SOS**, deschide [index.html](index.html) cu Chrome. Păstrează subdosarele lângă pagină. Galeria și propunerile funcționează local, fără server, internet sau instalarea unor pachete.

- Galeria pornește cu **Puncte SOS**. În toate trei, roșul indică locul inițial și albastrul ultima raportare pentru A. Alege **Ecrane întregi** pentru a compara și panourile de comandă.
- Apasă pe o imagine pentru a vedea ecranul complet. Folosește săgețile stânga și dreapta pentru comparație și **Esc** pentru întoarcere.
- Apasă **Deschide** pentru a încerca o propunere. Revino cu **Înapoi** în browser sau deschide propuneri în file separate cu **⌘ + clic** pe legături.

## Probă de un minut

Alege o propunere și pregătește cele două alerte.

| Propunere | Cum începi |
| --- | --- |
| [Panoramă](panorama/index.html) | Apasă **Simulare** și alege **Telefon A**. Vezi ambele telefoane în panoul deschis. |
| [Detaliu](detaliu/index.html) | Alege cazul A. Compară punctele și distanța dintre ele. |
| [Simultan](simultan/index.html) | Apasă **Probă A/B**, apoi **Începe din nou**, pentru a trece de la șase cazuri la două. Alege A. |

1. Verifică **Alertă primită** pe ambele telefoane. Notează reperul inițial, apasă **Poziție nouă** și verifică din nou reperul. Protocolul actual îl păstrează. Actualizările de poziție sunt o simulare separată. Din puncte nu poți deduce poziția reală sau drumul parcurs.
2. Oprește releul și apasă **Preiau cazul A**. Operatorul vede preluarea. Până la revenirea legăturii, A și B afișează doar primirea.
3. Pornește releul. Pe A trebuie să apară **Alertă preluată**, pe B rămâne **Alertă primită**. Sunt două cazuri, unul preluat. Preluarea confirmă că operatorul și-a asumat cazul. Sosirea unei echipe rămâne neconfirmată.
4. Reîncarcă pagina pentru a relua exercițiul. Repetă cu B și verifică din nou ambele telefoane.

## Verificări și limite

Pe 12 decembrie 2026, în Chrome pe Linux, [proba comună](verifica.mjs) a deschis cele trei pagini prin fișiere locale cu rețeaua oprită. A verificat selecția, schimbarea raportării fără modificarea reperului, confirmarea separată după reconectare și numărul cazurilor. Toate cele șase runde au trecut, fără cereri externe sau excepții în pagini.

| Runda în fiecare propunere | Telefonul A | Telefonul B | Dispecerat |
| --- | --- | --- | --- |
| A sau B preluat, releu oprit | Primire | Primire | 2 cazuri, 1 preluat |
| Releu reconectat după preluarea lui A | Preluare | Primire | 2 cazuri, 1 preluat |
| Releu reconectat după preluarea lui B | Primire | Preluare | 2 cazuri, 1 preluat |

Telefoanele, releul, pozițiile și orele sunt simulate. În Simultan doar A și B au telefoane. C–H sunt fișe de exercițiu. Verificarea nu acoperă macOS, Safari, dispozitive fizice, GPS, Bluetooth, latențe reale sau urmărirea unei persoane.

Pentru a repeta proba pe Linux, rulează `node verifica.mjs` din acest director cu Chrome disponibil local. Pentru verificarea inclusiv a paginii de pornire din ZIP, dă drept argument calea dosarului extras `Voost-SOS`.

## Surse și contribuții

| Propunere și raport | Commit integrat |
| --- | --- |
| [Panoramă](panorama/README.md) | `d4e1fec`, inclusiv `97143a7` |
| [Detaliu](detaliu/README.md) | `5fd79a8` |
| [Simultan](simultan/README.md) | `b9b2a95` |

Arhiva completă include toate cele șase capturi originale ale propunerilor. Arhiva mică păstrează doar cele trei imagini afișate, cu cel mult 960 × 600 pixeli și 128 de culori. Codul și galeria sunt identice. Legăturile din rapoartele autorilor către restul proiectului și către capturile suplimentare se consultă în proiectul complet.

Radu a stabilit cerințele comparației. OpenAI Codex (GPT-6.3 Astra) a creat în acest proiect pagina comună, textele, grafica vectorială fictivă, proba de integrare, capturile comune, împachetarea și documentația galeriei. Pagina folosește HTML, CSS, SVG, JavaScript și fonturi de sistem, fără biblioteci externe, fișiere de font, hărți sau seturi de date preluate. Imaginile propunerilor provin din propriile lor simulări.

Cele trei propuneri folosesc [Mesh](../../web/mesh.js) din acest proiect, iar Panoramă folosește și [Station](../../network/desk.js). Arhiva păstrează aceste două fișiere nemodificate din baza comună `a6b4d30091a4ff09fe66a4e3983013e5159dcb4b`. La deschidere, pagina din rădăcina arhivei trimite la galeria din `concepts/sos/`.

Instrumentele de verificare și împachetare rămân separate de pagină. Proba comună folosește modulele standard din Node.js 26.14.0 (MIT) și instalarea locală Google Chrome 158.0.8127.107 (licența Google Chrome). Arhiva se creează cu Git 2.43.0 (GPL-2.0). Aceste programe nu sunt incluse în arhivă.

Copia mică se obține din arhiva completă cu Python 3.12.3 (PSF License Version 2) și Pillow 10.2.0 (HPND), instalate local. Probele autorilor au rulat separat, inclusiv cu Playwright Core 1.63.0 (Apache-2.0) și Chromium Headless Shell 153.0.8010.12 (BSD-3-Clause și licențele componentelor) pentru Panoramă. Niciunul dintre aceste instrumente nu este necesar pentru a deschide galeria.
