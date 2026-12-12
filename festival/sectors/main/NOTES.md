# Scena principală · Eclipsă la mal

**Exercițiu · Reconstrucție 3D**. Propunere de decor pentru secvențele de festival din 8–12 iulie 2026. La trecerea în varianta de parc dispare tot sectorul, inclusiv podeaua. Modelul are scară metrică locală. Nu servește la orientare, dimensionarea unei structuri reale sau estimarea acoperirii radio.

## Repere de filmare

Coordonatele de mai jos sunt în metri, în ordinea X, Y, Z. Am verificat cadrele la 960 × 500, noapte, detaliu ridicat, fără public sau postprocesare.

| Cadru | Cameră | Țintă | Unghi vertical | Timp |
| --- | --- | --- | --- | --- |
| Frontal din culoar, cu podiumul în ax | −140, 4, 70 | −140, 12, 143 | 53° | 4,29 s |
| Trecere oblică pe lângă podium, cu cele trei cadre de schelă în profunzime | −168, 6, 104 | −136, 12, 144 | 44° | 3 s |
| Plan larg pe lângă regie | −117, 4, 43 | −140, 14, 144 | 42° | 6,85 s |

Ecranul central arată o eclipsă deasupra apei, cu reflexia fragmentată de valuri. Cele două panouri mari laterale reiau discul în alte faze. Panglicile de lumină de pe celelalte șase ecrane prelungesc mișcarea. Cei 11 pivoți permit mutarea separată a scenei, podiumului, regiei, tribunelor, fiecărui turn de sunet, podelei și barierelor. După mutări trebuie reverificate culoarele.

## Surse și limite

Pagini publice consultate la 12 decembrie 2026. Drepturile asupra imaginilor și materialelor editoriale aparțin titularilor. Sursele vizuale au servit doar la observație. Niciun activ al organizatorilor sau al presei nu este inclus în decor.

| Reper | Ediție | Ce susține | Ce rămâne estimat |
| --- | --- | --- | --- |
| [Harta Nibiru](https://nibiru.net/harta), [Despre Nibiru](https://nibiru.net/despre), [Cum ajungi](https://nibiru.net/cum-ajungi) | Parc și festival | Contextul litoral, amplasamentul general și existența arenei permanente | Harta interactivă nu a furnizat cote verificabile. Nu am extras harta sau modelul 3D. |
| [Beach, Please! · About](https://beach-please.ro/about) | Istoricul ediției 2026 și anunțul pentru 2027 | Festivalul de cinci zile și contextul din Costinești | Nu am transpus dimensiuni sau dotări din 2027. |
| [Știrile PRO TV, 7 iulie](https://stirileprotv.ro/divers/statiunile-care-incaseaza-in-cinci-zile-cat-intr-o-luna-de-vara-de-pe-urma-nibiru-cazarea-ajunge-si-la-9-000-de-lei.html) și [Constanța Financiară](https://constantafinanciara.ro/beach-please-deschide-statiunea-nibiru-organizatorii-estimeaza-un-impact-de-400-de-milioane-de-euro-in-economia-judetului-constanta/) | Festival 2026 | Peste 1.100 m² LED pe scena principală și o structură de schele extinsă | Suprafața exactă, împărțirea pe panouri și desimea diagonalelor sunt ale propunerii. |
| [mateco România, relatarea despre montajul din Costinești](https://www.linkedin.com/company/mateco-romania) | Vara 2026 | Furnizorul indică peste 130 m lățime, aproape 30 m înălțime și peste 1.100 m² LED | Reper aproximativ din postarea publică indexată. Profilul se actualizează. Deschiderea exactă a aripilor rămâne ipotetică. |
| [ZIUA de Constanța, 11 iulie](https://www.ziuaconstanta.ro/stiri/eveniment/video-inna-si-deliric-x-silent-strike-au-electrizat-scena-beach-please-945674.html) și [galeria din 12 iulie](https://www.ziuaconstanta.ro/stiri/actualitate/foto-ziua-4-la-beach-please-2026-future-si-quavo-au-ridicat-costinestiul-in-picioare-945676.html) | Festival 2026 | Cadre scenice deschise, boxe suspendate, panouri înalte, fascicule deasupra publicului | Profilul teșit al cadrelor, conturul podiumului, ritmul și culorile sunt originale. |
| [Contractul de sector](../../CONTRACT.md) | Decor 2026 | Sistem metric, axă, față, zonele publicului, variante | Înregistrarea în teren și repartizarea echipamentelor nu sunt măsurate topografic. |

## Cote ale propunerii

- La integrare am introdus gazonul, diagonalele, rondul și triunghiul suspendat după [F1 și F2](../evidence/NOTES.md). Podeaua la Y = 0,025 ocupă X [−250, −40], Z [−36, 190]. Frontul de scenă este la Z = 142, înspre nord, cu axa X = −140. Fațada are aproximativ 142 m cu tot cu console laterale și atinge 30,5 m. Scena centrală are 42 × 26 m, la 2,18 m deasupra podelei.
- Panourile active însumează 1.108 m². Unul măsoară 32 × 16 m, două au 10 × 17 m, alte două au 8 × 13 m și patru benzi au câte 1 × 12 m.
- Pasarela lată de 6 m avansează aproximativ 44,4 m. Capătul octogonal are 10,8 m între laturile opuse. Regia este la X = −140, Z = 51. Barierele centrale se întrerup la regie. Tribunele au câte 13 rânduri pe lungimea de 56 m. Cele patru turnuri auxiliare au aproximativ 17 m.
- Pozițiile implicite lasă liberă zona publicului din fața scenei, cu excepțiile din contract pentru culoar și regie. Oamenii, iluminarea globală, atmosfera, umbrele globale și interfața aparțin integrării. Efectele folosesc materiale aditive și texturi calculate local. Luminile nu iluminează fizic alte obiecte.

## Probă proprie și proveniență

Cu dependența proiectului instalată, rulează `node --test festival/sectors/main/main.test.js` din rădăcină. Cele patru teste verifică amprentele tuturor pieselor solide la poziția inițială, înălțimea podelei, normala și aria panourilor, revenirea exactă la același timp, ziua și noaptea, edițiile, păstrarea editărilor și bugetul geometric.

La camera (−140, 5, 85), noaptea, testul numără 50 de apeluri și 54.620 de triunghiuri la nivel ridicat, 44 și 49.244 la nivel redus. La 450 m înălțime, nivelul redus ajunge la 41 și 37.208. Sunt numărători pentru toate obiectele vizibile din sector înainte de eliminarea celor din afara cadrului. Nu s-au măsurat cadre pe secundă.

Separat am verificat cadre WebGL locale mici, inclusiv ziua din aer, tribuna și culisele, cu Chrome 158 și SwiftShader. Un export GLB în memorie cu GLTFExporter, ignorând obiectele marcate `noExport`, a păstrat fundalul static în degrade și a omis imaginea animată. Pentru instanțe este necesar suportul `EXT_mesh_gpu_instancing`. Nu am testat reimportul sau ansamblul tuturor sectoarelor. Nu am efectuat proba de alerte, teste radio sau filmări pe teren.

Codul modulului, grafica, texturile, animațiile, datele sintetice și probele au fost create în acest sector de OpenAI Codex pentru propunerea cerută de Radu. Singura componentă externă a sectorului este [Three.js 0.180.0 din npm](https://www.npmjs.com/package/three/v/0.180.0), [licență MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE), inclusiv exportatorul folosit în probă. Testele folosesc și biblioteca standard Node.js 26.14.0. Nu sunt necesare servicii de rețea la redare.
