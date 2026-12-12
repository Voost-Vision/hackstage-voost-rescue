# Voost Rescue Mesh · galerie de exercițiu

Deschide [galeria](../index.html) direct din proiect într-un browser cu JavaScript activ. Nu este necesar un server. Păstrează structura directoarelor. Folosește meniul de sus pentru a sări la o secțiune și comanda Înapoi din browser pentru a reveni. Paginile sunt independente. Toate alertele sunt fictive. Exercițiul nu contactează serviciile de urgență.

## Un minut în simulator

1. **0–20 s** · Alege [Pornește simulatorul](../../web/index.html). Dacă ai deja o rundă, apasă **Resetare** și confirmă. Păstrează același reper fictiv pe A și B. Cu releul oprit, trimite ambele alerte. Livrarea este neconfirmată pe fiecare telefon.
2. **20–40 s** · Pornește releul. Verifică separat cele două primiri. Oprește releul și apasă **Preiau cazul A** la dispecerat. Numai operatorul vede preluarea. Citește din nou ambele telefoane.
3. **40–60 s** · Repornește releul. A vede **Preluare confirmată**, B rămâne la **Primire confirmată**, stația are două cazuri și unul preluat. Dacă răspunsul întârzie, citește ultima confirmare disponibilă. Preluarea confirmă asumarea cazului de către un operator. Sosirea unei echipe rămâne necunoscută.

Secundele sunt orientative. Simulatorul nu măsoară transmisii radio. În [dispeceratul desktop](../../desktop/index.html), alege **Test simulat** pentru exercițiul fără releu fizic. [Ghidul desktop](../../desktop/README.md) descrie separat cerințele pentru Web Bluetooth. Cele [patru concepte mobile](../../concepts/mobile/README.md), [trei concepte de dispecerat](../../concepts/operator/README.md), [laboratorul](../../lab/README.md) și estimarea din planul sălii sunt simulări.

Pe scenă alege [Votul](../live/index.html), [Două voci](scena.html#voci) sau [Plicul](scena.html#plic). Avansează cu săgeata spre dreapta. **N** deschide replicile, **L** întrerupe la lipsa unui răspuns și **R** reia proiecția. [Fișa de scenă](../live/fisa.html), [recuzita](../live/plic/plic.html) și [fișa voluntarilor](../live/voluntari/fisa.svg) rămân disponibile separat de PDF. Proiecția este controlată manual. Nu citește stările de pe aparate.

## Probe și filme

[Proba echipei pe două aparate](../../docs/PROBE.md), versiunea `fe19b40`, a folosit Motorola A → Sunmi V2 B prin BLE fără asociere, apoi B → calculator prin HTTP pe USB pentru ambele alerte. B a fost și releu. În pauza USB, [A](../../docs/probe-ble/paused-A.png) și [B](../../docs/probe-ble/paused-B.png) aveau doar primirea. După reconectare, [A](../../docs/probe-ble/after-A.png) vedea preluarea, [B](../../docs/probe-ble/final-B.png) avea doar primirea și [stația](../../docs/probe-ble/station.png) arăta două cazuri. Capturile nu sunt simultane. Pentru iOS, vezi [pornirea](../../ios/README.md) și [proba pe iPhone simulat](../../ios/UITests/README.md).

[Filmul probei](../../film/proba/README.md) combină capturi și grafică în timp comprimat. [Festival și Nocturn](../../film/cinema/README.md), [Atlas](../../film/atlas/README.md) și tururile din [studioul 3D](../../festival/README.md) sunt vizualizări. Pentru studio și macheta Atlas ai nevoie de WebGL 2. Nu deduce acoperirea radio dintr-un decor sau dintr-o probă de cameră.

## Pachetul local

Pagina încarcă doar stiluri, pictograme, miniaturi și meniul. Legăturile spre materialele generate cer fișierele din copia pregătită pentru prezentare. Aceste fișiere lipsesc dintr-o clonă Git simplă.

| Director din proiect | Fișiere deschise la cerere |
| --- | --- |
| `build/android/` | `voost.apk`, `voost-variante.apk`, `voost-sunmi.apk` |
| `presentation/live/build/` | `kit.pdf` |
| `film/proba/build/` | `voost-proba.mp4` |
| `film/cinema/build/` | `voost-festival.mp4`, `voost-nocturn.mp4` |
| `film/atlas/build/` | `voost-atlas.mp4`, `atlas.html` |
| `festival/build/` | `survol.mp4`, `parc.mp4`, `promenada.mp4`, `Voost-Rescue-Mesh-Studio-3D.zip` |

### Verificare din rădăcina proiectului

```sh
python3 presentation/kit/materiale.py --check
node --test presentation/kit/verifica.test.mjs tests/ui/simulator.test.mjs
```

[Proba galeriei](verifica.test.mjs) verifică legăturile și manifestele, imaginile, navigarea pe telefon și desktop, cele trei intrări pe scenă, fiecare dintre cele șase cadre și cei trei pași ai demonstrației pornind din galerie. [Proba simulatorului](../../tests/ui/README.md) acoperă în plus răspunsuri blocate, copii, întreruperi, reîncărcare și resetare. Ambele folosesc Chrome cu profil temporar, fără un server de prezentare. Pentru altă cale a browserului, setează variabila `CHROME`.

Într-o copie fără exporturi, testul afișează explicit ce lipsește din tabel și permite absența paginii `hall/index.html`, adusă separat la integrare. În copia completă folosește comanda de mai jos. Aceasta cere și prezența tuturor celor 13 exporturi și a planului sălii. Verifică existența și dimensiunea nenulă, fără să instaleze aplicații sau să redea filmele.

```sh
VOOST_KIT_COMPLET=1 node --test presentation/kit/verifica.test.mjs
```

### Rezultate locale · 12 decembrie 2026

În Chrome pe Linux au trecut cele 11 teste ale galeriei și cele două teste ale simulatorului. Am verificat meniul, imaginile și lățimea paginii la 320 × 568, 390 × 844, 768 × 1024, 1024 × 768, 1366 × 768 și 1920 × 1080. Am parcurs cele trei proiecții, câte șase cadre, și am reluat fiecare variantă. În demonstrația pornită din galerie am citit pe ambele telefoane simulate doar primirea în pauză, apoi preluarea pe A și doar primirea pe B. Au rămas două cazuri, unul preluat.

În această copie au fost prezente 28 din 42 de destinații distincte. Resursele declarate de pagina de pornire au însumat sub 300 KiB, separat de HTML. Cele 13 exporturi și pagina sălii lipseau din copia de lucru. Nu le-am deschis aici. Nu am folosit aparate fizice, transmisii radio, proiector ori tipar. Datele despre aparatele fizice provin din jurnalul echipei.

### Surse și contribuții

- Radu a cerut galeria offline și inventarul materialelor. La baza `19cda99d7df4bcaf97d0faa734271c9017cb35ce` a proiectului, [scenariul](../../README.md), [glosarul](../../GLOSSARY.md), [cerințele](../../docs/PROMPT.md), [primirea și preluarea](../../docs/adr/0001-primire-si-preluare.md), [alerta fără semnal](../../docs/adr/0002-alerta-fara-semnal.md) și jurnalul probelor de mai sus au furnizat vocabularul, traseul fizic și limitele. Toate exemplele folosesc numai datele fictive ale proiectului.
- OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect pagina, textele, stilurile, navigarea, ilustrațiile SVG ale festivalului, sălii și variantei Nocturn, scriptul pentru materiale, verificările și ghidul. Paleta și semnul Voost urmează [Orbită](../../concepts/mobile/orbita/index.html). Desenul din deschidere este fictiv. Miniaturile pentru Nocturn și sală sunt ilustrații, independente de fișierele finale.
- [Generatorul local](materiale.py) a produs 13 miniaturi WebP din capturi noi ale celor șapte concepte, consolei desktop în test simulat și laboratorului, precum și din posterele proiectului pentru [proba fizică](../../film/proba/poster.jpg), [Festival](../../film/cinema/poster.jpg), [Atlas](../../film/atlas/poster.jpg) și [studio](../../festival/poster.jpg). Vezi și [sursele filmului](../../film/proba/SURSE.md) și [sursele studioului](../../festival/SURSE.md). Regenerare opțională cu `python3 presentation/kit/materiale.py --mini`. Capturile pot varia în funcție de ceas, fonturi și browser.
- [Proiecția](../live/README.md) oferă trei butoane într-o singură pagină. Pentru lansarea directă din fișiere, [scena.html](scena.html) reutilizează structura [paginii originale](../live/index.html), cu baza adreselor în directorul ei și un [script](alege.js) care activează butonul ales. Stilurile, logica, [ilustrația](../live/licurici.svg) și [traseul](../live/traseu.svg) sunt cele ale proiecției. După o schimbare a structurii, `python3 presentation/kit/materiale.py` actualizează doar intrarea din kit.
- Galeria nu livrează biblioteci, fonturi ori seturi de date externe. Folosește API-urile browserului și fonturile disponibile local, în special Inter Tight, Inter și familia generică sans-serif. Miniaturile sunt imagini statice. Drepturile asupra materialelor interne rămân cele ale proiectului, fără o licență separată acordată de kit.
- Instrumente locale folosite la generare sau probe, nedistribuite cu galeria — CPython 3.12.3 și biblioteca standard (PSF License 2), ImageMagick 6.9.12-98 (ImageMagick License), Google Chrome 158.0.8127.107 (licența Google Chrome și licențele componentelor Chromium), Node.js 26.14.0 și modulele standard (MIT și licențele componentelor incluse). Testele folosesc [automatizarea Chrome a proiectului](../../tests/ui/chrome.mjs).
