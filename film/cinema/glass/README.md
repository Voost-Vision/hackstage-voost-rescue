# Voost Rescue Mesh · Ecranele din simularea 3D

Instalează local Python 3, Pillow și Liberation Sans dacă lipsesc. Rulează cele două comenzi din `film/cinema/`.

```sh
python3 glass/screens.py build/screens
python3 glass/check.py
```

Prima comandă generează nouă PNG-uri în `build/screens/`. A doua verifică fișierele și scrie planșele de control în `build/glass-check/`. Ambele comenzi rulează secvențial, fără rețea. Directorul `build/` este ignorat de Git.

## Integrare în film

Aplică texturile RGB pe toată suprafața ecranului. Decupează colțurile telefoanelor în scenă la raza de 60 px din textura de 600 × 1200 px. Monitoarele au 1440 × 900 px. Coordonatele se măsoară din stânga sus, cu axa verticală în jos.

| Acțiune | Textură | Centru (x, y) | Dimensiuni |
| --- | --- | --- | --- |
| Trimite alerta | `start.png` | **(300, 800)** | 512 × 140 px |
| Preia A | `desk.png` | **(380, 720)** | 512 × 140 px |

Fiecare ecran poartă marcajul „EXERCIȚIU”. Păstrează în montaj marcajul permanent „EXERCIȚIU · SIMULARE 3D”. Pentru titlu, `mark.png` conține doar simbolul celor două unde, la 512 × 512 px RGBA, pe fond transparent.

| Moment | Texturi |
| --- | --- |
| A inițiază alerta la Arcul de Safir, fără semnal mobil | `start.png` → `wait.png`. Fără releu, ambele confirmări lipsesc. |
| Telefonul unui voluntar transmite prin Bluetooth, fără asociere | `relay.png`. Nu afișează indicativul, reperul sau conținutul alertei. |
| Dispeceratul a primit ambele alerte | `desk.png` pe monitor, `received.png` pentru A și `second.png` pentru B după confirmarea primirii. |
| Operatorul preia doar A | Treci la `assigned.png`. Lasă A pe `received.png` până când îi revine confirmarea preluării, apoi treci la `taken.png`. B rămâne pe `second.png`. |

## Verificări și limite

Am verificat vizual cele șase telefoane la 300 × 600 px, cu colțuri decupate, cele două monitoare la 720 × 450 px și simbolul pe indigo. Am verificat centrele celor două butoane pe imaginile generate. În planșe se disting literele A și B, textele cu diacritice, stările și cele două confirmări.

`check.py` a verificat dimensiunile, modurile de culoare, centrele butoanelor, transparența simbolului și indicatorii primirii și preluării. Între cele două imagini ale dispeceratului, panoul B rămâne identic pixel cu pixel. Dintre telefoane, numai A în `taken.png` are ambele bife.

Proba este grafică, pe imagini statice. Nu măsoară transmisia Bluetooth, livrarea confirmărilor pe dispozitive sau lizibilitatea după perspectivă, iluminare și compresia filmului. Preluarea confirmă doar acțiunea operatorului.

## Surse și contribuții

- Scenariul vizual, paleta, denumirea și reperul fictiv provin din cerințele filmului. A și B sunt cazuri inventate la „Arcul de Safir”. Distincția dintre primire și preluare urmează [glosarul](../../../GLOSSARY.md) și [decizia de produs](../../../docs/adr/0001-primire-si-preluare.md).
- OpenAI Codex (GPT-6.3 Astra) a compus aici simbolul, ilustrația arcului, pictogramele, ecranele și textele, a scris generatorul, verificările și documentația și a inspectat planșele. Nu s-au importat imagini, pictograme sau date externe.
- [Python](https://www.python.org/) 3.12.3 și biblioteca standard, licența PSF 2. [Pillow](https://pypi.org/project/Pillow/) 10.2.0, licența HPND. Versiunile și licențele provin din instalarea locală Ubuntu, pachetele `python3.12` și `python3-pil`.
- [Liberation Fonts](https://github.com/liberationfonts) 2.1.5, licența SIL Open Font License 1.1, pachetul local `fonts-liberation`. Generatorul citește `LiberationSans-Regular.ttf` și `LiberationSans-Bold.ttf` din `/usr/share/fonts/truetype/liberation/`. Fonturile nu sunt redistribuite.
