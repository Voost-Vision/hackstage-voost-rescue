# Festivalul din macheta Atlas

Include `stage.h` după definițiile tipului `V` și ale primitivelor Atlas. Fiecare apel construiește un obiect separat, centrat în planul XY, cu baza la Z = 0 și fața spre Y negativ. Fețele se văd pe ambele părți.

| Apel | Obiect | X × Y × Z |
| --- | --- | --- |
| `stage()` | Scenă cu boltă în evantai și apus pe ecran | 5,8 × 2,2 × 2,7 |
| `canopy()` | Cort cu acoperiș în dungi | 1,5 × 1,5 × 1,35 |
| `flag()` | Steag despicat, cu soclu și catarg | 0,81 × 0,23 × 1,5 |

## Probă locală

Cu GCC 13.3.0 în C++17 și primitive temporare am verificat dimensiunile, centrarea, paleta sRGB și aria nenulă a triunghiurilor. Estimarea de 9 314 triunghiuri pentru câte un exemplar folosește 2 per patrulater, 4 per latură de cilindru, 12 per cutie simplă și 300 pentru fiecare dintre cele 4 cutii rotunjite. Proiecțiile de probă au folosit muchii drepte. Numărul efectiv de triunghiuri, iluminarea și umbrele depind de randorul filmului.

## Surse, licențe și AI

Echipa a furnizat tema, dimensiunile, paleta și interfața primitivelor. OpenAI Codex a conceput geometria fictivă și a scris de la zero codul, proba locală și acest ghid pentru Voost Rescue Mesh. Headerul folosește doar `<cmath>` din biblioteca standard C++17 și primitivele proiectului. Nu include componente, modele, imagini sau date de la terți. Nu se adaugă o licență separată în acest director.
