# Cât de aproape sunt cele două scene de imaginile din 2026?

**Exercițiu · Reconstrucție 3D** · Voost Rescue Mesh · 12 decembrie 2026

Comparăm proiecții în pixeli. Fixăm [geometria inițială](referinta-76b3792.json) din `76b379246089aff20414ec0548b1bca43dd947ef` și măsurăm [vârfurile modelului local](repere.mjs). Pentru fiecare pereche imagine–model căutăm camera care aliniază aceleași repere. Pe alte puncte, măsurăm cât greșește proiecția. Cotele rămân estimări de decor.

## Cum se repetă

În directorul sectorului, cu Three.js 0.180.0 instalat conform [contractului](../../CONTRACT.md), rularea este locală. Pe HP Forge am fixat procesul pe nucleul 6.

```sh
nice -n 17 taskset -c 6 node comparatie.mjs
nice -n 17 taskset -c 6 node comparatie.mjs --json
nice -n 17 taskset -c 6 node comparatie.mjs --sensibilitate
nice -n 17 taskset -c 6 node --test --test-concurrency=1 *.test.mjs
```

Prima comandă raportează erorile pe grupe. A doua afișează focala, poziția și rotațiile rezolvate, măsurarea, proiecția, diferența cu semn și norma pe fiecare punct. A treia repetă calculul cu focala schimbată cu ±20%. `node repere.mjs` scrie la ieșirea standard vârfurile locale. În primul commit al probei, înainte de schimbarea scenei, `node repere.mjs | cmp - referinta-76b3792.json` verifică identitatea cu baza. Datele se rotunjesc la cinci zecimale de metru pentru stabilitate între rulări. Precizia fizică este mult mai mică.

## Cadre oficiale

Am consultat vizual materialele publice NIBIRU în memorie. Pentru reverificare sunt date dimensiunile native și primii 16 digiți hexazecimali SHA-256 ai răspunsului HTTP pentru imagine sau MP4. Fișierele pot fi înlocuite de editor. Fotografiile provin din selecția 2026 de pe [pagina organizatorului](https://nibiru.net/) și din galeriile retrospective [Nebula X](https://nibiru.net/event/nebulax-2027), [Retrograde](https://nibiru.net/event/retrograde-2027) și [Rock Days](https://nibiru.net/event/rock-days-2027). Paginile promovează și 2027. Din ele folosim numai fotografii din `recap-2026`. Clipurile au fost vizionate din [pagina principală](https://nibiru.net/) și din [prezentare](https://nibiru.net/despre). Ele completează fotografiile. Zilele exacte de înregistrare și identitatea echipamentelor între seri rămân necunoscute.

| Cadru, URL și SHA-256 scurt | Pixeli | Y presupus, m | Rol |
| --- | --- | ---: | --- |
| [Nebula X](https://cdn.nibiru.net/assets/events/recap-2026/nebulax/nebulax-02.webp) `62852d4604a8036b` | 1600 × 1066 | 1,8 | Alegerea proporțiilor Arenei. Benzile și discul sunt aproape albe, conturul exterior e bronz deschis. |
| [Retrograde](https://cdn.nibiru.net/assets/events/recap-2026/retrograde/retrograde-04.webp) `6e684f5034c42aa8` | 1600 × 1198 | 22 | Alegerea adâncimilor. Fațada e văzută oblic de sus, se disting coturile și retragerea discului. |
| [Rock Days](https://cdn.nibiru.net/assets/events/recap-2026/rockdays/rockdays-04.webp) `18bc211f65f70a53` | 1600 × 1198 | 14 | Verificare din alt unghi, inclusiv capătul din stânga jos. |
| [Front](https://cdn.nibiru.net/media/nibiru/events/nibiru-arena-real-2026.webp) `ee5cccb82f4557d3` | 2100 × 900 | 1,8 | Verificare frontală. Fumul ascunde o parte din disc și întoarceri. |
| [Arena](https://cdn.nibiru.net/media/nibiru/events/homepage/NIBIRU_ARENAf_compressed.mp4) `51a907eb00756393` | 1080 × 1080 | 3,5 | Verificare dificilă la 00:06,000, cadrul 144 la 24 cadre/s. Capetele din dreapta ies din cadru. |
| [Promenada](https://nibiru.net/promenada/recap-2026/promenada_07_drone_night_lasers.webp) `3460a25f478256a3` | 1400 × 1048 | 12 | Alegerea proporțiilor Scenei Centrale. Turnuri, ecrane de jos, semicerc lateral și fronton. |
| [Centrală](https://cdn.nibiru.net/assets/about/divertisment.mp4) `9c1520643c27d1a2` | 1080 × 1080 | 1,7 | Verificare de jos la 00:09,000, cadrul 225 la 25 cadre/s. Se disting și emblema circulară și luminile de sub grindă. |

Numărăm de la cadrul zero, cu începutul ambelor piste video la 0 s. Marcajul se referă la începutul montajului. În selecția FFmpeg am folosit `select=eq(n\,144)`, respectiv `select=eq(n\,225)`, fără redimensionare pentru măsurători. Pentru comparația de aspect am consultat și [Nebula X, detaliu](https://cdn.nibiru.net/assets/events/recap-2026/nebulax/nebulax-04.webp), [K-Pop Days](https://cdn.nibiru.net/assets/events/recap-2026/kpop/kpop-05.webp) și [Galaxia](https://cdn.nibiru.net/assets/events/recap-2026/galaxia/galaxia-03.webp). Se văd o ramă groasă în trepte, o bordură metalică, corpuri individuale în jurul ecranului și turnuri laterale ajurate.

## Cum am citit și proiectat

- [Citirile](cadre.mjs) sunt proprii, la pixel întreg. Originea este colțul de sus din stânga, u crește spre dreapta, v în jos. Am mărit decupaje peste o grilă, am urmărit muchia zonei luminoase și am verificat tranzițiile de culoare pe rânduri sau coloane. Am evitat umbrele siluetelor și reflexiile. Unde lumina se pierde în fum, o muchie prelungită până la intersecție poate deplasa colțul cu mai mulți pixeli. Pe conturul arcului am exclus reflexele greu de separat de lămpi.
- În codurile de patru caractere, `L/R` indică partea din imagine. La Arenă `0/1/2` numără benzile de jos în sus, `O/K/I` sunt capătul exterior, cotul și capătul dinspre disc. La Centrală `P/S/M` sunt turnul portalului, turnul secundar și monitorul lat, `O/I` indică exteriorul și interiorul. Ultima literă `T/B` arată sus sau jos. `LA/RA` sunt capetele frontonului. `D` și `C` desemnează discul LED și coroana, urmate de direcția limitei `L/R/T/B`. Forma compactă a fiecărui inel din referință este `[rază X, rază Y, centru Y, Z]`, cu centrul X nul.
- Camera folosește axele locale ale fiecărei scene. +Z privește publicul, X crește spre dreapta spectatorului, Y urcă de la pavaj. În [calcul](comparatie.mjs), `pose` și estimarea inițială `start` sunt `[X, Z, unghi Y, unghi X, unghi Z]`, metri și grade. Scădem poziția camerei, apoi aplicăm rotațiile spre axele camerei în ordinea Y, X, Z. Proiecția este `(lățime/2 − f·x/z, înălțime/2 + f·y/z)`, pentru z negativ. Presupunem pixeli pătrați, centrul optic la mijloc, distorsiune nulă și `f = 0,8 × lățime` în pixeli. Înălțimile din tabel sunt ipoteze alese după tipul vederii. Aceste constrângeri reduc ambiguitatea dintre înclinare și înălțimea scenei. Decupajele și obiectivele reale sunt necunoscute.
- Rezolvăm cinci parametri prin cele mai mici pătrate cu amortizare adaptivă, derivate numerice, maximum 100 de pași. Lista `anchors` cuprinde opt colțuri exterioare ale benzilor din mijloc și de sus, respectiv șase colțuri ale celor doi piloni centrali. În MP4-ul Arenei folosim patru colțuri exterioare din stânga și opt coturi. Recalculăm independent camerele ambelor versiuni cu aceleași ipoteze, porniri și puncte. Discul, coroana și conturul arcului nu intră în rezolvarea camerelor.
- RMSE este rădăcina mediei pătratelor erorilor pe grup. Pentru colțuri folosim distanța euclidiană în imagine. Pentru fiecare tangentă la disc sau coroană folosim diferența pe o singură axă între limita observată și extremul celor 108 vârfuri proiectate. Pentru fiecare citire a arcului folosim distanța minimă până la linia frântă proiectată. Comparația privește forma geometrică, fără eliminarea muchiilor acoperite de obiecte din față. Grupurile se raportează separat.
- Folosim punctele din afara calibrării camerei și pentru alegerea geometriei în Nebula X, Retrograde și Promenada. Celelalte imagini sunt probe de dezvoltare, văzute în timpul lucrului. Rezultatele nu reprezintă o evaluare oarbă. Lipsesc un reper metric măsurat pe teren, parametrii reali ai obiectivelor și o vedere frontală datată care să confirme că Essence și Centrala sunt fizic identice.

## Proveniență și contribuție

Drepturile asupra materialelor consultate rămân la titulari. Nu presupunem permisiune de redistribuire. Păstrăm numai URL-uri, amprente scurte de fișiere și măsurători numerice ale decorului. Niciun cadru, material al organizatorului, identificator sau poziție de persoană reală nu intră în sector.

OpenAI Codex a consultat și măsurat cadrele, a propus ipotezele, a scris calculele, datele de probă și documentația. Vizionarea și calculele exploratorii în memorie au folosit [Python 3.12.3](https://www.python.org/downloads/release/python-3123/) (PSF), [Requests 2.31.0](https://pypi.org/project/requests/2.31.0/) (Apache-2.0), [Pillow 10.2.0](https://pypi.org/project/pillow/10.2.0/) (HPND), [NumPy 1.26.4](https://pypi.org/project/numpy/1.26.4/) (BSD-3-Clause) și [FFmpeg și ffprobe 6.1.1](https://ffmpeg.org/) (pachetul Ubuntu 6.1.1-3ubuntu5, GPL-2.0 sau ulterior). Proba livrată folosește [Node.js 26.14.0](https://nodejs.org/) și [Three.js 0.180.0](https://www.npmjs.com/package/three/v/0.180.0) (MIT). Fără servicii, active externe sau dependențe noi în produs.
