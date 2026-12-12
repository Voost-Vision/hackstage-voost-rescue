# Exercițiu · Reconstrucție 3D

Unealtă locală pentru verificarea vizuală a decorului. Radu poate confrunta o observație cu filmarea identificată prin SHA-256, numărul cadrului și timpul lui. Pentru acest instrument nu am folosit filmări reale. Consultarea publică separată a surselor se află în [fișa video](../evidence/NOTES.md).

## Utilizare

Din rădăcina proiectului, pentru un singur fișier furnizat explicit în `festival/build/`, ignorat de Git, rulează

```sh
python3 -B festival/sectors/frames/frames.py --autorizat --editie festival festival/build/filmare.mp4
```

Folosește `--autorizat` numai pentru o filmare proprie sau cu acord pentru analiză și planșe locale. Acordul este declarat de utilizator. Furnizează imagini ale decorului fără persoane reale. Unealta nu identifică și nu anonimizează oameni. Păstrează toate rezultatele local.

Sunt acceptate căi directe pentru MP4, M4V, MOV, MKV și WebM. Nu se caută alte fișiere. FFmpeg deschide doar protocolul local `file`, cu tipul containerului impus. Exemplul folosește varianta `festival`. Pentru parc folosește `--editie park`. Dacă lipsește această opțiune, ediția rămâne necunoscută.

La fiecare rulare, terminalul indică un director nou `festival/build/cadre-…/`. Fișele completate anterior rămân intacte.

- `index.csv` conține câte un rând pentru fiecare cadru decodat din primul flux video, începând cu 0. Timpul de prezentare în secunde se obține înmulțind `pts` cu `baza_timp_s`. Timpul relativ scade momentul primului cadru și se rotunjește la milisecundă. Pentru timpi afișați identic folosește numărul cadrului.
- `plansa-01.png` și paginile următoare prezintă până la nouă imagini fiecare, în ordine cronologică. Sub fiecare imagine apar minutele, secundele, milisecundele și numărul cadrului. Fiecare planșă indică primele 12 cifre hexazecimale din SHA-256.
- `fisa.md` include amprenta completă, legături la planșe și tabele pentru `terrain`, `main`, `arena`, `street`, `rides` și `edge`. Pentru fiecare reper notează raportul observat, baza estimării, un alt unghi, incertitudinea și ce trebuie verificat în decor. Aplică [convenția sectorului](../../CONTRACT.md) în metri, Y sus, cu −Z la azimutul de 22,81° după calibrare. Fără o scară justificată, păstrează doar raportul vizibil.

Pentru a compara exact două cadre din index, adaugă de exemplu `--limita 2 --cadru 1 --cadru 4`. Limita se aplică numai planșelor și permite 1–36 cadre. Selecția manuală are prioritate. Poți relua analiza pentru alte cadre.

## Metodă și limite

Prima trecere măsoară fiecare cadru la 96 × 54 pixeli în tonuri de gri. FFmpeg furnizează timpii la aceeași trecere, inclusiv pentru intervale variabile. Python sortează descrescător după media pătratelor Laplacianului discret cu patru vecini. Păstrează automat scoruri de cel puțin 4 și cere o diferență absolută medie de cel puțin 12 din 255 între luminanțele pe 16 × 9 blocuri și fiecare imagine deja aleasă. Dacă nicio imagine nu trece pragurile, rămân indexul și fișa.

A doua trecere extrage doar selecția pentru planșe, cu proporțiile păstrate în ferestre de 480 × 270 pixeli. Memoria pentru scoruri și semnături crește cu numărul de cadre. Python rulează secvențial, cu un singur proces FFmpeg la un moment dat, configurat cu un fir pentru decodare, filtrare și codare.

Pragurile sunt euristici. Zgomotul și textele pot obține scoruri mari. Schimbările mici sau exclusiv de culoare pot trece neobservate. Selecția nu garantează acoperirea tuturor sectoarelor. Unealta nu calculează poziții sau dimensiuni 3D. Nu au fost testate filmări reale, schimbări de rezoluție în același flux ori toate combinațiile de containere și codecuri.

## Probă proprie

```sh
python3 -B festival/sectors/frames/test_frames.py -v
```

Cele cinci teste folosesc fișiere temporare sub `festival/build/` și își curăță rezultatele.

- MKV sintetic cu început la 2 s și salt de 60 s. Dintre cinci cadre, selecția păstrează muchiile clare din cadrele 1 și 4 la 00:00.250 și 01:01.000. Proba verifică și ordinea pixelilor pe planșă, prezența titlului, a legendelor și fișa.
- MP4 vertical 180 × 320 cu cadre B, 45 de cadre la 30000/1001 cadre/s, ultimul la 00:01.468.
- Zece selecții manuale pe două pagini și păstrarea unei fișe completate la reluare.
- Filmare neagră fără selecție automată și refuzul unui număr de cadru inexistent.
- Refuz fără acord, în afara directorului permis, pentru legătură simbolică și pentru fișier invalid.

## Surse și contribuții

| Sursa locală | Versiune sau ediție | Licență și utilizare |
|---|---|---|
| Contractul proiectului | festival și park 2026 | Convenții interne pentru sectoare și coordonate. Nicio măsurătoare importată. |
| CPython, pachet Ubuntu python3.12 | 3.12.3 | PSF License Version 2, numai biblioteca standard |
| FFmpeg, pachet Ubuntu ffmpeg | 6.1.1-3ubuntu5 | GPL-2.0-or-later conform `ffmpeg -L`, executabil local pentru video, planșe și generarea de probe |
| DejaVu Sans, fonts-dejavu-core | 2.37-8 | Bitstream Vera, modificări DejaVu în domeniul public. Fontul local este folosit de drawtext. |
| x264, libx264-164 | 0.164.3108+git31e19f9-1 | GPL-2.0-or-later, numai pentru codarea probei MP4 cu testsrc2 |
| OpenAI Codex | sarcina curentă | A scris aici unealta, probele, formele sintetice și documentația. Fără date externe, filmări reale sau componente redistribuite. |
