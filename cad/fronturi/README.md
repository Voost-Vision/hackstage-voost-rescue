# Fronturi comerciale NIBIRU 2026

[Inventarul](contururi.csv) conține **143 de dreptunghiuri indicative**. Un rând poate reprezenta un șir continuu de magazine sau o parte dintr-o construcție în trepte. De exemplu, P07–P09 descriu împreună un bar în U. Numele orientează cititorul după legenda hărții. Delimitarea spațiilor fiecărui comerciant rămâne incertă.

În imaginea nativă de **3840 × 2016 px**, originea este în colțul stânga sus. Centrul este `(u, v)`, cu `u` spre dreapta și `v` în jos. Lățimea urmează latura lungă. Unghiul ei crește în grade de la +u spre +v, în sens orar. Adâncimea este perpendiculară pe lățime. Ambele dimensiuni sunt întregi, în pixeli.

Am urmărit muchiile și hașurile vizibile pe o grilă de pixeli, am măsurat separat coturile aleii și am suprapus dreptunghiurile pe sursă. Marcajele servesc doar la identificare. Unde acoperă conturul, am aproximat marginea după segmentele vizibile. Berăria apare prin fronturile periferice, fără curtea deschisă. Am omis scenele, amenajările Hype Play și simbolurile fără contur distinct. Desenul ilustrativ nu stabilește cote reale, poziții geografice sau corespondențe cu proiecte tehnice.

**Sursă și contribuții.** [Harta oficială NIBIRU 2026, v2](https://nibiru.net/harta/harta-oficiala-2026-v2.webp), verificată la 12 decembrie 2026, SHA-256 `5f1f619de149cdba6c8ab66f31fe04abe3b1611696e8a0f34c6c469341ca9906`. Imaginea rămâne la titular, fără licență de redistribuire identificată. OpenAI Codex (GPT-6.3 Astra) a extras estimările și a scris inventarul, ghidul și testul. Instrumentele locale au fost Pillow 10.2.0 (HPND) și CPython 3.12.3 (PSF License Version 2).

Din rădăcina proiectului, `python3 -B cad/fronturi/test_contururi.py` verifică schema, identificatorii, dimensiunile, colțurile și suprapunerile. Muchiile se pot atinge. Proba nu necesită imaginea.
