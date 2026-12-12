# Proveniență și licențe

## Materialele filmului

Singurele imagini de produs sunt cele șapte PNG din [docs/probe-ble](../../docs/probe-ble/), introduse în `d74820971609dcd0f02a4c0d3a9d0f030153b2fe`. Sursa faptelor este secțiunea „Două alerte de pe două aparate, o singură preluare pe calculator” din [docs/PROBE.md](../../docs/PROBE.md#două-alerte-de-pe-două-aparate-o-singură-preluare-pe-calculator). Versiunea aplicației testate este `fe19b4012a8c8531de24231f6bb95af380ce64b9`. Capturile erau deja decupate și micșorate în depozit. Filmul mărește dreptunghiuri continue din aceste fișiere. Coordonatele se află în `PLATES` din [cadre.py](cadre.py). Textul produsului rămâne în imaginea sursă.

Radu a stabilit cerințele și proba de utilizat. OpenAI Codex a realizat aici scenariul de montaj, grafica procedurală, simbolul celor două bucle, partitura, sinteza efectelor, codul, verificările, documentația și posterul. [fibre.cpp](fibre.cpp) proiectează și luminează curbe în spațiu. [cadre.py](cadre.py) montează capturile și tipografia. [video.py](video.py) trimite cadrele către encoder. [muzica.py](muzica.py) generează local undele, zgomotul, reflexiile și cele două motive la 120 BPM cu sămânța 20261212. Nu s-au importat imagini de stoc, înregistrări, mostre muzicale, alte interfețe sau date externe. Sunetul nu provine de la aparate.

Materialele proiectului rămân sub regimul de drepturi al proiectului. Acest director nu acordă o licență separată asupra capturilor, identității sau filmului.

## Instrumente instalate local

Versiunile de referință sunt cele ale pachetelor Ubuntu din mediul de producție. Scriptul folosește instrumentele instalate și nu redistribuie fonturi, biblioteci sau executabile terțe. Textele licențelor se găsesc local în `/usr/share/doc/<pachet>/copyright`.

| Componentă și sursă | Versiune locală | Licență sau regim |
| --- | --- | --- |
| CPython, pachetul python3.12 | 3.12.3 | PSF License 2 |
| NumPy, python3-numpy | 1.26.4 | BSD-3-Clause |
| Pillow, python3-pil | 10.2.0 | HPND, licența PIL/Pillow |
| GNU FreeFont, fonts-freefont-ttf, FreeSans și FreeSans Bold | 20211204+svn4273-2 | GPL-3.0-or-later cu excepția pentru fonturi |
| GNU G++, g++-13 | 13.3.0 | GPL-3.0-or-later, excepția GCC Runtime Library pentru runtime |
| FFmpeg și ffprobe, ffmpeg | 6.1.1-3ubuntu5 | GPL-2.0-or-later în compilația cu libx264 |
| VideoLAN x264, libx264-164 | 0.164.3108+git31e19f9 | GPL-2.0-or-later |
| Tesseract OCR, tesseract-ocr | 5.3.4 | Apache-2.0 |
| tessdata_fast română, tesseract-ocr-ron | 4.1.0-2 | Apache-2.0 |
| GNU Bash, bash | 5.2.21 | GPL-3.0-or-later |
| taskset, util-linux | 2.39.3 | GPL-2.0-only |

Fonturile se citesc direct din `/usr/share/fonts/truetype/freefont/`. Verificarea SHA-256 a fișierelor folosite pentru tipografie se poate face cu `sha256sum`.

| Fișier | SHA-256 |
| --- | --- |
| FreeSans.ttf | `350badd6ab6a58e7fd7a0ea2ae0c10174941a08e1cd06b3c6010e10b3d5ae319` |
| FreeSansBold.ttf | `e0a07c1e9495262c430fde74e80daadd0b2a353eb444a47b265c62f5a5836af5` |
