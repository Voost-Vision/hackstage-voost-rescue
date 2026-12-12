# Litoralul Costinești · Beach, Please! și NIBIRU 2026

Din [modulul CAD](__init__.py), `build(s)` adaugă 418 solide în 11 grupuri `coast-*`, toate comune celor două ediții. Funcția întoarce implicit `None`. Modelul este o machetă de context la scara 1:1, în **metri**, pentru exercițiul Voost Rescue Mesh. Folosește-l pentru a compara poziții și gabarite în studio. Precizia geografică este insuficientă pentru orientare pe teren, cadastru sau execuție.

## Grilă și cote

Ordinea este `(X, Z, înălțime)`. Unghiurile cresc dinspre +X spre +Z. Conform grilei din `festival/CONTRACT.md` și `festival/geo.js` la `e55873a`, axa −Z are azimutul aproximativ 22,81°. Originea și cota 0 sunt convenții locale. Modulul lasă transformarea geografică în sarcina ansamblului.

| Grupuri | Ce se poate măsura în machetă |
| --- | --- |
| `coast-platou` | Un singur solid până la faleză, de la X = −520. Suprafață la 0, bază convențională la −9. Rămân libere incinta X [−260, 260], Z [−200, 200], rezerva nordică X [−260, 260], Z [−380, −195] și parcarea cu autocare X [−465, −333], Z [−357, 180]. |
| `coast-mare`, `coast-plaja` | Z [−500, 4700], decupaj la X = 1500 în larg. La Z = 0 marginea platoului e la X = 460, marea la X = 525. Apa este la −7. Creasta golfului ajunge la +5,80. |
| `coast-lac`, `coast-promenada` | Oglinda lacului are 72.270 m² fără canal. Canalul dintre Z = 2040 și 2060 leagă lacul de mare la −7. Promenada are 13 m pe X. Tăblierul podului ajunge la +0,924. |
| `coast-diguri` | Șase axe pornite la 10 m de linia apei spre uscat și un braț transversal de la (613, 1819) la (635, 1956). Trei trepte late de 18, 11 și 4,2 m. |
| `coast-sine`, `coast-drumuri` | Terasament lat de 5,10 m la X = −285 lângă festival, axe ale șinelor la ±0,7525 m, două peroane. Traseul feroviar se oprește în model la Z = 3720. Bulevardul are 12 m pe X. |
| `coast-obelisc` | Pivot (343, 2010), vârf la 18,50 m, deschidere de circa 5,84 m. Două ramuri și patru arce mediane, cu adâncimi de 1,70, 2,20 și 4,70 m. |
| `coast-epava` | Evangelia la (718, 163), axă la 26°. Gabarit 131,50 × 17,47 m cu ruptura de 13 m pe axă. Două fragmente, trei magazii cu fund la 4 m sub punte, două catarge în T, cabină, coș și o fâșie rămasă la pupa. |
| `coast-volume` | Volume urbane convenționale, inclusiv haltele, frontul în trepte din zona Forum și silueta cu două turle la (1099, 4498). |

`NORTH_SHORE`, `SECTIONS` și `LAGOON` fixează secțiunile comune. La nord am adăugat puncte acolo unde interpolarea liniară se îndepărta de profilul studioului. Faleza, nisipul, malurile, podul și sculptura folosesc trepte. Oglinda mării este statică. Grosimea apei și lățimea benzii turcoaz sunt alegeri grafice. Tronsoanele se pot intersecta la nodurile rutiere, la contactul digurilor cu malul și la îmbinările sculpturii. Solidele rămân piese separate.

## Surse, versiuni și drepturi

Am folosit măsurători și repere ale **acestui proiect**, sectorul `festival/sectors/terrain/` de pe `creative/nibiru`, revizia `fae744362872c9eca3b1a1432beb1111af84925f`. Se pot consulta și dintr-o copie care are altă versiune a studioului.

```sh
git show fae7443:festival/sectors/terrain/MASURATORI.md
git show fae7443:festival/sectors/terrain/NOTES.md
git show fae7443:festival/sectors/terrain/sections.js
```

- `sections.js`, `land.js`, `sea.js` și `waterline.js` dau secțiunile, lacul și axele digurilor. Transectele din `NOTES.md` provin din Zanaga și colab., ESA WorldCover 10 m 2021 v200, N42E027 ([DOI](https://doi.org/10.5281/zenodo.7254221), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), și din Sentinel-2B L2A, 10 iulie 2026, `S2B_T35TPJ_20260710T090701_L2A`, SCL 20 m și TCI 10 m ([condițiile Sentinel](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice)). Am simplificat contururile în segmente. © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. Contains modified Copernicus Sentinel data (2026).
- `MASURATORI.md`, `wreck.js` și `promenade.js` documentează cele două grupuri `photo`. Fișa folosește dimensiuni din Constanța.guide și Blue Star Line, fotografii ZIUA de Constanța publicate la 4 iunie și 5 octombrie 2026 și galeriile Tabăra Costinești și Constanța.guide. Fotografiile din octombrie nu stabilesc starea exactă a epavei în iulie. Poziția navei este reperul Mapcarta W31137490, © [contributorii OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL 1.0.
- Celelalte grupuri sunt `estimate`. `roads.js`, `town.js`, `districts.js` și tabelul de repere din `NOTES.md` susțin traseele și siluetele. Pozițiile caselor, curbele, cotele și culorile sunt aproximative. Drepturile asupra paginilor, fișelor și fotografiilor rămân la titulari. Am folosit doar valorile și observațiile consemnate în proiect. Nu am inclus rastere, fotografii, texturi sau modele externe.
- OpenAI Codex (GPT-6.3 Astra) a proiectat geometria CAD, a ales discretizarea și paleta, a scris dublul, probele și această fișă. Modulul și testele folosesc exclusiv biblioteca standard CPython 3.12.3, PSF License Version 2. Pentru măsurarea separată a diferențelor față de studio am citit funcțiile din `sections.js` cu Node.js 26.14.0 (MIT și licențele componentelor incluse).

## Verificare

Din rădăcina proiectului rulează `python3.12 -B -m unittest -v cad.coast.test_coast`. Cele opt [probe cu un dublu](test_coast.py) verifică interfața, repetabilitatea, gabaritele, contururile simple, acoperirea fără goluri sau suprapuneri a bazei, zonele rezervate și reperele. Pentru bare și cilindri, dublul folosește anvelope dreptunghiulare.

Pe 12 decembrie 2026 am comparat în plus începutul mării din solide cu `coast(z)` din `fae7443`, pentru fiecare Z întreg de la −500 la 4699. Diferența absolută pe X a fost în medie 0,153 m, maximum 1,274 m la Z = 174. Măsurarea descrie doar fidelitatea față de profilul studioului. Poziția reală a țărmului are incertitudini de ordinul zecilor de metri sau mai mari. Probele locale nu validează exporturile STEP și DXF, pe care le generează motorul ansamblului.
