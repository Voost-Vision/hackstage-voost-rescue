# Rămân cu tine

## Versiunea pentru juriu

Deschide `Voost-Raman-cu-tine-60s.mp4` pentru proiecție Full HD cu sunet stereo și subtitrări selectabile. Dacă sala e zgomotoasă sau playerul nu afișează diacriticele corect, folosește `Voost-Raman-cu-tine-60s-subtitrat-720p.mp4`. Această copie are textul imprimat în imagine. Întrebarea de la început și replica de final sunt deja scrise în cadru.

„Avea 15 ani.” Primele secunde spun pe scurt ce a povestit adolescentul în 2025. De la întrebarea „Dar dacă nu se putea ridica?” începe o situație imaginară. În ambele variante, prietenul din tricoul portocaliu poate cere ajutor fără să plece de lângă cel căzut. Ultimele cuvinte pe care i le spune sunt „Sunt aici. Rămân cu tine.”

| Secundele | Ce se vede |
| --- | --- |
| 0–9,25 | Festivalul, sursa mărturiei și întrebarea care deschide ficțiunea |
| 9,25–14,5 | Apropiere din aer până la cei doi prieteni |
| 14,5–30 | Telefonul fără semnal, traseul prin voluntari, primirea, vocea operatorului și confirmarea preluării |
| 30–40,5 | Varianta fără telefon, cu brațele în X deasupra capului și gestul menținut cel puțin 1,2 secunde |
| 40,5–48,5 | Survol simulat și reluarea gestului pe laptopul operatorului, cu zonă și oră fictive |
| 48,5–60 | Mulțimea văzută de pe scenă, revenirea la prieteni și finalul Voost |

Pentru acest montaj am folosit [descrierea publicată de Alex pentru Voost X](https://github.com/Voost-Vision/hackstage-voost-x-alex/blob/a674b3dd02cb5be3269c1a786fccd4c563fc4408/README.md). Gestul poate fi făcut și la nivelul capului. În film apare una dintre pozițiile descrise. Reperul de 1,2 secunde privește durata gestului. Ora de pe monitor și timpul până la preluare sunt fictive. Operatorul trebuie să verifice semnalul. Aplicația nu identifică persoana și nu trimite automat o echipă. Documentația consultată nu confirmă o conexiune la dronă. Reluarea pe laptop arată imaginea camerei scenei. Am creat-o din cadrele aceleiași animații, fără filmări, detecții, interfețe sau cod luate de la Alex.

Sunt valabile sursele și contribuțiile de mai jos. OpenAI Codex a realizat și regia montajului de un minut, expresiile și gesturile suplimentare, ecranul 3D, animația grafică, muzica, mixajul, coperta și subtitrările poziționate pentru proiecție. Cele patru replici noi ale naratoarei Antonia au consumat 144 de credite incluse ElevenLabs, modelul eleven_v3. Restul sunetelor ElevenLabs provin din dublele realizate pentru filmul extins. Pentru imprimarea subtitrărilor am folosit [libass](https://github.com/libass/libass) 0.17.1, ISC, și [Liberation Sans](https://github.com/liberation-fonts/liberation-fonts) 2.1.5, SIL OFL 1.1.

## Versiunea extinsă

Film pentru proiecție, în română. Durează 1 min 24 s. Deschide `Voost-Raman-cu-tine.mp4` cu sunet stereo. Subtitrarea în română e selectabilă în player. Pentru o sală unde playerul nu citește pistele interne, păstrează lângă film și fișierul `.ro.srt`.

## Povestea

Un adolescent aflase că intrase la liceul pe care și-l dorea. În seara aceea, la festival, s-a accidentat grav. A povestit ulterior că s-a ridicat singur și a cerut ajutor unui agent de pază.

Filmul întreabă ce s-ar întâmpla dacă un prieten de lângă tine nu s-ar putea ridica. Acesta e punctul în care începe ficțiunea. Același prieten în tricou portocaliu apare în două variante ale aceleiași situații. În prima trimite un SOS fără semnal mobil, în a doua cere ajutor fără telefon. Un operator verifică ce se întâmplă.

| Secunda | Ce arată filmul |
| --- | --- |
| 0–15 | Mărturie din iulie 2025, relatată fără nume, fără portret și fără reconstituirea accidentului |
| 15–28 | Întrebarea și cei doi prieteni fictivi |
| 28–49 | Voost Rescue Mesh, releele din apropiere, primirea și apoi preluarea alertei |
| 49–68,5 | Voost X, semnul din brațe, perspectiva camerei, survolul simulat și verificarea umană |
| 68,5–84 | Revenirea la prieteni și încheierea „Viața, pe primul loc.” |

Întregul film este un exercițiu 3D. Scena, telefonul, punctele de pe traseu, camera, operatorul și imaginile dronei sunt animate. Decorul estimativ din 2026 ilustrează și începutul despre 2025. Nicio folosire Voost la incidentul din 2025 nu este sugerată. Timpii sunt de montaj. O alertă preluată înseamnă că un operator s-a ocupat de caz. Nu dovedește sosirea echipei. Un X e o posibilă cerere de ajutor. Nu am urmărit persoane, folosit camere reale, operat o dronă sau apelat serviciile de urgență.

## Surse și contribuții

- Radu a cerut povestea centrată pe viața omului, cele două variante și decorul animat Beach, Please!. OpenAI Codex (GPT-6.3 Astra) a realizat documentarea, textul, personajele și recuzita 3D, animația, regia, tipografia, partitura, mixajul, montajul, subtitrarea, coperta, verificările și documentația.
- Mărturie publicată de Turnul Sfatului și relatată de [Știrile Pro TV, 19 iulie 2025](https://stirileprotv.ro/stiri/actualitate/marturia-lui-nicholas-adolescentul-ranit-grav-la-beach-please-ztot-urla-sari-m-a-apucat-de-hanorac-si-mi-a-dat-un-avant.html). Am parafrazat doar faptele, fără înregistrări, citate sau imagini preluate.
- [Voost X, descrierea pentru participanți](https://github.com/Voost-Vision/hackstage-voost-x/blob/3b6a9b0e56576e94a594c1f645521524105ebbe9/README.md), versiunea de pe GitHub din 12 decembrie 2026. Am folosit doar descrierea gestului și a verificării de către operator. Drona este un scenariu cerut de Radu. Conexiunea cu drona nu era descrisă în acea versiune. Nu s-au importat cod, materiale sau rezultate din Voost X.
- [Studioul 3D](../../festival/README.md) al proiectului la `31e6a52`, ediția festival, cu [inventarul decorului](../../festival/SURSE.md) și [sursele litoralului](../../festival/sectors/terrain/NOTES.md). Folosim terenul, figurile, amplasamentele și luminile studioului. Am făcut loc în mulțime actorilor, am mutat cortul fictiv lângă tribună și am adăugat focalizare pentru prim-planuri. Semnul Voost urmează desenul SVG din galeria aceluiași repo la `2388882`.
- © ESA WorldCover project 2021 v200, CC BY 4.0. Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. Contains modified Copernicus Sentinel data (2026). Două repere © [contributorii OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL 1.0.
- Voci sintetice generate pentru film prin [ElevenLabs](https://elevenlabs.io/terms-of-use), în condițiile abonamentului existent. Antonia, modelul eleven_v3, narează. Andrei și Serban, eleven_multilingual_v2, interpretează prietenul și operatorul. Valuri, public, zumzet îndepărtat, bătăi de inimă și dronă prin eleven_text_to_sound_v3. Muzica, impulsurile și trecerile dintre secvențe sunt sintetizate în [muzica.py](muzica.py).
- [Three.js](https://threejs.org/) 0.180.0 și esbuild 0.25.11, MIT. Playwright Core 1.56.1, Apache-2.0. Node.js 26.14.0, MIT și licențele componentelor. Google Chrome 158.0.8127.107, licența Google, pe Intel UHD 630 cu driverul Mesa documentat în studio. [Fontsource](https://fontsource.org/), pachete 5.2.6 pentru Barlow Condensed, Newsreader și Inter Tight, SIL OFL 1.1. Telefonul folosește familia locală sans-serif compatibilă Arial.
- Python 3.12.3, PSF. Requests 2.31.0, Apache-2.0. NumPy 2.2.6 și SciPy 1.14.1, BSD-3-Clause. OpenCV Headless 4.10.0.84, Apache-2.0 și licențele componentelor. Pillow 10.2.0, HPND, pentru planșe. FFmpeg 6.1.1 cu x264, GPL. Verificarea auxiliară a clarității replicilor a folosit local faster-whisper 1.2.1 și modelul Whisper small, MIT. Transcrierea automată nu a servit ca text al subtitrării.

## Refacerea exportului local

Păstrează arhiva audio pentru montajul exact. Din acest director, după dezarhivare, fișierele audio se află în `build/`. Folosește Python 3.12 cu bibliotecile de mai sus. Randarea are nevoie de Chrome cu WebGL2 și de FFmpeg. Montajul citește cadrele numerotate de pe disc. Pentru un sistem fără driver Vulkan configurat se poate folosi `SOFTWARE_GL=1` în loc de `VULKAN_GL=1`.

```sh
(cd ../../festival && npm ci)
npm ci --ignore-scripts
VULKAN_GL=1 node render.mjs 0 84
node montaj.mjs
node coperta.mjs build/Coperta.png
python3 export.py build/livrare
python3 verifica.py build/livrare/Voost-Raman-cu-tine.mp4
```

Pentru a reface doar mixajul din înregistrările păstrate, folosește înainte de export comenzile de mai jos. [voci.py](voci.py) are separat opțiunea de sinteză cu cheia din mediul local. O rulare de sinteză poate consuma credite și poate schimba durata replicilor. Nu este necesară pentru refacerea filmului.

```sh
python3 muzica.py
ffmpeg -y -i build/mix.wav -af loudnorm=I=-15:LRA=9:TP=-1.8 -ar 48000 -c:a pcm_s24le build/master.wav
```

Proba de produs s-a făcut local, cu două telefoane simulate. La reluarea legăturii după o singură preluare, doar telefonul cazului ales a acceptat preluarea. Celălalt a păstrat primirea. Cele 20 de teste ale modulului Mesh, ale releelor din studio și ale corturilor au trecut. Nicio probă radio nouă pe telefoane fizice.

```sh
node --test ../../tests/mesh.test.cjs ../../festival/exercitiu/releu.test.mjs ../../festival/exercitiu/corturi/index.test.mjs
```

## Verificarea livrării din 12 decembrie 2026

Masterul MP4 are 216.049.674 octeți și amprenta SHA-256 `c9ded6ad947904e49b752fec995947f5989bafedbbedc99c489364411681ca03`. Am decodat integral imaginea H.264 și sunetul stereo AAC. Durata ambelor fluxuri este 84,000 s. Am verificat 2.016 cadre Full HD la 24 cadre/s, am inspectat o planșă de 24 de momente și am confruntat cele 25 de subtitrări din MP4 cu SRT-ul după normalizarea sfârșiturilor de linie. Măsurarea EBU R128 a indicat −15,2 LUFS integrat și vârf real de −1,7 dB. Am verificat și decodarea copiei 720p. Nu am probat instalația de proiecție sau sonorizarea sălii.

Solicitările de voce și efecte pentru acest montaj, inclusiv dublele, au raportat în total 1.470 de credite ElevenLabs. Arhiva audio include doar dublele selectate, pistele separate și mixul. Fișierele mari rămân în livrarea locală, în afara Git.


## Refacerea versiunii de 60 de secunde

Din acest director, extrage `Sunet-Raman-cu-tine-60s.zip`. Conține vocile, efectele și mixajul, inclusiv `build/juriu/master.wav` și timpii replicilor. Folosește aceleași dependențe ca la filmul extins. Procesul de mai jos folosește cadrele din prima parte a filmului pentru reluarea de pe monitor. Păstrează ordinea randării. Variabila `JURIU` se aplică numai în subshell.

```sh
(
  set -e
  export JURIU=1
  VULKAN_GL=1 node render.mjs 0 60
  node montaj.mjs
  node coperta.mjs build/juriu/Coperta-60s.png
  python3 export.py build/juriu/livrare
  python3 verifica.py build/juriu/livrare/Voost-Raman-cu-tine-60s.mp4
)
```

Dacă dorești să refaci mixajul înainte de export, rulează `JURIU=1 python3 muzica.py`, apoi `ffmpeg -y -i build/juriu/mix.wav -af loudnorm=I=-15:LRA=9:TP=-1.8 -ar 48000 -c:a pcm_s24le build/juriu/master.wav`. [Scenariul replicilor noi](voci_juriu.py) este separat. Nu ai nevoie de contul de voce pentru a reface filmul din arhivă.

## Verificarea montajului pentru juriu

Pe 12 decembrie 2026 am decodat integral ambele fișiere video. Imaginea și sunetul durează 60,000 s în fiecare. Am verificat toate cele 1.440 de cadre Full HD la 24 cadre/s. Nu au apărut cadre negre sau blocate în interior. Am inspectat 24 de momente din master și 18 din copia subtitrată. Cele 23 de intrări ale pistei interne în română corespund SRT-ului. Sunetul stereo AAC la 48 kHz măsoară −15,2 LUFS integrat, cu vârf real la −1,8 dB. Cele 20 de teste de produs au trecut din nou, inclusiv preluarea selectivă pe două telefoane simulate. Nu am probat echipamente fizice sau sonorizarea sălii.

| Fișier | SHA-256 |
| --- | --- |
| `Voost-Raman-cu-tine-60s.mp4` | `d088b4096749bb3a3c22bdd1c3aedcf405452db0488f950ebaa50926f87ce871` |
| `Voost-Raman-cu-tine-60s-subtitrat-720p.mp4` | `d1d9018060b5f20c7d0118415036ab997b7d5a080054ff1ee43583432c279328` |
