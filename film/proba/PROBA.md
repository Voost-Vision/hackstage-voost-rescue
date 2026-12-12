# Verificarea montajului din 12 decembrie 2026

Am verificat local pe HP Forge filmul generat din sursele din `57c898b`. [Proba fizică documentată](../../docs/PROBE.md#două-alerte-de-pe-două-aparate-o-singură-preluare-pe-calculator) folosea aplicația `fe19b40`. Am controlat cele șapte capturi PNG și secțiunea respectivă prin SHA-256. Sunt aceleași materiale ca în `d748209`.

## Rezultatul vizibil pe fiecare aparat

| Moment în film | Motorola A | Sunmi V2 B |
| --- | --- | --- |
| 19 s, în timpul întreruperii USB | „Primire confirmată” și „Încă nu ai confirmarea preluării.” | „Primire confirmată” și „Încă nu ai confirmarea preluării.” |
| 31 s, după revenirea USB | „Preluare confirmată” la 12:30:39. „Sosirea ajutorului nu este confirmată.” | „Primire confirmată”. La preluarea de către operator scrie „Fără confirmare”. |

La 23 s, captura finală a consolei de pe MacBook arată două cazuri și unul preluat. A apare preluat la 12:30:16. Pentru B rămâne disponibil butonul de preluare. Momentul întreruperii și faptul că BLE a rămas conectat sunt consemnate în descrierea probei fizice.

## Verificarea fișierului livrat

Am rulat [verifica.py](verifica.py) și am inspectat vizual cadre din fiecare secvență, inclusiv tranziții, separat de sunet. Am verificat și o redare audio redusă la mono, pe segmente, pe toată durata de 38 s.

- FFprobe a identificat H.264 High 4.1, 1920 × 1080, 24 cadre/s, YUV 4:2:0 BT.709 și AAC-LC stereo 48 kHz. Ambele piste durează 38,000 s.
- Cele 912 cadre s-au decodat. Tesseract în română a citit „EXERCIȚIU” și cele două texte „Capturi din proba fizică” și „Montaj cu timp comprimat” în primul cadru. Am comparat regiunile lor cu fiecare cadru decodat. Cea mai mare eroare medie absolută pe scala 0–255 a fost 0,87 pentru marcaj și 5,14 pentru legendă.
- Am comparat 588 de regiuni în intervalele stabile cu aceleași decupaje mărite din PNG. Eroarea medie absolută maximă în tonuri de gri a fost 1,64 din 255. Verificarea exclude 7 pixeli de margine, intrarea și ieșirea din cadru. Am verificat prin OCR fragmentele decisive din toate cele șapte capturi, inclusiv rezultatul diferit pe A și B.
- FFmpeg a măsurat −14,0 LUFS integrat, cu vârf real −3,1 dBTP. Există semnal pe ambele canale în fiecare secundă.
- Am repetat exportul complet pe aceeași mașină, cu cel mult trei procesoare logice. Sumele SHA-256 au coincis pentru ambele fișiere. Alte versiuni ale bibliotecilor, fonturilor sau encoderului pot da sume diferite.

| Fișier | Octeți | SHA-256 |
| --- | ---: | --- |
| [voost-proba.mp4](build/voost-proba.mp4) | 55 374 822 | `fec08224c945a2f83d7393203034d1af7f6da29a3504548475a3e9ca72694742` |
| [poster.jpg](poster.jpg) | 862 143 | `e9e2e9818b9c890e9b69915aaa2b50f39afb523178f906e5a20d9508f3d84851` |

## Limite

Am verificat dovezile celor două telefoane în fișierele locale. Nu am refăcut proba radio, acțiunea din consolă sau întreruperea pe dispozitive. Nu am testat proiecția într-o sală. Cadrele pot fi controlate și pe [planșa locală](build/cadre.jpg), pe care scriptul o reconstruiește direct din MP4.
