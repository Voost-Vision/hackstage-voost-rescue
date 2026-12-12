# Recepție SOS · rezultate locale din 12 decembrie 2026

**Exercițiu · Simulare.** Pe Linux, cu Google Chrome, am pornit serviciul original al aplicației pe un port local temporar. Două contexte separate au rulat pagina stației și interfața de recepție. Am folosit publicatorul aplicației, `/screen`, `Mesh.Phone`, `Station`, `FastBLE` și atlasul de pe disc. În locul aparatelor fizice, proba a furnizat mesajele punții native și a întrerupt transportul în memorie. Toate coordonatele de alertă sunt inventate.

## Cele două telefoane

În fiecare rundă am verificat primirea pe ambele telefoane înainte să opresc releul. În pauză am preluat numai cazul ales. Stația a înregistrat o singură preluare. Pe ambele telefoane a rămas doar primirea. La revenire am retransmis ambele mesaje și am verificat separat răspunsurile, inclusiv respingerea pe celălalt telefon.

| Mod | Preluat | După revenire pe A | După revenire pe B | Cazuri la stație |
| --- | --- | --- | --- | --- |
| Panoramă | A | Preluată | Primită | 2 |
| Panoramă | B | Primită | Preluată | 2 |
| Detaliu | A | Preluată | Primită | 2 |
| Detaliu | B | Primită | Preluată | 2 |
| Simultan | A | Preluată | Primită | 2 |
| Simultan | B | Primită | Preluată | 2 |

Rundele A folosesc două puncte diferite. Rundele B pun telefoanele în același punct. Toate cele șase au trecut. După reîncărcare, stația avea în continuare o preluare și un caz deschis. În fiecare rundă am verificat și răspunsul imediat către telefon la preluarea unui nou caz fără poziție, cu releul conectat.

## Verificări suplimentare

- Cele trei moduri au afișat ultimul SOS, valoarea transmisă prin Mesh, ora primirii, precizia și marcajul pe dale stradale locale. Un clic început pe A și încheiat după apariția lui B nu a preluat niciun caz. Schimbarea ulterioară a poziției în fișa publicatorului a păstrat punctul inițial în pagina deschisă.
- Verificări la 1440 × 860, 1280 × 720, 1024 × 680, 900 × 630, 390 × 844 și 320 × 640. Am verificat dimensiunile, centrarea, zoomul și trecerea între moduri. La lățimile de laptop butonul de preluare a rămas vizibil.
- Fără coordonate sau la un reper din formatul vechi, pagina a ascuns punctul și a păstrat alerta. Pentru o poziție în afara atlasului, a păstrat coordonatele și a ascuns marcajul. În Panoramă am verificat separat lipsa atlasului, refuzul HTTP 409, expirarea stării stației, dezactivarea preluării și revenirea automată.
- Proba autonomă a trecut în Chrome cu rețeaua dezactivată, inclusiv redarea străzilor, preluarea selectivă, oprirea și repornirea releului, B fără poziție și reluarea rundei. Proba nu reproduce timpul radio. În pagina de recepție nu s-au observat scrieri în localStorage sau cereri externe.

## Ce nu s-a verificat

Nu am operat telefoane, relee fizice sau MacBook-ul Laurei. Nu am instalat interfața pe vreun aparat. Nu am măsurat acoperirea Bluetooth, durata până la livrare pe radio sau exactitatea unei poziții GPS reale. Numărul cazului identifică o fișă în runda curentă. Protocolul de afișare nu transmite ora exactă a expedierii sau o dovadă că telefonul a primit confirmarea. Atlasul folosit la stație acoperă Bucureștiul și împrejurimile între 25,7–26,5° E și 44,12–44,8° N.

## Versiunea verificată

La momentul probelor, copia de integrare din acest proiect era pe `demo/releu-android` la `32ee679cefb60b7c6b7bc85fe38ea8600750803a` cu modificări locale pentru fluxul geografic. Commitul singur nu conținea toate componentele testate. Pentru reproducere, acestea sunt amprentele SHA-256 ale fișierelor folosite.

```text
f74e0e236d1e76c301ce1f630ac95ad5bab1d22b8725c02c2d928939c7abd2b8  network/mac/screen.py
ff70eb7c8a3f1ddb02f59d4366949e56cde547d3ef649b09184581d04a0a2643  network/mac/screen.js
6850ddffed4729a97194ecc2c3be48a2613993e7308d0de816e947c74f3ddf72  network/mac/maps/atlas.py
01b568be6f100eecb8b83b6a878d064fd37358ccb26221a83c6b765322e875f4  network/console.js
d5c826c797f735392c6e5ce0118aef1aed856a26292ff4d893a0ef05bd93975a  network/desk.js
6138c6cb3c9dfc6d6699a207151536e0cf442f7a217bd4328dbf2e3509724445  network/fast/fast.js
e0343bf606c5ab8335ce3277d70c974d0e2ae125fdc14462115a5ec31f0ebfb6  network/server.py
968672ad501318e5b9cd29723076096c0cc4c0b3387b74fb852db83516cd25cf  web/mesh.js
a4e607e98b56846d543e2131161720845c7a80170d5f00aa2bc8b6c4e0f9194a  build/offline-map/ol.js
3f681c4c34f6af3213cb6189a8200f058af54c4fa47d28d203180623b94177f1  build/offline-map/streets.mbtiles
```
