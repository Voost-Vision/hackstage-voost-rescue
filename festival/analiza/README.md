# Exercițiu · Reconstrucție 3D

Studiu de perspectivă pentru filmarea decorului Voost Rescue Mesh. Fără date radio, persoane măsurate, orientare sau utilizare pentru intervenții. Reconstrucția este locală. Nu am primit planuri cotate, calibrări ale obiectivului sau măsurători la sol.

## Ce putem măsura

Cele șapte clipuri oficiale NIBIRU consultate la 12 decembrie 2026 sunt identificate prin [URL, SHA-256, dimensiuni și frecvență](inventar.json). Cele 4.393 de cadre au fost decodate și indexate, inclusiv repetițiile. Detectorul calculează variația Laplacianului în tonuri de gri, diferența absolută medie între două miniaturi consecutive și percentilele 5, 50, 95 ale codurilor de gri. Pragul 28 pentru diferența între cadre semnalează și panoramări rapide sau lumini în schimbare. Numărul rezultat nu reprezintă un număr de scene. Indicii sunt în coduri video. Expunerea, procesarea culorii și obiectivul sunt necunoscute. Citirile manuale folosesc numai cadre selectate și numai repere ale decorului.

[Survolul de pe pagina principală](https://cdn.nibiru.net/media/nibiru/events/homepage/site_clip_3_web_1.mp4) este un montaj de 456 de cadre, 30 cadre/s, 1.080 × 1.080. Îl atribuim perioadei parcului din vara lui 2026 pe baza globurilor de pe peluză, a galeriilor și a [planului](https://nibiru.net/harta). Ziua captării este necunoscută. Scena mare temporară din iulie lipsește din această vedere. Traseul și măsurătorile din aceste pagini nu se transferă automat festivalului.

1. [Calculul local](survol.py) a selectat colțuri Shi–Tomasi pe zone de decor și le-a urmărit în ambele sensuri prin flux optic Lucas–Kanade. Sunt respinse revenirile cu eroare de cel puțin 0,9 px. Orientarea pornește din matricea esențială cu RANSAC, triangulare și PnP. Ajustarea robustă comună a camerelor și punctelor păstrează o singură focală, 1.603,14 px, centru fix (540, 540), fără corecție de distorsiune sau de obturator progresiv. Pătratul poate fi un decupaj din camera originală.
2. [Cele opt camere de bază](masuratori.json) folosesc cadrele 276, 300, 318, 336, 354, 396, 420 și 444. Sunt 308 puncte și 2.117 observații. Mediana reziduurilor este 0,489 px. Cadrul 372 (12,40 s) poate servi ca pas intermediar la urmărirea optică, dar este exclus din ajustarea camerelor, a dimensiunilor și a geometriei. Poza acestei camere se recuperează cu 154 de puncte. Pe alte 154 de puncte din același cadru, mediana este 0,405 px, percentila 90 este 0,949 px, maximul este 3,09 px. Acest control verifică proiecția internă într-o singură filmare. Nu este o precizie în metri și nu validează întregul model.
3. Scara folosește condiționat un dreptunghi interior de 10 × 20 m pentru fiecare teren de padel. [Regulamentul FIP consultat, secțiunea despre teren](https://www.padelfip.com/wp-content/uploads/2023/02/2-game-regulations.pdf) indică aceste dimensiuni, serviciul la 6,95 m de fileu și fileul înalt de 0,88 m la mijloc, 0,92 m la margini. Nu avem confirmarea dimensiunilor instalate la NIBIRU. Șapte repere citite din mai multe perspective dau o similitudine unică și trei necunoscute suplimentare. Distanța între cele două terenuri rezultă 2,92 m, înălțimea peretelui portocaliu 2,67 m și frontul opus 3,78 m. O eroare de scară de 5% ar modifica proporțional toate distanțele. Cele șase intersecții ale liniilor de serviciu, omise la ajustare, se abat cu 0,93–3,75 px în cadrele 372, 420 și 444.
4. Transformarea din coordonatele terenului (u, y, v) în grila studioului este (−18,70 − u, 0,08 + y, −63,20 − v). Translația și rotația întregului bloc față de litoral sunt scenografice. Cota gazonului, orientarea nordului și originea globală au incertitudini separate. [Pozițiile camerelor](masuratori.json) conțin ochiul XYZ, ținta XYZ, unghiul vertical și înclinarea laterală în grade. La redare pe alt raport de aspect, pătratul nativ rămâne centrat.
5. [Extinderea pe durata survolului](extindere.py) pornește de la opt camere fixate. Urmărește colțuri din alte opt selecții de acoperișuri și decor, cu eșantionare mai deasă în accelerări. Ajustarea extinsă utilizează 1.171 de puncte și 13.489 de observații în 47 de perspective. Ele includ cele opt inițiale și exclud cadrul 372. O pistă din cinci este omisă la înregistrarea camerelor suplimentare și la ajustarea extinsă. Pentru [controlul fiecărei imagini](extindere.json) triangulăm pistele omise din minimum trei alte perspective și proiectăm în imaginea scoasă. Rezultă 5.654 de verificări, cu reutilizarea unor piste între verificări. Medianele pe imagini sunt între 0,40 și 2,31 px, percentilele 90 între 1,23 și 9,43 px. Aceste rezultate depind de selecția punctelor și de modelul optic. Aceeași filmare, aceleași camere de bază și suprapunerea regiunilor nu permit tratarea verificărilor ca un set independent.
6. [Citirile punctuale](repere.py) dau [zece repere suplimentare](repere.json). Am verificat a doua oară colțurile și tijele greu de distins pe decupajele mărite. Sunt verificări interne de interpretare. Colțurile acoperișurilor, centrul butucului și baza pânzelor au adâncimi diferite. Erorile de ordinul câtorva pixeli și înălțimea improbabilă de 0,76 m a centrului globului ocru sunt motive să nu folosim mecanic toate rezultatele. În special la globuri, centrul aparent al suprafeței vizibile și centrul sferei pot diferi.

## Reproducere pe Linux

Din directorul festival, într-un mediu Python local cu versiunile de mai jos, opțiunea explicită permite consultarea fișierelor publice. Programele folosesc memorie volatilă cu memfd și nu arhivează cadre, imagini, persoane sau materiale ale organizatorului. Fișierele rezultate în build/optica sunt ignorate. Pentru a compara cu rezultatele din Git se păstrează JSON-urile publicate în acest director drept intrări la extindere și la citirea reperelor.

```bash
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
python3 -B analiza/filmari.py --consulta-public
python3 -B analiza/survol.py --consulta-public
python3 -B analiza/extindere.py --consulta-public
python3 -B analiza/repere.py
for nume in inventar masuratori extindere repere
do
  diff -u "analiza/$nume.json" "build/optica/$nume.json"
done
```

Calculul depinde de versiunile bibliotecilor, de aritmetica mașinii și de păstrarea acelorași fișiere video de către organizator. Nicio cerere de rețea la vizionarea studioului. Utilitare locale de analiză, fără includerea binarelor în decor — [Python 3.12.3](https://www.python.org/downloads/release/python-3123/) (PSF), [NumPy 1.26.4](https://pypi.org/project/numpy/1.26.4/) și [SciPy 1.15.3](https://pypi.org/project/scipy/1.15.3/) (BSD-3-Clause), [opencv-python-headless 4.11.0.86](https://pypi.org/project/opencv-python-headless/4.11.0.86/) (ambalaj MIT, OpenCV Apache-2.0, FFmpeg din pachet LGPL-2.1 sau ulterior), [Requests 2.31.0](https://pypi.org/project/requests/2.31.0/) (Apache-2.0).

Drepturile tuturor imaginilor, filmelor și planurilor sunt ale titularilor. Consultare factuală, fără licență presupusă de distribuire. Codul, calculele, citirile, interpretarea, testele și documentația au fost realizate pentru proiect cu OpenAI Codex. Nu am folosit texturi sau modele extrase. Rezultatul este o propunere de decor. Nu avem o scanare geodezică sau fotometrie absolută.

## Cât de aproape ajunge iluminarea nocturnă

Filmarea publică [Activități](https://cdn.nibiru.net/assets/about/leisure.mp4) are imagini de 1.080 × 1.080 la 25 de cadre pe secundă. Păstrăm amprenta în [inventar](inventar.json). Cele două perspective sunt la 10,08 și 12,84 s. [Calculul](nocturna.py) ajustează camera pe 12 puncte ale împrejmuirii, peretelui, fileului și marcajelor. Eroarea mediană a acestor proiecții este 3,62 și 1,49 px. Maximum 13,65 și respectiv 4,87 px. O omografie separată cu opt puncte de pe planul pardoselii localizează probele pe terenul din dreapta. Zona de joc din fundal și banda fileului sunt excluse.

Fiecare celulă de 30 × 30 cm folosește o mediană pe o grilă 7 × 7. Păstrăm celulele cu cel puțin 36 de eșantioane albastre din 49 în film. Considerăm o curbă de transfer de tip sRGB și calculăm Y cu ponderile 0,2126, 0,7152 și 0,0722 după liniarizare. Normalizăm la mediana regiunii din fiecare imagine. Compresia, expunerea automată, culorile editate, optica și reflectanța suprafeței afectează toate valorile.

Opt corpuri pe stâlpi la 6,04 m luminează cele două terenuri. La distanța r, pentru un unghi θ față de ax, contribuția este proporțională cu max(0, cos θ) ridicat la o putere, înmulțit cu (6,04 / r)³. Acest ultim factor include și cosinusul incidenței pe planul orizontal. Am ajustat direcția pe două axe, exponentul, ponderea perechilor din spate și o componentă difuză pe cele 150 de celule din cadrul 252. [Parametrii și verificarea](nocturna.json) sunt comuni celor două imagini. În [studio](../fotometrie.js) evaluăm câmpul la 25 cm și interpolăm în coordonatele locale ale terenurilor. Baschetul, reflexiile verticale și scăderea luminii la fileu sunt interpretări vizuale. Planșa din Lumină reprezintă distribuția pe sol înainte de tonemapping. Reglajul este inclus în proiectul JSON.

| Medie a abaterilor absolute față de Y normalizat din film | 252 · ajustare | 321 · verificare |
|---|---:|---:|
| Celule | 150 | 240 |
| Câmp uniform la mediană | 11,17 % | 18,39 % |
| Calculul cu opt surse | 4,69 % | 7,21 % |
| WebGL cu sursele terenului oprite | 8,15 % | 12,77 % |
| WebGL cu sursele la 100 % | 5,07 % | 7,84 % |

[Proba de randare](proba.json) compară toate centrele din film, păstrate identic cu și fără proiectoare. În cadrul 321 mediana Y în film este 0,1494. În randare rezultă 0,0118 cu proiectoarele oprite și 0,1450 la reglajul de bază. Nu am eliminat zonele în funcție de culoarea rezultată în WebGL. Proba măsoară comportamentul unui singur material în două perspective ale aceleiași secvențe. Este o verificare internă, cu același sistem de înregistrare. Valorile nu descriu o precizie pentru întregul amplasament, un flux în lumeni sau o iluminare în lux.

Pentru reproducere, în directorul festival, folosește același mediu Python ca mai sus. Prima comandă scrie în build/optica doar tabele numerice. Următoarele folosesc exclusiv studioul local, cu accesul la rețea dezactivat în Chrome. Fișierele JPG sunt randări proprii. Comprimarea, placa grafică și versiunea driverului pot schimba ușor rezultatele.

```bash
python3 -B analiza/nocturna.py --consulta-public
node --test perspectiva.test.mjs fotometrie.test.mjs
SOFTWARE_GL=1 node analiza/proba.mjs
python3 -B analiza/proba.py
```
