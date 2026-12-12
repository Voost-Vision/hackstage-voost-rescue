# Voost Rescue Mesh · EXERCIȚIU

**[Deschide prezentarea](index.html)** într-un browser local, cu JavaScript activ. Păstrează fișierele din acest director împreună. Nu trebuie instalat nimic. Nu porni un server. Pe ecran rămâne marcajul **EXERCIȚIU · SIMULARE**. Proiecția este controlată de prezentator, fără conexiune la aplicație, dispozitive sau internet.

**Aș începe cu Votul.** O persoană poate participa de pe scaun, iar răspunsul se schimbă în câteva secunde. În pauză nimeni nu vede preluarea. După reconectare o vede numai A. Ordinea urmează proba BLE consemnată de echipă. Radu alege ce păstrează. Toate trei sunt propuneri.

| Tastă | Deschidere | Ce face persoana din sală |
|---|---|---|
| **1** | **Votul** · „Ține o mână liberă pentru vot.” | Arată zero, unu sau două degete înainte să afle câți văd preluarea. La final citește B. |
| **2** | **Două voci** · „Eu sunt A, tu ești B.” | Repetă cu voce tare doar ce vede la B. La capăt, replicile se despart printr-un singur cuvânt. |
| **3** | **Plicul** · „De aici până aici e o palmă.” | Ține palmele la A și B. Radu oprește plicul la un deget de A și tace două secunde. [Recuzită](plic/plic.html) și [regie](plic/SCENA.md). |

## În sală

1. Deschide [fișa cu toate replicile scurte](fisa.html). Tipărește A4 portret, 100%, fără antet și subsol. Pentru Plicul pregătește din timp [planșa și biletul](plic/README.md). Ai și [posterul JPG](poster.jpg) sau [PNG](poster.png), ambele la 1920 × 1080.
2. Invită doar persoane care vor să joace și pot renunța oricând. Nu folosi nume, date de contact, poziții reale, fotografii ori înregistrări. În lipsa unui voluntar, joacă împreună cu un coleg.
3. Alege varianta. **N** deschide și închide replicile, gestul și intervalul pasului. Sunt vizibile și sălii pe un ecran comun. Pentru scenă ține fișa la îndemână și închide notițele.
4. Apasă **F** pentru ecran complet și, opțional, **T** la prima replică. Avansează manual prin cele șase cadre. Poți juca întreaga scenă cu hârtie și proiecție, în simulare. Cu aparate pe masă arată întâi ce scrie în aplicație și avansează numai după verificare.

| Comandă | Efect |
|---|---|
| →, spațiu, Page Down | Înainte. La ultimul cadru proiecția rămâne pe loc. |
| ←, Page Up | Înapoi. Prin Enter activezi butonul selectat. |
| T, apoi T | Pornire și pauză. La un minut timpul se oprește, fără schimbarea cadrului. Apasă T din nou pentru un minut nou. |
| 0 | Resetează și ascunde cronometrul. |
| L | Afișează „Fără răspuns nou” și blochează săgețile. Repetă L pentru revenire. Ai aceeași comandă în meniul cu semnul întrebării. |
| R, Home | Revino la primul cadru și șterge timpul. Butoanele 1, 2 și 3 reiau varianta aleasă. |

**Dacă lipsește confirmarea**, apasă **L**. Spune „Ne oprim la ce scrie pe ecran.” Citește separat A, B și numărul cazurilor. Păstrează plicul închis. Dacă o stare contrazice scena, arată diferența și încheie proba. Nu înlocui rezultatul cu finalul simulat. Cele 60 de secunde sunt un buget de scenă. Cronometrul nu măsoară latența.

## Cu cele două aparate de exercițiu

Alege „Doar Bluetooth” dacă apare opțiunea. Verifică ruta IP oprită pe ambele aparate. Pe Motorola alege „Probă cu două dispozitive”. A, B și stația sunt **trei roluri pe un singur ecran**. Pe Sunmi V2 alege „Releu”. Conexiunea este BLE fără asociere. Pornește releul cu acordul deținătorului, apoi stinge-i ecranul în fazele de livrare. Stingerea ecranului nu întrerupe legătura. Ține panoul EXERCIȚIU la vedere inclusiv când manevrezi aparatele.

Alege același reper fictiv și „M-am rătăcit” la ambele roluri. Pentru primele două variante folosește Scena Licurici, pentru a treia Arcul de Mentă. Verifică întâi formularele goale și zero cazuri. În ambele ordine, preia o singură dată **doar A**, după verificarea întreruperii.

| Moment | 1 · Ordinea probei BLE | 2 și 3 · Ordine propusă |
|---|---|---|
| Înainte de pauză | A trimite cu releul oprit. Pornește releul. A vede primirea. B încă nu a trimis. Un caz. | Cu releul pornit, trimite A și B. Ambele au primirea. Două cazuri. |
| În pauză | Oprește releul. Preia A, apoi trimite B. A vede primirea, B are livrarea neconfirmată. Un caz preluat. | Întrerupe legătura pe Motorola. Preia A. Ambele roluri au încă doar primirea. Două cazuri, unul preluat. |
| După reconectare | Repornește releul. A are preluarea, B are doar primirea. Exact două cazuri, unul preluat. | Restabilește legătura. Verifică același rezultat. Abia acum trece plicul la A. |

**Primirea** arată că alerta a ajuns la dispecerat. **Preluarea** arată că un operator și-a asumat acel caz. Niciuna nu confirmă trimiterea unei echipe sau sosirea ajutorului. La final oprește releul. „Resetare” în aplicație șterge runda de pe aparatul de exercițiu respectiv. Reia pregătirea pentru o rundă nouă. Tasta R acționează doar asupra proiecției.

## Înainte de alegerea interfeței

Urmează [ghidul cu doi voluntari](voluntari/README.md) și tipărește [fișa anonimă cu roluri decupabile](voluntari/fisa.svg). Folosește aceeași ordine a alertelor pentru toate machetele. X, Y și Z sunt variante de interfață, diferite de cele trei deschideri de scenă. Compară ce înțelege fiecare înainte de explicații. Nu folosi răspunsurile obținute după prezentare ca măsură a primei impresii. Pragurile de 10 și 30 s din ghid sunt propuneri pentru acest joc separat.

## Verificări locale · 12 decembrie 2026

- [Proba reproductibilă](verifica.mjs) deschide fișiere locale cu rețeaua oprită în Chrome, prin canale private și cu profil temporar. Testul produsului folosește [simulatorul din proiect](../../web/index.html) la baza `f969aa0775bab7f1c2aef934559643260b6e408c`. Am parcurs ambele ordini, inclusiv trimiterea fără releu, preluarea în pauză și reconectarea. În prima rundă de test am trimis și o copie A și am direcționat o confirmare A spre B. În ambele runde finalul citit separat a fost A „Preluare confirmată”, B „Primire confirmată”, stația „2 cazuri · 1 preluat”.
- Am verificat 3 variante × 6 pași × 11 dimensiuni de ecran, marcajul, stările, totalurile, tastatura, butoanele, notițele, lipsa unui răspuns, ecranul complet și resetarea. Fără depășiri orizontale sau derulare verticală la dimensiunile pe lat testate. Pe ecrane înguste poate fi nevoie de derulare. Am verificat pornirea reală a cronometrului și am simulat saltul la 60 s. Nicio cerere externă observată de pagină. Am inspectat proiecții, posterul și tipărirea virtuală pe trei pagini A4, câte una pentru fiecare material.
- **Limite.** Aici nu am folosit dispozitive fizice, public, imprimantă sau radio. Nu am măsurat durata cu oameni. Alegerea comutatorului Bluetooth de pe Motorola pentru pauza din variantele 2 și 3 rămâne o propunere. iPhone și mulțimea sunt doar simulări. Nu deducem acoperirea la festival sau funcționarea pe două telefoane de participant independente.

Pentru refacerea probelor din acest director rulează `node verifica.mjs`. Pentru regenerarea posterelor și a pachetului opțional de tipar pe HP Forge, comenzile sunt

```sh
node verifica.mjs --poster --print
pdfunite build/fisa.pdf build/plic.pdf build/voluntari.pdf build/kit.pdf
pdfinfo build/kit.pdf
```

Fișierele din `build/` sunt locale și ignorate de Git. Proiecția și materialele imprimabile în HTML sau SVG funcționează fără aceste unelte.

## Proveniență și contribuții

- Radu a transmis configurația și limitele. Ordinea fizică din Votul se bazează pe raportul local al echipei pentru versiunea `91378e4`, disponibil prin `git show dfdee0323d3b2a29ce5b9c6b93b2c7725d541dcd:docs/PROBE.md`, secțiunea despre BLE fără asociere. Raportul a apărut pe ramura produsului după baza acestei copii. Secundele de scenă sunt propuse aici.
- Documentele interne la baza indicată mai sus sunt [regulile](../../AGENTS.md), [scenariul](../../README.md), [vocabularul](../../GLOSSARY.md), [cerințele](../../docs/PROMPT.md), [primirea și preluarea](../../docs/adr/0001-primire-si-preluare.md), [alerta fără semnal](../../docs/adr/0002-alerta-fara-semnal.md), [comenzile](../../web/app.js) și [datele fictive](../../web/mesh.js). În simulator am folosit Scena Licurici cu motivul fictiv implicit. Fișa pentru voluntari folosește Podul Indigo. Nu am colectat date personale.
- OpenAI Codex, GPT-6.3 Astra, a propus variantele, a scris textele, interacțiunile, testele și ilustrațiile SVG originale și a exportat posterul din primul cadru. O încercare cu instrumentul integrat de generare de imagini nu a furnizat un fișier local. Nu am folosit un rezultat grafic extern sau un API plătit. Cele două contribuții paralele sunt [ghidul și fișa anonimă](voluntari/README.md) la `4f388a4` și [Plicul](plic/README.md) la `bce653c`. Ambele au fost integrate prin merge.
- Fără biblioteci, fonturi, seturi de date sau componente terțe distribuite cu prezentarea. Browserul alege dintre fonturile locale, inclusiv Inter Tight, Arial și familia generică sans-serif. Nu am adăugat o licență pentru proiect. Exclusiv pentru verificări și export am folosit Node.js 26.14.0 (MIT și licențele componentelor incluse), Google Chrome 158.0.8127.107 (licența Google Chrome și a componentelor Chromium), Poppler 24.02.0 (GPL), ImageMagick 6.9.12-98 (ImageMagick License), Python 3.12.3 (PSF) și Pillow 10.2.0 (HPND). Uneltele locale suplimentare sunt consemnate în ghidurile contribuțiilor.
