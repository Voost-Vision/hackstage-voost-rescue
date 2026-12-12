# Voost Rescue Mesh · Propuneri pentru dispecerat

Deschide [galeria](index.html) direct de pe disc, cu JavaScript activ. Păstrează fișierele împreună. Galeria funcționează offline prin `file://`, fără cont, server sau instalare pentru prezentare. Cele trei propuneri sunt exerciții distincte, cu date fictive. Dispeceratul, releul și telefoanele sunt simulate în pagina deschisă.

## Cum alegi

| Propunere | Ce poate urmări operatorul |
| --- | --- |
| [Harta festivalului](harta/index.html) | La atingerea marcajului A sau B, harta mărește zona Podului Iris și evidențiază fișa aleasă. Preluarea cere o acțiune separată. |
| [Lista de alerte](lista/index.html) | Mesajele, comenzile de preluare și confirmările celor două telefoane în aceeași vedere. Tastele A și B selectează cazul, Enter îl preia. |
| [Pupitru de semnal](pupitru/index.html) | Un canal activ la un moment dat. Istoricul separă acțiunea operatorului de primirea confirmării pe telefon. |

Pentru lucru la dispecerat aș începe cu **Lista de alerte**. Fiecare mesaj are propriul buton de preluare, iar selectarea unei alerte din tastatură păstrează decizia de preluare la operator. Pentru a arăta de ce același reper poate însemna două cazuri, aș folosi **Harta festivalului**. Pentru a explica o confirmare întârziată, aș deschide **Pupitru de semnal**. Acestea sunt recomandări pentru probă. Nu am măsurat timpul de lucru al unor operatori reali.

## Demonstrație de un minut

1. Alege o variantă. Identifică alertele A și B de la același reper fictiv. Ambele telefoane arată că alertele au ajuns la dispecerat.
2. Întrerupe releul și preia doar alerta A. Verifică dispeceratul. A apare preluată, B așteaptă încă un operator. Pe telefoane, ultima confirmare rămâne primirea pentru ambele alerte.
3. Reconectează releul. Verifică separat cele două telefoane. Doar A primește confirmarea preluării. B păstrează confirmarea primirii.
4. Întrerupe și reconectează încă o dată. După retransmitere rămân exact două cazuri. Resetează exercițiul și repetă pentru B.

Folosește **Galerie** pentru a alege o altă propunere. Fiecare variantă pornește din nou cu două alerte. Trecerea între pagini nu sincronizează cazurile. Preluarea confirmă doar că un operator și-a asumat un caz. Nu indică sosirea unei echipe.

## Probe locale și limite

[Proba comună](verifica.cjs) compară [manifestul](variants.json) cu cele trei intrări ale galeriei, deschide fiecare variantă prin linkul relativ și revine la galerie. Verifică PNG-urile, absența cererilor în afara directorului, textele celor două telefoane, preluarea individuală în ambele sensuri, reconectarea repetată, numărul de cazuri și resetarea. [Capturile](capturi.cjs) se pot regenera direct din starea inițială.

Am verificat toate cele trei variante în Chrome offline la 1440 × 900 și 1280 × 720 cu mouse, apoi la 1024 × 768, 768 × 1024 și 820 × 1180 cu atingere simulată. În cele 15 combinații, am ales pe rând A și B. La fiecare încercare, numai telefonul ales a afișat preluarea după reconectare, iar după încă o reconectare au rămas două cazuri. Am verificat și marcajele de exercițiu și simulare. Imaginile de prezentare au 1440 × 900 pixeli.

Am folosit Node.js 26.14.0 și Google Chrome 158.0.8127.107 instalate local. Pentru a repeta probele din acest director cu aceleași pachete disponibile în memoria cache npm, rulează

```sh
mkdir -p build
npm install --prefix build --offline --no-save --ignore-scripts --no-audit --no-fund playwright-core@1.65.2 axe-core@4.14.1
export NODE_PATH="$PWD/build/node_modules"
node verifica.cjs --axe
node --test harta/proba.mjs
node lista/proba.mjs
node pupitru/proba.cjs
```

Variabila `CHROME` poate indica altă cale către executabil. Comanda `node capturi.cjs` rescrie numai imaginile de prezentare. Auditul opțional `--axe` verifică un subset de reguli automate în starea inițială, în timpul întreruperii după preluarea A și după reconectare. Preîncărcarea suplimentară a stilurilor de către instrument este dezactivată pentru paginile locale. Un audit automat nu dovedește accesibilitatea integrală.

Probele folosesc dimensiuni de ecran și atingere emulate. Toate transmisiile și stările telefoanelor sunt simulate. Nu am verificat aparate fizice, Bluetooth, latența, acoperirea radio, cititoare de ecran ori alte browsere. Nu se solicită localizare și nu se contactează servicii de urgență.

## Surse și contribuții

Cerințele provin de la responsabilul proiectului, din [scenariul Voost Rescue Mesh](../../README.md), [glosar](../../GLOSSARY.md), [deciziile de produs](../../docs/adr/) și [promptul proiectului](../../docs/PROMPT.md). Alertele, mesajele, orele, locurile și grafica au fost create aici pentru exercițiu. Paginile folosesc HTML, CSS, JavaScript, SVG, Canvas și fonturi de sistem. Nu includ biblioteci externe, date reale, hărți, fonturi sau imagini preluate de la terți.

OpenAI Codex (Astra 6.3) a creat pupitrul, galeria, manifestul, capturile, verificările comune și acest ghid. Doi subagenți Codex (Astra 6.3, Extra High, Fast) au realizat separat harta și lista, cu propriile teste. La integrare, Codex a ajustat etichetele accesibile ale hărții și contrastul în timpul schimbării stării releului. Detaliile se află în ghidurile pentru [hartă](harta/README.md), [listă](lista/README.md) și [pupitru](pupitru/README.md).

Instrumentele de verificare rămân separate de interfețe. Playwright Core 1.65.2 din Microsoft Playwright (Apache-2.0) și axe-core 4.14.1 de la Deque Systems (MPL-2.0) provin din memoria cache npm locală. Scriptul de captură a folosit Pillow 10.2.0 din pachetul local python3-pil (licența HPND) pentru a reduce paleta imaginii hărții sub pragul de 500.000 de octeți.
