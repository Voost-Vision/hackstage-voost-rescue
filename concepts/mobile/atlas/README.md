# Atlas · Voost Rescue Mesh

Deschide [index.html](index.html) direct din director, inclusiv prin `file://`. Păstrează alături [atlas.css](atlas.css), [atlas.js](atlas.js) și [festival.svg](festival.svg). Nu ai nevoie de server, instalare ori internet. [Captura inițială](../previews/atlas.png) arată ecranul de 390 × 844.

**EXERCIȚIU · SIMULARE.** Nu se trimite nicio alertă reală. Toate locurile, direcțiile, distanțele și persoanele desenate sunt fictive.

## Demonstrație de un minut

1. **0–10 s.** Fără semnal mobil, te afli la Scena Lunei. Apasă punctul albastru pentru precizia simulată de ±18 m, estimată acum 12 s. Apasă pe un reper pentru indicații de la poziția ta. Nordul este sus. Închide indicațiile cu × sau Escape.
2. **10–20 s.** Glisează săgeata spre dreapta și elibereaz-o la capăt. Alternativ, apasă „Trimite prin apăsare” cu degetul, mouse-ul sau Enter. Ambele acțiuni duc direct la „Alertă în așteptare”. Nu ai încă nicio confirmare.
3. **20–35 s.** În banda de simulare apasă „Confirmă primirea”. Doar primirea la dispecerat e bifată. După o pauză, apasă „Confirmă preluarea de către operator”. Acum sunt bifate ambele etape. Preluarea nu dovedește sosirea unei echipe.
4. **35–55 s.** Apasă „Resetează”, trimite iar și alege „Expiră încercarea”. Rămâne necunoscut dacă alerta a ajuns. „Încearcă din nou” revine la așteptare, fără confirmări.
5. **55–60 s.** Apasă „Resetează” pentru ecranul inițial. Reîncărcarea paginii are același efect.

Pentru două persoane, deschide două file, trimite în ambele și confirmă primirea în fiecare. Confirmă preluarea doar în prima. În a doua rămâne bifată doar primirea.

## Ce simulează pagina

Fiecare filă își păstrează starea în memorie. Alegerea comenzilor din banda de jos reprezintă întoarcerea confirmărilor și expirarea încercării. Nu există cronometru automat, stocare, dispecerat conectat, acces la poziție ori trafic Bluetooth. Vechimea poziției rămâne fixă. Distanțele indică aproximativ direcția și depărtarea pe desen, fără calcul de traseu.

Proba cu două file verifică izolarea interfețelor. Rutarea între telefoane, retransmiterea prin releu, identificarea copiilor, reconectarea și timpii reali de livrare rămân de verificat cu radio și dispecerat. Nu am testat dispozitive fizice, iOS, Android sau cititoare de ecran.

## Probe locale

Pe Linux, din acest director, rulează `node test.mjs` cu Google Chrome disponibil ca `google-chrome`. [Proba](test.mjs) deschide profiluri temporare în `build/`, folosește canale locale către Chrome headless și scrie capturile acolo. Nu modifică imaginea galeriei. Fonturile sistemului pot schimba aspectul textului.

Am verificat în Chrome 158.0.8127.107 cu Node.js 26.14.0, la 320 × 568, 360 × 640, 375 × 667, 360 × 740, 390 × 844, 393 × 852, 412 × 915, 430 × 932, 1280 × 720 și 1280 × 900. Proba parcurge cele cinci stări, verifică butoanele, bifele, vizibilitatea și încadrarea. Mai verifică reperele, glisarea tactilă simulată completă, scurtă și întreruptă, activarea cu Enter, preluarea înaintea primirii și expirarea după primire, ambele respinse, două file independente, reîncărcarea, erorile și cererile externe ale paginii.

## Origine, licențe și contribuții

- Radu a stabilit cerințele. Codex a ales reperul fictiv, precizia și vechimea comune propunerilor. Vocabularul și diferența dintre primire și preluare urmează [glosarul](../../../GLOSSARY.md) și [deciziile proiectului](../../../docs/adr/).
- OpenAI Codex (GPT-6.3 Astra) a creat aici interfața, textele, grafica SVG, pictogramele, reperele suplimentare, logica simulării, proba și documentația. Imaginea galeriei este o captură Chrome a interfeței locale.
- Pagina folosește HTML, CSS, SVG și JavaScript standard. Nu include cod, hărți, fonturi, seturi de date ori biblioteci terțe. Folosește fonturile disponibile pe sistem. Nu adaugă o licență separată.
- Instrumentele de probă sunt Node.js (licență MIT, module standard) și Google Chrome (licența Google Chrome), la versiunile de mai sus. Nu sunt redistribuite.
