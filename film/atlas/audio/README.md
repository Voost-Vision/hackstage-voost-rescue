# Atlas · coloana sonoră

Motivul **Fa♯ – La – Mi – Re** pornește cu două lovituri apropiate, urcă o
cvintă și se așază pe Re. Prima pereche îl identifică pe A, ușor în stânga.
Pentru B, în dreapta, se aud Mi și Fa♯. Diferența de interval păstrează cele
două fraze distincte și la redare mono.

## Randare

Din rădăcina proiectului, cu Python 3 și NumPy disponibile, rulează

```sh
export OPENBLAS_NUM_THREADS=1
nice -n 15 python3 film/atlas/audio/score.py film/atlas/build/score.wav
nice -n 15 python3 film/atlas/audio/check.py film/atlas/build/score.wav
```

Generatorul creează directorul de destinație și scrie un WAV stereo PCM16
la 48 kHz. Aliniază primul cadru audio cu începutul filmului. Pista durează
exact 30,000 s și include stingerea finală.

## Repere de montaj

| Secunde | Ce se aude |
|---|---|
| 0–3,5 | Motivul de porțelan pe un acord larg, la apariția machetei. |
| 3,5–7 | A la 3,5 s și B la 4,5 s. Ambele fraze rămân suspendate. |
| 7–10 | Pulsul grav și motivul complet intră odată cu releul. |
| 10–13 | Două arpegii BLE se apropie de centru din direcții opuse. |
| 13–16 | O singură linie electronică însoțește traseul IP. |
| 16–19,5 | Primirea se întoarce la A la 16,5 s și la B la 18 s. |
| 19,5–23,5 | Muzica se retrage. La 21,5 s, două contacte scurte sugerează apăsarea. |
| 23,5–27,5 | Doar fraza lui A se încheie prin Mi și Re, la confirmarea preluării. |
| 27,5–30 | Motivul revine în centru pentru marcă. Ultima notă intră la 28,5 s. |

## Surse și contribuții

Radu a stabilit cerințele și cronologia simulării. OpenAI Codex a compus
muzica și a scris aici generatorul, probele și documentația. Partitura și
datele de test sunt originale, create pentru exercițiu. Scriptul sintetizează
rezonanțele, pulsațiile, zgomotul filtrat și reflexiile stereo. Nu folosește
înregistrări, teme preexistente, voci, sirene, alarme sau date reale.

Mediul probei din 12 decembrie 2026 a inclus CPython 3.12.3 și biblioteca
standard (`argparse`, `math`, `pathlib`, `wave`, PSF License Version 2) și
NumPy 1.26.4 (BSD-3-Clause). Acestea sunt singurele dependențe ale scripturilor.

## Probe și limite

Două randări locale în `film/atlas/audio/build/`, cu aceeași inițializare
pseudoaleatoare, au fost identice octet cu octet. SHA-256 al WAV-ului local
este `c4ebce69293fd7bad70ff063ddda4a93c14048130d8a18fa42542c35c06575a2`.

`check.py` a măsurat 1.440.000 de cadre, vârf de eșantion −1,80 dBFS,
RMS −16,30 dBFS și RMS −16,64 dBFS după media canalelor. Primul cadru și
ultimele 30 ms au valoarea zero. Proba a găsit atacul de la 21,5 s și cele
patru note ale mărcii.

Pentru A și B, proba măsoară frecvențele fundamentale pe ferestre de 120 ms
și compară canalele. A detectat ambele perechi la primire și numai A la
preluare. A respins două copii modificate intenționat, una cu canalele
inversate și una cu secvența lui B de la 18 s copiată la 26 s.

Aceste măsurători privesc exclusiv sunetul simulării. Audiția pe sistemul de
prezentare, sincronizarea cu montajul final și comportamentul celor două
telefoane rămân de verificat separat.
