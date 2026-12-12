# EXERCIȚIU · Plicul

**Propunerea 3 · Voost Rescue Mesh · aproximativ un minut.** Radu oprește un plic la un deget de palma lui A. Operatorul tocmai a preluat cazul, dar A încă vede doar primirea. Ultima parte a drumului o decide ecranul.

[Text și indicații de scenă](SCENA.md) · [Planșă de decupat pe o coală A4](plic.html)

## Ce pregătești

1. Deschide local planșa. Tipărește pe o singură față, A4 portret, 100%, fără antet și subsol. Linia de control trebuie să măsoare 20 mm. Ai nevoie de foarfecă și lipici.
2. Decupează cele două etichete, panoul, plicul întreg și biletul. Păstrează clapa și aripioarele. Întoarce plicul cu scrisul în jos. Pe liniile întrerupte, pliază aripioarele spre centru. Pune lipici numai pe zonele marcate «LIPICI». Ridică jumătatea de jos peste ele și presează marginile. Lasă să se usuce.
3. Pune biletul înăuntru, cu textul spre fața cu A. Închide clapa «DE LA STAȚIE» fără lipici. Publicul vede întâi spatele plicului. Plicul reprezintă **vestea preluării**. Nu conține alerta și nu arată unde se află un mesaj în rețea.
4. Fixează etichetele A și B la o palmă distanță de fiecare parte a panoului. Voluntarul își poate sprijini antebrațele pe masă. Lasă vizibil permanent **EXERCIȚIU**, inclusiv când schimbi setările. Sub el scrie distinct **DOAR ÎN SIMULARE · iPhone și mulțime**. Nici iPhone-ul, nici o mulțime reală nu fac parte din proba de pe masă.

## Înainte de prima replică

- Pregătește o rundă goală. Pe ambele dispozitive, lasă adresa stației goală și alege «Doar Bluetooth» dacă apare opțiunea. Verifică modul «Bluetooth». Dacă apare «BLE + IP» sau «Simulare», oprește pregătirea și corectează modul.
- Pe **Sunmi V2**, alege «Releu» și «Pornește releul». Pe **Motorola**, alege «Probă cu două dispozitive». A, B și dispeceratul sunt trei roluri pe același ecran. Verifică legătura prin Bluetooth Low Energy (BLE) fără asociere, apoi stinge ecranul Sunmi. Lasă-l stins în timpul scenei. Verifică din nou pe Motorola că A, B și dispeceratul sunt conectate prin releu.
- Selectează pentru amândoi reperul fictiv «Arcul de Mentă» și motivul fictiv «M-am rătăcit». Nu trimite încă. Radu operează Motorola și derulează între roluri. Voluntarul nu manevrează dispozitivele și nu primește date sau coduri.
- Pentru pauză propunem comutatorul Bluetooth din setările rapide ale Motorola. Arată publicului doar aplicația și recuzita. Verifică întreruperea în aplicație înainte de preluare și reconectarea după repornire. Stingerea ecranului Sunmi nu este semnalul de pauză.

## Când trece plicul

| Moment | A | B | Dispecerat | Plic |
| --- | --- | --- | --- | --- |
| După ambele primiri | Primire confirmată | Primire confirmată | 2 cazuri · 0 preluate | Cu adresa în jos |
| În pauză, după «Preiau cazul A» | Primire confirmată | Primire confirmată | 2 cazuri · 1 preluat, A | Oprit în mâna lui Radu |
| După reconectare și verificarea celor trei roluri | Preluare confirmată | Primire confirmată | 2 cazuri · 1 preluat, A | Numai la A |

Acestea sunt condițiile de joc. **Dacă lipsește o verificare, păstrează plicul închis.** La secunda 52 folosește finalul de întârziere din [scenă](SCENA.md). Nu retrimite și nu reseta în timpul probei. Preluarea nu confirmă trimiterea unei echipe sau sosirea ajutorului.

Pentru o rundă nouă, pune biletul înapoi și întoarce plicul cu adresa în jos. După ce ai terminat de arătat rezultatul, folosește «Resetare» pe dispozitivele de exercițiu. Confirmarea șterge datele rundei de pe dispozitivul respectiv. Reia pregătirea.

## Surse și contribuții · 12 decembrie 2026

- **Radu**, responsabilul proiectului, a transmis prin cerința acestei sarcini durata, configurația Motorola și Sunmi V2, ecranul stins, BLE fără asociere, ruta IP dezactivată, preluarea selectivă în pauză, cele două cazuri după reconectare și limitele simulărilor. Aceste informații provin de la responsabil, fără o nouă probă radio aici.
- **Surse interne** la versiunea `f969aa0775bab7f1c2aef934559643260b6e408c` din acest depozit. [Reguli](../../../AGENTS.md), [scenariu și responsabil](../../../README.md), [glosar](../../../GLOSSARY.md), [cerințe](../../../docs/PROMPT.md), [primire și preluare](../../../docs/adr/0001-primire-si-preluare.md), [alertă fără semnal](../../../docs/adr/0002-alerta-fara-semnal.md).
- **Interfață și date fictive**, din aceeași versiune. [Comenzi, roluri, stări și totaluri](../../../web/app.js), [reper și motiv](../../../web/mesh.js), [marcajul exercițiului](../../../web/index.html) și [afișarea lui](../../../web/style.css). Pentru întrerupere și reluare am consultat [activitatea Android](../../../android/src/MainActivity.java) și [conexiunea BLE](../../../android/src/Central.java). Singurele date de joc sunt A, B și opțiunile fictive de mai sus. Nu sunt necesare poziții reale sau date personale.
- **Contribuție AI.** OpenAI Codex (GPT-6.3 Astra) a scris aici replicile, indicațiile, finalurile, ghidul și codul HTML, CSS și SVG. Ideea plicului a venit de la agentul care coordonează prezentarea. Subagentul a desenat șablonul, ștampila și biletul, a propus gesturile și metoda pauzei și a făcut verificările locale de mai jos.
- **Licențe.** Nu am identificat o licență generală la rădăcina acestei versiuni. Materialul original de aici nu introduce o licență nouă. Nu include cod, biblioteci, ilustrații, fișiere de font sau seturi de date de la terți. Planșa folosește fontul disponibil local prin familia CSS `Arial, sans-serif`. Nu necesită rețea, server, scripturi sau instalare.

## Verificări și limite

- Am comparat replicile și tabelul cu stările și comenzile interfeței. Am verificat pe text atât traseul de succes, cât și ramura în care A rămâne la primire. Cele șapte intervale acoperă 60 s. Cele 89 de cuvinte rostite și pauza de două secunde sunt indicații de scenă. Durata nu a fost cronometrată cu oameni.
- Am verificat local structura HTML, SVG-ul și absența referințelor externe. Am randat separat desenul SVG de 188 × 274 mm pe o pagină A4 de 210 × 297 mm. Am inspectat grafica, diacriticele, spatele și clapa rotite, inclusiv în tonuri de gri. Biletul de 154 × 61 mm încape geometric în plicul de 164 × 70 mm.
- Instrumentele locale de verificare au fost Python 3.12.3, librsvg 2.58.0, Cairo 1.18.0, Poppler 24.02.0 și Pillow 10.2.0. Nu sunt incluse în material. Nu am verificat dialogul de tipărire din browser, tipărirea pe hârtie, plierea fizică, telefoanele, comutatorul Bluetooth sau reconectarea. Nu am rulat aplicația. Verificarea de aici nu măsoară latența sau acoperirea într-o mulțime.
