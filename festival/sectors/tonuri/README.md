# Cum reglăm lumina de seară și de noapte în studio?

**Exercițiu · Reconstrucție 3D · Fără date radio** · Voost Rescue Mesh · 12 decembrie 2026

**Aș începe cu zona luminată în roz pe pavaj și cu rama Arenei.** Lângă fântână, raportul dintre zona roz și pavajul slab luminat este 3,07× în fotografie și 1,44× în captura studioului. La Arena, în fotografia Rock Days, rama e caldă și vizibil mai luminoasă decât banda albastră din dreapta. O singură corecție a expunerii ar afecta și becurile care sunt deja aproape de alb.

Am citit 81 de dreptunghiuri în 13 fotografii publice din selecțiile 2026 și 40 în 7 imagini originale ale studioului. Cele 43 de comparații folosesc regiuni de același tip, văzute din unghiuri diferite, cu alt conținut pe ecrane și în momente diferite. **Y este luminanța relativă din imaginea afișată**, între 0 și 1. Comparația privește aspectul unei capturi. Nu am măsurat lux, candele, puterea surselor sau reflectanța materialelor.

[Surse, SHA-256 integrale, dimensiuni și coordonate](zone.json) · [Distribuțiile RGB și Y](masuratori.csv) · [Diferențele studio față de fotografie](comparatii.csv) · [Utilitar](tonuri.py) · [Teste](test_tonuri.py)

## Repere pentru materiale

RGB reprezintă medianele canalelor pe scara 0–255, iar Y50 este mediana luminanței relative. P10, P50 și P90 descriu partea întunecată, mijlocul și partea luminoasă a distribuției Y. Ultima coloană folosește un martor de studio mai vechi, identificat mai jos.

| Reper din fotografie | RGB | Y foto P10 / P50 / P90 | Y studio P50 / P90 |
|---|---|---|---|
| Arena · Rock Days, aripa dreaptă | 8 / 49 / 140 | 0,015 / 0,041 / 0,360 | 0,019 / 0,205 |
| Arena · Rock Days, rama de sus | 204 / 148 / 118 | 0,317 / 0,355 / 0,389 | 0,056 / 0,068 |
| Arena · Retrograde, aripa dreaptă | 253 / 204 / 125 | 0,416 / 0,658 / 0,938 | 0,019 / 0,205 |
| Arena · Nebula X, sus pe disc | 253 / 253 / 253 | 0,982 / 0,982 / 0,982 | 0,163 / 0,688 |
| Beach, Please! · câmp galben pe ecranul central | 254 / 226 / 101 | 0,751 / 0,765 / 0,772 | 0,131 / 0,714 |
| Fântână · dale în lumină slabă | 59 / 80 / 108 | 0,056 / 0,078 / 0,098 | 0,067 / 0,075 |
| Fântână · dale sub lumină roz | 223 / 92 / 106 | 0,206 / 0,241 / 0,270 | 0,096 / 0,103 |
| Fântână · dale sub lumină aurie | 254 / 179 / 3 | 0,449 / 0,531 / 0,664 | 0,451 / 0,480 |
| Space Theater · ecran panoramic | 218 / 125 / 147 | 0,112 / 0,319 / 0,875 | 0,195 / 0,830 |
| Berărie · 07, ecran central | 214 / 231 / 241 | 0,387 / 0,773 / 0,979 | 0,013 / 0,423 |
| Berărie · 01, fațadă nocturnă | 50 / 3 / 30 | 0,007 / 0,008 / 0,011 | 0,022 / 0,022 |

### Arena și Scena Centrală

- În [iluminarea Arenei](../arena/light.js) aș regla separat aripile, rama și haloul proiectoarelor. În Rock Days raportul stânga/dreapta între medianele benzilor din mijloc e 5,96×, în Retrograde 1,47×, în Nebula X 1,00× și în studio 1,13×. Grafica, unghiul și fumul schimbă raportul. Aș testa o deplasare a petei luminoase de-a lungul aripilor. Asimetria observată într-o fotografie poate fi doar o fază.
- Rama are Y50 între 0,294 și 0,541 în aceste trei vederi. La Rock Days becul de pe ramă ajunge la 0,850, iar în studio la 0,723. Aș încerca o reflexie caldă, lată pe ramă și o pată îngustă pe bec. În Nebula X toți pixelii eșantionați în disc și pe benzile din mijloc au toate canalele ≥250. Folosesc acest cadru numai ca exemplu de alb aproape uniform.
- La Scena Centrală, pe promenadă, arcul are RGB 249 / 183 / 75,5 și Y50 0,544. Pilonul are 249 / 139 / 80 și Y50 0,400. Haloul mov de deasupra are Y50 0,063, iar cerul din margine 0,0033. Aș păstra portocaliul pe suprafața ecranelor și aș lăsa violetul să se stingă local. Centrala este o scenă distinctă de scena mare temporară.

### Scena mare Beach, Please!

În `scena-amurg`, banda magenta are Y50 0,165, cerul înnorat 0,113 și grinda întunecată 0,0051. În `scena-noapte`, trei montanți luminoși văzuți simultan dau albastru la stânga (5 / 158 / 251, Y50 0,314), galben spre centru (251 / 221 / 100, 0,730) și roșu la dreapta (251 / 3 / 1, 0,205). Cerul citit este aproape negru pe întreaga fereastră, cu RGB median 1 / 1 / 1. Acest cadru nu permite recuperarea detaliilor cerului.

Pe [ecranul mare](../main/screens.js), P90 din studio e cu 0,11 trepte sub P90 din câmpul galben fotografiat. Diferența între mediane e de 2,55 trepte în același sens. Pentru o fază luminoasă aș mări aria ocupată de culoarea deschisă și aș păstra vârfurile sub observație. Eșantionul fotografic e o porțiune uniformă, cel din studio conține desenul animat și fascicule suprapuse. Diferența măsoară inclusiv compoziția grafică. Pentru revizia ulterioară `9331c04` aș verifica separat fazele de la 9, 14 și 19 s din ciclul de lumini. Captura de la 7 s din această analiză precedă acea revizie.

### Instalații, pavaj și cer

- **Pendul.** Pe suportul fix din dreapta, la y = 345…354, miezul benzii are RGB 234 / 244 / 239 și Y50 0,892. La 18,5 și 36,5 px spre stânga, între centrele ferestrelor pe orizontală, haloul verde are Y50 de 0,084 și 0,0052. Aș folosi un miez aproape alb cu un halou colorat care scade repede. Lățimea în pixeli depinde de încadrare și obiectiv. Reflexul portocaliu alăturat ajunge la 0,370 pe metal. Am exclus brațul mobil și locurile instalației.
- **Fântână.** Folosind `pavaj` ca martor în fiecare imagine, raportul auriu/pavaj este 6,77× în fotografie și 6,74× în studio. Pentru roz/pavaj lipsesc aproximativ 1,09 trepte în imaginea studioului. Aș întări local roșul reflectat pe dale și aș păstra albastrul în umbră. Pozițiile petelor diferă între imagini. Cel puțin un canal atinge 250 la 87% din pixelii petei aurii fotografiate.
- **Space Theater.** P90 al ecranului diferă cu 0,078 trepte. Diferența de mediană este mai mare, 0,708 trepte. Aș lărgi porțiunile roz deschis în grafica proprie. Cerul din captura la amurg e mai luminos decât în fotografia nocturnă, cu Y50 0,090 față de 0,0036.
- **Cer la amurg.** În `amurg`, sus, la mijloc și spre orizont citim 2 / 114 / 169, 103 / 150 / 172 și 164 / 145 / 120. În `studio-roata` apar 117 / 87 / 99, 149 / 111 / 113 și 175 / 135 / 127. Orizontul are Y50 apropiat, 0,294 și 0,280. Pentru această stare aș răci partea de sus a cerului. Direcția privirii față de soare rămâne necunoscută.

### Berăria

În 07 se vede încă cerul deschis. Raportul ecran/fațadă este 61× în fotografie și 0,59× în captura veche, cu un desen rar de bare pe fundal întunecat. [Ecranul actual](../edge/concert.js) are deja un peisaj în tonuri deschise. Aș verifica o captură nouă înainte să îi modific intensitatea.

Pe fațadă, Y50 este 0,0082 în fotografia 01 și 0,0188 în vederea oblică nocturnă. În vederea oblică, pe porțiuni nervurate, reflexul albastru are P10 / P50 / P90 de 0,023 / 0,187 / 0,495, iar cel auriu 0,023 / 0,072 / 0,237. Aș păstra tabla întunecată cu reflexe locale în lungul nervurilor. Pentru ghirlande e utilă culoarea caldă. Mărimea mică a becurilor face nesigură estimarea intensității lor.

## Cum trecem de la pixeli la reglaje

În [inventar](zone.json), dreptunghiurile sunt `[x0, y0, x1, y1]`, cu originea sus stânga, x spre dreapta, y în jos. Limitele x1 și y1 sunt excluse. Lucrăm la rezoluție nativă, fără redimensionare sau rotire. Stânga și dreapta sunt ale imaginii. `aripa_s` și `aripa_d` sunt benzi de mijloc, `sus_s` și `sus_d` sunt cele de sus. `gol` indică fondul de lângă ghirlandă. `halou` include lumina din aer și eventualul efect al camerei. Ecranele sunt suprafețe fixe cu conținut variabil.

1. Fotografiile WebP publice vin fără profil ICC în decodarea folosită. Presupunem sRGB. JPEG-urile proprii indică sRGB. Conform [definiției W3C, WCAG 2.2](https://www.w3.org/TR/2024/REC-WCAG22-20241212/#dfn-relative-luminance), împărțim fiecare cod la 255. Dacă rezultatul `c ≤ 0,04045`, folosim `c/12,92`. Altfel folosim `((c+0,055)/1,055)^2,4`. Pe fiecare pixel calculăm `Y = 0,2126 R + 0,7152 G + 0,0722 B` din valorile liniarizate.
2. Pentru fiecare regiune ordonăm separat codurile fiecărui canal și valorile Y. Interpolăm liniar la indicele `(n−1)·p/100`, începând de la zero. Tripletul RGB median poate să nu existe ca pixel. Y50 se calculează pe distribuția Y. Cele 862.355 de citiri includ 532.024 în fotografiile publice. Există corelații între pixelii vecini și între regiunile din același cadru.
3. `max250_pct` măsoară procentul cu cel puțin un canal ≥250, `min250_pct` cu toate ≥250 și `max5_pct` cu toate ≤5. Aceste praguri semnalează apropierea de limitele de afișare. `trepte_y50` și `trepte_y90` sunt `log₂(Ystudio/Yfoto)` pe percentila respectivă, omise la sau sub griul 5 liniarizat. Semnul pozitiv arată o regiune mai luminoasă în studio. Diferențele RGB sunt studio minus fotografie.
4. **Pentru shader**, `curba_r/g/b` estimează ce valori ar trebui să intre în ultima curbă din [light.js](../../light.js) pentru a produce codurile mediane. Inversăm separat pe canal funcția `((2.51x² + 0.03x) / (2.43x² + 0.59x + 0.14))^g` cu g = 0,47 / 0,46 / 0,455. Omitem canalele cu mediana ≤5 sau ≥250 și ignorăm zgomotul final. La `fantana/roz` rezultă aproximativ (0,798, 0,090, 0,111), la `studio-fantana/roz` (0,152, 0,063, 0,078). Acest punct din compoziție include deja lumina, textura, haloul, expunerea și vignetarea. Valorile servesc verificării înainte de curbă. Introducerea lor directă ca albedo sau multiplicatori de emisie ar aplica din nou o parte din efecte.

**Martori și sensibilitate.** Cele cinci mediane RGB din [calibrarea anterioară](../arena/CALIBRARE.md) coincid exact în aceleași ferestre. Aceasta verifică decodarea și convenția coordonatelor pe aceleași date. `y50_miez` repetă calculul după îndepărtarea unui pixel de pe fiecare latură. În cele 81 de regiuni publice, diferența absolută are mediană 0,00029 și P90 0,01218. În cazul extrem, `berarie01/bec` trece de la 0,166 în 12 pixeli la 0,461 în cei doi rămași. Proba măsoară sensibilitatea la selecție. Expunerea, balansul de alb, editarea, reflexele, fumul, conținutul LED, ora și optica au incertitudini separate. Acestea sunt probe proprii de dezvoltare, fără evaluare oarbă sau etalon fizic.

## Surse și datare

URL-ul fișierului servit, amprenta SHA-256 a octeților înainte de decodare, rezoluția și toate ferestrele sunt în [zone.json](zone.json). Am verificat legăturile cu paginile editorilor la 12 decembrie 2026.

| Cadre | Proveniență și limite |
|---|---|
| `scena-amurg`, `scena-noapte` | [CT100, 10 iulie](https://www.ct100.ro/?p=232872) și [CT100, 12 iulie 2026](https://www.ct100.ro/?p=233020), materiale suplimentare de la Beach, Please! Concordă cu fațada în trepte și triunghiul central din [observațiile asupra concertelor](../main/NOTES.md). În al doilea articol titlul și textul diferă în privința numărului zilei. Folosim data publicării și [ediția 2026](https://beach-please.ro/previous-editions). „Amurg” descrie aspectul cerului, ora rămâne necunoscută. |
| `nebula`, `retro`, `rock` | [Nebula X](https://nibiru.net/event/nebulax-2027), [Retrograde](https://nibiru.net/event/retrograde-2027), [Rock Days](https://nibiru.net/event/rock-days-2027). Folosim exclusiv imaginile din galeriile oficiale `recap-2026`, în pagini care promovează și 2027. |
| `centrala`, `fantana`, `pendul`, `amurg`, `cinema` | [Pagina NIBIRU](https://nibiru.net/) și [Promenada](https://nibiru.net/promenada), selecțiile `recap-2026` și `bestof-2026`. Singura vedere măsurată a fântânii este fișierul de 1.400 × 1.048. Vederea mai mare a aceleiași scene nu constituie o a doua probă. |
| `berarie07`, `berarie01`, `berarie-oblic` | [Galeria oficială a Berăriei](https://nibiru.net/location/the-beer-garden), fotografiile 07, 01 și coperta. Antet HTTP de modificare la 28 septembrie 2026. Atribuire primului sezon prin [bilanțul organizatorului](https://nibiru.net/article/nibiru-incheie-primul-sezon-2026) și [verificarea fotografiei 07](../edge/COMPARATIE.md). Datele de captură sunt necunoscute. |

**Martori de studio.** Am citit originalele din proiect fără randare. [Posterul de referință](poster-76b3792.jpg) reproduce fișierul festival/poster.jpg din `76b379246089aff20414ec0548b1bca43dd947ef`. Celelalte șase JPEG-uri locale din `festival/build/` sunt ignorate de Git. Au marcaje de modificare din 12 decembrie 2026, 15:29–15:31, înaintea recalibrărilor de geometrie și materiale. Identitatea lor este dată de SHA-256. Asocierea cu regia din acea revizie se bazează pe nume, dimensiuni și conținut, fără o dovadă a commitului exact al randării.

- [Capturile mari](../../capture.mjs) au 1.920 × 1.080. Valorile `night` și timpul în secunde din regie sunt 0,92 și 3 pentru Arena, 0,82 și 7 pentru scena mare, 0,61 și 7 pentru roată, 0,58 și 4 pentru poster.
- [Albumul](../../album.mjs) folosește 768 × 432, `night=0.72`, 5 s și calitate redusă pentru fântână, cinema și berărie. Aceste reglaje nu reprezintă o oră solară. Imaginile de parc și de festival servesc separat drept repere vizuale. Iluminatul comun în ambele configurații rămâne ipotetic.

## Reproducere pe HP Forge

La 12 decembrie 2026, cele opt teste locale au trecut. Recalcularea din 13 fotografii și 7 capturi a reprodus exact cele două fișiere CSV. Am verificat și respingerea unei zone în afara imaginii. Proba privește numai imaginile, fără teste ale alertelor pe dispozitive.

Din directorul acestui document, primele trei comenzi verifică fără rețea testele, comparațiile arhivate și posterul din Git. Ultima arată cum se dau coordonate noi pentru o altă perspectivă.

```sh
nice -n 18 taskset -c 8 python3 -B test_tonuri.py -v
nice -n 18 taskset -c 8 python3 -B tonuri.py compara | diff -u comparatii.csv -
nice -n 18 taskset -c 8 python3 -B tonuri.py masoara --studio ../.. --cadru studio-poster
nice -n 18 taskset -c 8 python3 -B tonuri.py compara --cadru amurg --captura ../../poster.jpg --zone '{"cer":[650,37,965,104],"orizont":[650,241,965,280]}'
```

Dacă ai originalele locale sub `festival/build/`, `masoara --studio ../..` le verifică după SHA-256. Pentru o nouă captură proprie RGB sau RGBA opacă în zonele citite, `compara --cadru rock --captura imagine.png` reutilizează ferestrele martorului la aceeași rezoluție. Verifică poziția suprafețelor după orice mișcare de cameră sau schimbare de geometrie. Cu `--zone` poți indica doar regiunile vizibile, denumite ca în fotografia aleasă, inclusiv pentru `pendul`, `centrala` și `scena-amurg`, care nu au perechi predefinite. Folosește imagini sRGB și coordonatele rasterului fără rotire EXIF.

Consultarea fotografiilor publice necesită opțiunea explicită de mai jos. Datele rămân în memorie, iar rezultatul CSV merge la ieșirea standard. Dacă editorul înlocuiește un fișier, programul refuză amprenta schimbată. A doua comandă verifică tot lotul când sunt prezente și capturile originale.

```sh
nice -n 18 taskset -c 8 python3 -B tonuri.py masoara --consulta-public --cadru rock
nice -n 18 taskset -c 8 python3 -B tonuri.py masoara --consulta-public --studio ../.. | diff -u masuratori.csv -
```

**Drepturi și contribuții.** Drepturile fotografiilor rămân la titulari. Am folosit materialele publice numai pentru consultare factuală. Nu presupunem permisiunea de reutilizare. Acest director conține doar cod, documentație și date numerice agregate. Nicio imagine, textură, identitate, poziție de persoană sau informație radio. OpenAI Codex a selectat și verificat ferestrele, a scris utilitarul și testele, a calculat valorile și a redactat interpretarea. Capturile de studio provin din decorul original al proiectului. Nu am modificat decorul sau aplicația.

Uneltele folosite local sunt [CPython 3.12.3](https://www.python.org/downloads/release/python-3123/) și biblioteca standard ([licența PSF](https://docs.python.org/3.12/license.html)), [Pillow 10.2.0](https://pypi.org/project/Pillow/10.2.0/) (HPND), [libwebp 1.3.2](https://chromium.googlesource.com/webm/libwebp/+/refs/tags/v1.3.2/COPYING) (BSD-3-Clause), [libjpeg-turbo 2.1.5](https://github.com/libjpeg-turbo/libjpeg-turbo/blob/2.1.5/LICENSE.md) (IJG, BSD-3-Clause, zlib) și [Requests 2.31.0](https://pypi.org/project/requests/2.31.0/) (Apache-2.0) cu [urllib3 2.0.7](https://pypi.org/project/urllib3/2.0.7/) (MIT) la consultarea publică. Nu am inclus biblioteci sau binare în livrare.
