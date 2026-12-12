# Bilet · Voost Rescue Mesh

**Exercițiu cu alerte fictive.** Deschide [index.html](index.html) direct din dosar în browser, inclusiv prin `file://`. Păstrează lângă el [bilet.css](bilet.css) și [bilet.js](bilet.js). Nu ai nevoie de server, internet sau instalare.

[Captura inițială din Chrome la 390 × 844](../previews/bilet.png)

## Demonstrație de un minut

1. La **Scena Lunei**, telefonul afișează „Fără semnal mobil”. Atinge o dată **Trimite alerta** pe talonul galben. Merge și cu clic sau cu Enter când butonul are focus. Talonul se desprinde. Nu știm încă dacă alerta a ajuns.
2. În zona **SIMULARE**, alege **Confirmă primirea**. Ștampila „Primită” înseamnă că alerta a ajuns la dispecerat. Poți aștepta oricât în acest punct.
3. Alege **Preia ca operator**. Abia acum apare „Preluată”. Un operator și-a asumat cazul. Sosirea unei echipe rămâne neconfirmată.
4. Apasă **Resetează**, trimite din nou și alege **Expiră încercarea**. Fără confirmare, rezultatul livrării rămâne necunoscut. **Încearcă din nou** readuce aceeași alertă în așteptare.
5. **Resetează** readuce biletul inițial în orice moment. Poți deschide două file, confirma primirea în ambele și prelua alerta doar în prima. În a doua rămâne „Primită”.

## Cum funcționează simularea

Fiecare filă își păstrează starea în memorie. Reîncărcarea o șterge. Starea se schimbă la activarea butonului, independent de animație. Dacă browserul indică preferința pentru mișcare redusă, hârtia și ștampilele se schimbă instantaneu. Am separat fizic butoanele de primire și preluare pentru ca o atingere dublă în același loc să nu preia cazul.

| Stare pe `body` | Acțiune pe buton | Rezultat |
| --- | --- | --- |
| `ready` | `send` | `waiting` |
| `waiting` | `receive` | `received` |
| `received` | `take` | `taken` |
| `waiting` | `expire` | `unconfirmed` |
| `unconfirmed` | `retry` | `waiting` |
| Oricare | `reset` | `ready` |

Atributele sunt `data-state` și `data-action`. Expirarea și ambele confirmări sunt manuale. Prototipul simulează doar ce vede participantul. Nu cere poziția telefonului, nu citește semnalul, nu transmite prin Bluetooth și nu contactează dispecerate sau servicii de urgență. Filele sunt independente. Proba lor verifică izolarea locală, fără să măsoare livrarea, deduplicarea sau sincronizarea între dispozitive.

## Probe locale

Din acest dosar, pe Linux cu Node.js și Google Chrome, rulează `node probe.mjs`. Dacă executabilul se numește altfel, indică-l prin variabila de mediu `CHROME`. [Proba](probe.mjs) folosește un profil temporar în `build/` și comunică local cu Chrome prin pipe-uri, fără port de rețea. Capturile rămân în `build/`, inclusiv `ready-390x844.png`.

Verificat în Google Chrome headless 158.0.8127.107 cu Node.js 26.14.0 pe Linux. Fluxul complet cu expirare și reîncercare a trecut la 320 × 480, 320 × 568, 360 × 640, 375 × 667, 390 × 844, 412 × 915, 430 × 680, 430 × 780, 430 × 932, 1280 × 720 și 1440 × 900. Proba verifică și marcajele permanente, încadrarea, butoanele de minimum 44 × 44 pixeli CSS, activarea cu Enter, dubla atingere, refuzul preluării premature și lipsa cererilor externe din pagină. După o singură preluare în două file, prima a afișat „Preluată”, a doua „Primită”. Resetarea celei de-a doua a păstrat prima stare.

Captura inițială de 390 × 844, la scara 1, are 203 421 octeți și a fost inspectată vizual. Dimensiunile și atingerile au fost emulate. Nu s-au folosit telefoane fizice, Safari pe iOS sau un dispozitiv Android.

## Surse și contribuții

- Scenariul și distincția dintre confirmări provin din [scenariul proiectului](../../../README.md), [glosar](../../../GLOSSARY.md), [prompt](../../../docs/PROMPT.md) și [deciziile de produs](../../../docs/adr/). Radu a cerut propuneri distincte. Codex a propus talonul detașabil, ștampilele și datele comune de exercițiu. „Scena Lunei”, precizia ±18 m, vechimea de 12 s și lipsa semnalului sunt valori fixe de exercițiu.
- OpenAI Codex (GPT-6.3 Astra) a creat aici interfața, textele, desenele SVG, textura procedurală, logica, testele și documentația. Literele SOS, emblema, pictogramele, ștampilele și codul de bare decorativ au fost desenate pentru această propunere. Captura provine din pagina locală.
- Pagina folosește HTML, CSS, JavaScript, SVG, Canvas și fonturi de sistem. Testele folosesc numai modulele standard Node.js și executabilul Chrome instalat local. Nu sunt incluse biblioteci externe, fișiere de font, imagini, seturi de date sau alte componente terțe cu licențe de redistribuit.
