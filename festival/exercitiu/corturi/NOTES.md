# Corturi pentru exercițiul SOS fictiv

`createTent('medical')` și `createTent('security')` întorc câte un grup Three.js
`root` și o funcție `update(active, night)`. Originea este centrul bazei, solul
este la Y = 0, iar intrarea privește spre +Z. Unitatea este metrul. Ambele
corturi au o amprentă de 5,70 × 4,784 m și o înălțime de 4,17 m. Dimensiunile
și echipamentele sunt alegeri artistice. Modulul lasă poziționarea în sarcina scenei.

Cortul medical are un plus alb pe turcoaz (`#18ceb4`), un pat pliabil și o trusă.
Cortul de securitate are un scut geometric pe albastru (`#548aff`), două ecrane
și stații radio decorative. Nu apar persoane sau embleme oficiale.

Inițial, cortul este oprit, pe timp de zi. Un disc verde-mentă indică un cort
activ (`true`), iar o bară orizontală de culoarea chihlimbarului indică un cort
oprit (`false`). Semnul se repetă pe coamă și deasupra tivului, în față și în
spate. Starea descrie doar cortul din simulare. Primirea și preluarea alertei
rămân evenimente separate.

Parametrul `night` variază de la 0 (zi) la 1 (noapte). Materialele simulează
iluminarea locală fără surse de lumină. Cu aceiași parametri, funcția revine
imediat. Nu există buclă de animație, DOM, canvas sau încărcări externe.

## Verificare și limite

Din rădăcina proiectului, cu dependențele instalate în `festival`, rulează
`node --test festival/exercitiu/corturi/index.test.mjs`. Testele verifică
pivotul, gabaritul, normalele, culorile de identificare, intrarea și semnele
prin intersecții cu raze, schimbarea stării și absența rescrierilor la repetare.

| Cort | Triunghiuri vizibile când este oprit | Triunghiuri vizibile când este activ |
| --- | ---: | ---: |
| Medical | 1 184 | 1 404 |
| Securitate | 1 400 | 1 620 |

În ambele stări sunt vizibile cinci obiecte Mesh opace cu material unic,
fără subdiviziuni pe materiale. Estimarea este de cinci apeluri de desenare
pe cort într-o trecere de culoare. Numărătoarea este geometrică. Nu am măsurat
apelurile pe GPU, aspectul în scena completă sau lizibilitatea la distanță.
Nu am testat dispozitive, alerte pe două telefoane ori comunicații radio.

## Surse, licențe și contribuție AI

- Three.js 0.180.0, licența MIT, © 2010–2025 three.js authors. Pachetul npm
  [three](https://registry.npmjs.org/three/-/three-0.180.0.tgz) este fixat în
  [fișierul de versiuni](../../package-lock.json). Textul licenței se află în
  `festival/node_modules/three/LICENSE` după instalare.
- Testele folosesc modulele standard `node:test` și `node:assert/strict`
  din Node.js 26.14.0, distribuit sub licența MIT cu notificări pentru
  componentele terțe.
- OpenAI Codex a creat în acest proiect geometria procedurală, simbolurile,
  implementarea, testele și aceste note pe baza cerințelor lui Radu.
  Nu s-au importat modele, imagini, date reale sau alte materiale externe.
