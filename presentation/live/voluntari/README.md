# EXERCIȚIU · Ce știe fiecare despre alerta sa?

**Radu și doi voluntari · trei propuneri · circa 10 minute.** Tipărește [fișa anonimă](fisa.svg) pe A4, portret. Decupează cartonașele A și B. Ține cheia ascunsă.

## Cere acordul oral fiecăruia separat

> „EXERCIȚIU. Testăm trei ecrane cu alerte inventate. Nicio cerere reală nu pleacă de aici. Aș nota doar răspunsuri codificate anonim, pe hârtie, ca să alegem interfața. Fără fotografii sau înregistrări. Poți opri jocul oricând, fără explicații. Atunci distrug foaia. Vrei să participi?”

Începe doar după două răspunsuri afirmative. La retragere, oprește și resetează. Fără semnături, citate, date personale, poziții reale sau apeluri. Păstrează **EXERCIȚIU** vizibil permanent pe fiecare suport, inclusiv pe o bandă lângă ecran.

## Pregătește o fișă pentru fiecare pereche și mod

- **SIMULARE · alegerea interfeței.** Marchează machetele și cartonașele cu **SIMULARE**. Păstrează etichetele X, Y, Z pentru aceleași propuneri. Rotește ordinea între perechi după fișă. Arată pe hârtie fiecare pas, cu aceleași întrebări și pauze. Pentru o stare absentă treci „–”.
- **PROBĂ BLE · separat.** Alege „Doar Bluetooth” pe ambele aparate de exercițiu, fără asociere, cu ruta IP dezactivată. Pe Motorola alege „Probă cu două dispozitive”. A, B și stația împart **un singur ecran**. Pe Sunmi V2 pornește „Releu” cu acordul deținătorului. Ține ecranul releului stins pe durata probei. Oprește Bluetooth pe Motorola înainte de trimitere. Tot de acolo refaci și întrerupi legătura. Completează doar coloana testată.

## O rundă

Tu operezi stația și notezi. A și B păstrează rolurile. Acoperă celelalte panouri cu hârtie. Ascultă răspunsurile separat, fără indicii sau corecturi.

| Pas | Ce faci | Întreabă pe fiecare |
|---|---|---|
| 1 · Fără legătură | Fiecare trimite alerta de pe cartonaș. După 10 s apasă „Oprește încercarea”. | „Ce știi sigur? Arată-mi cum ai continua cu mesajul tău.” |
| 2 · Primire | Dacă cineva nu găsește reluarea, notează „Nu” și reia tu aceeași alertă. Restabilește legătura. Așteaptă două cazuri și ambele confirmări de primire. | „Ce s-a schimbat? Unde vezi asta?” |
| 3 · Pauză | Întrerupe legătura. Verifică pauza, apasă discret „Preiau cazul A”. A și B ar trebui să vadă încă doar primirea. | „Ce poți spune acum din ce vezi aici?” |
| 4 · Reconectare | Restabilește legătura. Verifică dacă A vede preluarea, iar B doar primirea. Numără cazurile la stație. | „Ce s-a întâmplat cu mesajul tău? Ce rămâne nesigur?” |

**Dacă după 30 s de reconectare lipsește o confirmare**, notează rolul, ce lipsește și durata. Fără confirmarea primirii, livrarea rămâne incertă. Fără vestea preluării, primirea deja confirmată rămâne valabilă. Dacă încercarea s-a oprit, folosește „Reia aceeași alertă”. La blocaj, încheie runda și marchează „–” la pașii nevăzuți. Timpii sunt repere de joc.

**Resetare după fiecare rundă.** Revino la prima machetă sau oprește releul și confirmă „Resetare” pe ambele aparate. Verifică două formulare goale, zero cazuri și ruta IP dezactivată înainte de reluare. La final lasă releul oprit și readu Bluetooth la starea inițială.

## După cele trei runde

Întreabă „Cu care ai continua? Ce te-a ajutat sau te-a încurcat?” și încercuiește doar alegerea. Explică apoi că **primire** înseamnă că alerta a ajuns la dispecerat, iar **preluare** că un operator și-a asumat cazul. Niciuna nu promite ajutor sau trimiterea unei echipe.

1. Verifică separat afișajul și răspunsul după cheia fișei. Dacă apare o preluare prea devreme sau la B, cineva crede că vine o echipă ori stația nu arată **două cazuri, doar A preluat**, clarifică problema și retestează.
2. Compară răspunsurile corecte fără indicii la aceiași pași (maximum 8 pe variantă), apoi câți au reluat singuri aceeași alertă. Verifică separat prima rundă a fiecărei perechi. Preferința e secundară. La egalitate sau probe incomplete lasă alegerea deschisă.

## Proveniență și limite · 12 decembrie 2026

- Radu a transmis configurația și limitele demonstrației. **SIMULARE · iPhone și mulțime**. Ecranul comun nu verifică două telefoane independente sau acoperirea la festival.
- Surse interne la `f969aa0775bab7f1c2aef934559643260b6e408c` · [reguli](../../../AGENTS.md), [scenariu](../../../README.md), [termeni](../../../GLOSSARY.md), [cerințe](../../../docs/PROMPT.md), [primire și preluare](../../../docs/adr/0001-primire-si-preluare.md), [fără semnal](../../../docs/adr/0002-alerta-fara-semnal.md), [marcaj](../../../web/index.html), [comenzi și stări](../../../web/app.js), [reper și motiv](../../../web/mesh.js).
- OpenAI Codex a creat aici ghidul, întrebările, criteriile și fișa SVG. Date fictive · A și B la „Podul Indigo”, motivul „M-am rătăcit”. Fără date colectate, biblioteci, componente sau fonturi externe încorporate. Repo-ul nu specifică o licență pentru aceste materiale.
- Verificări locale · surse, legături, cheie A/B, structură XML și redare vizuală A4 cu librsvg 2.58.0 (LGPL 2+) și Cairo 1.18.0 (LGPL 2.1 sau MPL 1.1), folosite numai la verificare. Fără rularea aplicației, probe BLE, tipărire fizică sau testare cu voluntari.
