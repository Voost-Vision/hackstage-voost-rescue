# Costinești 2026 · planșele de urbanism pentru CAD

**[Planșa NIBIRU, pagina 3 din 62](https://primariacostinesti.ro/storage/2026/02/ANUNT-1.pdf#page=3)** se citește rotită 90° spre dreapta. Agorapolis a desenat zonificarea, limitele de construire și trei profile stradale. **201.413 m²** este suprafața studiată în propunerea preliminară. Limita gardului din iulie, amprentele executate ale clădirilor, pozițiile scenelor și inventarul de coordonate al întregului parc rămân neconfirmate.

## Ce indică primăria

- [11 februarie 2026](https://primariacostinesti.ro/2026/02/17209/) · [intenție, p. 1](https://primariacostinesti.ro/storage/2026/02/2061.pdf). Aviz de oportunitate 1865/10.02.2026. Inițiator NIBIRU Real Estate. În Costinești apar **114173, 106994, 114172, 114174**, drumul **DE 314/24** și un teren în curs de transfer fără număr precizat.
- [25 februarie 2026](https://primariacostinesti.ro/2026/02/anunt-intentie-puz-reglementare-servicii/) · [consultare, p. 1](https://primariacostinesti.ro/storage/2026/02/ANUNT-1.pdf#page=1). Deși titlul paginii web repetă „intenție”, PDF-ul anunță consultarea propunerilor preliminare între 25 februarie și 21 martie. Aceiași identificatori și același aviz. [Pagina 5](https://primariacostinesti.ro/storage/2026/02/ANUNT-1.pdf#page=5) dă totalul. Planșa arată 114173 la vest, 114172 la est și 114174 la nord de DE 314/24. Nu am identificat sigur conturul separat al lui 106994.
- [HCL 44/30.06.2026, anexa 1, p. 7, poziția 12](https://primariacostinesti.ro/storage/formidable/77/HCL-44-1.pdf#page=7) · DE 314/24 are identificatorul 110700 și suprafața măsurată de **1.705 m²**. Inventarul privește drumul. Porțiunea inclusă în PUZ nu are aici o suprafață distinctă. Nu adăuga această valoare la total. Pe p. 16, 115871 de 6.564 m² este alt imobil.

### Cote și suprafețe propuse

[Planșa, p. 3](https://primariacostinesti.ro/storage/2026/02/ANUNT-1.pdf#page=3) și [bilanțul, p. 61](https://primariacostinesti.ro/storage/2026/02/ANUNT-1.pdf#page=61) concordă. 181.908 + 4.500 + 15.005 = **201.413 m²** sau **20,1413 ha**. [Valorile pentru import](zone.csv) sunt pe unități teritoriale de referință, fără corespondență directă cu suprafața fiecărui lot. În tabelul original trei antete spun „existent”. Am folosit maximele explicite din textul de la [p. 21](https://primariacostinesti.ro/storage/2026/02/ANUNT-1.pdf#page=21) și p. 61.

| Zonă | Teren (m²) | POT max. | CUT max. | Parcelă minimă (m²) | Front minim (m) | Retrageri minime din text (m) | Pagini PDF |
|---|---:|---:|---:|---:|---:|---:|---|
| FTA · turism și agrement | 181.908 | 40% | 1,2 | 2.000 | 30 | 5 | 23–25 |
| CI1_M · comerț și servicii turistice | 4.500 | 60% | 1,8 | 900 | 20 | 3 | 31–33 |
| CI2_M · servicii turistice | 15.005 | 40% | 1,2 | 900 | 20 | 3 | 47–49 |

POT limitează ponderea amprentei construite. CUT raportează suprafața desfășurată la teren. Gradul maxim de ocupare incluzând suprafețe mineralizate este 60%, 70%, 60% în ordinea din tabel. Minimul de spațiu verde la sol este 40%, 30%, 40% (pp. 27, 42, 57).

- Retragerile generale privesc aliniamentul, limitele laterale și limita posterioară. Pe p. 3 apar local și **10,00 m** în FTA și **5,00 m** lângă fronturile cu retragere generală de 3 m. Pagina 14 trimite la planșa U2. Păstrează diferențele locale. O retragere nu măsoară lățimea unei străzi.
- În cele trei zone, regulamentul propune acces de minimum **4 m**, minimum **4 m** între clădiri permanente pe aceeași parcelă și cel mult **P+2, 11 m** de la terenul amenajat până la cornișă sau atic. Vezi pp. 23–25, 32–33, 48–49. La [pp. 24–25](https://primariacostinesti.ro/storage/2026/02/ANUNT-1.pdf#page=24) apar excepții pentru construcțiile temporare permutabile și pentru instalații de divertisment, inclusiv roata panoramică. Nu dimensiona roata sau scena după cei 11 m.
- Pe p. 3 se disting trei suprafețe CI1_M spre str. Emil Costinescu (profil B–B′) și patru CI2_M spre str. Henri Coandă (profil A–A′). C–C′ traversează DE 312 și calea ferată. Cifrele mici din profile și scara tăiată la baza scanării nu permit o citire sigură.

## Cum se poate alinia planșa

[Reperele](repere.csv) sunt citiri vizuale în pixeli, aproximative. Am folosit Poppler 24.02.0, `pdftoppm -singlefile -r 300`, fără decupare, pe p. 1 din 11 februarie (2.481 × 3.508 px) și cu `-f 3 -l 3` pe p. 3 din 25 februarie (după rotire la dreapta, 3.508 × 2.481 px). Originea se află în colțul de sus din stânga după orientare. Axele u și v cresc spre dreapta și în jos.

[Verificarea](verifica.py) citește coordonatele lotului 114172 din `cad/geo/114172.csv` sau din commit-ul local `7c54c31` al acestui proiect. Controlează suma suprafețelor și amprentele fișierelor de zone, repere și coordonate. Numerele corespund inventarului Stereo 70 din [memoriul din martie, pp. 14–15](https://www.ziuaconstanta.ro/images/stories/2026/03/31/nibiru-real-estate-srl-lidl-memoriu.pdf#page=14). Am asociat colțuri după formă, pe mijlocul liniilor vizibile. Scanările nu tipăresc numerele punctelor.

Am ajustat separat fiecare imagine pe punctele **1, 9, 25, 32, 51, 62**. Pentru o pereche (u, v), în metri Stereo 70, calculul este `E + iN = b + a × (u − iv)`. Scriptul afișează coeficienții a și b. Celelalte 13 puncte numerotate sunt excluse din ajustare.

| Scanare | m/px | Eroare medie pătratică pe 13 puncte | Eroare maximă | Coarda NV–SV |
|---|---:|---:|---:|---:|
| 11 februarie, p. 1 | 0,458152 | 0,790 m | 1,266 m la 33 | 498,0 m |
| 25 februarie, p. 3 | 0,339451 | 0,865 m | 1,255 m la 55 | 498,6 m |

Cele șapte repere fără număr compară numai cele două scanări. NV și SV sunt capetele laturii vestice a zonei desenate, N este colțul de nord-est al benzii 114174, S este colțul vestic al celui de-al doilea front CI2_M dinspre vest la Henri Coandă. A și C marchează intersecția secțiunilor cu limita studiată. „est” este colțul de sud-est al frontului traversat de B–B′. Acest colț se află dincolo de punctul 15 al lotului 114172, deci a rămas în afara ajustării.

Diferențele dintre scanări la aceste șapte repere sunt **1,190–3,736 m**. Cele două desene pot avea aceeași bază. Toate punctele cu coordonate sunt pe un singur lot din est. Am verificat separat calculele cu o matrice reală cu patru necunoscute în NumPy. Rezultatele coincid la precizia din tabel. Abaterile nu măsoară precizia pe teren și nu garantează precizia în vest. Folosește alinierea numai pentru comparații în CAD.

## Alte acte și limitele identificării

**Beach, Please! 2026.** [Protocolul din 27 aprilie](https://primariacostinesti.ro/storage/formidable/77/HCL-26-1.pdf#page=3) și [HCL 47 din 7 iulie, pp. 2–3](https://primariacostinesti.ro/storage/formidable/77/HCL-47-1.pdf#page=2) identifică Urban Nights. Hotărârea aprobă evenimentul din 8–12 iulie și regimul temporar de circulație. Anexa 1 are 16 repere pe harta de circulație, fără cote pentru incinta festivalului. În zona Epavă, art. 1 la p. 1 din dispozițiile [90](https://primariacostinesti.ro/storage/formidable/83/D-90-1.pdf), [99](https://primariacostinesti.ro/storage/formidable/83/D-99-1.pdf) și [104](https://primariacostinesti.ro/storage/formidable/83/D-104-1.pdf) menționează aceleași străzi Emil Costinescu și Henri Coandă pentru 8–12 iulie, 16–20 iulie și 1–14 august. Sunt restricții comerciale. Perimetrele evenimentelor pot diferi.

**CF 109148 Costinești.** [Extrasul din 16 septembrie, pp. 19–21](https://www.cjc.ro/dyn_doc/Hotarari/Proiecte/2026/Sedinta_20_din_27.11.2026/354.pdf#page=19) menționează NIBIRU Real Estate și arată **1.000 m²** la cadastral 507/17. [HCJ 345/27.11.2026, art. 1, p. 2](https://www.cjc.ro/dyn_doc/Hotarari/2026/345.pdf#page=2) confirmă suprafața și lotul 314/25/17, pentru neexercitarea preempțiunii. [Memoriul din martie, pp. 1–2](https://www.ziuaconstanta.ro/images/stories/2026/03/31/nibiru-real-estate-srl-lidl-memoriu.pdf) folosește **500 m²** într-o alipire propusă la 114172 (53.719 + 500 = 54.219 m²). Nu există aici coordonate pentru acea porțiune sau confirmarea alipirii. Păstrează conturul inițial al lotului 114172 separat.

**Tuzla.** [CU 216/07.11.2025, p. 18, rândul 214](https://www.cjc.ro/dyn_doc/urbanism/2025/CU/CU-2025.pdf#page=18) menționează Global Record Group și un PUZ fără număr de lot. [Proiectul 87/20.11.2026, pp. 1–2](https://www.primaria-tuzla.ro/images/ProiecteHotarare/DocumentatieInitiala/PH%2087.pdf) privește Global Records Group și lotul 1, CF 112605 Tuzla, 5.713 + 6.045 = 11.758 m². [Registrul Tuzla](https://www.primaria-tuzla.ro/6-monitorul-oficial-local/6-3-hotararile-autoritatii-deliberative/6-3-1-registrul-pentru-evidenta-proiectelor-de-hotarari/details/14/157) marchează donația propusă drept respinsă. Am exclus ambele înregistrări din aliniere.

### Acoperirea căutării din 12 decembrie 2026

Am căutat și după Artmob, Global Record(s), NIBIRU Real Estate, Urban Nights și identificatorii de teren. Nu am găsit o confirmare a aprobării acestui PUZ sau o planșă de execuție identificabilă în registrele publice consultate. Acoperirea lor e parțială.

- [Urbanism Costinești](https://primariacostinesti.ro/directii-si-servicii/urbanism/) trimite la PUG. Am verificat și [anunțurile](https://primariacostinesti.ro/post-sitemap.xml) și [registrele consiliului local](https://primariacostinesti.ro/monitorul-oficial-local/hotararile-autoritatii-deliberative/). În lista HCL 2026 am văzut 1–84 și 86–88 până la 2 decembrie. Nu am găsit aici o listă completă de autorizații locale.
- [Tuzla, urbanism și cadastru](https://www.primaria-tuzla.ro/acasa/compartimente/urbanism-cadastru?layout=table) indica zero documente la PUZ și la situația cererilor de autorizare. Am verificat și [registrele deliberative](https://www.primaria-tuzla.ro/6-monitorul-oficial-local/6-3-hotararile-autoritatii-deliberative/6-3-2-registrul-pentru-evidenta-hotararilor-ale-autoritatii-deliberative-3).
- Consiliul Județean Constanța · [hotărâri](https://www.cjc.ro/sectiune.php?s=286), [proiecte](https://www.cjc.ro/sectiune.php?s=285), [certificate](https://www.cjc.ro/sectiune.php?s=262) și [autorizații](https://www.cjc.ro/sectiune.php?s=261), inclusiv căutare în listele de certificate și autorizații din 2023–2025. În 2026, ultimele poziții vizibile în PDF-uri erau [CU 204/27.05](https://www.cjc.ro/dyn_doc/urbanism/2026/CU/CU-2026.pdf#page=19) și [AC 66/08.10](https://www.cjc.ro/dyn_doc/urbanism/2026/AC/AC-2026.pdf#page=25). AC 49/18.06 de la p. 18 privește centrul comercial din Tuzla.

## Reproducere și proveniență

Din rădăcina proiectului, prima comandă rulează offline. A doua recitește în flux fiecare PDF oficial din [inventarul cu URL, pagini, statut și SHA-256](surse.csv). O schimbare a unui registru poate modifica amprenta. Compară vizual cotele pe paginile indicate.

```sh
python3 -B cad/urban/verifica.py
python3 -B cad/urban/verifica.py --surse
```

OpenAI Codex (GPT-6.3 Astra) a căutat documentele, a citit și verificat valorile, a măsurat pixelii și a scris verificarea și această fișă. Nu sunt incluse scanări, copii ale planșelor sau biblioteci externe. Nu presupunem drept de redistribuire. Pentru memoriul din martie am folosit referința și inventarul deja verificate în proiect la `7c54c31:cad/geo/README.md`.

Verificarea folosește biblioteca standard CPython 3.12.3 (PSF License Version 2) și Git 2.43.0 (GPL-2.0) dacă lipsește inventarul local. Pentru consultare și control am folosit local Poppler 24.02.0 (GPL-2.0 sau ulterior), Tesseract 5.3.4 cu limba română și Requests 2.31.0 (Apache-2.0), Pillow 10.2.0 (HPND) și NumPy 1.26.4 (BSD-3-Clause).
