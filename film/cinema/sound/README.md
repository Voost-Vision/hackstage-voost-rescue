# Afterglow · Voost Rescue Mesh

Din `film/cinema/`, rulează `python3 sound/score.py build/score.wav`. Aliniază primul cadru audio cu începutul filmului și păstrează canalele stânga/dreapta. Generatorul folosește un fir CPU, cu prioritate redusă. Git ignoră fișierul WAV.

Tema de 120 BPM se destramă la pierderea semnalului. După atingerea de la 10 s, un al doilea telefon răspunde muzical la 14 s. Arcurile pornesc din stânga la 18 s, trec prin releu la 20 s și ajung la stație în dreapta la 23 s. La 28 s, două note scurte confirmă primirea. La 34 s se aude clicul operatorului. Acordul mai grav de la 36 s confirmă preluarea unui singur caz. Am plasat primul telefon în stânga. Tema revine la 40 s.

## Origine și probe din 12 decembrie 2026

Echipa a dat scenariul și timpii. OpenAI Codex a compus muzica și efectele, a scris generatorul și a verificat semnalul aici în concurs. Toate notele, zgomotele și reflexiile sunt sintetizate în cod, cu sămânța `20261212`. Fără mostre, melodii, date externe, voci sau alarme de urgență.

Am folosit instalările locale CPython 3.12.3 și biblioteca standard (PSF License 2.0), NumPy 1.26.4 (BSD-3-Clause) și, numai pentru măsurare, FFmpeg 6.1.1-3ubuntu5 (GPL-2.0-or-later).

- Două randări locale identice octet cu octet. WAV PCM stereo pe 16 biți, 48 kHz, 2.112.000 de cadre (44,000 s). Ultimele 30 ms sunt tăcere digitală.
- Filtrul FFmpeg `ebur128=peak=true` a măsurat −14,2 LUFS integrat, 8,7 LU plajă dinamică și −2,3 dBTP. Corelația stereo a fost 0,837.
- În efectele izolate, ambele confirmări au zero semnal pe dreapta. În primele 300 ms ale fiecăreia, stânga depășește dreapta în mix cu 12,8 și respectiv 16,3 dB RMS. Proba e o simulare audio, fără audiție pe dispozitive sau verificare cu filmul montat.

SHA-256 local al fișierului WAV `ff6dcce94ffa88f127488fa3acc6b196a060bab37cd0d3ccdf29d97ef8388e70`.
