# Mulțime de filmare

Exercițiu · Reconstrucție 3D. Toate persoanele, gesturile și traseele sunt fictive. Numărul de figuranți este o alegere de compoziție, fără legătură cu prezența reală, capacitatea locului sau acoperirea radio.

## Surse și contribuții

| Sursă | Ediție și utilizare | Origine și limite |
| --- | --- | --- |
| [Contractul de sector](../../CONTRACT.md), grila din `8fb65e9` și precizarea din `47b0244` | Festival și parc de vară 2026 | Incinte, culoare și scară convenționale. Amplasamente estimate pentru decor. |
| [Harta Nibiru](https://nibiru.net/harta), [Despre Nibiru](https://nibiru.net/despre), [Beach, Please!](https://beach-please.ro/about) | Repere publice indicate de contract | La verificare paginile au răspuns cu HTTP 403. După verificarea independentă a [filmărilor](../evidence/NOTES.md), integrarea a lăsat loc pentru rond, cele două insule și regia joasă a Arenei. Niciun material al organizatorilor nu a fost preluat. |
| [Three.js 0.180.0 din npm](https://www.npmjs.com/package/three/v/0.180.0) | Ambele ediții | MIT, © 2010–2025 three.js authors. Dependența declarată de proiect. |
| OpenAI Codex, în acest sector | Ambele ediții | A creat codul, formele, paleta, animațiile, datele sintetice, testele și notițele în cadrul sarcinii. Fără seturi de date, modele, texturi sau cod din alte proiecte. |

## Amplasare

Axele X și Z sunt cele ale grilei locale, în metri. Calibrarea geografică se face la nivelul ansamblului. Tălpile și umbrele pornesc la Y = 0,04 m. Înălțimea de referință este de circa 1,77 m, cu variații de până la 10%. La fiecare zonă glisorul selectează proporțional primele persoane din aceeași distribuție. La zero dispare întreaga mulțime. Cele zece grupuri pot fi mutate, rotite și ascunse separat.

| Grup | X | Z | Figuri în proba cu `rng() = 0.354` |
| --- | --- | --- | ---: |
| Scena principală, exclusiv la festival | −222…−58 | −30…126 | 12.200 |
| Arenă | 17…91 | 78…143 | 2.350 |
| Scena centrală | 177…214 | −125…−107 | 320 |
| Promenadă lungă (X) | −25…235 | −35…−23 | 421 |
| Promenadă transversală (Z) | 37…50 | −152…49 | 294 |
| Eclipse | 222,5…235,5 | −91,75…−82,25 | 65 |
| Pergolă | −96…−88 | −148…−138 | 35 |
| Berărie | −237…−218 | −124,5…−119,5 | 39 |
| Piațetă | 141…149 | 0,9…9,9 | 33 |
| Curțile de nord | −55…129 | −149…−137 | 191 |
| Piața de jocuri | 218,25…230,25 | 116…152 | 46 |
| Parcurs gonflabil | 152,5…203,5 | 147,5…156,5 | 142 |
| Cinema | 129,8…141,8 | 13…23 | 70 |

În fața scenei principale rămân libere culoarul X −147…−133 și consola X −153…−127, Z 42…60. Pe promenadă două fluxuri în sensuri opuse ocolesc capetele pe semicercuri. Traseele transversale se întorc înainte de intersecție. Numărul de pietoni depinde de sămânța primită. Distanțele dintre centre nu împiedică orice atingere a brațelor. Mutările manuale pot scoate un grup din zona lui.

## Filmare și limite

- În prim-plan, 30 de variante de corp, ținută și gest folosesc câte opt posturi interpolate după timpul absolut. Se animă separat cel mult 40 de corpuri în modul `high` și 16 în `low`. Brățările și accentele vestimentare se luminează la lăsarea serii.
- La distanță, siluetele provin din proiecțiile acelorași modele în opt direcții și șase unghiuri de elevație. Atlasul se generează local, o dată la creare. Departe, fiecare persoană are două triunghiuri colorate, fără textură și fără umbră separată. Pragurile țin cont de unghiul de câmp. Unele treceri între niveluri pot fi vizibile, mai ales în zoom.
- Geometriile sunt grupate pe zonă și nivel de detaliu. Culoarea include o iluminare stilizată. Umbrele sunt pete moi de contact. Aceste elemente dinamice au `userData.noExport` și nu se păstrează în GLB.

## Probă proprie

Cu Three.js instalat conform contractului, se rulează `node --test test.mjs` din acest director. Cele trei teste au trecut cu Node.js 26.14.0. Verifică limitele și distanțele la momente eșantionate, densitatea, variantele, editarea, camera întoarsă în direcția opusă, diferența dintre zi și noapte și revenirea la același cadru după derulare. La densitate maximă proba are 16.206 figuri la festival și 4.006 în parc. În studioul integrat sămânța este diferită.

Înaintea recalibrării mulțimii am verificat separat cadre la nivelul ochilor, deasupra publicului, pe promenadă și din aer cu Google Chrome 158.0.8127.107, ANGLE SwiftShader, 768 × 432, fără antialiasing. În cadrul de zi la 3,43 s, `high`, cu unghi vertical 54°, camera la (0, 440, 60) spre origine, mulțimea a ocupat 5 apeluri și 31.216 triunghiuri. Contorul rendererului includea și o podea de probă, încă un apel și două triunghiuri. La (−106, 8, 134) spre (−106, 0, 108) mulțimea a ocupat 6 apeluri și 49.812 triunghiuri. Testul s-a făcut local, fără server, doar cu sectorul și podeaua. Ritmul de randare al întregului decor și proba de confirmare pe telefoane rămân neverificate aici.
