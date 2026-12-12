# Măsurarea unui exercițiu de alertare

Evaluatorul rulează separat de produs. Folosește Python 3.10+ și un singur reper de timp în milisecunde. Nu scădea timpii de pe două telefoane nesincronizate. Folosește identificatori fictivi. Păstrează fișierele de intrare și rapoartele în afara Git.

1. Înregistrează fiecare trimitere, inclusiv încercările fără răspuns. Stabilește dinainte fereastra de observare și păstreaz-o identică între versiuni.
2. Rulează aceeași probă pe fiecare versiune, cu aceleași dispozitive, traseu și condiții. Marchează drept `simulation` orice probă fără verificarea efectivă a traseului Bluetooth. Ține separat rulările `bluetooth`.
3. Rulează comenzile de la rădăcina proiectului. Înlocuiește identificatorul de exemplu cu versiunea Git măsurată. Verifică amprenta fișierului de referință când compari două rapoarte.

```sh
python3 -m unittest discover -s bench
python3 bench/score.py /cale/referinta.json /cale/observatii.json
```

## Date fictive pentru verificarea formatului

Fișierul de referință provine de la observator. Momentul final este inclus.

```json
{"mode":"simulation","alerts":[
  {"id":"a","sender":"p","sent_ms":100,"end_ms":6100},
  {"id":"b","sender":"q","sent_ms":300,"end_ms":6300}
]}
```

Fișierul de observații conține evenimentele efectiv observate. Folosește `received` pentru crearea unui caz la dispecerat, `accepted` pentru preluarea de către operator, iar `receipt_shown` și `acceptance_shown` pentru confirmările afișate. O retransmisie radio nu este un caz nou.

```json
{"revision":"exemplu","events":[
  {"id":"a","kind":"received","ms":250},
  {"id":"a","kind":"receipt_shown","ms":400,"phone":"p"},
  {"id":"a","kind":"accepted","ms":900},
  {"id":"a","kind":"acceptance_shown","ms":1100,"phone":"p"}
]}
```

În exemplu, o alertă din două rămâne fără confirmarea primirii. Prima ajunge la stație după 150 ms. Operatorul așteaptă 650 ms, iar confirmarea preluării ajunge pe telefon după încă 200 ms.

## Interpretare

Fiecare durată are numărul de observații, mediana și percentila 95 prin rangul rotunjit în sus. Fără observații, percentilele sunt `null`. Citește întâi erorile și numărul încercărilor fără confirmare. Un timp mai mic doar pentru mesajele livrate poate ascunde mai multe pierderi.

O confirmare adresată altcuiva sau afișată fără dovadă se numără ca eroare. Prima confirmare validă stabilește timpul. O confirmare a preluării nu înlocuiește automat observația separată a primirii. Evenimentele de după fereastra de observare sunt numărate separat. O listă goală este validă doar dacă observatorul a urmărit efectiv întreaga probă.
