# Dispecerat Voost · Exercițiu

Alege modul de afișare din bara de sus. Selecția, cazurile și comenzile în curs rămân în aceeași pagină. Un SOS nou devine cazul selectat. Butonul de preluare poartă litera telefonului și numărul cazului.

| Mod | Pentru operator | Adresă la stație |
| --- | --- | --- |
| [Panoramă](panorama.png) | Vezi punctul mărit și lista de alerte pe aceeași hartă luminoasă. | `/receptie#panorama` |
| [Detaliu](detaliu.png) | Urmărești în panoul din dreapta ora primirii, preluarea și durata reacției. Harta are culori pentru lumină slabă. | `/receptie#detaliu` |
| [Simultan](simultan.png) | Compari punctele alertelor deschise și selectezi cazul din banda de jos sau direct pe hartă. | `/receptie#simultan` |

## Încearcă fără stație

Deschide [Voost.html](build/Voost.html) în Chrome. Fișierul se poate muta singur pe alt calculator și funcționează fără server sau internet. Marcajul **Exercițiu · Simulare** și bara celor două telefoane rămân vizibile pe laptop. Fiecare reîncărcare începe o rundă nouă cu poziții inventate.

1. Verifică **Alertă primită** pe ambele telefoane. B este ultima alertă. Comută între cele trei moduri.
2. Apasă **Oprește releul**, alege A și apasă **Preiau cazul A · #1**. Pe ambele telefoane rămâne confirmată doar primirea.
3. Apasă **Pornește releul**. Numai A afișează **Alertă preluată**. B rămâne în lista **De preluat**.
4. Apasă **Reia proba** și preia B. **B fără poziție** pornește altă rundă. B rămâne disponibil pentru preluare, iar harta ascunde toate marcajele.

Simularea folosește terminalele Mesh în memoria paginii și patru dale din centrul Bucureștiului. Vederea este limitată la extrasul inclus. Proba nu deschide canale radio și nu transmite date la o stație. Exercițiul nu contactează serviciile de urgență.

## Folosește stația aplicației

Este necesară copia de integrare Voost cu serviciul geografic `geo-1`, interfața nativă de operator și atlasul din `build/offline-map`. Cu o copie mai veche lipsește acest flux. Din rădăcina proiectului, la pornirea serviciului local, folosește următoarea comandă o singură dată.

```sh
python3 -B concepts/sos/receptie/porneste.py
```

Acest lansator pornește chiar `network/mac/screen.py` prin funcția sa `console()` și adaugă în memorie patru rute statice. Ocupă același port local 8788. Dacă serviciul rulează deja, lansatorul se oprește fără să intervină asupra lui. Nu îl reporni în timpul unei runde. Pentru integrarea permanentă se poate apela `attach(screen)` înainte de pornirea serviciului în copia de integrare.

Păstrează procedura existentă pentru configurarea privată a telefoanelor. Pentru recepție este necesară aplicația nativă de operator în modul `--bluetooth --mentor`. Deschide în Chrome pe același calculator `http://127.0.0.1:8788/receptie#panorama`. Verifică separat **Stație conectată** și **Releu conectat**. Rutele originale, inclusiv `/harta`, rămân disponibile. Resetarea rundei și înscrierea telefoanelor rămân în stația originală.

Dacă interfața și stația sunt în copii Git diferite ale proiectului, lansatorul caută ramura locală `demo/releu-android` când lipsesc modulele hărții. Se poate specifica explicit directorul stației prin `--proiect /cale/catre/copia-voost`. După extragerea arhivei separat de proiect, folosește această opțiune din directorul cu lansatorul. Fișierul șablon `receptie.html` are nevoie de serviciul local.

### Ce semnifică stările

- **Poziție la SOS** este punctul raportat la trimiterea inițială. Ora este cea a primirii la stație. Vechimea se referă la momentul trimiterii. Cercul reprezintă precizia estimată de telefon, raportată în metri. Zoomul și centrarea modifică numai harta. Coordonatele se copiază doar la apăsarea butonului.
- **Simultan** grupează alertele din același punct și arată câte alte cazuri deschise au acel punct. Alege litera și numărul din listă. Punctele distincte foarte apropiate se pot suprapune la scară mică. Butonul de centrare readuce în prim-plan cazul selectat.
- **Coordonate indisponibile** păstrează alerta, motivul și ora. Un reper vechi nu devine coordonată. Dacă atlasul lipsește sau punctul cade în afara acoperirii, fișa păstrează coordonatele primite. În așteptare apare doar o vedere a atlasului, fără un punct presupus.
- **Preluat** arată că stația a înregistrat acțiunea. Numai telefonul poate confirma că a aflat de ea. Preluarea nu atestă sosirea unei echipe. Când lipsește releul, poți prelua local. Când lipsește stația, verifică avertismentul și așteaptă reconectarea. În această situație preluarea este dezactivată.
- Alertele sunt păstrate la stație. Pagina de recepție păstrează în memorie primul punct pentru numele și ora fiecărui caz din rundă. După reîncărcare recitește fișele originale ale stației. Nu solicită GPS și nu urmărește deplasarea ulterioară.

## Reproducerea probei

Din directorul acestui document, cu Python 3, Node, Chrome și Playwright Core instalate local, rulează comenzile de mai jos. La nevoie, setează `CHROME` la calea executabilului și `NODE_PATH` la directorul modulelor locale. Ambele comenzi acceptă opțiunea `--proiect` de mai sus.

```sh
python3 -B exemplu.py
node verifica.cjs
```

Prima comandă generează pagina autonomă în `build`. A doua blochează cererile externe, probează fișierul offline și pornește pe porturi temporare serviciul aplicației cu câte un profil izolat pentru stație și recepție. Datele de probă și capturile provin exclusiv din această sesiune. [Rezultate și limite](PROBE.md).

## Surse și contribuții

Radu a stabilit criteriile de recepție. OpenAI Codex (GPT-6.3 Astra) a realizat aici cele trei vizualizări, pictogramele SVG, stilurile de hartă, lansatorul, generatorul, probele și documentația. S-au folosit numai componentele acestei aplicații și resursele hărții deja pregătite în proiect. Cazurile, pozițiile și preciziile de probă sunt inventate. Numele de străzi, clădirile și celelalte geometrii provin din atlasul real.

- Integrarea folosește fluxul `/screen`, publicatorul `/mentor#bluetooth`, `network/desk.js`, `network/fast/fast.js` și `web/mesh.js` din același proiect. Pagina autonomă include Mesh și propriul transport în memorie.
- [OpenLayers](https://openlayers.org/) 10.11.0, BSD-2-Clause, din pachetul local verificat de `network/mac/maps/prepare.py`. Textul licenței este inclus în HTML-ul autonom și disponibil la `/atlas/licenta` pe stație.
- Date © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0, extras România [Geofabrik](https://download.geofabrik.de/europe/romania.html), Shortbread 1.0. Cele patru dale incluse în exemplu rămân sub [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Nicio cerere externă pentru hartă, stiluri sau fonturi. Atribuirea este vizibilă pe hartă.
- Instrumente locale folosite la verificare pe Linux – Python 3.12.3 (PSF License Version 2), Node.js 26.14.0 (MIT și licențele distribuției), Playwright Core 1.63.0 (Apache-2.0) și Google Chrome 158.0.8127.107 (licența Google Chrome). Nu sunt distribuite cu interfața.

## Pachete locale

După verificare, `python3 -B arhiva.py` creează în `build` două arhive. `Voost-proba.zip` conține numai fișierul interactiv autonom. În `Voost-receptie.zip` găsești și interfața stației, lansatorul, probele și capturile. Pentru proba imediată din arhiva completă deschide `Voost/build/Voost.html`. Aplicația nativă și atlasul complet al stației rămân în proiect.
