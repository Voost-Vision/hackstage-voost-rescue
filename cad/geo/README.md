# Reper cadastral 114172 · Costinești

**Conturul descrie un singur imobil înainte de alipire.** Perimetrele Beach, Please! și NIBIRU rămân necunoscute din această sursă. Suprapunerea peste decor este convențională. Nu folosi planșa pentru trasare în teren, navigație sau intervenții.

**Actualizare pentru atlas.** La exportul WGS84 utilizăm [operația EPSG 15995 și verificarea în plan](../project/README.md). Cifra de 0,1524 m de mai jos măsoară acordul intern al aproximării vechi. Conversia corectată deplasează referința geografică cu circa 38 m. Coordonatele Stereo 70 rămân identice.

## Utilizare

Din rădăcina proiectului, cu Python 3.12 și biblioteca standard, fără rețea sau instalare de pachete, rulează

```sh
python3.12 -B -m unittest -v cad.geo.test_geo
python3.12 -B - <<'PY'
from cad.geo import parcel
p = parcel()
print(p["area_m2"], p["local"][8], p["local"][31])
print("POLYGON ((" + ", ".join(f"{e:.3f} {n:.3f}" for e, n in p["stereo"]) + "))")
PY
```

[Modulul](./__init__.py) citește [inventarul](114172.csv) de lângă el. Ambele liste au 67 de perechi în metri, în ordinea din memoriu. Numărul punctului este indicele din listă plus unu. Punctul 67 reia punctul 1. Pentru o polilinie CAD cu marcaj de închidere folosește `p["local"][:-1]` și păstrează cele 66 de vârfuri distincte, inclusiv latura 34–35 de 8,544 mm.

| Câmp | Semnificație |
|---|---|
| `stereo` | `[E, N]` în EPSG:3844. În CSV și în memoriu X este nordul, Y este estul. La import GIS cu axe carteziene alege `Y_E_m` pe orizontală și `X_N_m` pe verticală. Atribuie explicit EPSG:3844 geometriei WKT de mai sus. |
| `local` | `[x, y] = [X, −Z]` în grila studioului. În 3D folosește `(x, 0, −y)` pentru nivelul convențional al platoului. |
| `area_m2` | 53.719,4631985 m² din coordonatele plane, prin suma produselor încrucișate în milimetri întregi. Diferența față de cei 53.719 m² declarați este +0,4631985 m². Perimetrul calculat este 1.619,4353 m. |

## Cum se suprapune peste studio

Am păstrat scara 1:1 din Stereo 70, prin translație și rotație. Mijlocul segmentului 32 → 9 ajunge la (260, 0) m, conform [grilei](../../festival/geo.js). Direcția sa devine +y în CAD, iar perpendiculara spre dreapta devine +x. Segmentul este o coardă de control. Conturul urmează toate punctele intermediare.

| Măsură | Stereo 70 și CAD | Aproximarea geografică a studioului |
|---|---:|---:|
| Lungime 32 → 9 | 412,248208 m | 412,018845 m |
| Azimut 32 → 9 | 20,223761° față de nordul Stereo 70 | 22,806217° față de nordul din planul local tangent |
| Poziția capetelor în grila scenei | (260, ±206,124104) m | (260, ±206,009423) m |

Limitele CAD sunt x între 76,011 și 260 m și y între −208,691 și 240,320 m. Dincolo de [platoul convențional de 520 × 400 m](../../festival/CONTRACT.md) sunt 13 vârfuri distincte, punctele 1–9, 32, 33, 36 și 37. Conturul rămâne integral.

[Verificarea opțională](check_studio.mjs) transformă separat fiecare pereche Stereo 70 în WGS84 cu [parametrii folosiți de studio](https://epsg.io/3844.proj4). Compară rezultatul cu `coordinates(x, -y)` la 80.270 m/grad de longitudine și 111.110 m/grad de latitudine, conform [calibrării](../../festival/SURSE.md#cum-am-verificat-unghiul). La cele 67 de înregistrări abaterea maximă între metode este 0,1524 m, la punctul 1 repetat la închidere. Această diferență numerică nu măsoară eroarea de amplasare în teren. Lipsesc o ridicare a incintei și repere independente pentru decor.

```sh
npm install --prefix cad/geo --no-save --package-lock=false --ignore-scripts --no-audit --no-fund proj4@2.19.10
node cad/geo/check_studio.mjs
```

## Proveniență și reproducere

- [Memoriul Arhi-Tem Studio, martie 2026](https://www.ziuaconstanta.ro/images/stories/2026/03/31/nibiru-real-estate-srl-lidl-memoriu.pdf), pp. 1–2 pentru suprafețe, p. 14 pentru punctele 1–29 și p. 15 pentru 30–67. Verificat la 12 decembrie 2026, PDF cu SHA-256 `10622051c7c8e638b82a789ab9ddff92d3f9d8becfd44b66c27245a1ab40d919`. Memoriul indică 54.219 m² după alipirea propusă. Conturul livrat exclude cei 500 m² ai imobilului 109148.
- În CSV am păstrat numai numerele factuale în ordinea și cu zecimalele publicate, fără document, ilustrații sau alte materiale media. Nu presupunem o licență de redistribuire a memoriului. Pentru reproducere compară pe cele două pagini fiecare număr și cele două valori X și Y cu rândul omolog din CSV. [Testele](test_geo.py) fixează amprenta CSV, controlează ordinea, axele [EPSG:3844](https://epsg.io/3844.wkt2), închiderea, sensul orar, intersecțiile, aria prin trapeze și distanțele dintre toate perechile de puncte în ambele grile.
- OpenAI Codex (GPT-6.3 Astra) a transcris și verificat coordonatele, a scris modulul, probele și documentația în acest proiect. Pentru verificare am folosit CPython 3.12.3 (PSF License Version 2), Poppler 24.02.0 (GPL-2.0 sau ulterior), Node.js 26.14.0 (MIT și licențele componentelor incluse), [Proj4js 2.19.10](https://www.npmjs.com/package/proj4/v/2.19.10) cu mgrs 1.0.0 și wkt-parser 1.9.0 (MIT). Niciun pachet extern nu este inclus în modul.
